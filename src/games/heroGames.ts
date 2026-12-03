// Les petits jeux des amis (src/heroGames.ts dit lesquels sont ouverts). Chacun a 3 paliers :
// le palier joué est le nombre de médailles déjà gagnées (0, 1 ou 2, puis on rejoue le dernier).
//   Kaze      : attrape la lettre que Pixel dit (reconnaître les lettres)
//   Flammèche : allume autant de bougies que le nombre (construire une collection)
//   Corail    : va au trésor avec les flèches (se repérer, gauche / droite, puis coder un chemin)
// Les neuf autres sont dans heroGames2.ts.
import { sfx } from '../audio';
import { NUMBER_WORDS as W } from '../content/counting';
import { GAME_INTROS, HEROES } from '../content/heroes';
import { LETTER_SPEECH } from '../content/writing';
import type { Game, Round } from '../game';
import type { GameHero } from '../heroGames';
import { heroSVG } from '../heroArt';
import { chestSVG, obstacleSVG, type Obstacle } from '../pixel';
import { pickWeighted } from '../state';
import { h, rand, reducedMotion, shuffle } from '../ui';
import { astroGame, brumeGame, bulleGame, glaconGame, lunaGame, orageonGame, pousseGame, roboGame, taoGame } from './heroGames2';
import { plaque } from './reading';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export interface HeroGameSpec {
  game: Game;
  /** spoken when the game starts */
  intro: string;
  /** the screen's colours and layout (`act-…` class of the activity screen) */
  activity: 'sounds' | 'count';
}

export function heroGame(id: GameHero, tier: number): HeroGameSpec {
  const intro = GAME_INTROS[id][tier];
  switch (id) {
    case 'kaze':
      return { game: kazeGame(tier), intro, activity: 'sounds' };
    case 'flammeche':
      return { game: flammecheGame(tier), intro, activity: 'count' };
    case 'corail':
      return { game: corailGame(tier), intro, activity: 'count' };
    case 'bulle':
      return { game: bulleGame(tier), intro, activity: 'sounds' };
    case 'tao':
      return { game: taoGame(tier), intro, activity: 'sounds' };
    case 'pousse':
      return { game: pousseGame(tier), intro, activity: 'count' };
    case 'luna':
      return { game: lunaGame(tier), intro, activity: 'sounds' };
    case 'orageon':
      return { game: orageonGame(tier), intro, activity: 'count' };
    case 'robo':
      return { game: roboGame(tier), intro, activity: 'count' };
    case 'glacon':
      return { game: glaconGame(tier), intro, activity: 'count' };
    case 'brume':
      return { game: brumeGame(tier), intro, activity: 'count' };
    case 'astro':
      return { game: astroGame(tier), intro, activity: 'count' };
  }
}

/** the right answer shines (the last help, as in the levels) */
async function shine(r: Round, el: Element | null | undefined): Promise<void> {
  if (!el || !r.open()) return;
  el.classList.add('hint');
  await r.say('Regarde celui qui brille !');
}

// ---------------------------------------------------------------- Kaze : les lettres
/** Letters children mix up, offered together at the last tier */
const LOOK_ALIKE: Record<string, string> = { b: 'dpq', d: 'bqp', p: 'qbd', q: 'pdb', m: 'nu', n: 'mu', u: 'nv', v: 'uy', f: 't', t: 'fl', l: 'ti', i: 'jl', j: 'i', a: 'o', o: 'ae', e: 'ac', c: 'eo', h: 'n', r: 'n', s: 'z', z: 's', g: 'q', y: 'v', x: 'k', k: 'x' };
/** a four-pointed throwing star, pixel style, with a hole in the middle for the letter */
const STAR =
  '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path d="M7 0h2v4h1v1h1v1h4v2h-4v1h-1v1h-1v4h-2v-4h-1v-1h-1v-1h-4v-2h4v-1h1v-1h1z" fill="#8a93a3" stroke="#2b2b2b" stroke-width=".5"/><path d="M8 1v4M8 11v4M1 8h4M11 8h4" stroke="#5b6270" stroke-width="1"/></svg>';

/** said « la lettre : … » (LETTER_SPEECH: the letter itself, « euh », « hache », « i grec »…) */
export const letterName = (l: string) => LETTER_SPEECH[l].name;
/** the letters of the game (w is rare in French words: left out) */
export const KAZE_LETTERS = Object.keys(LETTER_SPEECH).filter((l) => l !== 'w');

