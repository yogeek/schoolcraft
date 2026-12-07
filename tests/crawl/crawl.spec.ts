import { test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { childSave, missing, open } from '../e2e/helpers';

// A robot that plays every level and every friend's game to the end, like a child who does not know
// the answers: it taps an answer it has not tried yet in this question, the one that shines as soon as
// the help shows it (`.hint`), and traces the letters along their grey road. It does not fail: it
// writes what looks wrong to reports/crawl/<level>.json (npm run crawl merges them into reports/jeu.html):
// a game it could not finish, a screen where nothing happens any more, errors, sentences without a
// clip, broken pictures (an emoji this computer cannot draw), an answer off the screen, a page that
// scrolls, the same help sentence said again and again.

const LEVELS = { sounds: 46, write: 15, count: 33 } as const;
const GAMES = ['kaze', 'flammeche', 'corail', 'bulle', 'tao', 'pousse', 'luna', 'orageon', 'robo', 'glacon', 'brume', 'astro'];
const ONLY = process.env.CRAWL_ONLY ? new RegExp(process.env.CRAWL_ONLY) : null;
/** how long the robot may play one level */
const PLAY_MS = 150_000;
/** nothing new on the screen or in the voice for this long: the screen is stuck */
const STUCK_MS = 20_000;
const OUT = new URL('../../reports/crawl/', import.meta.url);

type Finding = { kind: string; text: string };
type Report = { id: string; title: string; hash: string; finished: boolean; ms: number; taps: number; questions: number; done: number; findings: Finding[] };

/** What the robot sees: where to tap, and the signs of trouble. Runs in the page. */
function look() {
  const app = document.querySelector('#app')!;
  const vw = innerWidth;
  const vh = innerHeight;
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };
  const center = (el: Element) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, off: r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1 };
  };
  // a name for a target that stays the same while the question is on screen
  const name = (el: Element) => {
    const all = [...app.querySelectorAll(el.tagName)];
    return `${el.tagName}.${[...el.classList].filter((c) => !['hint', 'glow', 'out', 'done', 'tried', 'hit', 'miss'].includes(c)).join('.')}#${all.indexOf(el)}:${el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 12)}`;
  };
  const end = document.querySelector('.stars.big, .medals.big');
  const scope = [...document.querySelectorAll('main.screen .stage, main.screen .choices, main.screen .imagier')];
  const inScope = (el: Element) => scope.some((s) => s === el || s.contains(el));
  const targets = [...app.querySelectorAll('button, .px.zone, [role="button"]')]
    .filter((el) => inScope(el) && visible(el) && !(el as HTMLButtonElement).disabled && !el.closest('.topbar') && !el.classList.contains('out') && getComputedStyle(el).pointerEvents !== 'none')
    .map((el) => ({ name: name(el), button: true, hint: el.classList.contains('hint') || !!el.querySelector('.hint'), ...center(el) }));
  // a target that shines, even when it is not a button (a square of the ten-frame, a place in the cave)
  const shining = [...app.querySelectorAll('.stage .hint, .choices .hint')].filter(visible).map((el) => ({ name: name(el), button: false, hint: true, ...center(el) }));
  const roads = [...document.querySelectorAll('.trace-svg .trace-road')].length;
  // a tower to cut with a slide of the finger (Compter): the seams between its blocks, from the bottom
  const cutZone = document.querySelector('.nt-cut');
  const cutBlocks = cutZone ? [...cutZone.querySelectorAll('.ntower:not(.nt-top) .nt-block')].map((b) => b.getBoundingClientRect()).sort((a, b) => b.top - a.top) : [];
  const zr = cutZone?.getBoundingClientRect();
  const cut = zr
    ? {
        left: zr.left + 4,
        right: zr.right - 4,
        seams: cutBlocks.slice(0, -1).map((b, i) => (b.top + cutBlocks[i + 1].bottom) / 2),
        glowing: cutZone!.querySelectorAll('.nt-block.glow').length,
      }
    : null;
  const progress = document.querySelector('.progress');
  // pictures: broken images, and emoji this computer draws as a missing glyph
  const broken = [...app.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('data-pic') ?? i.getAttribute('src') ?? '?');
  const c = document.createElement('canvas');
  c.width = c.height = 40;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const ink = (t: string) => {
    g.clearRect(0, 0, 40, 40);
    g.font = '32px sans-serif';
    g.textBaseline = 'top';
    g.fillText(t, 0, 0);
    const d = g.getImageData(0, 0, 40, 40).data;
    let n = 0;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { n++; sum = (sum * 31 + d[i] + 7 * d[i + 1] + 13 * d[i + 2] + d[i + 3]) | 0; }
    return n ? `${n}:${sum}` : '';
  };
  const tofu = ink('\u{1FAFF}');
  const emoji = new Set((app.textContent ?? '').match(/\p{Extended_Pictographic}(\u{FE0F}|\u{200D}\p{Extended_Pictographic}\u{FE0F}?|\p{Emoji_Modifier})*/gu) ?? []);
  const undrawn = [...emoji].filter((e) => { const s = ink(e); return s === '' || s === tofu; });
  const se = document.scrollingElement!;
  return {
    end: !!end,
    stars: end?.querySelectorAll('.on, .won').length ?? 0,
    targets: [...targets, ...shining.filter((s) => !targets.some((t) => Math.abs(t.x - s.x) < 2 && Math.abs(t.y - s.y) < 2))],
    roads,
    cut,
    done: progress ? progress.querySelectorAll('.done').length : 0,
    questions: progress ? progress.children.length : 0,
    broken,
    undrawn,
    scroll: se.scrollHeight > vh + 1 || se.scrollWidth > vw + 1 ? `${se.scrollWidth}×${se.scrollHeight}` : '',
    html: app.innerHTML.length,
  };
}

