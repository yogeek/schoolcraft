// Activité « Écrire » : tracer une lettre ou un chiffre au doigt.
//
// Geste + son + vue (Bara, Gentaz et Colé) : Pixel montre le tracé en disant le nom de la lettre
// et un mot repère, puis l'enfant suit le chemin dans le bon sens, trait après trait. Le doigt
// fait avancer l'encre seulement le long du chemin, dans l'ordre ; s'il lève le doigt, il reprend
// là où il s'était arrêté. Une lettre réussie se construit en blocs.
//
// Le modèle s'efface au fil du jeu (estompage, guidance dégressive) : les deux premières questions
// montrent tout le chemin, les suivantes un pointillé plus léger ; dans les niveaux de cursive, la
// dernière lettre s'écrit de mémoire, juste après la démonstration de Pixel.
import { NUMBER_WORDS } from '../content/counting';
import { glyph, letterIntro, LETTER_SPEECH, wordDone, wordIntro, type Glyph, type WritingLevel } from '../content/writing';
import type { Game, Round } from '../game';
import { blockTexture } from '../pixel';
import { COMMON_BLOCKS, pickWeighted, state } from '../state';
import { blockImg, h, rand, reducedMotion } from '../ui';
import { formsGame } from './forms';

const NS = 'http://www.w3.org/2000/svg';
const STEP = 2; // distance between two checkpoints of a stroke, in box units (the box is 100 high)
const DEMO_SPEED = 75; // box units per second
const LOOK = 5; // the ink looks this many checkpoints ahead of where it is (10 units)
const LAG = 0.4; // per checkpoint: of two points as close to the finger, the ink takes the nearer one along the path
const DOT = 6; // a stroke shorter than this (the dot of i and j) is done by touching it

