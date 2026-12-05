// The finish of a clip, after it is trimmed: a click or a breath left in its last few ms is cut, a
// clip much louder or quieter than the others is brought back to the usual level, and the end fades
// out over 15 ms. Shared by generate.mjs (new clips) and run on its own over the clips already made:
//
//   node scripts/voice/polish.mjs [--dry-run]
//
// The start of a clip is never moved, so the syllable marks (src/voiceMarks.json) stay right.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RATE = 24000;
const FRAME = 120; // 5 ms
/** the usual level of the clips is -22 LUFS (median); praise and found sounds are a little louder on
 * purpose. Only the far ones are moved, just inside the usual range (-26 to -18), so each keeps its tone. */
const TOO_QUIET = -26;
const TOO_LOUD = -18;
const PEAK = 0.89; // -1 dBFS
const FADE_MS = 15;

const frames = (pcm, size = FRAME) => {
  const n = Math.floor(pcm.length / 2 / size);
  const db = new Float64Array(n);
  for (let f = 0; f < n; f++) {
    let s = 0;
    for (let i = 0; i < size; i++) {
      const v = pcm.readInt16LE((f * size + i) * 2) / 32768;
      s += v * v;
    }
    db[f] = 10 * Math.log10(s / size + 1e-12);
  }
  return db;
};

/**
 * A noise in the last 30 ms after the voice has died out (a click, a breath: the trim keeps anything
 * over -48 dB): the samples to keep, or null. In 10 ms frames, against the clip's loudest one: the
 * voice is under -40 dB 50 to 150 ms before the end, and the last 30 ms come back over -30 dB, 15 dB
 * above it. The clip is cut where it was quiet, just before the noise.
 */
export function tailNoise(pcm) {
  const db = frames(pcm, 240);
  const n = db.length;
  if (n < 20) return null;
  const top = Math.max(...db);
  const rel = [...db].map((x) => x - top);
  const end = Math.max(...rel.slice(n - 3));
  const before = rel.slice(n - 15, n - 5).sort((x, y) => x - y);
  const quiet = (before[4] + before[5]) / 2;
  if (!(end > -30 && quiet < -40 && end - quiet > 15)) return null;
  let cut = n - 3;
  while (cut > n - 15 && rel[cut - 1] > quiet + 6) cut--;
  return cut * 240;
}

/** integrated loudness (LUFS) and sample peak; null loudness for a clip too short to measure (< 0.4 s) */
export function measure(pcm) {
  let peak = 0;
  for (let i = 0; i + 1 < pcm.length; i += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)) / 32768);
  if (pcm.length / 2 / RATE < 0.4) return { lufs: null, peak };
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 's16le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0', '-af', 'ebur128', '-f', 'null', '-'], { input: pcm, maxBuffer: 64 << 20 });
  const m = /Integrated loudness:\s*I:\s*(-?[\d.]+) LUFS/.exec(String(r.stderr));
  const lufs = m ? Number(m[1]) : null;
  return { lufs: lufs !== null && lufs > -60 ? lufs : null, peak };
}

/** the finished PCM, and what was done to it */
export function polish(pcm) {
  const done = [];
  let out = Buffer.from(pcm);
  const keep = tailNoise(out);
  if (keep !== null) {
    out = out.subarray(0, keep * 2);
    done.push('clic');
  }
  const { lufs, peak } = measure(out);
  let gain = 1;
  if (lufs !== null && (lufs < TOO_QUIET || lufs > TOO_LOUD)) {
    const target = lufs < TOO_QUIET ? TOO_QUIET + 1 : TOO_LOUD - 1;
    gain = Math.min(10 ** ((target - lufs) / 20), PEAK / Math.max(peak, 1e-6));
    if (Math.abs(20 * Math.log10(gain)) >= 1) done.push(`${lufs.toFixed(1)} LUFS → ${(lufs + 20 * Math.log10(gain)).toFixed(1)}`);
    else gain = 1;
  }
  const fade = Math.min(Math.round((RATE * FADE_MS) / 1000), out.length / 2);
  const n = out.length / 2;
  const res = Buffer.alloc(out.length);
  for (let i = 0; i < n; i++) {
    const k = i >= n - fade ? (n - i) / fade : 1;
    res.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(out.readInt16LE(i * 2) * gain * k))), i * 2);
  }
  return { pcm: res, done };
}

export function toMp3(pcm) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '40k', '-f', 'mp3', 'pipe:1'], { input: pcm, maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
  return r.stdout;
}

export function fromMp3(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', file, '-f', 's16le', '-ar', String(RATE), '-ac', '1', 'pipe:1'], { maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
  return r.stdout;
}

// ---------------------------------------------------------------- the clips already made
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const ROOT = fileURLToPath(new URL('../../', import.meta.url));
  const OUT = `${ROOT}public/voice/`;
  const META = `${ROOT}scripts/voice/clips.json`;
  const dry = process.argv.includes('--dry-run');
  const clips = JSON.parse(readFileSync(META, 'utf8'));
  const voice = JSON.parse(readFileSync(`${ROOT}src/voice.json`, 'utf8'));
  const counts = { clic: 0, volume: 0 };
  // a clip is polished once (its record says so): running the script again changes nothing
  for (const [key, c] of Object.entries(clips)) {
    if (c.polished || !voice[key]) continue;
    const pcm = fromMp3(OUT + c.file);
    const { pcm: fixed, done } = polish(pcm);
    if (!done.length) continue;
    if (done.includes('clic')) counts.clic++;
    if (done.some((d) => d.includes('LUFS'))) counts.volume++;
    console.log(`${c.text}  : ${done.join(', ')}`);
    if (dry) continue;
    const mp3 = toMp3(fixed);
    const file = `${c.file.split('-')[0]}-${createHash('sha1').update(mp3).digest('hex').slice(0, 6)}.mp3`;
    writeFileSync(OUT + file, mp3);
    if (file !== c.file && existsSync(OUT + c.file)) unlinkSync(OUT + c.file);
    voice[key] = file;
    clips[key] = { ...c, file, dur: Math.round((fixed.length / 2 / RATE) * 100) / 100, polished: done };
  }
  if (!dry) {
    writeFileSync(META, JSON.stringify(clips, null, 1) + '\n');
    writeFileSync(`${ROOT}src/voice.json`, JSON.stringify(Object.fromEntries(Object.entries(voice).sort(([a], [b]) => (a < b ? -1 : 1)))) + '\n');
    // as generate.mjs writes it: by sentence, the marks under the clip's file
    const byKey = Object.entries(clips).filter(([k, c]) => voice[k] && c.marks).sort(([a], [b]) => (a < b ? -1 : 1));
    writeFileSync(`${ROOT}src/voiceMarks.json`, JSON.stringify(Object.fromEntries(byKey.map(([, c]) => [c.file, c.marks]))) + '\n');
  }
  console.log(`${counts.clic} clics coupés, ${counts.volume} volumes corrigés${dry ? ' (essai à blanc)' : ''}`);
}
