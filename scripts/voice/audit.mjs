// Listens to every recorded clip with speech-to-text and lists only the suspicious ones, so that a
// person does not have to listen to all of them:
//   - what is heard does not sound like the sentence (compared as French sounds, so « lo » and
//     « l'eau » match: both texts go through ipa() of content/reading.ts);
//   - a word said alone may sound English (« pain » said like the English word): it is transcribed
//     twice, as French and as English; when both give the same word and the English reading is clearly
//     the more likely one, it is listed (a weak sign: listen to it);
//   - the voice said the IPA slashes, or the clip is far too long or too short for its text.
//
//   node scripts/voice/audit.mjs --key-from ELEVENLABS_API_KEY_OTHER_USER [--budget N] [--only <regex>] [--offline]
//   (or ELEVENLABS_API_KEY=… in the environment)
//
// Transcripts are kept in scripts/voice/audit.json, by clip file (its name changes when the clip is
// recorded again), so a second run only sends the new clips. --offline sends nothing and reports from
// what is known. A transcription costs about 2.5 credits, read from the account (--budget N, 300 by
// default, stops the run before N credits).
// The report goes to reports/voix.html (a listening page: ▶, the reason, a box « à refaire ») and
// reports/voix.txt.
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { listeningPage } from './review.mjs';
import { similarity, sounds } from './sounds.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const OFFLINE = args.includes('--offline');
const BUDGET = Number(opt('--budget') ?? 300);
const ONLY = opt('--only') ? new RegExp(opt('--only'), 'i') : null;
// --key-from <NAME>: the key is read from .env under that name (it never shows on the command line)
function fromEnvFile(name) {
  if (!existsSync(`${ROOT}.env`)) return undefined;
  for (const l of readFileSync(`${ROOT}.env`, 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*(?:export\s+)?(\w+)\s*=\s*(.*)$/);
    if (m?.[1] === name) return m[2].trim().replace(/^(["'])(.*)\1$/, '$2');
  }
}
const KEY = opt('--key-from') ? fromEnvFile(opt('--key-from')) : process.env.ELEVENLABS_API_KEY;
if (!OFFLINE && !KEY) throw new Error('ELEVENLABS_API_KEY is missing (or use --key-from <NAME in .env>, or --offline)');

const lines = JSON.parse(readFileSync(`${ROOT}scripts/voice/lines.json`, 'utf8'));
const clips = JSON.parse(readFileSync(`${ROOT}scripts/voice/clips.json`, 'utf8'));
const used = new Set(Object.values(JSON.parse(readFileSync(`${ROOT}src/voice.json`, 'utf8'))));
const CACHE = `${ROOT}scripts/voice/audit.json`;
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
/** one clip per line, sorted: small diffs */
async function saveCache() {
  const text = `{\n${Object.entries(cache).sort(([a], [b]) => (a < b ? -1 : 1)).map(([f, v]) => `${JSON.stringify(f)}:${JSON.stringify(v)}`).join(',\n')}\n}\n`;
  // Windows: the file may be held a moment by another program (an indexer, an editor)
  for (let i = 0; ; i++) {
    try {
      return writeFileSync(CACHE, text);
    } catch (e) {
      if (i >= 5) throw e;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}

// ---- speech-to-text --------------------------------------------------------------------------------
// The « character-cost » header of speech-to-text says 0 or 1, but the account is charged more (about
// 2.5 credits a clip, a minimum per request): what was really spent is read from the account itself.
let spent = 0;
let usedAtStart = null;
async function accountUsed() {
  const res = await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': KEY } });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  const j = await res.json();
  return { used: j.character_count, left: j.character_limit - j.character_count };
}
async function updateSpent() {
  const { used } = await accountUsed();
  usedAtStart ??= used;
  spent = used - usedAtStart;
}
async function transcribe(file, lang) {
  const form = new FormData();
  form.append('model_id', 'scribe_v2');
  form.append('language_code', lang);
  form.append('file', new Blob([readFileSync(`${ROOT}public/voice/${file}`)], { type: 'audio/mpeg' }), 'clip.mp3');
  for (let i = 0; ; i++) {
    const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': KEY }, body: form });
    if (res.ok) {
      const j = await res.json();
      const words = (j.words ?? []).filter((w) => w.type === 'word');
      return { text: j.text ?? '', lp: Math.round(words.reduce((a, w) => a + (w.logprob ?? 0), 0) * 1e5) / 1e5 };
    }
    if (i >= 4 || (res.status < 500 && res.status !== 429)) throw new Error(`${res.status} ${await res.text()}`);
    await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
  }
}

// ---- what each clip should say ------------------------------------------------------------------------
const words = (t) => t.split(/\s+/).filter((w) => /[a-zà-ÿ0-9]/i.test(w));
const todo = [];
for (const l of lines) {
  const c = clips[l.key];
  if (!c || !used.has(c.file) || !existsSync(`${ROOT}public/voice/${c.file}`)) continue;
  if (ONLY && !ONLY.test(l.text)) continue;
  const ipaSent = (c.sent ?? '').includes('/');
  // the text the voice was given (a respelling, or IPA between slashes, says the same)
  const expected = (c.sent ?? l.text).replace(/\[[^\]]*\]\s*/g, '').replace(/…/g, ' ');
  todo.push({ line: l, clip: c, expected, alone: words(expected).length === 1, ipaSent });
}

if (!OFFLINE && todo.some(({ clip, alone }) => (clip.stt == null && !cache[clip.file]?.fr) || (alone && !cache[clip.file]?.en))) {
  // a long clip checked when it was recorded: its French transcript is in clips.json already
  const need = todo.filter(({ clip, alone }) => {
    const k = cache[clip.file] ?? {};
    return (clip.stt == null && !k.fr) || (alone && (!k.fr || !k.en));
  });
  const before = await accountUsed();
  await updateSpent();
  console.log(`${todo.length} clips, ${need.length} à transcrire (environ ${Math.round(need.length * 2.5)} crédits ; il en reste ${before.left} sur le compte, budget ${BUDGET})`);
  let done = 0;
  let stop = false;
  const worker = async () => {
    while (!stop && need.length) {
      // the account is read every 10 clips; 4 workers may each send one more before it is seen
      if (spent + 4 * 5 >= BUDGET) {
        stop = true;
        console.log(`budget atteint (${BUDGET} crédits) : relance pour continuer`);
        break;
      }
      const { clip, alone } = need.shift();
      const k = { ...cache[clip.file] };
      try {
        if (!k.fr) k.fr = await transcribe(clip.file, 'fr');
        if (alone && !k.en) k.en = await transcribe(clip.file, 'en');
        cache[clip.file] = k;
      } catch (e) {
        console.log(`ÉCHEC ${clip.file} : ${e.message}`);
        if (/^40[123]/.test(e.message)) stop = true;
      }
      if (++done % 10 === 0) await updateSpent();
      if (done % 50 === 0) {
        await saveCache();
        console.log(`${done} faits, ${spent} crédits`);
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  // only the clips still in use
  const files = new Set(Object.values(clips).map((c) => c.file));
  for (const f of Object.keys(cache)) if (!files.has(f)) delete cache[f];
  await saveCache();
  await updateSpent();
  console.log(`transcriptions : ${spent} crédits`);
}

// ---- judge ----------------------------------------------------------------------------------------
const saidSlash = (t) => /slash|barre oblique|\//i.test(t);
/** words of the game that are also English words, heard wrong when said alone (« pain », « rat », « chat ») */
const ENGLISH_TOO = new Set(['pain', 'rat', 'chat', 'main', 'lit', 'four', 'bras', 'train', 'lion', 'dent', 'os', 'or', 'car', 'bus', 'mur', 'pull', 'gant', 'pot']);
const found = [];
for (const it of todo) {
  const k = cache[it.clip.file] ?? {};
  const heard = k.fr?.text ?? it.clip.stt;
  const reasons = [];
  let risk = 0;
  if (heard != null) {
    const want = sounds(it.expected);
    const got = sounds(heard);
    const sim = similarity(want, got);
    // short texts: one sound off is already a lot (« lo » / « la »), so the bar is lower for them
    const bar = want.length <= 4 ? 0.5 : want.length <= 10 ? 0.65 : 0.75;
    if (sim < bar) {
      reasons.push(`entendu « ${heard.trim()} » (${Math.round(sim * 100)} %)`);
      risk = Math.max(risk, 1 - sim);
    }
    if (it.ipaSent && saidSlash(heard)) {
      reasons.push(`la voix dit « slash » : « ${heard.trim()} »`);
      risk = Math.max(risk, 1);
    }
  }
  // what is sent, without listening: « no » written out is read « numéro »; a word that is also an
  // English word, sent alone without its article, comes out English (« pain », « rat ») or wrong
  // (« chat » said « chatte »): « Le pain. » in say-as.json
  const plainSent = (it.clip.sent ?? '').replace(/\[[^\]]*\]|\/[^/]*\//g, ' ');
  if (/(^|[^a-zà-ÿ'])no([^a-zà-ÿ']|$)/i.test(plainSent)) {
    reasons.push('« no » écrit seul est lu « numéro » (écrire « nos » dans say-as.json)');
    risk = Math.max(risk, 0.9);
  }
  const lone = plainSent.trim().toLowerCase().replace(/[.!?…]+$/, '').trim();
  if (ENGLISH_TOO.has(lone)) {
    reasons.push(`« ${lone} » seul, sans article, sonne souvent anglais (l'envoyer avec son article dans say-as.json, comme « Le pain. »)`);
    risk = Math.max(risk, 0.8);
  }
  // a word that is also English (both transcripts give it), read with a clearly better score as English
  // (on a whole sentence the score is no sign: it moves with the punctuation)
  const same = (a, b) => a.toLowerCase().replace(/[^a-zà-ÿ]/g, '') === b.toLowerCase().replace(/[^a-zà-ÿ]/g, '');
  if (it.alone && k.fr?.lp != null && k.en?.lp != null && same(k.fr.text, k.en.text) && k.en.lp - k.fr.lp > 0.04) {
    reasons.push(`peut-être dit à l'anglaise (« ${k.fr.text.trim()} » se lit mieux comme un mot anglais)`);
    risk = Math.max(risk, 0.4);
  }
  // far too long (the voice rambles or loops) or too short (cut) for the number of sounds and pauses
  const n = Math.max(1, sounds(it.expected).length);
  const perSound = it.clip.dur / n;
  const pauses = (it.expected.match(/[.,:;!?…]/g) ?? []).length;
  if (it.clip.dur > 2 * (0.5 + n * 0.09 + pauses * 0.3)) {
    reasons.push(`très long pour le texte (${it.clip.dur} s)`);
    risk = Math.max(risk, 0.5);
  }
  if (n >= 6 && perSound < 0.035) {
    reasons.push(`très court pour le texte (${it.clip.dur} s)`);
    risk = Math.max(risk, 0.6);
  }
  if (reasons.length) found.push({ ...it, reasons, risk, heard });
}
found.sort((a, b) => b.risk - a.risk || a.line.text.localeCompare(b.line.text));

mkdirSync(`${ROOT}reports`, { recursive: true });
const checked = todo.filter((it) => cache[it.clip.file]?.fr || it.clip.stt != null).length;
writeFileSync(
  `${ROOT}reports/voix.txt`,
  `${found.length} clips suspects sur ${todo.length} (${checked} transcrits)\n\n` + found.map((f) => `${f.line.text}\t${f.reasons.join(' ; ')}\t${f.clip.file}`).join('\n') + '\n',
);
writeFileSync(
  `${ROOT}reports/voix.html`,
  listeningPage({
    title: 'Clips suspects',
    intro: `${found.length} clips sur ${todo.length} ont été signalés par la transcription automatique, du plus suspect au moins suspect. Écoute-les, coche « à refaire » ceux qui sonnent faux, puis copie la liste en bas.`,
    sections: [{ title: 'À écouter', rows: found.map((f) => ({ text: f.line.text, file: f.clip.file, note: f.reasons.join(' ; ') })) }],
    key: 'pixel-audit',
    prefix: '../public/voice/',
  }),
);
console.log(`${found.length} clips suspects sur ${todo.length} : reports/voix.html, reports/voix.txt`);
