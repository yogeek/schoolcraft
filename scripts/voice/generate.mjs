// Records Pixel's voice: every sentence of scripts/voice/lines.json is generated once with ElevenLabs,
// trimmed and encoded (ffmpeg), checked by speech-to-text, and written to public/voice/. The list of
// recorded sentences goes to src/voice.json, which the app reads (src/audio.ts).
//
//   ELEVENLABS_API_KEY=… node scripts/voice/generate.mjs [--limit N] [--max-credits N] [--budget N]
//     [--redo key…] [--redo-match <regex>] [--redo-file <file: one sentence per line>] [--redo-nasals] [--redo-pauses]
//     [--redo-stale] [--redo-unit <piece…>] [--only] [--dry-run]
//
// Clips already recorded are kept (scripts/voice/clips.json), so the script can be stopped and run
// again. Only the fixed text of the game is sent, never anything about the child.
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { polish, toMp3 } from './polish.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)); // a Windows path too (pathname gives /D:/…)
const VOICE = 'FvmvwvObRqIHojkEGh5N'; // « Adina », from the ElevenLabs voice library (needs a paid plan)
const MODEL = 'eleven_v4';
const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) throw new Error('ELEVENLABS_API_KEY is missing');

const args = process.argv.slice(2);
const opt = (name, def) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : def);
const LIMIT = opt('--limit', Infinity);
const MAX_CREDITS = opt('--max-credits', 26000);
const REDO = new Set(args.includes('--redo') ? args.slice(args.indexOf('--redo') + 1).filter((a) => !a.startsWith('--')) : []);
/** --redo-match <regex>: record again every sentence whose text matches */
const REDO_MATCH = args.includes('--redo-match') ? new RegExp(args[args.indexOf('--redo-match') + 1]) : null;
/** --budget N: at most N credits in this run */
const BUDGET = opt('--budget', Infinity);

const OUT = `${ROOT}public/voice/`;
const META = `${ROOT}scripts/voice/clips.json`;
mkdirSync(OUT, { recursive: true });
const lines = JSON.parse(readFileSync(`${ROOT}scripts/voice/lines.json`, 'utf8'));
// how to say a few sentences the voice gets wrong (« oi… seau » read « why so »): key → text sent
// (or key → { say, marks }: the characters where each syllable starts, « Écoute : eau. marre. »)
const SAY_AS = {};
const SAY_MARKS = {};
for (const [k, v] of Object.entries(JSON.parse(readFileSync(`${ROOT}scripts/voice/say-as.json`, 'utf8')))) {
  SAY_AS[k] = typeof v === 'string' ? v : v.say;
  if (v.marks) SAY_MARKS[k] = v.marks;
}
// --redo-file <file>: record again the sentences listed (one per line, as the app says them)
if (args.includes('--redo-file')) {
  const { voiceKey } = await import('../../src/voiceKey.ts');
  for (const t of readFileSync(args[args.indexOf('--redo-file') + 1], 'utf8').split('\n')) if (t.trim()) REDO.add(voiceKey(t.trim()));
}
const clips = existsSync(META) ? JSON.parse(readFileSync(META, 'utf8')) : {};
const spentBefore = Object.values(clips).reduce((a, c) => a + (c.cost ?? 0) + (c.sttCost ?? 0), 0);
let spent = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fnv = (s) => {
  let h = 0x811c9dc5;
  for (const ch of new TextEncoder().encode(s)) h = Math.imul(h ^ ch, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
};

/**
 * Syllables said one by one (« pu… ma… puma ! », « Écoute : pu… ma. »): with « … » the voice drawls
 * and sounds languid, so they are sent with dots (« pu. ma. Puma ! »), chosen by ear. A syllable said
 * alone can be read as an English word (« to » → « tou »): SYLLABLE_AS respells it.
 */
const SYLLABLE_AS = { to: 'tôt' };
const say = (syl) => SYLLABLE_AS[syl] ?? syl;
function syllablesPrompt(t) {
  // syllables are lowercase (not « Cinq… et deux… sept ! » of the ten-frame)
  let m = t.match(/^((?:[a-zàâçéèêîôûœ][^…]*… )+)([^…]+) !$/);
  if (m) {
    const syl = m[1].split('… ').filter(Boolean);
    return `${syl.map(say).join('. ')}. ${m[2][0].toUpperCase()}${m[2].slice(1)} !`;
  }
  m = t.match(/^Écoute : ((?:[^…]+… )+[^…]+)\.$/);
  if (m) return `Écoute : ${m[1].split('… ').map(say).join('. ')}.`;
  return t;
}

/**
 * What is sent to the voice: a respelling (say-as.json), or the IPA given by lines.ts (`say`), or the
 * text; joy for praise (unless the respelling has its own tag); a final dot on a lone word helps short clips.
 */
function prompt(line, plainText = false) {
  if (line.units) return assembledSent(line);
  let t = SAY_AS[line.key] ?? (plainText ? null : line.say) ?? syllablesPrompt(line.text);
  if (!/[.!?…:]$/.test(t)) t += '.';
  // (a respelling that starts with its own tone tag keeps it: variants.mjs --adopt writes the take's text)
  if (line.tag === 'praise' && !line.say && !t.startsWith('[')) t = `[happily] ${t}`;
  return t;
}
// speech-to-text writes a noise between brackets (« [raclement de gorge] », « [tousse] »), but also a sound
// it could not spell (« [sss] », « [k] », « [sɔ] »): that is no noise
const isNoise = (stt) => [...stt.matchAll(/\[([^\]]*)\]/g)].some(([, x]) => x.length >= 4 && !/^(.)\1*$/.test(x));
/** the voice sometimes reads the IPA slashes aloud (« slash mo slash ») */
const saidSlash = (stt) => /slash|barre|\//i.test(stt);