/** Trace every stroke of the glyph on the board, along its grey road. */
async function trace(page: Page) {
  const strokes = await page.evaluate(() => {
    const view = document.querySelector('.trace-svg') as SVGSVGElement | null;
    if (!view) return [];
    const m = view.getScreenCTM()!;
    return [...view.querySelectorAll<SVGPathElement>('.trace-road')].map((p) => {
      const len = p.getTotalLength();
      const n = Math.ceil(len);
      return Array.from({ length: n + 1 }, (_, i) => {
        const q = p.getPointAtLength((len * i) / n);
        const s = new DOMPoint(q.x, q.y).matrixTransform(m);
        return { x: s.x, y: s.y };
      });
    });
  });
  for (const s of strokes) {
    await page.mouse.move(s[0].x, s[0].y);
    await page.mouse.down();
    for (const p of s.slice(1)) await page.mouse.move(p.x, p.y);
    await page.mouse.up();
    await page.waitForTimeout(250);
  }
}

async function play(page: Page, id: string, title: string, hash: string) {
  const errors = await open(page, hash, childSave());
  const report: Report = { id, title, hash, finished: false, ms: 0, taps: 0, questions: 0, done: 0, findings: [] };
  const add = (kind: string, text: string) => {
    if (!report.findings.some((f) => f.kind === kind && f.text === text)) report.findings.push({ kind, text });
  };
  const start = Date.now();
  let lastChange = Date.now();
  let lastSig = '';
  let lastDone = -1;
  let tried = new Set<string>();
  let hintTaps = new Map<string, number>();
  let saidBefore = 0;
  let traced = 0;
  while (Date.now() - start < PLAY_MS) {
    const v = await page.evaluate(look);
    const said: string[] = await page.evaluate(() => (window as unknown as { __said: string[] }).__said.slice());
    for (const b of v.broken) add('image', `image cassée : ${b}`);
    for (const e of v.undrawn) add('image', `emoji non dessiné sur cet ordinateur : ${e}`);
    if (v.scroll) add('mise en page', `la page déborde de la fenêtre (${v.scroll})`);
    for (const t of v.targets) if (t.off) add('mise en page', `réponse hors de l'écran : ${t.name}`);
    report.questions = v.questions || report.questions;
    report.done = Math.max(report.done, v.done);
    if (v.end) {
      report.finished = true;
      add('info', `fini avec ${v.stars} ${hash.includes('game:') ? 'médaille(s)' : 'étoile(s)'}`);
      break;
    }
    if (v.done !== lastDone) {
      lastDone = v.done;
      tried = new Set();
      hintTaps = new Map();
      traced = 0;
    }
    const sig = `${v.done}|${said.length}|${v.html}|${v.targets.length}`;
    if (sig !== lastSig) {
      lastSig = sig;
      lastChange = Date.now();
    } else if (Date.now() - lastChange > STUCK_MS) {
      add('bloqué', `plus rien ne change depuis ${STUCK_MS / 1000} s (question ${v.done + 1}, ${v.targets.length} réponse(s) à l'écran) ; dernière phrase : « ${said.at(-1) ?? ''} »`);
      break;
    }
    // the same help said three times in a row in this question: the child hears the same failure again
    // (not praise, the answer that shines, or numbers counted one by one)
    const recent = said.slice(saidBefore);
    for (let i = 2; i < recent.length; i++) if (recent[i] === recent[i - 1] && recent[i] === recent[i - 2] && !/^(Oui|Bravo|Super|Regarde celui qui brille)|^[a-zàâçéèêîôûœ-]+[.!]?$/.test(recent[i])) add('aide', `la même phrase dite 3 fois de suite : « ${recent[i]} »`);
    saidBefore = Math.max(saidBefore, said.length - 2);
    if (v.roads && traced < 2 && !v.targets.some((t) => t.hint)) {
      traced++;
      report.taps++;
      await trace(page);
      await page.waitForTimeout(700);
      continue;
    }
    if (v.cut && v.cut.seams.length) {
      // after two mistakes the blocks to keep glow: cut just above them; otherwise a seam not tried yet
      const untried = v.cut.seams.map((_, i) => i).filter((i) => !tried.has(`cut${i}`));
      const i = v.cut.glowing > 0 ? v.cut.glowing - 1 : (untried[0] ?? Math.floor(Math.random() * v.cut.seams.length));
      tried.add(`cut${i}`);
      report.taps++;
      const y = v.cut.seams[i];
      await page.mouse.move(v.cut.left, y);
      await page.mouse.down();
      for (let k = 1; k <= 12; k++) await page.mouse.move(v.cut.left + ((v.cut.right - v.cut.left) * k) / 12, y);
      await page.mouse.up();
      await page.waitForTimeout(900);
      continue;
    }
    // what shines first (each thing at most twice: a candle lit twice goes out, the cave does nothing),
    // then an answer not tried yet in this question, then any answer
    const pick =
      v.targets.find((t) => t.hint && (hintTaps.get(t.name) ?? 0) < 2) ??
      v.targets.find((t) => t.button && !tried.has(t.name)) ??
      (v.targets.some((t) => t.button) ? v.targets.filter((t) => t.button)[Math.floor(Math.random() * v.targets.filter((t) => t.button).length)] : undefined);
    if (pick && !pick.off) {
      tried.add(pick.name);
      if (pick.hint) hintTaps.set(pick.name, (hintTaps.get(pick.name) ?? 0) + 1);
      report.taps++;
      await page.mouse.click(pick.x, pick.y);
      await page.waitForTimeout(450);
    } else {
      if (v.roads) traced = 0; // the board waits: trace again
      await page.waitForTimeout(400);
    }
  }
  report.ms = Date.now() - start;
  if (!report.finished && !report.findings.some((f) => f.kind === 'bloqué')) add('pas fini', `le robot n'a pas fini en ${Math.round(PLAY_MS / 1000)} s (${report.done} question(s) sur ${report.questions}, ${report.taps} touches)`);
  for (const e of errors) add('erreur', e.slice(0, 300));
  for (const s of await missing(page)) add('voix', `phrase sans clip enregistré : « ${s} »`);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(new URL(`${id}.json`, OUT), JSON.stringify(report, null, 1));
}

const NAMES = { sounds: 'Lire', write: 'Écrire', count: 'Compter' } as const;
for (const [activity, n] of Object.entries(LEVELS) as [keyof typeof LEVELS, number][]) {
  for (let level = 1; level <= n; level++) {
    const id = `${activity}-${String(level).padStart(2, '0')}`;
    if (ONLY && !ONLY.test(id)) continue;
    test(id, async ({ page }) => play(page, id, `${NAMES[activity]}, niveau ${level}`, `#play=${activity}:${level}`));
  }
}
for (const g of GAMES) {
  for (const tier of [0, 1, 2]) {
    const id = `game-${g}-${tier}`;
    if (ONLY && !ONLY.test(id)) continue;
    test(id, async ({ page }) => play(page, id, `Jeu de ${g}, palier ${tier + 1}`, `#play=game:${g}:${tier}`));
  }
}