interface Pt {
  x: number;
  y: number;
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Where the ink goes when the finger is at p: the checkpoint of the stroke nearest to the finger,
 * a few checkpoints ahead at most, on the road (within adv). It never jumps over a checkpoint the
 * finger is not near (within skip): where a stroke turns back on itself (n, m, h, p, a, d…), the
 * finger must really go to the end before coming back. Taking the nearest point, and not the
 * farthest one in reach, keeps the ink under the finger: a finger that stops does not push the ink
 * forward, and the end of a stroke must be reached.
 */
export function follow(line: Pt[], at: number, p: Pt, adv: number, skip: number): number {
  let best = at;
  const d0 = dist(p, line[at]);
  let score = d0 <= adv ? d0 : Infinity;
  for (let i = at + 1; i <= Math.min(line.length - 1, at + LOOK); i++) {
    const d = dist(p, line[i]);
    if (d > skip) break;
    const s = d + LAG * (i - at);
    if (d <= adv && s < score) {
      best = i;
      score = s;
    }
  }
  return best;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/** a word in cursive (« lune »), not a single letter */
const isWord = (gl: Glyph) => gl.char.length > 1;

/** What the voice says to introduce a glyph (a letter: its name, then its sound), and after it is traced. */
export function speech(gl: Glyph): { intro: string; done: string } {
  if (gl.script === 'dig') {
    const w = NUMBER_WORDS[Number(gl.char)];
    return { intro: `Voici le chiffre : ${w}.`, done: `${w} !` };
  }
  if (isWord(gl)) return { intro: wordIntro(gl.char), done: wordDone(gl.char) };
  const s = LETTER_SPEECH[gl.char.toLowerCase()];
  return { intro: letterIntro(gl.char), done: `${s.name}, comme ${s.ex} !` };
}

/** How much of the model a question shows: the whole path, a lighter one, or none once Pixel showed it. */
export type Model = 'full' | 'light' | 'hide' | 'memory';
/** the model of the n-th question of a level (from 1): it fades as the game goes on */
export function modelFor(level: WritingLevel, n: number): Model {
  if (level.memory) return 'memory';
  if (n <= 2) return 'full';
  return n >= 5 && level.fade === 'hide' ? 'hide' : 'light';
}

/** the parents' inclusion setting: a wider road for fingers that need it (read defensively: the
 *  field may be missing from older saves) */
const wideTrace = () => (state.settings as { wideTrace?: boolean }).wideTrace === true;
/** how much farther the finger may go from the road, and from the green dot, with the wide setting */
export const WIDE = 1.6;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/**
 * Tolerances follow the finger, not the drawing: they are set in screen pixels, then turned into box
 * units for the board's current size (`scale`: pixels per unit), and kept within bounds of the letter
 * (the grey road is 13 units wide: a finger on the road moves the ink; a cursive letter is 30 units high).
 */
export function tolerances(scale: number, memory: boolean, wide: boolean) {
  const adv = clamp((memory ? 25 : 22) / scale, 7, memory ? 11 : 10); // the finger is "on" a checkpoint within this distance
  const k = wide ? WIDE : 1;
  return {
    adv,
    skip: adv * 1.3, // the ink may pass a checkpoint this far from the finger (a corner cut a little)
    off: clamp((memory ? 50 : 44) / scale, 14, 22) * k, // farther than this from the path: off the path
    start: clamp(40 / scale, 12, 20) * k, // where a stroke may be started or taken up again
  };
}

export function writingGame(level: WritingLevel): Game {
  if (level.kind === 'forms') return formsGame(level);
  const memory = !!level.memory;
  const tol = (scale: number) => tolerances(scale, memory, wideTrace());
  let prev: string | undefined;
  let saidRepeat = false;
  let count = 0; // questions of this level so far: the model fades as they go
  /** the question being shown */
  let cur: { demo(): Promise<void>; intro: string; model: Model; hide(on: boolean): void; started(): boolean; go(): void } | null = null;

  return {
    // « Superbe lettre ! » only after a letter (not a digit, nor a word)
    praise: level.chars[0].length > 1 || level.script === 'dig' ? ['Joli tracé !', 'Bravo, tu as bien suivi le chemin !', 'Bien écrit !', 'Bravo !'] : ['Joli tracé !', 'Bravo, tu as bien suivi le chemin !', 'Superbe lettre !', 'Bien écrit !', 'Bravo !'],

    setup(r: Round): string {
      const char = pickWeighted(level.chars, (c) => `write:${level.script}:${c}`, prev);
      prev = char;
      const gl = glyph(level.script, char);
      const words = speech(gl);
      const model = modelFor(level, ++count);
      const word = isWord(gl);
      // the bubble is never empty, from the level intro on (ask() says the same)
      r.bubble(memory ? 'Écris de mémoire !' : 'Regarde bien !');
      let demoing = false;
      // the board waits for the end of the instruction: a finger during the level intro would trace,
      // then the demo would wipe it
      let waiting = true;
      let offs = 0;
      let hinted = -Infinity; // last time the voice said where to start (it does not repeat itself)
      let stuck = 0; // since when the finger moves without the ink going forward

      // ---------- the board
      // a letter sits in the middle of a square box 100 wide; a word has a box as wide as itself
      const x0 = word ? 0 : (gl.w - 100) / 2;
      const boxW = word ? gl.w : 100;
      const view = svg('svg', { viewBox: `${x0} 0 ${boxW} 100`, class: 'trace-svg', 'aria-hidden': 'true' });
      const lines = gl.script === 'cur' ? [8, 42, 72, 96] : [12, 88];
      for (const y of lines) {
        view.append(svg('line', { x1: x0, x2: x0 + boxW, y1: y, y2: y, class: y === 72 ? 'trace-line base' : 'trace-line' }));
      }
      const roads = gl.strokes.map((d) => svg('path', { d, class: `trace-road${memory ? ' faint' : ''}` }));
      const dashes = gl.strokes.map((d) => svg('path', { d, class: 'trace-dash' }));
      const inks = gl.strokes.map((d) => svg('path', { d, class: 'trace-ink' }));
      const blocks = svg('g', { class: 'trace-blocks' });
      const marker = svg('g', { class: 'trace-start' });
      const startDot = svg('circle', { r: wideTrace() ? 8.5 : 6.5 });
      const arrow = svg('path', { d: 'M-3 -3.4 L3.6 0 L-3 3.4 Z', class: 'trace-arrow' });
      const number = svg('text', { class: 'trace-num', 'text-anchor': 'middle', dy: '-9' });
      marker.append(startDot, arrow, number);
      const pen = svg('circle', { r: 5, class: 'trace-pen', visibility: 'hidden' });
      view.append(...roads, ...(memory ? [] : dashes), ...inks, blocks, marker, pen);

      const board = h('div', { class: `trace-board waiting${model === 'light' ? ' model-light' : ''}`, role: 'img', 'aria-label': `Tracer : ${gl.char}` });
      board.append(view);
      r.stage.classList.add('trace-stage');
      r.stage.append(board);

      // beside the board: the same letter (or word) as printed in books, or the quantity of a digit
      if (gl.script === 'cur') {
        const len = `len${Math.min(gl.char.length, 4)}`;
        r.stage.append(h('div', { class: 'trace-side' }, h('div', { class: `choice static${word ? ' word' : ''}`, 'aria-hidden': 'true' }, blockImg('plaque'), h('span', { class: `glyph ${len}` }, gl.char))));
      } else if (gl.script === 'dig' && gl.char !== '0') {
        const frame = h('div', { class: 'mini-frame', 'aria-hidden': 'true' });
        for (let i = 0; i < Number(gl.char); i++) frame.append(blockImg('gold'));
        r.stage.append(h('div', { class: 'trace-side' }, frame));
      }

      // ---------- checkpoints along each stroke (measured once the board is in the page)
      const pts: Pt[][] = roads.map((p) => {
        const len = p.getTotalLength();
        const n = Math.max(1, Math.ceil(len / STEP));
        return Array.from({ length: n + 1 }, (_, i) => {
          const q = p.getPointAtLength((len * i) / n);
          return { x: q.x, y: q.y };
        });
      });
      const lens = roads.map((p) => p.getTotalLength());
      if (word) {
        // a word keeps only the height it uses (with its road around it, and the writing lines), so
        // that its letters are as big as the screen allows; the board takes the word's shape
        const ys = pts.flat().map((p) => p.y);
        const y0 = Math.floor(Math.min(Math.min(...ys) - 9, 34));
        const y1 = Math.ceil(Math.max(Math.max(...ys) + 9, 80));
        view.setAttribute('viewBox', `${x0} ${y0} ${boxW} ${y1 - y0}`);
        board.classList.add('wide');
        board.style.setProperty('--ratio', (boxW / (y1 - y0)).toFixed(3));
      }
      inks.forEach((ink, i) => {
        ink.style.strokeDasharray = `${lens[i] + 1}`;
        ink.style.strokeDashoffset = `${lens[i] + 1}`;
      });

      let stroke = 0;
      let at = 0; // checkpoint reached in the current stroke
      let pointer = -1;
      let last: Pt | null = null; // where the finger was at the previous event
      const showInk = (s: number, upTo: number) => {
        const done = (lens[s] * upTo) / (pts[s].length - 1);
        inks[s].style.strokeDashoffset = `${Math.max(0, lens[s] + 1 - done)}`;
      };
      const placeMarker = () => {
        if (stroke >= pts.length) {
          marker.setAttribute('visibility', 'hidden');
          return;
        }
        const p = pts[stroke][at];
        const q = pts[stroke][Math.min(at + 3, pts[stroke].length - 1)];
        const angle = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
        marker.setAttribute('visibility', 'visible');
        marker.setAttribute('transform', `translate(${p.x} ${p.y})`);
        arrow.setAttribute('transform', `rotate(${angle}) translate(11 0)`);
        number.textContent = gl.strokes.length > 1 && at === 0 ? String(stroke + 1) : '';
        roads.forEach((road, i) => road.classList.toggle('now', i === stroke));
      };
      const reset = () => {
        stroke = 0;
        at = 0;
        inks.forEach((_, i) => showInk(i, 0));
        placeMarker();
      };
      reset();

      const toBox = (e: PointerEvent): Pt => {
        const m = view.getScreenCTM();
        if (!m) return { x: -999, y: -999 };
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
        return { x: p.x, y: p.y };
      };
      /** screen pixels per box unit, right now */
      const scale = () => view.getScreenCTM()?.a || 3;
      const movePen = (p: Pt | null) => {
        if (!p) return pen.setAttribute('visibility', 'hidden');
        pen.setAttribute('visibility', 'visible');
        pen.setAttribute('cx', String(p.x));
        pen.setAttribute('cy', String(p.y));
      };
      const nudge = () => {
        if (reducedMotion()) return;
        marker.classList.remove('nudge');
        void board.offsetWidth;
        marker.classList.add('nudge');
      };

      // ---------- Pixel shows how to write it
      async function demo(): Promise<void> {
        demoing = true;
        board.classList.add('demo');
        inks.forEach((_, i) => showInk(i, 0));
        for (let s = 0; s < pts.length; s++) {
          const total = pts[s].length - 1;
          const ms = (lens[s] / DEMO_SPEED) * 1000;
          const t0 = performance.now();
          await new Promise<void>((resolve) => {
            const frame = (now: number) => {
              if (!r.stage.isConnected) return resolve();
              const k = Math.min(1, (now - t0) / ms);
              const i = Math.round(k * total);
              showInk(s, i);
              movePen(pts[s][i]);
              if (k < 1) requestAnimationFrame(frame);
              else resolve();
            };
            requestAnimationFrame(frame);
          });
          if (!(await r.wait(250))) break;
        }
        movePen(null);
        board.classList.remove('demo');
        demoing = false;
        if (await r.wait(350)) reset();
      }

      async function finish(): Promise<void> {
        movePen(null);
        marker.setAttribute('visibility', 'hidden');
        await r.win(board, async () => {
          buildInBlocks();
          r.bubble(gl.char);
          await r.say(words.done);
          if (!saidRepeat && gl.script !== 'dig') {
            saidRepeat = true;
            await r.say('Dis-le avec moi !');
          }
          await r.wait(400);
        });
      }

      /** the traced glyph turns into a little wall of blocks */
      function buildInBlocks(): void {
        const cell = 6;
        const seen = new Set<string>();
        const order: Pt[] = [];
        for (const s of pts)
          for (const p of s) {
            const k = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)}`;
            if (seen.has(k)) continue;
            seen.add(k);
            order.push({ x: Math.floor(p.x / cell) * cell, y: Math.floor(p.y / cell) * cell });
          }
        const tex = blockTexture(rand(COMMON_BLOCKS));
        order.forEach((p, i) => {
          const img = svg('image', { href: tex, x: p.x, y: p.y, width: cell, height: cell, class: 'trace-block' });
          img.style.animationDelay = `${i * 12}ms`;
          blocks.append(img);
        });
        board.classList.add('built');
      }

      // ---------- the child traces
      /** the finger starts (or goes on with) the stroke from p */
      const begin = (e: PointerEvent, p: Pt) => {
        stuck = 0;
        slid = -1;
        pointer = e.pointerId;
        last = p;
        try {
          view.setPointerCapture(e.pointerId); // keep the finger even when it slips off the board
        } catch {
          /* not an active pointer (synthetic event) */
        }
        movePen(p);
        e.preventDefault();
        if (lens[stroke] < DOT) endStroke(); // the dot of i and j
      };
      /** a finger put down away from the dot: it is taken if it slides onto the dot */
      let slid = -1;
      view.addEventListener('pointerdown', (e) => {
        if (!r.open() || demoing || waiting || stroke >= pts.length) return;
        const p = toBox(e);
        const near = tol(scale()).start;
        if (dist(p, pts[stroke][at]) <= near) return begin(e, p);
        // back at the start of the stroke after a slip: the stroke starts again (a child does that)
        // (not late in a closed stroke, o or 0, whose start is near its end: that would lose the stroke)
        if (at > 0 && at < pts[stroke].length * 0.6 && dist(p, pts[stroke][0]) <= near) {
          at = 0;
          showInk(stroke, 0);
          placeMarker();
          return begin(e, p);
        }
        slid = e.pointerId;
        nudge();
        r.bubble(at === 0 && stroke === 0 ? 'Commence au point vert !' : 'Continue au point vert !');
        // a child who cannot read does not know the green dot matters: say it (not at every touch)
        if (performance.now() - hinted > 4000) {
          hinted = performance.now();
          void r.say(at === 0 && stroke === 0 ? 'Pose ton doigt sur le point vert.' : 'Continue au point vert, et suis le chemin.');
        }
      });
      view.addEventListener('pointermove', (e) => {
        if (e.pointerId !== slid || pointer !== -1 || !r.open() || demoing || waiting || stroke >= pts.length) return;
        const p = toBox(e);
        if (dist(p, pts[stroke][at]) <= tol(scale()).start) begin(e, p);
      });

      const endStroke = () => {
        showInk(stroke, pts[stroke].length - 1);
        pointer = -1;
        stroke++;
        at = 0;
        movePen(null);
        if (stroke >= pts.length) void finish();
        else {
          placeMarker();
          r.bubble('Encore un trait !');
        }
      };

      view.addEventListener('pointermove', (e) => {
        if (e.pointerId !== pointer || stroke >= pts.length) return;
        if (!r.open()) {
          pointer = -1;
          return;
        }
        const p = toBox(e);
        movePen(p);
        const { adv, skip, off: OFF } = tol(scale());
        const line = pts[stroke];
        // move forward along the path with the finger, in steps of one unit between two events (a quick
        // finger does not jump; a slow one is not needed to be quick)
        const from = last ?? p;
        last = p;
        const steps = Math.max(1, Math.ceil(dist(from, p)));
        let best = at;
        for (let k = 1; k <= steps && best < line.length - 2; k++) {
          const q = { x: from.x + ((p.x - from.x) * k) / steps, y: from.y + ((p.y - from.y) * k) / steps };
          best = follow(line, best, q, adv, skip);
        }
        // the finger moves but the ink waits (a little beside the path): show where the ink is
        if (best > at) stuck = 0;
        else if (!stuck) stuck = performance.now();
        else if (performance.now() - stuck > 700) {
          stuck = performance.now();
          nudge();
          r.bubble('Suis le chemin !');
        }
        at = best;
        showInk(stroke, at);
        // still near the path around where the ink is?
        let near = Infinity;
        for (let i = Math.max(0, at - 4); i < Math.min(line.length, at + 10); i++) near = Math.min(near, dist(p, line[i]));
        if (at >= line.length - 2) {
          endStroke(); // this stroke is done
          return;
        }
        placeMarker();
        if (near > OFF) {
          pointer = -1;
          movePen(null);
          offs++;
          if (offs >= 2) r.miss(null); // the first slip is free: small fingers are not pencils
          nudge();
          // every third slip, Pixel shows again, and says so (in memory mode, or once the model has
          // faded, the path comes back for this question)
          if (offs % 3 === 0) {
            roads.forEach((road) => road.classList.remove('faint'));
            board.classList.remove('model-light', 'model-hide');
            cur = cur && { ...cur, model: 'full' };
            const s = stroke;
            const a = at;
            void (async () => {
              r.hold(true);
              r.bubble('Regarde bien !');
              await r.say('Regarde bien comment on l’écrit.');
              await demo();
              r.hold(false);
              stroke = s;
              at = a;
              for (let i = 0; i < stroke; i++) showInk(i, pts[i].length - 1);
              showInk(stroke, at);
              placeMarker();
              if (!r.open()) return;
              r.bubble('À toi !');
              await r.say('Continue au point vert, et suis le chemin.');
            })();
            return;
          }
          r.bubble('Reste sur le chemin !');
          void r.say(offs === 1 ? 'Oups ! Reste sur le chemin.' : 'Reste sur le chemin, et continue au point vert.');
        }
      });

      const lift = (e: PointerEvent) => {
        if (e.pointerId === slid) slid = -1;
        if (e.pointerId !== pointer) return;
        pointer = -1;
        movePen(null);
      };
      view.addEventListener('pointerup', lift);
      view.addEventListener('pointercancel', lift);

      const go = () => {
        waiting = false;
        board.classList.remove('waiting');
      };
      /** the last question of a cursive level: the path hides once Pixel has shown it */
      const hide = (on: boolean) => board.classList.toggle('model-hide', on);
      cur = { demo, intro: words.intro, model, hide, started: () => stroke > 0 || at > 0, go };
      return `write:${level.script}:${char}`;
    },

    async ask(r: Round): Promise<void> {
      const t = cur;
      if (!t) return;
      r.bubble(memory ? 'Écris de mémoire !' : 'Regarde bien !');
      r.hold(true);
      await r.say(t.intro);
      if (!memory) {
        await r.say('Regarde bien comment on l’écrit.');
        await t.demo();
      }
      r.hold(false);
      if (!r.open()) return;
      t.go();
      if (t.model === 'hide') {
        t.hide(true);
        r.bubble('De mémoire !');
        await r.say('Le chemin se cache ! À toi, de mémoire. Pose ton doigt sur le point vert.');
        return;
      }
      r.bubble('À toi !');
      await r.say(memory ? 'Écris-la de mémoire. Pose ton doigt sur le point vert.' : 'À toi ! Pose ton doigt sur le point vert, et suis le chemin.');
    },

    async repeat(r: Round): Promise<void> {
      const t = cur;
      if (!t) return;
      if (t.started()) {
        await r.say('Continue au point vert, et suis le chemin.');
        return;
      }
      r.hold(true);
      await r.say(t.intro);
      t.hide(false);
      await t.demo();
      if (t.model === 'hide') t.hide(true);
      r.hold(false);
      t.go();
      if (r.open()) await r.say('À toi !');
    },
  };
}