/**
 * The nasal vowels of a text, in order: 'an' (/ɑ̃/: an, en, am, em), 'in' (/ɛ̃/: in, ain, ein, un, im…)
 * and 'on' (/ɔ̃/: on, om). IPA between slashes is read as IPA, the rest by its spelling. The voice
 * says /ɛ̃/ and /ɑ̃/ alike more often than the other sounds (« sa… pin » heard « serpent », « prin »
 * heard « prend »), and speech-to-text tells them apart: a clip whose transcript does not have the
 * same nasals as the text sent is recorded again.
 */
const NASAL_IPA = { 'ɛ̃': 'in', 'œ̃': 'in', 'ɑ̃': 'an', 'ɔ̃': 'on' };
const NASAL_SPELLING = /(aim|ain|ein|eim|aon|in|im|yn|ym|un|um|an|am|en|em|on|om)(?![aeiouyéèêëàâîïôûnmh])/g;
function spelledNasals(text) {
  const out = [];
  for (let w of text.toLowerCase().match(/[a-zàâäçéèêëîïôöûùüœ’']+/g) ?? []) {
    w = w.split(/[’']/).pop();
    for (const m of w.matchAll(NASAL_SPELLING)) {
      const g = m[1];
      // « bien », « chien » : /jɛ̃/
      if ((g === 'en' || g === 'em') && m.index > 0 && 'iyé'.includes(w[m.index - 1]) && m.index + 2 >= w.length - 1) out.push('in');
      else if (g[0] === 'o') out.push('on');
      else if ((g[0] === 'a' || g[0] === 'e') && !/^(ain|aim|ein|eim)$/.test(g)) out.push('an');
      else out.push('in');
    }
  }
  return out;
}
function nasals(text) {
  const out = [];
  text
    .replace(/\[[a-z]+\]/g, '')
    .split(/\/([^/]*)\//)
    .forEach((part, i) => out.push(...(i % 2 ? (part.match(/[ɛɑɔœ]\u0303/g) ?? []).map((n) => NASAL_IPA[n]) : spelledNasals(part))));
  return out;
}
const hasIpaNasal = (sent) => (sent.match(/\/[^/]*\//g) ?? []).some((x) => /[ɛɑɔœ]\u0303/.test(x));
const sameNasals = (sent, stt) => nasals(sent).join() === nasals(stt).join();

async function api(path, init, tries = 5) {
  for (let i = 0; ; i++) {
    const res = await fetch(`https://api.elevenlabs.io${path}`, { ...init, headers: { 'xi-api-key': KEY, ...init.headers } });
    if (res.ok) return res;
    const body = await res.text();
    if (i < tries && (res.status === 429 || res.status >= 500)) {
      await sleep(1500 * 2 ** i);
      continue;
    }
    throw new Error(`${path} ${res.status} ${body.slice(0, 200)}`);
  }
}

/** PCM 24 kHz → trimmed, polished mono MP3 (silence cut at both ends, a few ms kept; `start: false` keeps the start) */
function encode(pcm, start = true) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04';
  const af = start ? `${trim},areverse,${trim},areverse` : `areverse,${trim},areverse`;
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', '-af', af, '-ac', '1', '-ar', '24000', '-f', 's16le', 'pipe:1'], { input: pcm, maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
  // a click left at the end cut, a level far from the others brought back, a 15 ms fade (polish.mjs)
  return toMp3(polish(r.stdout).pcm);
}

/** the silence before the voice starts, in seconds (same threshold as ffmpeg's -48 dB, 40 ms kept) */
function leadingSilence(pcm) {
  for (let i = 0; i + 1 < pcm.length; i += 2) if (Math.abs(pcm.readInt16LE(i)) > 130) return Math.max(0, i / 48000 - 0.04);
  return 0;
}

/**
 * Syllables said one by one need a pause between them (« cha… meau », not « chameau »): the voice
 * sometimes runs them together, dots or IPA alike. The longest quiet run (under -35 dB of the clip's
 * loudest 10 ms) between each syllable mark and the next, in ms. `marks` are the syllables, then the
 * word (« … ça fait : chameau ! »), or the syllables only (« Écoute : cha… meau. »).
 */
const PAUSE_MS = 200;
const sylMarks = (text, marks) => (/^Écoute : /.test(text) ? marks : marks.slice(0, -1));
function loudness(pcm) {
  const n = Math.floor(pcm.length / 480);
  const rms = new Float64Array(n);
  for (let f = 0; f < n; f++) {
    let s = 0;
    for (let i = 0; i < 240; i++) {
      const v = pcm.readInt16LE((f * 240 + i) * 2);
      s += v * v;
    }
    rms[f] = Math.sqrt(s / 240);
  }
  return rms;
}
function syllableGaps(pcm, marks, text) {
  const syl = sylMarks(text, marks);
  const rms = loudness(pcm);
  const quiet = Math.max(...rms) * 0.0178;
  const gaps = [];
  for (let k = 0; k + 1 < syl.length; k++) {
    let best = 0;
    let run = 0;
    for (let f = Math.round(syl[k] * 100); f < Math.min(rms.length, Math.round(syl[k + 1] * 100) + 5); f++) {
      run = rms[f] < quiet ? run + 1 : 0;
      best = Math.max(best, run);
    }
    gaps.push(best * 10);
  }
  return gaps;
}

/**
 * The last resort when every try ran the syllables together: silence put in at the quietest point
 * between them (short fades, no click), and the marks after it moved on. Returns { pcm, marks }.
 */
function withPauses(pcm, marks, text) {
  const syl = sylMarks(text, marks);
  const gaps = syllableGaps(pcm, marks, text);
  const rms = loudness(pcm);
  let out = pcm;
  const moved = [...marks];
  // from the last pair to the first, so the earlier positions stay right
  for (let k = gaps.length - 1; k >= 0; k--) {
    if (gaps[k] >= PAUSE_MS + 50) continue;
    const from = Math.round(syl[k] * 100) + 12;
    const to = Math.min(rms.length - 1, Math.round(syl[k + 1] * 100) + 3);
    let at = from;
    for (let f = from; f <= to; f++) if (rms[f] < rms[at]) at = f;
    const cut = at * 480 + 240; // the middle of the quietest 10 ms, in bytes
    const add = Math.round(((PAUSE_MS + 80 - gaps[k]) / 1000) * 24000) * 2;
    const before = Buffer.from(out.subarray(0, cut));
    const after = Buffer.from(out.subarray(cut));
    const fade = 240; // 10 ms
    for (let i = 0; i < fade && i < before.length / 2; i++) {
      const j = before.length / 2 - 1 - i;
      before.writeInt16LE(Math.round(before.readInt16LE(j * 2) * (i / fade)), j * 2);
    }
    for (let i = 0; i < fade && i < after.length / 2; i++) after.writeInt16LE(Math.round(after.readInt16LE(i * 2) * (i / fade)), i * 2);
    out = Buffer.concat([before, Buffer.alloc(add), after]);
    const t = cut / 48000;
    for (let m = 0; m < moved.length; m++) if (moved[m] > t) moved[m] = Math.round((moved[m] + add / 48000) * 100) / 100;
  }
  return { pcm: out, marks: moved };
}

/**
 * Where the screen lights each syllable, then the word, in the text sent (« sa. pin. Ça fait : sapin ! »):
 * the character positions, or null for a sentence without syllables.
 */
function markChars(line, sent) {
  const m = line.text.match(/^((?:[a-zàâçéèêîôûœ][^…]*… )+)([^…]+) !$/);
  if (!m) return null;
  const syl = m[1].split('… ').filter(Boolean);
  const out = [];
  let at = 0;
  for (const s of syl) {
    const i = sent.indexOf(say(s), at);
    if (i < 0) return null;
    out.push(i);
    at = i + say(s).length;
  }
  const word = m[2].split(': ').pop();
  const w = sent.toLowerCase().lastIndexOf(word.toLowerCase());
  if (w < at) return null;
  out.push(w);
  return out;
}

// speech-to-text writes numbers as digits: compare them as words, up to a hundred (« Niveau 32. », « cinquante-trois »)
const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
const word = (n) => {
  if (n < 20) return UNITS[n];
  if (n === 100) return 'cent';
  if (n >= 80) return n === 80 ? 'quatre-vingts' : `quatre-vingt-${UNITS[n - 80]}`;
  const t = n < 70 ? Math.floor(n / 10) : 6;
  const u = n - t * 10;
  return u === 0 ? TENS[t] : u === 1 || u === 11 ? `${TENS[t]} et ${UNITS[u]}` : `${TENS[t]}-${UNITS[u]}`;
};
const W = Array.from({ length: 101 }, (_, n) => word(n));
const plain = (s) =>
  s
    .replace(/\b(\d+)\b/g, (d) => W[Number(d)] ?? d)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, '');
function similarity(a, b) {
  a = plain(a);
  b = plain(b);
  if (!a.length || !b.length) return 0;
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return 1 - d[b.length] / Math.max(a.length, b.length);
}

async function transcribe(mp3) {
  const form = new FormData();
  form.append('model_id', 'scribe_v2');
  form.append('language_code', 'fr');
  // noises are written between brackets (« [raclement de gorge] », « [tousse] »): a clip with one is recorded again
  form.append('tag_audio_events', 'true');
  form.append('file', new Blob([mp3], { type: 'audio/mpeg' }), 'clip.mp3');
  const res = await api('/v1/speech-to-text', { method: 'POST', body: form });
  return { text: (await res.json()).text ?? '', cost: Number(res.headers.get('character-cost') ?? 0) };
}

/** the text the voice says, as written in the app (numbers, « … » and tags are not spoken) */
const expected = (line) => (SAY_AS[line.key] ?? line.text).replace(/…/g, ' ');

async function record(line) {
  let sent = prompt(line);
  let best = null;
  let cost = 0;
  let sttCost = 0;
  let chars = SAY_MARKS[line.key] ?? (line.marks && sent === line.say ? line.marks : markChars(line, sent));
  const tries = hasIpaNasal(sent) ? 5 : 4;
  for (let attempt = 0; attempt < tries; attempt++) {
    // three tries with the IPA, then once with the plain text if the voice kept saying the slashes
    // (a nasal sound in IPA: five tries, all with the IPA, as the plain text says it worse)
    if (attempt === 3 && !hasIpaNasal(sent)) {
      // (only for the slashes: syllables run together get their pauses put in below, with the IPA marks)
      if (!sent.includes('/') || best.score >= 0.8 || !saidSlash(best.stt ?? '')) break;
      sent = prompt(line, true);
      chars = markChars(line, sent);
    }
    const ipa = sent.includes('/');
    // syllable sentences: with the timing of every character, to light the syllables on screen
    const res = await api(`/v1/text-to-speech/${VOICE}${chars ? '/with-timestamps' : ''}?output_format=pcm_24000`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: sent, model_id: MODEL, language_code: 'fr' }),
    });
    const c = Number(res.headers.get('character-cost') ?? 0);
    cost += c;
    spent += c;
    let pcm;
    let marks;
    if (chars) {
      const j = await res.json();
      pcm = Buffer.from(j.audio_base64, 'base64');
      const lead = leadingSilence(pcm);
      pcm = pcm.subarray(Math.round(lead * 24000) * 2);
      const starts = j.alignment?.character_start_times_seconds ?? [];
      marks = chars.map((i) => Math.max(0, Math.round(((starts[i] ?? 0) - lead) * 100) / 100));
      // timings that go back or past the end are useless: the app then spreads the syllables itself
      if (marks.some((m, k) => (k && m <= marks[k - 1]) || m > pcm.length / 48000)) marks = undefined;
    } else pcm = Buffer.from(await res.arrayBuffer());
    const gaps = marks ? syllableGaps(pcm, marks, line.text) : [];
    // a margin: the MP3 loses a little of the quiet (--redo-pauses measures the MP3)
    const runTogether = gaps.some((g) => g < PAUSE_MS + 50);
    const mp3 = encode(pcm, !chars);
    const dur = pcm.length / 48000;
    // short clips (a syllable, a word) cannot be checked reliably by speech-to-text
    // (IPA: always checked, for the slashes, and for the nasals heard: an, in, on)
    let check = null;
    if (ipa || plain(line.text).length >= 10) {
      check = await transcribe(mp3);
      sttCost += check.cost;
      spent += check.cost;
    }
    let score = !check ? 1 : ipa ? (saidSlash(check.text) ? 0 : 1) : similarity(expected(line), check.text);
    // a nasal heard as another one (/ɛ̃/ for /ɑ̃/): another try with the IPA, never the plain text
    const nasalMiss = !!check && ipa && hasIpaNasal(sent) && !sameNasals(sent, check.text);
    if (nasalMiss) score = Math.min(score, 0.6);
    // a throat cleared, a cough or a breath before the sounds ([clearly] did it 5 times in 6)
    if (check && isNoise(check.text)) score = Math.min(score, 0.6);
    if (dur > 1.2 + Math.max(line.text.length, sent.length - 10) * 0.12) score = Math.min(score, 0.5); // a voice that rambles or loops
    // syllables run together (« chameau » for « cha… meau »): another try
    if (runTogether) {
      score = Math.min(score, 0.7);
      console.log(`    « ${sent} » : pas de pause entre les syllabes (${gaps.join(', ')} ms)`);
    }
    if (check) console.log(`    « ${sent} » → « ${check.text} » (${Math.round(score * 100) / 100})`);
    const minGap = gaps.length ? Math.min(...gaps) : Infinity;
    if (!best || score > best.score || (score === best.score && minGap > best.minGap)) best = { mp3, dur, stt: check?.text, score, marks, sent, pcm, minGap, runTogether };
    if (best.score >= 0.8) break;
  }
  // every try ran the syllables together: put the pauses in
  if (best.runTogether && best.marks) {
    const fixed = withPauses(best.pcm, best.marks, line.text);
    best.mp3 = encode(fixed.pcm, false);
    best.marks = fixed.marks;
    best.dur = fixed.pcm.length / 48000;
    best.score = Math.max(best.score, 0.8);
    console.log(`    « ${line.text} » : pauses ajoutées (${syllableGaps(fixed.pcm, fixed.marks, line.text).join(', ')} ms)`);
  }
  best.cost = cost;
  best.sttCost = sttCost;
  const file = `${fnv(line.key)}-${createHash('sha1').update(best.mp3).digest('hex').slice(0, 6)}.mp3`;
  const old = clips[line.key]?.file;
  if (old && old !== file && existsSync(OUT + old)) unlinkSync(OUT + old);
  writeFileSync(OUT + file, best.mp3);
  clips[line.key] = { file, text: line.text, sent: best.sent, dur: Math.round(best.dur * 100) / 100, cost: best.cost, sttCost: best.sttCost, stt: best.stt, score: Math.round(best.score * 100) / 100, ...(best.marks ? { marks: best.marks } : {}), polished: true };
  return clips[line.key];
}

// ---------------------------------------------------------------- sounds assembled from pieces
// The sounds of a blend (« fe… ou… fou ! ») and of a word said sound by sound (« Écoute : me… u…
// re. ») are not recorded in one go: the voice doubled the first sound (« f… f… ou… fou »), hesitated
// (« d… de… a… da ») or changed a vowel (« mu » said « meu »). Each piece (a sound, a vowel, a
// syllable, « Écoute : ») is recorded once, inside « Le son : … . » (alone, a piece was read as
// English or as a letter name), cut out at its timing, and the clips are put together from the pieces
// with the same pause between them; the owner preferred these by ear on 2026-12-08 (reports/assemble).
// lines.ts gives such a line its `units` (and `head`); scripts/voice/units.json lists the pieces
// (scripts/voice/units/). say-as.json can respell a piece: "unit:/my/": "mu" (or "[calmly] rrr" for
// another tone); --redo-unit <piece…> records pieces again (« --redo-unit /ʁ/ »), and every clip made
// with them is put together again, which costs nothing.
const UNITS_DIR = `${ROOT}scripts/voice/units/`;
const UNITS_META = `${ROOT}scripts/voice/units.json`;
mkdirSync(UNITS_DIR, { recursive: true });
const units = existsSync(UNITS_META) ? JSON.parse(readFileSync(UNITS_META, 'utf8')) : {};
const REDO_UNITS = new Set(args.includes('--redo-unit') ? args.slice(args.indexOf('--redo-unit') + 1).filter((a) => !a.startsWith('--')) : []);
const RATE = 24000;
const GAP_S = 0.4; // between two pieces
const HEAD_GAP_S = 0.25; // after « Écoute : »
const unitsOf = (line) => [...(line.head ? [`head:${line.head}`] : []), ...line.units];
/** what is sent for a piece, and where the piece starts in it (the « a » of « Écoute : a. » for a head) */
function unitCarrier(u) {
  if (u.startsWith('head:')) {
    const text = `[articulating] ${u.slice(5)} a.`;
    return { text, at: text.length - 2 };
  }
  const m = (SAY_AS[`unit:${u}`] ?? u).match(/^(\[[a-z]+\] )?(.*)$/);
  const text = `${m[1] ?? '[articulating] '}Le son : ${m[2]}.`;
  return { text, at: text.length - 1 - m[2].length };
}
const pcmOf = (buf) => new Int16Array(Uint8Array.from(buf).buffer);
const db = (s, a, b) => {
  let e = 0;
  for (let i = a; i < b; i++) e += s[i] * s[i];
  return 10 * Math.log10(e / Math.max(1, b - a) / 1073741824 + 1e-12);
};
const WIN = 240; // 10 ms
/** the timed start of a piece comes late: it starts after the quiet that follows « Le son : » (0.5 s back at most) */
function cutStart(s, at) {
  const t = Math.round(at * RATE) + 1200;
  let quiet = 0;
  for (let b = t; b > t - 12000 && b - WIN > 0; b -= WIN) {
    if (db(s, b - WIN, b) < -42) {
      if (++quiet >= 4) return b + (quiet - 1) * WIN;
    } else quiet = 0;
  }
  return Math.max(0, Math.round((at - 0.08) * RATE));
}
/** from the first loud 10 ms to the first quiet 120 ms after it (a take sometimes says more after a pause), at a common peak */
function cleanPiece(s, head = false) {
  let a = 0;
  while (a + WIN < s.length && db(s, a, a + WIN) < -45) a += WIN;
  let b = a;
  if (head) {
    b = s.length;
    while (b - WIN > a && db(s, b - WIN, b) < -45) b -= WIN;
  } else {
    let quiet = 0;
    for (; b + WIN <= s.length; b += WIN) {
      if (db(s, b, b + WIN) < -45) {
        if (++quiet >= 12) {
          b -= (quiet - 1) * WIN;
          break;
        }
      } else quiet = 0;
    }
  }
  const out = s.slice(Math.max(0, a - WIN), Math.min(s.length, b + 2 * WIN));
  let peak = 1;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const k = Math.min(4, (0.7 * 32767) / peak);
  return Int16Array.from(out, (v) => Math.round(v * k));
}
const ffmpeg = (a, input) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...a], { input, maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
  return r.stdout;
};
const pieceMp3 = (s) => ffmpeg(['-f', 's16le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '96k', '-f', 'mp3', 'pipe:1'], Buffer.from(s.buffer, s.byteOffset, s.byteLength));
const unitPcm = (u) => pcmOf(ffmpeg(['-i', UNITS_DIR + units[u].file, '-f', 's16le', '-ar', String(RATE), '-ac', '1', 'pipe:1']));
const unitReady = (u) => !!units[u] && existsSync(UNITS_DIR + units[u].file);

async function recordUnit(u) {
  const { text, at } = unitCarrier(u);
  let best = null;
  let cost = 0;
  let sttCost = 0;
  for (let attempt = 0; attempt < 3 && !(best?.score >= 0.8); attempt++) {
    const res = await api(`/v1/text-to-speech/${VOICE}/with-timestamps?output_format=pcm_24000`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: MODEL, language_code: 'fr' }),
    });
    const c = Number(res.headers.get('character-cost') ?? 0);
    cost += c;
    spent += c;
    const j = await res.json();
    const s = pcmOf(Buffer.from(j.audio_base64, 'base64'));
    const start = cutStart(s, j.alignment?.character_start_times_seconds?.[at] ?? 0);
    const piece = u.startsWith('head:') ? cleanPiece(s.subarray(0, start), true) : cleanPiece(s.subarray(start));
    // the whole take is checked: a piece this short is rarely transcribed right
    const check = await transcribe(toMp3(Buffer.from(s.buffer)));
    sttCost += check.cost;
    spent += check.cost;
    let score = saidSlash(check.text) ? 0 : 1;
    if (isNoise(check.text)) score = Math.min(score, 0.6); // a noise
    if (hasIpaNasal(text) && !sameNasals(text, check.text)) score = Math.min(score, 0.6);
    console.log(`    pièce « ${text} » → « ${check.text} » (${score})`);
    if (!best || score > best.score) best = { piece, score, stt: check.text };
  }
  const mp3 = pieceMp3(best.piece);
  const file = `${fnv(u)}-${createHash('sha1').update(mp3).digest('hex').slice(0, 6)}.mp3`;
  const old = units[u]?.file;
  if (old && old !== file && existsSync(UNITS_DIR + old)) unlinkSync(UNITS_DIR + old);
  writeFileSync(UNITS_DIR + file, mp3);
  units[u] = { file, sent: text, stt: best.stt, score: best.score, cost, sttCost };
  writeFileSync(UNITS_META, JSON.stringify(units, null, 1) + '\n');
}