function kazeGame(tier: number): Game {
  const count = [3, 4, 5][tier];
  let target = '';
  let prev: string | undefined;
  let buttons: HTMLButtonElement[] = [];
  const shown = (l: string) => (tier === 0 ? l.toUpperCase() : l);
  return {
    rounds: 5,
    setup(r) {
      target = pickWeighted(KAZE_LETTERS, (l) => `jeu:kaze:${l}`, prev);
      prev = target;
      const options = new Set([target]);
      if (tier === 2) for (const l of shuffle([...(LOOK_ALIKE[target] ?? '')])) if (options.size < count && KAZE_LETTERS.includes(l)) options.add(l);
      while (options.size < count) options.add(rand(KAZE_LETTERS));
      r.choices.classList.add('kaze', `kz-n-${count}`, `kz-t-${tier}`);
      r.choices.style.setProperty('--n', String(count));
      buttons = shuffle([...options]).map((l) => {
        // a throwing star that spins, the letter upright in its middle. The stars drift around all
        // together (the same path, in step): they never come over one another, so a tap meant for
        // one star never lands on its neighbour
        const b = h('button', { class: `choice shuriken tier-${tier}`, 'aria-label': `la lettre ${letterName(l)}` }, h('span', { class: 'star', html: STAR }), h('span', { class: 'glyph' }, shown(l)));
        b.onclick = () => void pick(r, l, b);
        return b;
      });
      r.choices.append(...buttons);
      r.stage.append(h('div', { class: 'thrower', html: heroSVG(HEROES.find((x) => x.id === 'kaze')!, 'all', 120, 'idle') }));
      // the first tier shows the letter to find: matching its shape is the first step
      r.bubble(tier === 0 ? shown(target) : '?');
      return `jeu:kaze:${target}`;
    },
    ask: (r) => r.say(`Attrape la lettre : ${letterName(target)} !`),
  };
  async function pick(r: Round, l: string, b: HTMLButtonElement): Promise<void> {
    if (!r.open()) return;
    if (l === target) return r.win(b);
    r.miss(b);
    if (r.misses === 1) await r.say(`Ça, c'est la lettre : ${letterName(l)}. Attrape la lettre : ${letterName(target)} !`);
    else await shine(r, buttons.find((x) => x.getAttribute('aria-label') === `la lettre ${letterName(target)}`));
  }
}

// ---------------------------------------------------------------- Flammèche : les bougies
const FLAME = '<svg viewBox="0 0 6 8" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="0" width="2" height="2" fill="#f7dc6f"/><rect x="1" y="2" width="4" height="3" fill="#f39c12"/><rect x="2" y="3" width="2" height="2" fill="#f7dc6f"/><rect x="1" y="5" width="4" height="1" fill="#e74c3c"/></svg>';
/** « Allume trois bougies ! » */
export const candleOrder = (n: number) => (n === 1 ? 'Allume une bougie !' : `Allume ${W[n]} bougies !`);
/** « Tu as allumé deux bougies. » */
export const candleCount = (c: number) => (c === 0 ? "Tu n'as allumé aucune bougie." : c === 1 ? 'Tu as allumé une bougie.' : `Tu as allumé ${W[c]} bougies.`);
export const candleNeed = (n: number) => (n === 1 ? 'Il en faut une.' : `Il en faut ${W[n]}.`);
export const candleDone = (n: number) => (n === 1 ? 'Une bougie allumée !' : `${cap(W[n])} bougies allumées !`);

