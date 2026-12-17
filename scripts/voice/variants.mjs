// Takes to compare by ear before a sentence is recorded again (the owner's rule: never record again
// in bulk before choosing among a few variants). Each variant is a way to send the text (a tone tag,
// IPA, a respelling); each is recorded a few times, trimmed and polished as generate.mjs does, and a
// listening page puts the takes next to the clip in use. The owner picks by ear, and --adopt puts
// that very take in place: nothing is recorded again, so the clip is the one that was heard.
//
//   ELEVENLABS_API_KEY=… node scripts/voice/variants.mjs <plan.json> [--takes 2] [--budget N]
//   node scripts/voice/variants.mjs <plan.json> --adopt <take…>       (takes as named on the page: b1 d2…)
//
// plan.json: { "name": "super", "sentences": [ { "text": "Super !", "variants": [ { "label": "…", "sent": "[happily] /sypɛʁ/ !" } ] } ] }
// The takes go to reports/variantes/<name>/ (index.html, takes.json, <take>.mp3); the page plays the clip
// in use from public/voice/, so open it from the repository folder. Adopting a take writes the clip to
// public/voice/, src/voice.json and scripts/voice/clips.json, and the text sent to say-as.json when it is
// not what generate.mjs would send anyway (so --redo-stale leaves it alone).
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { polish, toMp3 } from './polish.mjs';
import { voiceKey } from '../../src/voiceKey.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const VOICE = 'FvmvwvObRqIHojkEGh5N'; // « Adina », as in generate.mjs
const MODEL = 'eleven_v4';
const args = process.argv.slice(2);
const planFile = args[0];
if (!planFile || planFile.startsWith('--')) throw new Error('usage: node scripts/voice/variants.mjs <plan.json> [--takes N] [--budget N] | --adopt <take…>');
const plan = JSON.parse(readFileSync(planFile, 'utf8'));
const opt = (name, def) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : def);
const DIR = `${ROOT}reports/variantes/${plan.name}/`;
const TAKES = `${DIR}takes.json`;
const lines = JSON.parse(readFileSync(`${ROOT}scripts/voice/lines.json`, 'utf8'));
const lineOf = (text) => {
  const l = lines.find((x) => x.key === voiceKey(text));
  if (!l) throw new Error(`« ${text} » n'est pas dans scripts/voice/lines.json (lancer scripts/voice/lines.ts)`);
  return l;
};
const fnv = (s) => {
  let h = 0x811c9dc5;
  for (const ch of new TextEncoder().encode(s)) h = Math.imul(h ^ ch, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// the takes are named by sentence (a, b, c…), variant (A, B…) and number: « aB2 »
const letter = (i) => 'abcdefghijklmnopqrstuvwxyz'[i];
const VARIANT = (i) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i];

if (args.includes('--adopt')) adopt(args.slice(args.indexOf('--adopt') + 1).filter((a) => !a.startsWith('--')));
else await record();

// ---------------------------------------------------------------- recording
async function record() {
  const KEY = process.env.ELEVENLABS_API_KEY;
  if (!KEY) throw new Error('ELEVENLABS_API_KEY is missing');
  const n = opt('--takes', 2);
  const budget = opt('--budget', Infinity);
  mkdirSync(DIR, { recursive: true });
  const takes = existsSync(TAKES) ? JSON.parse(readFileSync(TAKES, 'utf8')) : {};
  let spent = 0;
  for (const [si, s] of plan.sentences.entries()) {
    lineOf(s.text);
    for (const [vi, v] of s.variants.entries()) {
      for (let t = 1; t <= (v.takes ?? n); t++) {
        const id = `${letter(si)}${VARIANT(vi)}${t}`;
        if (takes[id]?.sent === v.sent && existsSync(`${DIR}${id}.mp3`)) continue; // already made
        if (spent >= budget) {
          console.log(`budget atteint (${spent} crédits)`);
          return save(takes, spent);
        }
        const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=pcm_24000`, {
          method: 'POST',
          headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: v.sent, model_id: MODEL, language_code: 'fr' }),
        });
        if (!res.ok) throw new Error(`text-to-speech ${res.status} ${(await res.text()).slice(0, 200)}`);
        const cost = Number(res.headers.get('character-cost') ?? 0);
        spent += cost;
        const pcm = trim(Buffer.from(await res.arrayBuffer()));
        writeFileSync(`${DIR}${id}.mp3`, toMp3(polish(pcm).pcm));
        takes[id] = { text: s.text, label: v.label, sent: v.sent, dur: Math.round((pcm.length / 48000) * 100) / 100, cost };
        console.log(`  ${id}  « ${v.sent} »  (${cost} crédits)`);
      }
    }
  }
  save(takes, spent);
}

/** silence cut at both ends, as generate.mjs does */
function trim(pcm) {
  const t = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04';
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', '-af', `${t},areverse,${t},areverse`, '-ac', '1', '-ar', '24000', '-f', 's16le', 'pipe:1'], { input: pcm, maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
  return r.stdout;
}

function save(takes, spent) {
  writeFileSync(TAKES, JSON.stringify(takes, null, 1) + '\n');
  writeFileSync(`${DIR}index.html`, page(takes));
  console.log(`${DIR}index.html (${spent} crédits dans cette séance)`);
}

/** the listening page: per sentence, the clip in use, then each variant's takes; a choice per sentence */
function page(takes) {
  const clips = JSON.parse(readFileSync(`${ROOT}scripts/voice/clips.json`, 'utf8'));
  const sections = plan.sentences.map((s, si) => {
    const l = lineOf(s.text);
    const now = clips[l.key];
    const rows = [];
    if (now) rows.push(`<div class="r now"><button data-f="../../../public/voice/${esc(now.file)}">▶</button><span><b>En service</b><small>envoyé : ${esc(now.sent ?? '')}</small></span></div>`);
    s.variants.forEach((v, vi) => {
      const ids = Object.keys(takes).filter((id) => id.startsWith(`${letter(si)}${VARIANT(vi)}`) && takes[id].sent === v.sent).sort();
      rows.push(`<div class="v"><b>${VARIANT(vi)}. ${esc(v.label)}</b><small>envoyé : ${esc(v.sent)}</small>${ids
        .map((id) => `<label class="r"><button type="button" data-f="${id}.mp3">▶ ${id.slice(1)}</button><input type="radio" name="${letter(si)}" value="${id}"> je garde celle-ci</label>`)
        .join('')}</div>`);
    });
    return `<section><h2>${esc(s.text)}</h2>${s.note ? `<p>${esc(s.note)}</p>` : ''}${rows.join('\n')}
<label class="r"><input type="radio" name="${letter(si)}" value="" checked> ${now ? 'je garde celle en service' : 'aucune ne va'}</label></section>`;
  });
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${esc(plan.title ?? plan.name)}</title>
<style>
body{font-family:system-ui;max-width:760px;margin:auto;padding:12px 16px 160px}
section{border-top:2px solid #333;margin-top:18px}h2{font-size:1.4rem}
.v{margin:10px 0;padding:8px;background:#f6f6f6;border-radius:8px}.v small,.r small{display:block;color:#666;font-family:monospace}
.r{display:flex;align-items:center;gap:10px;min-height:48px}.r button{min-width:64px;min-height:44px;font-size:1.1rem}
.now{background:#eef6ff;padding:6px;border-radius:8px}input[type=radio]{width:22px;height:22px}
#out{position:fixed;left:0;right:0;bottom:0;background:#fffbe6;border-top:2px solid #333;padding:8px 16px}
#out code{font-size:1.1rem}
</style>
<h1>${esc(plan.title ?? plan.name)}</h1>
<p>${esc(plan.intro ?? 'Touche ▶ pour écouter chaque prise. Choisis celle que tu préfères pour chaque phrase, puis recopie la ligne du bas dans la conversation.')}</p>
${sections.join('\n')}
<div id="out">Mes choix : <code id="pick"></code></div>
<script>
const audio = new Audio();
document.querySelectorAll('button[data-f]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); audio.src = b.dataset.f; audio.play(); }));
const sync = () => { document.getElementById('pick').textContent = [...document.querySelectorAll('input[type=radio]:checked')].map((r) => r.value).filter(Boolean).join(' ') || '(rien de changé)'; };
document.querySelectorAll('input[type=radio]').forEach((r) => (r.onchange = sync));
sync();
</script>
`;
}

// ---------------------------------------------------------------- adopting a take
function adopt(ids) {
  if (!ids.length) throw new Error('--adopt : donner les prises choisies (ex. aB1 bA2)');
  const takes = JSON.parse(readFileSync(TAKES, 'utf8'));
  const META = `${ROOT}scripts/voice/clips.json`;
  const SAY_AS_FILE = `${ROOT}scripts/voice/say-as.json`;
  const OUT = `${ROOT}public/voice/`;
  const clips = JSON.parse(readFileSync(META, 'utf8'));
  const sayAs = JSON.parse(readFileSync(SAY_AS_FILE, 'utf8'));
  for (const id of ids) {
    const t = takes[id];
    if (!t || !existsSync(`${DIR}${id}.mp3`)) throw new Error(`prise inconnue : ${id}`);
    const l = lineOf(t.text);
    const mp3 = readFileSync(`${DIR}${id}.mp3`);
    const file = `${fnv(l.key)}-${createHash('sha1').update(mp3).digest('hex').slice(0, 6)}.mp3`;
    const old = clips[l.key]?.file;
    if (old && old !== file && existsSync(OUT + old)) unlinkSync(OUT + old);
    copyFileSync(`${DIR}${id}.mp3`, OUT + file);
    clips[l.key] = { file, text: l.text, sent: t.sent, dur: t.dur, cost: t.cost, sttCost: 0, score: 1, polished: true, picked: id };
    // what generate.mjs would send without a respelling (its prompt()): if it differs, say-as.json keeps the take's text
    let def = l.say ?? l.text;
    if (!/[.!?…:]$/.test(def)) def += '.';
    if (l.tag === 'praise' && !l.say) def = `[happily] ${def}`;
    if (t.sent === def) delete sayAs[l.key];
    else sayAs[l.key] = t.sent;
    console.log(`  « ${l.text} » ← ${id} (${t.sent})`);
  }
  // as generate.mjs saveAll(): only the sentences still listed, sorted
  const keys = new Set(lines.map((l) => l.key));
  for (const k of Object.keys(clips)) if (!keys.has(k)) delete clips[k];
  writeFileSync(META, JSON.stringify(clips, null, 1) + '\n');
  writeFileSync(SAY_AS_FILE, JSON.stringify(sayAs, null, 1) + '\n');
  const manifest = Object.fromEntries(Object.entries(clips).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, c]) => [k, c.file]));
  writeFileSync(`${ROOT}src/voice.json`, JSON.stringify(manifest) + '\n');
  const used = new Set(Object.values(manifest));
  for (const f of readdirSync(OUT)) if (f.endsWith('.mp3') && !used.has(f)) unlinkSync(OUT + f);
  console.log('src/voice.json et scripts/voice/clips.json à jour.');
}