/** what an assembled clip is made of: a piece recorded again makes the clip stale (--redo-stale is not needed) */
const assembledSent = (line) => `assemblé : ${unitsOf(line).map((u) => `${u}@${units[u]?.file.slice(9, 15) ?? '?'}`).join(' ')}`;

function assemble(line) {
  const parts = [];
  const marks = [];
  let len = 0;
  const push = (s) => {
    parts.push(s);
    len += s.length;
  };
  if (line.head) {
    push(unitPcm(`head:${line.head}`));
    push(new Int16Array(Math.round(HEAD_GAP_S * RATE)));
  }
  line.units.forEach((u, k) => {
    if (k) push(new Int16Array(Math.round(GAP_S * RATE)));
    marks.push(Math.round((len / RATE) * 100) / 100);
    push(unitPcm(u));
  });
  const all = new Int16Array(len);
  let o = 0;
  for (const p of parts) {
    all.set(p, o);
    o += p.length;
  }
  // the level brought in the others' range, a fade at the end (polish.mjs; the start never moves)
  const mp3 = toMp3(polish(Buffer.from(all.buffer)).pcm);
  const file = `${fnv(line.key)}-${createHash('sha1').update(mp3).digest('hex').slice(0, 6)}.mp3`;
  const old = clips[line.key]?.file;
  if (old && old !== file && existsSync(OUT + old)) unlinkSync(OUT + old);
  writeFileSync(OUT + file, mp3);
  clips[line.key] = { file, text: line.text, sent: assembledSent(line), dur: Math.round((len / RATE) * 100) / 100, cost: 0, sttCost: 0, score: 1, marks, polished: true };
  return clips[line.key];
}