function flammecheGame(tier: number): Game {
  const [lo, hi, total] = [
    [1, 5, 6],
    [3, 8, 10],
    [4, 10, 10],
  ][tier];
  let n = 0;
  let prev: number | undefined;
  let candles: HTMLButtonElement[] = [];
  let lit: boolean[] = [];
  let ready: HTMLElement;
  let touches = 0; // candle taps in this question (a pause after the last one nudges the green button)
  let nudged = false;
  return {
    rounds: 5,
    setup(r) {
      n = pickWeighted(range(lo, hi), (k) => `jeu:bougies:${k}`, prev);
      prev = n;
      lit = Array(total).fill(false);
      touches = 0;
      nudged = false;
      r.stage.classList.add('cake-stage');
      const cake = h('div', { class: 'cake' });
      candles = lit.map((_, i) => {
        const c = h('button', { class: 'candle', 'aria-label': `bougie ${i + 1}` }, h('span', { class: 'flame', html: FLAME }));
        c.onclick = () => toggle(r, i);
        return c;
      });
      cake.append(h('div', { class: 'candles' }, ...candles), h('div', { class: 'cake-body' }));
      // the number to reach: written and said (1st tier), only said (2nd), only written (3rd)
      if (tier !== 1) r.stage.append(plaque(String(n), 'target-number', String(n)));
      r.stage.append(cake);
      ready = h('button', { class: 'btn big green ready-btn' }, '✔ C’est prêt !');
      ready.onclick = () => void check(r, ready);
      r.choices.append(ready);
      r.bubble(tier === 1 ? 'Écoute bien !' : 'Regarde !');
      return `jeu:bougies:${n}`;
    },
    ask: (r) => r.say(`${tier === 2 ? 'Allume autant de bougies que ce nombre !' : candleOrder(n)} Puis touche le bouton vert !`),
  };
  function toggle(r: Round, i: number): void {
    if (!r.open()) return;
    lit[i] = !lit[i];
    candles[i].classList.toggle('lit', lit[i]);
    sfx.tap();
    // first tier: Pixel counts the candles lit so far
    const c = lit.filter(Boolean).length;
    if (tier === 0 && lit[i]) void r.say(W[c]);
    // the child stops touching candles but does not check: the green button calls, once per question
    const my = ++touches;
    ready.classList.remove('nudge');
    void r.wait(3500).then((still) => {
      if (!still || my !== touches || !r.open() || !lit.some(Boolean)) return;
      ready.classList.add('nudge');
      if (!nudged) {
        nudged = true;
        void r.say('Quand c’est prêt, touche le bouton vert !');
      }
    });
  }
  async function check(r: Round, btn: HTMLElement): Promise<void> {
    if (!r.open()) return;
    ready.classList.remove('nudge');
    touches++;
    const c = lit.filter(Boolean).length;
    if (c === n) return r.win(btn, () => r.say(candleDone(n)));
    r.miss(btn);
    if (r.misses === 1) return r.say(`${candleCount(c)} ${candleNeed(n)}`);
    // then the candles to light shine, the others go out
    lit = lit.map(() => false);
    candles.forEach((x, i) => {
      x.classList.remove('lit');
      x.classList.toggle('hint', i < n);
    });
    await r.say('Allume les bougies qui brillent !');
  }
}

// ---------------------------------------------------------------- Corail : le trésor
type Dir = 'left' | 'right' | 'up' | 'down';
const DIRS: Dir[] = ['left', 'right', 'up', 'down'];
const STEP: Record<Dir, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const OPPOSITE: Record<Dir, Dir> = { left: 'right', right: 'left', up: 'down', down: 'up' };
/** a chunky arrow drawn in SVG (the text arrows ← → come from a fallback font, which sits off
 * centre in its box on some tablets), turned to point the right way */
const TURN: Record<Dir, number> = { right: 0, down: 90, left: 180, up: 270 };
const arrowIcon = (d: Dir) =>
  h('span', {
    class: 'arrow-icon',
    'aria-hidden': 'true',
    html: `<svg viewBox="0 0 10 10" style="transform:rotate(${TURN[d]}deg)"><path d="M1 3.8h4.2V1.2L9.2 5 5.2 8.8V6.2H1z" fill="currentColor"/></svg>`,
  });
/** « à droite », « en haut » */
export const DIR_WORD: Record<Dir, string> = { left: 'à gauche', right: 'à droite', up: 'en haut', down: 'en bas' };
/** « Ça, c'est la gauche. » */
export const DIR_THIS: Record<Dir, string> = { left: "Ça, c'est la gauche.", right: "Ça, c'est la droite.", up: "Ça, c'est en haut.", down: "Ça, c'est en bas." };
export const goLine = (moves: Dir[]) => (moves.length === 1 ? `Va ${DIR_WORD[moves[0]]} !` : `Va ${DIR_WORD[moves[0]]}, puis ${DIR_WORD[moves[1]]} !`);
export const CORAIL_DIRS = DIRS;
/** the obstacles around the way: rocks a little more often than plants */
const OBSTACLE_MIX: Obstacle[] = ['rock', 'palm', 'rock', 'tree', 'lily'];