// the pieces missing (or asked again), before the clips that need them
{
  const need = [...new Set(lines.filter((l) => l.units).flatMap(unitsOf))].filter((u) => !unitReady(u) || REDO_UNITS.has(u));
  if (need.length) console.log(`${need.length} pièces à enregistrer : ${need.join('  ')}`);
  if (!args.includes('--dry-run'))
    for (const u of need) {
      if (spentBefore + spent > MAX_CREDITS || spent > BUDGET) break;
      await recordUnit(u);
    }
}

function saveAll() {
  const listed = new Set(lines.map((l) => l.key));
  for (const k of Object.keys(clips)) if (!listed.has(k)) delete clips[k];
  writeFileSync(META, JSON.stringify(clips, null, 1) + '\n');
  // the app's list: only sentences still in lines.json, sorted for stable diffs
  const keys = new Set(lines.map((l) => l.key));
  const manifest = Object.fromEntries(Object.entries(clips).filter(([k]) => keys.has(k)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, c]) => [k, c.file]));
  writeFileSync(`${ROOT}src/voice.json`, JSON.stringify(manifest) + '\n');
  // when each syllable starts in a clip (games/reading.ts lights them up)
  const marks = Object.fromEntries(Object.entries(clips).filter(([k, c]) => keys.has(k) && c.marks).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, c]) => [c.file, c.marks]));
  writeFileSync(`${ROOT}src/voiceMarks.json`, JSON.stringify(marks) + '\n');
  // files of sentences that are gone
  const used = new Set(Object.values(manifest));
  for (const f of readdirSync(OUT)) if (f.endsWith('.mp3') && !used.has(f)) unlinkSync(OUT + f);
}

/**
 * --redo-nasals: the sentences that say a nasal sound or syllable alone (« le son : /ɑ̃/ », « /sa/. /pɛ̃/. »)
 * and whose clip is doubtful: a sound of the « Sons » levels still recorded from its spelling (« an »
 * was heard « un » or « Anne », « hein » as an interjection), or a transcript with other nasals
 * than the text sent (« pin » heard « pan »).
 */
function nasalToRedo(l) {
  if (!l.say) return false;
  const alone = (l.say.match(/\/[^/]*\//g) ?? []).filter((x) => /[ɛɑɔœ]\u0303/.test(x) && (x.match(/[aeiouyɛɑɔœøəɥ]/g) ?? []).length <= 1);
  if (!alone.length) return false;
  const c = clips[l.key];
  if (!c) return true;
  const sound = /le son : \/|^\[calmly\] \/w?[ɛɑɔœ]\u0303\/, comme/.test(prompt(l));
  if (sound && c.sent !== prompt(l) && alone.some((x) => /^\/w?[ɛɑɔœ]\u0303\/$/.test(x))) return true;
  return c.stt != null && !sameNasals(c.sent, c.stt);
}
const REDO_NASALS = args.includes('--redo-nasals');

/** --redo-pauses: the syllable clips whose syllables run together (no pause of PAUSE_MS between two of them) */
const REDO_PAUSES = args.includes('--redo-pauses');
function decode(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', OUT + file, '-ac', '1', '-ar', '24000', '-f', 's16le', 'pipe:1'], { maxBuffer: 64 << 20 });
  return r.status === 0 ? r.stdout : null;
}
function pauseToRedo(l) {
  const c = clips[l.key];
  if (!c?.marks || c.marks.length < 2 || !existsSync(OUT + c.file)) return false;
  const pcm = decode(c.file);
  return !!pcm && syllableGaps(pcm, c.marks, l.text).some((g) => g < PAUSE_MS);
}

// --redo-stale: record again the clips sent differently from what would be sent now (a sentence that
// lines.ts or say-as.json moved to IPA or respelled after its clip was made: « vo ! » still said from
// its spelling, with an English accent); the plain-text fallback of an IPA sentence is not stale
const REDO_STALE = args.includes('--redo-stale');
function staleToRedo(l) {
  const c = clips[l.key];
  if (!c?.sent || c.sent === prompt(l)) return false;
  // the plain text after three IPA tries cost at least three IPA clips
  return c.sent !== prompt(l, true) || (c.cost ?? 0) < 3 * Math.ceil(prompt(l).length * 0.3);
}

// --only: just the sentences asked for (--redo…), not the missing ones
const ONLY = args.includes('--only');
const todo = lines.filter((l) => REDO.has(l.key) || REDO_MATCH?.test(l.text) || (REDO_NASALS && nasalToRedo(l)) || (REDO_PAUSES && pauseToRedo(l)) || (REDO_STALE && staleToRedo(l)) || (l.units && clips[l.key]?.sent !== prompt(l)) || (!ONLY && (!clips[l.key] || !existsSync(OUT + clips[l.key].file)))).slice(0, LIMIT);
console.log(`${todo.length} phrases à enregistrer (déjà : ${Object.keys(clips).length}, crédits déjà dépensés : ${spentBefore})`);
if (args.includes('--dry-run')) {
  for (const l of todo) console.log(`  ${l.text}  →  ${prompt(l)}${l.marks ? `  [${l.marks}]` : ''}`);
  console.log(`${todo.reduce((n, l) => n + (l.units ? 0 : prompt(l).length), 0)} caractères (les phrases assemblées ne coûtent rien)`);
  process.exit(0);
}
let done = 0;
let stop = false;
const worker = async () => {
  while (!stop && todo.length) {
    if (spentBefore + spent > MAX_CREDITS || spent > BUDGET) {
      stop = true;
      console.log(`limite de crédits atteinte (${MAX_CREDITS})`);
      break;
    }
    const line = todo.shift();
    try {
      const c = line.units ? assemble(line) : await record(line);
      done++;
      if (c.score < 0.8) console.log(`  à vérifier (${c.score}) : « ${line.text} » → « ${c.stt} »`);
      if (done % 25 === 0) {
        saveAll();
        console.log(`${done} faites, ${spent} crédits dans cette session`);
      }
    } catch (e) {
      console.log(`ÉCHEC « ${line.text} » : ${e.message}`);
      if (/40[123]/.test(e.message)) stop = true;
    }
  }
};
await Promise.all([worker(), worker(), worker()]);
saveAll();
console.log(`terminé : ${done} phrases, ${spent} crédits dans cette session, ${spentBefore + spent} au total`);