function corailGame(tier: number): Game {
  const size = tier === 0 ? 4 : 5;
  const steps = [3, 4, 3][tier];
  let pos: [number, number] = [0, 0];
  let start: [number, number] = [0, 0];
  let moves: Dir[] = [];
  let done = 0; // moves made (tiers 1 and 2)
  let program: Dir[] = [];
  let cells: HTMLElement[] = [];
  let ship: HTMLElement;
  let treasure: HTMLElement;
  let arrows: Record<Dir, HTMLButtonElement>;
  let strip: HTMLElement;
  let rocks = new Set<string>();
  const corail = HEROES.find((x) => x.id === 'corail')!;

  /** a walk of `steps` moves that never leaves the map nor comes back on itself */
  function walk(): { from: [number, number]; path: Dir[] } {
    for (;;) {
      const from: [number, number] = [Math.floor(Math.random() * size), Math.floor(Math.random() * size)];
      const seen = new Set([from.join()]);
      const path: Dir[] = [];
      let [x, y] = from;
      for (let guard = 0; path.length < steps && guard < 40; guard++) {
        const d = rand(DIRS.filter((k) => path.length === 0 || k !== OPPOSITE[path[path.length - 1]]));
        const [nx, ny] = [x + STEP[d][0], y + STEP[d][1]];
        if (nx < 0 || ny < 0 || nx >= size || ny >= size || seen.has(`${nx},${ny}`)) continue;
        [x, y] = [nx, ny];
        seen.add(`${x},${y}`);
        path.push(d);
      }
      if (path.length !== steps) continue;
      // no shortcut: two cells of the way that are not one after the other never touch, so the
      // rocks around the way leave exactly one road
      const cellsOf: [number, number][] = [from];
      for (const d of path) {
        const [px, py] = cellsOf[cellsOf.length - 1];
        cellsOf.push([px + STEP[d][0], py + STEP[d][1]]);
      }
      const touch = cellsOf.some((a, i) => cellsOf.some((b, j) => j > i + 1 && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1));
      if (!touch) return { from, path };
    }
  }
  const cellAt = (p: [number, number]) => cells[p[1] * size + p[0]];
  function place(): void {
    cellAt(pos).append(ship);
  }
  /** what Pixel says now: the next move, or the next two (tier 2) */
  const nextMoves = () => moves.slice(done, done + (tier === 1 ? 2 : 1));

  return {
    rounds: 5,
    noReview: true,
    setup(r) {
      const w = walk();
      start = w.from;
      pos = [...w.from];
      moves = w.path;
      done = 0;
      program = [];
      let [tx, ty] = start;
      for (const d of moves) [tx, ty] = [tx + STEP[d][0], ty + STEP[d][1]];
      const map = h('div', { class: 'sea', role: 'img', 'aria-label': 'La carte du trésor' });
      map.style.setProperty('--n', String(size));
      cells = range(0, size * size - 1).map(() => h('div', { class: 'sea-cell' }));
      map.append(...cells);
      ship = h('div', { class: 'ship', html: heroSVG(corail, 'all', 40) });
      treasure = h('div', { class: 'treasure', html: chestSVG(40, false) });
      cells[ty * size + tx].append(treasure);
      // rocks everywhere but on the way: the only open water leads to the treasure, so a wrong
      // arrow bumps into a rock (and the child sees why)
      const way = new Set<string>();
      let [wx, wy] = start;
      way.add(`${wx},${wy}`);
      for (const d of moves) {
        [wx, wy] = [wx + STEP[d][0], wy + STEP[d][1]];
        way.add(`${wx},${wy}`);
      }
      rocks = new Set(range(0, size * size - 1).map((i) => `${i % size},${Math.floor(i / size)}`).filter((k) => !way.has(k)));
      // rocks, palm trees, trees on little islands and water lilies, mixed
      const kinds = shuffle(range(0, rocks.size - 1).map((i) => OBSTACLE_MIX[i % OBSTACLE_MIX.length]));
      [...rocks].forEach((key, i) => {
        const [x, y] = key.split(',').map(Number);
        const c = cells[y * size + x];
        c.classList.add('rock');
        c.append(h('div', { class: `obstacle ${kinds[i]}`, html: obstacleSVG(kinds[i]) }));
      });
      place();
      r.stage.append(map);
      arrows = Object.fromEntries(
        DIRS.map((d) => {
          const b = h('button', { class: `arrow arrow-${d}`, 'aria-label': DIR_WORD[d] }, arrowIcon(d));
          b.onclick = () => void press(r, d, b);
          return [d, b];
        }),
      ) as Record<Dir, HTMLButtonElement>;
      const pad = h('div', { class: 'arrow-pad' }, arrows.up, arrows.left, arrows.right, arrows.down);
      r.choices.classList.add('corail');
      if (tier === 2) {
        strip = h('div', { class: 'program', 'aria-label': 'Le chemin' });
        const undo = h('button', { class: 'btn undo', 'aria-label': 'Effacer' }, '⌫');
        undo.onclick = () => {
          if (!r.open() || !program.length) return;
          program.pop();
          strip.lastElementChild?.remove();
          sfx.tap();
        };
        const go = h('button', { class: 'btn big green go', 'aria-label': 'Partir' }, '▶');
        go.onclick = () => void run(r, go);
        r.choices.append(strip, h('div', { class: 'program-row' }, pad, h('div', { class: 'program-actions' }, go, undo)));
        r.bubble('?');
      } else {
        r.choices.append(pad);
        r.bubble('Écoute bien !'); // no arrows here: telling left from right by ear is the point
      }
      return `jeu:tresor:${tier}`;
    },
    ask: (r) => (tier === 2 ? r.say('Trouve le chemin du trésor !') : r.say(goLine(nextMoves()))),
  };

  async function move(r: Round, d: Dir): Promise<boolean> {
    const [nx, ny] = [pos[0] + STEP[d][0], pos[1] + STEP[d][1]];
    if (nx < 0 || ny < 0 || nx >= size || ny >= size) return false;
    if (rocks.has(`${nx},${ny}`)) {
      bump(nx, ny);
      return false;
    }
    pos = [nx, ny];
    sfx.hop();
    place();
    return r.wait(reducedMotion() ? 50 : 280);
  }

  /** the ship hits a rock: the rock shakes, a thud */
  function bump(x: number, y: number): void {
    const c = cellAt([x, y]);
    c.classList.remove('bump');
    void c.offsetWidth;
    c.classList.add('bump');
    sfx.oops();
  }

  async function press(r: Round, d: Dir, b: HTMLButtonElement): Promise<void> {
    if (!r.open()) return;
    if (tier === 2) {
      if (program.length >= 8) return;
      program.push(d);
      strip.append(h('span', { class: 'step', 'aria-label': DIR_WORD[d] }, arrowIcon(d)));
      sfx.tap();
      return;
    }
    const want = moves[done];
    if (d !== want) {
      // a rock (or the edge of the map) is in the way
      const [nx, ny] = [pos[0] + STEP[d][0], pos[1] + STEP[d][1]];
      if (rocks.has(`${nx},${ny}`)) bump(nx, ny);
      r.miss(b);
      if (r.misses === 1) await r.say(`${DIR_THIS[d]} ${goLine(nextMoves())}`);
      else await shine(r, arrows[want]);
      return;
    }
    Object.values(arrows).forEach((x) => x.classList.remove('hint'));
    r.hold(true);
    await move(r, d);
    done++;
    r.hold(false);
    if (done === moves.length) return r.win(treasure);
    // 2nd tier (two moves said at once): the next instruction comes once both are done
    if (tier === 0 || done % 2 === 0) await r.say(goLine(nextMoves()));
  }

  async function run(r: Round, btn: HTMLElement): Promise<void> {
    if (!r.open() || !program.length) return;
    r.hold(true);
    for (const d of program) if (!(await move(r, d))) break;
    const [tx, ty] = moves.reduce<[number, number]>((p, d) => [p[0] + STEP[d][0], p[1] + STEP[d][1]], [...start]);
    if (pos[0] === tx && pos[1] === ty) {
      r.hold(false);
      return r.win(treasure);
    }
    r.miss(btn);
    // back to the start, the path is cleared (▶ and the arrows stay closed until then)
    const back = await r.wait(500);
    r.hold(false);
    if (!back) return;
    pos = [...start];
    place();
    program = [];
    strip.replaceChildren();
    if (r.misses === 1) await r.say("Oh non, ce n'est pas le trésor. On recommence !");
    else {
      // the way shows, square by square
      let p: [number, number] = [...start];
      for (const d of moves) {
        p = [p[0] + STEP[d][0], p[1] + STEP[d][1]];
        cellAt(p).classList.add('trail');
      }
      await r.say('Suis les pointillés !');
    }
  }
}
