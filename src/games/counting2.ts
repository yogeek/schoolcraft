// Compter, the games added in V2 (content: src/content/counting.ts): give me N, the written digits,
// the row of animals (ordinal numbers), shapes, lengths and measuring, doubles, Léo and Tom's
// problems (bar models), and the numbers up to a hundred (tens and units, counting by tens, the
// number line).
//
// Help grows with each mistake, as in the other Compter games: the first one names what was touched
// and asks the question again (a child who answered during the level intro hears it), the second
// one counts with the child (or gives a clue), the third one makes the right answer shine.
import { sfx } from '../audio';
import {
  ANIMALS,
  GIVE_THINGS,
  LENGTH_SETS,
  NUMBER_WORDS as W,
  ORDINALS,
  SHAPES,
  STORY_KINDS,
  STORY_THINGS,
  THINGS,
  numberWord,
  storyProblem,
  twoDigitChoices,
  type CountLevel,
  type Shape,
  type StoryKind,
  type Thing,
} from '../content/counting';
import type { Game, Round } from '../game';
import { pickWeighted } from '../state';
import { blockImg, h, rand, shuffle } from '../ui';
import { blockType, cap, countTogether, dotsEl, fixedChoices, numberChoices, numberEl, one, range, shake, shine, type Dots } from './countingKit';

const COUNTED = ['Bien compté !', 'Bravo !', 'Super !', 'Oui, bien joué !', 'Génial !'];
const LOOKED = ['Bien vu !', 'Bravo !', 'Super !', 'Oui, bien joué !'];
const nw = numberWord;

/** say each element's number as it lights up, from `from` (counting on: « quarante et un, quarante-deux… ») */
async function countFrom(r: Round, els: Element[], from: number): Promise<void> {
  for (let i = 0; i < els.length; i++) {
    els[i].classList.add('glow');
    await r.say(nw(from + i), { rate: 1 });
  }
}

// ---------------------------------------------------------------- « Donne-moi : quatre pommes. »
export function giveGame(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (n: number) => `count:give:${n}`;
  const things = THINGS.filter((t) => GIVE_THINGS.includes(t.pic));
  let n = 1;
  let prev: number | undefined;
  let thing: Thing = things[0];
  let pile: HTMLElement = h('div');
  let basket: HTMLElement = h('div');
  let ok: HTMLButtonElement = h('button');
  /** the green button was explained once in this game */
  let explained = false;
  const want = () => (n === 1 ? thing.one : `${W[n]} ${thing.many}`);
  const question = () => `Donne-moi : ${want()}.`;
  const given = () => [...basket.querySelectorAll('.give-item')];

  return {
    praise: ['Merci !', 'Bravo, merci !', 'Bien compté !', 'Super !'],
    setup(r) {
      n = pickWeighted(pool, key, prev);
      prev = n;
      thing = rand(things);
      // always more than asked: the child has to stop at the right number
      const total = Math.min(9, n + 2 + Math.floor(Math.random() * 3));
      pile = h('div', { class: 'give-pile' });
      basket = h('div', { class: 'give-basket', 'aria-label': 'le panier' });
      for (let i = 0; i < total; i++) {
        const it = h('button', { class: 'give-item', 'aria-label': thing.many }, h('span', { 'aria-hidden': 'true' }, thing.pic));
        it.onclick = () => {
          if (!r.open()) return;
          sfx.unlock();
          it.classList.remove('glow');
          if (it.parentElement === pile) {
            basket.append(it);
            sfx.place();
            const c = given().length;
            void r.say(W[c] ?? String(c), { rate: 1 });
          } else {
            pile.append(it);
            sfx.tap();
          }
        };
        pile.append(it);
      }
      r.stage.classList.add('give-stage');
      r.stage.append(pile, h('div', { class: 'give-arrow', 'aria-hidden': 'true' }, '⬇'), basket);
      ok = h('button', { class: 'btn big green check-btn give-ok', 'aria-label': "C'est bon" }, '✔');
      r.choices.classList.add('kind-give');
      r.choices.append(ok);
      r.bubble(`${n} ${thing.pic}`);
      ok.onclick = async () => {
        if (!r.open()) return;
        sfx.unlock();
        const c = given().length;
        if (c === 0) {
          // nothing given yet: not a mistake, show how to play
          shake(ok);
          await r.say(`Touche les ${thing.many} pour les mettre dans le panier ! ${question()}`);
          return;
        }
        if (c === n) {
          return r.win(ok, async () => {
            // the last number said is how many there are
            const els = given();
            els.forEach((e) => e.classList.remove('glow'));
            for (let i = 0; i < els.length; i++) {
              els[i].classList.add('glow');
              await r.say(W[i + 1], { rate: 1 });
            }
          });
        }
        r.miss(ok);
        if (r.misses >= 3) {
          // Pixel puts the right number in the basket, counting, then the green button shines
          while (given().length > n) pile.append(given()[given().length - 1]);
          while (given().length < n && pile.firstElementChild) basket.append(pile.firstElementChild);
          given().forEach((e) => e.classList.remove('glow'));
          await countTogether(r, given());
          return shine(r, ok);
        }
        if (r.misses >= 2) {
          await countTogether(r, given());
          if (!r.open()) return;
          await r.say(`${n === 1 ? (thing.fem ? 'Il en faut une.' : 'Il en faut un seul.') : `Il en faut ${W[n]}.`} ${question()}`);
          return;
        }
        await r.say(`Il y en a ${one(c, thing.fem)} dans le panier. ${question()}`);
      };
      return key(n);
    },
    ask(r) {
      r.bubble(`${n} ${thing.pic}`);
      if (explained) return r.say(question());
      explained = true;
      return r.say(`${question()} Mets-les dans le panier, puis touche le bouton vert !`);
    },
  };
}

// ---------------------------------------------------------------- the written digits
export function numeralGame(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (n: number) => `count:numeral:${n}`;
  // the dots under the digits fade over the game: the child matches them first, then reads the digit
  const fade: Dots[] = level.dots ? ['full', 'full', 'faint', 'faint'] : ['faint', 'faint'];
  let n = 1;
  let prev: number | undefined;
  let round = 0;
  let card: HTMLElement = h('div');
  const question = () => `Trouve le nombre : ${W[n]} !`;

  return {
    praise: LOOKED,
    setup(r) {
      n = pickWeighted(pool, key, prev);
      prev = n;
      const dots = fade[round++];
      card = h('div', { class: 'numeral-card', 'aria-hidden': 'true' }, h('span', { class: 'numeral-q' }, '?'));
      r.stage.classList.add('numeral-stage');
      r.stage.append(card);
      r.bubble('Quel nombre ?');
      numberChoices(
        r,
        n,
        level.choices,
        level.min,
        level.max,
        async (k, el) => {
          if (!r.open()) return;
          sfx.unlock();
          if (k === n) {
            return r.win(el, async () => {
              card.replaceChildren(h('span', { class: 'numeral-digit' }, String(n)), dotsEl(n));
              card.classList.add('shown');
              r.bubble(String(n));
              await r.say(`${W[n]} !`);
            });
          }
          r.miss(el);
          if (r.misses >= 3) return shine(r, numberEl(r, n));
          await r.say(`Ça, c'est le nombre ${W[k]}.`);
          if (!r.open()) return;
          if (r.misses >= 2) {
            // the number's dots show on the card, and Pixel counts them with the child
            card.replaceChildren(dotsEl(n));
            card.classList.add('shown');
            await countTogether(r, [...card.querySelectorAll('.dot')]);
            if (r.open()) await r.say(question());
            return;
          }
          await r.say(question());
        },
        dots,
      );
      return key(n);
    },
    ask(r) {
      r.bubble('Quel nombre ?');
      return r.say(question());
    },
  };
}

// ---------------------------------------------------------------- premier, deuxième… (a row of animals)
export function ordinalGame(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (p: number) => `count:ordinal:${p}`;
  const size = Math.max(level.max, 5);
  let p = 1;
  let prev: number | undefined;
  let animals: HTMLElement[] = [];
  const question = () => `Touche le ${ORDINALS[p]} !`;
  const shortName = (k: number) => (k === 1 ? '1er' : `${k}e`);

  /** the animals light up from the flag, each with its rank */
  const rank = async (r: Round, upTo: number) => {
    for (let i = 1; i <= upTo; i++) {
      animals[i - 1].classList.add('glow');
      await r.say(i === upTo ? `${cap(ORDINALS[i])} !` : `${cap(ORDINALS[i])}…`, { rate: 1 });
    }
  };

  return {
    praise: LOOKED,
    setup(r) {
      p = pickWeighted(pool, key, prev);
      prev = p;
      const pics = shuffle([...ANIMALS]).slice(0, size);
      const queue = h('div', { class: 'queue' }, h('div', { class: 'queue-flag', 'aria-label': 'le drapeau' }, '🚩'));
      animals = pics.map((pic, i) => {
        const b = h('button', { class: 'queue-animal', 'aria-label': `animal ${i + 1}` }, h('span', { 'aria-hidden': 'true' }, pic));
        b.onclick = async () => {
          if (!r.open()) return;
          sfx.unlock();
          if (i + 1 === p) {
            return r.win(b, async () => {
              r.bubble(shortName(p));
              animals.forEach((a) => a.classList.remove('glow', 'hint'));
              await rank(r, p);
            });
          }
          r.miss(b);
          if (r.misses >= 3) return shine(r, animals[p - 1]);
          if (r.misses >= 2) {
            // count the ranks together from the flag
            r.hold(true);
            await r.say('On compte ensemble !');
            await rank(r, p);
            r.hold(false);
            if (r.open()) await r.say(question());
            return;
          }
          await r.say(`Celui-là, c'est le ${ORDINALS[i + 1]}. Le premier est tout près du drapeau ! ${question()}`);
        };
        return b;
      });
      queue.append(...animals);
      r.stage.classList.add('queue-stage');
      r.stage.append(queue);
      r.bubble(`${shortName(p)} ?`);
      return key(p);
    },
    ask(r) {
      r.bubble(`${shortName(p)} ?`);
      return r.say(question());
    },
  };
}

// ---------------------------------------------------------------- shapes
type Variant = 'grand' | 'petit' | 'tourné' | 'étiré';
const SHAPE_COLORS = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#9b59b6', '#e67e22'];
const VARIANTS: Record<'plain' | 'twist', Record<string, Variant[]>> = {
  plain: { carre: ['grand', 'petit'], rond: ['grand', 'petit'], triangle: ['grand', 'petit'], rectangle: ['grand', 'petit'] },
  twist: { carre: ['tourné', 'petit'], rond: ['petit', 'grand'], triangle: ['tourné', 'étiré'], rectangle: ['tourné', 'étiré'] },
};

/** how Pixel says a shape's twist: « Un rectangle, même tout fin ! » */
export const twistWord = (id: string, v: Variant): string => (v === 'étiré' ? (id === 'triangle' ? 'tout plat' : 'tout fin') : v);

/** a shape drawn in a 100 × 100 box */
export function shapeSVG(id: string, v: Variant, color: string): string {
  const k = v === 'petit' ? 0.62 : 1;
  const turn = v === 'tourné' ? (id === 'carre' ? 30 : id === 'rectangle' ? 60 : 180) : 0;
  let body = '';
  if (id === 'carre') body = `<rect x="${50 - 35 * k}" y="${50 - 35 * k}" width="${70 * k}" height="${70 * k}"/>`;
  else if (id === 'rond') body = `<circle cx="50" cy="50" r="${44 * k}"/>`;
  else if (id === 'rectangle') {
    const [w, hh] = v === 'étiré' ? [94, 30] : [92 * k, 52 * k];
    body = `<rect x="${50 - w / 2}" y="${50 - hh / 2}" width="${w}" height="${hh}"/>`;
  } else {
    // a right triangle when stretched, else equilateral (pointing down when turned)
    const pts = v === 'étiré' ? '6,84 94,84 6,24' : `${50},${50 - 44 * k} ${50 + 47 * k},${50 + 34 * k} ${50 - 47 * k},${50 + 34 * k}`;
    body = `<polygon points="${pts}"/>`;
  }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="${color}" stroke="#2b2118" stroke-width="5" stroke-linejoin="round" transform="rotate(${turn} 50 50)">${body}</g></svg>`;
}

export function shapeGame(level: CountLevel): Game {
  const variants = VARIANTS[level.twist ? 'twist' : 'plain'];
  const items = SHAPES.flatMap((s) => variants[s.id].map((v) => ({ s, v })));
  const key = (it: { s: Shape; v: Variant }) => `count:shape:${it.s.id}:${it.v}`;
  let item = items[0];
  let prev: typeof item | undefined;
  const question = () => `Touche ${item.s.the} !`;

  return {
    praise: LOOKED,
    setup(r) {
      item = pickWeighted(items, key, prev);
      prev = item;
      const colors = shuffle([...SHAPE_COLORS]);
      r.choices.classList.add('kind-shape');
      r.bubble(`${cap(item.s.the)} ?`);
      const buttons = shuffle([...SHAPES]).slice(0, Math.max(level.choices, 2));
      if (!buttons.includes(item.s)) buttons[0] = item.s;
      r.choices.append(
        ...shuffle(buttons).map((s, i) => {
          const v = s === item.s ? item.v : rand(variants[s.id]);
          const b = h('button', { class: 'choice shape-btn', 'aria-label': s.the, 'data-shape': s.id, html: shapeSVG(s.id, v, colors[i]) });
          b.onclick = async () => {
            if (!r.open()) return;
            sfx.unlock();
            if (s === item.s) {
              return r.win(b, async () => {
                r.bubble(cap(s.the));
                await r.say(item.v === 'grand' || (item.v === 'petit' && !level.twist) ? `${cap(s.one)} !` : `${cap(s.one)}, même ${twistWord(s.id, item.v)} !`);
              });
            }
            r.miss(b);
            b.classList.add('tried');
            if (r.misses >= 3) return shine(r, r.choices.querySelector(`[data-shape="${item.s.id}"]`));
            if (r.misses >= 2) {
              // the shapes already tried fade away, and the shape is described
              r.choices.querySelectorAll('.tried').forEach((x) => x.classList.add('out'));
              await r.say(`${item.s.clue} ${question()}`);
              return;
            }
            await r.say(`Ça, c'est ${s.one}. ${question()}`);
          };
          return b;
        }),
      );
      return key(item);
    },
    ask(r) {
      r.bubble(`${cap(item.s.the)} ?`);
      return r.say(question());
    },
  };
}

// ---------------------------------------------------------------- long or short (ribbons)
/** a ribbon of `n` units; its units show as blocks when `seams` */
function ribbon(n: number, color: string, cls = 'ribbon'): HTMLElement {
  const el = h('span', { class: cls, 'aria-hidden': 'true' });
  el.style.setProperty('--n', String(n));
  el.style.setProperty('--c', color);
  return el;
}

export function lengthGame(level: CountLevel): Game {
  const sets = LENGTH_SETS.filter((s) => s.every((x) => x >= level.min && x <= level.max));
  const items = sets.flatMap((set) => (['long', 'court'] as const).map((dir) => ({ set, dir })));
  const key = (it: (typeof items)[number]) => `count:length:${it.dir}:${it.set.join('-')}`;
  let item = items[0];
  let prev: typeof item | undefined;
  const question = () => `Touche le ruban le plus ${item.dir} !`;

  return {
    praise: LOOKED,
    setup(r) {
      item = pickWeighted(items, key, prev);
      prev = item;
      const want = item.dir === 'long' ? Math.max(...item.set) : Math.min(...item.set);
      const colors = shuffle([...SHAPE_COLORS]);
      r.choices.classList.add('kind-length');
      r.bubble(item.dir === 'long' ? 'Le plus long ?' : 'Le plus court ?');
      r.choices.append(
        ...shuffle([...item.set]).map((n, i) => {
          const b = h('button', { class: 'ribbon-btn', 'aria-label': `ruban de ${n}` }, ribbon(n, colors[i]));
          b.dataset.n = String(n);
          b.onclick = async () => {
            if (!r.open()) return;
            sfx.unlock();
            if (n === want) {
              return r.win(b, async () => {
                r.choices.classList.add('seams');
                r.bubble(item.dir === 'long' ? 'Le plus long !' : 'Le plus court !');
                await r.say(item.dir === 'long' ? 'Le plus long !' : 'Le plus court !');
              });
            }
            r.miss(b);
            if (r.misses >= 3) return shine(r, r.choices.querySelector(`[data-n="${want}"]`));
            if (r.misses >= 2) {
              // the ribbons show their blocks, the ones tried fade, and a line marks where they end
              r.choices.classList.add('seams');
              b.classList.add('out');
              await r.say(`Regarde où finit chaque ruban ! ${question()}`);
              return;
            }
            await r.say(`Celui-là est plus ${item.dir === 'long' ? 'court' : 'long'}. ${question()}`);
          };
          return b;
        }),
      );
      return key(item);
    },
    ask(r) {
      r.bubble(item.dir === 'long' ? 'Le plus long ?' : 'Le plus court ?');
      return r.say(question());
    },
  };
}

// ---------------------------------------------------------------- measure a ribbon with blocks
export function measureGame(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (n: number) => `count:measure:${n}`;
  let n = 2;
  let prev: number | undefined;
  let counted = 0;
  let row: HTMLElement = h('div');
  const question = 'Combien de blocs pour mesurer le ruban ?';

  return {
    praise: COUNTED,
    setup(r) {
      n = pickWeighted(pool, key, prev);
      prev = n;
      counted = 0;
      const type = blockType();
      const scene = h('div', { class: 'measure' });
      scene.style.setProperty('--n', String(n));
      row = h('div', { class: 'measure-row' });
      for (let i = 0; i < n; i++) {
        const b = h('button', { class: 'pile-block measure-block', 'aria-label': 'bloc' }, blockImg(type));
        b.onclick = () => {
          if (!r.open() || b.classList.contains('counted')) return;
          sfx.tap();
          counted++;
          b.classList.add('counted');
          b.dataset.n = String(counted);
          void r.say(W[counted], { rate: 1 });
        };
        row.append(b);
      }
      scene.append(ribbon(n, rand(SHAPE_COLORS), 'ribbon measure-ribbon'), row);
      r.stage.classList.add('measure-stage');
      r.stage.append(scene);
      r.bubble('Combien de blocs ?');
      numberChoices(r, n, level.choices, 1, level.max + 2, async (k, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (k === n) {
          return r.win(el, async () => {
            r.bubble(`${n} blocs`);
            await r.say(`Le ruban mesure ${W[n]} blocs !`);
          });
        }
        r.miss(el);
        row.querySelectorAll('.counted').forEach((b) => b.classList.remove('counted'));
        counted = 0;
        await r.say(`Ça, c'est le nombre ${W[k]}.`);
        if (r.misses >= 3) return shine(r, numberEl(r, n));
        if (!r.open()) return;
        if (r.misses >= 2) {
          await countTogether(r, [...row.children]);
          if (r.open()) await r.say(question);
          return;
        }
        await r.say(`Compte les blocs sous le ruban ! ${question}`);
      });
      return key(n);
    },
    ask(r) {
      r.bubble('Combien de blocs ?');
      return r.say(counted === 0 ? `${question} Touche les blocs pour les compter !` : question);
    },
  };
}

// ---------------------------------------------------------------- doubles
export function doubleGame(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (n: number) => `count:double:${n}`;
  let n = 1;
  let prev: number | undefined;
  let halves: HTMLElement[] = [];
  const question = () => `Le double de ${W[n]} : ${W[n]}, et encore ${W[n]}. Combien ça fait ?`;

  return {
    praise: COUNTED,
    setup(r) {
      n = pickWeighted(pool, key, prev);
      prev = n;
      const type = blockType();
      // up to five: two dice alike (seen at a glance); more: two ten-frames alike (five and some more)
      const half = () => {
        if (n <= 5) {
          const die = h('div', { class: 'double-die', 'aria-hidden': 'true' });
          const dots = dotsEl(n);
          dots.querySelectorAll('.dot').forEach((d) => d.append(blockImg(type)));
          die.append(dots);
          return die;
        }
        const frame = h('div', { class: 'pile frame double-frame', 'aria-hidden': 'true' });
        for (let i = 0; i < 10; i++) frame.append(h('div', { class: `frame-cell${i < n ? ' full' : ''}` }, i < n ? blockImg(type) : ''));
        return frame;
      };
      halves = [half(), half()];
      r.stage.classList.add('double-stage');
      r.stage.append(h('div', { class: 'double' }, halves[0], h('span', { class: 'plus', 'aria-hidden': 'true' }, '+'), halves[1]));
      r.bubble(`${n} + ${n} = ?`);
      numberChoices(r, 2 * n, level.choices, 1, 20, async (k, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (k === 2 * n) {
          return r.win(el, async () => {
            r.bubble(`${n} + ${n} = ${2 * n}`);
            await r.say(`${W[n]} et ${W[n]}, ça fait ${W[2 * n]}.`);
          });
        }
        r.miss(el);
        await r.say(`Ça, c'est le nombre ${W[k]}.`);
        if (r.misses >= 3) return shine(r, numberEl(r, 2 * n));
        if (!r.open()) return;
        if (r.misses >= 2) {
          const blocks = (x: HTMLElement) => [...x.querySelectorAll('.dot, .frame-cell.full')];
          if (n <= 5) await countTogether(r, [...blocks(halves[0]), ...blocks(halves[1])]);
          else {
            // count on from the first half: « six… sept, huit… »
            r.hold(true);
            await r.say('On compte ensemble !');
            blocks(halves[0]).forEach((b) => b.classList.add('glow'));
            await r.say(`${cap(W[n])}…`);
            await countFrom(r, blocks(halves[1]), n + 1);
            r.hold(false);
          }
          if (r.open()) await r.say('Combien ça fait ?');
          return;
        }
        await r.say(question());
      });
      return key(n);
    },
    ask(r) {
      r.bubble(`${n} + ${n} = ?`);
      return r.say(question());
    },
  };
}

// ---------------------------------------------------------------- Léo and Tom (bar models)
export function storyGame(level: CountLevel): Game {
  const things = THINGS.filter((t) => STORY_THINGS.includes(t.pic));
  const items = STORY_KINDS.flatMap((kind) => [1, 2, 3, 4].map((d) => ({ kind, d })));
  const key = (it: { kind: StoryKind; d: number }) => `count:story:${it.kind}:${it.d}`;
  let item = items[0];
  let prev: typeof item | undefined;
  let s = storyProblem('more', 1, things[0], level.max);
  /** the units Pixel counts with the child (the unknown part) */
  let unknown: HTMLElement[] = [];

  return {
    praise: ['Bravo, problème résolu !', 'Bien calculé !', 'Super !', 'Oui, bravo !'],
    setup(r) {
      item = pickWeighted(items, key, prev);
      prev = item;
      const t = rand(things);
      s = storyProblem(item.kind, item.d, t, level.max);
      unknown = [];
      /** a piece of bar: `n` units, showing the thing or hidden (`?`) */
      const seg = (count: number, shown: boolean, cls = '') => {
        const el = h('span', { class: `seg ${shown ? 'known' : 'unknown'} ${cls}`.trim() });
        el.style.setProperty('--n', String(count));
        const units = range(1, count).map(() => h('span', { class: 'unit' }, h('span', { class: 'unit-pic' }, t.pic)));
        el.append(...units);
        if (!shown) {
          el.append(h('span', { class: 'seg-q' }, '?'));
          unknown.push(...units);
        }
        return el;
      };
      const label = (n: number | string) => h('span', { class: 'bar-num' }, String(n));
      const row = (who: string, ...parts: HTMLElement[]) => h('div', { class: 'bar-row' }, h('span', { class: 'bar-who', 'aria-hidden': 'true' }, who), h('span', { class: 'bar' }, ...parts));
      const LEO = '👦';
      const TOM = '🧒';
      const rows: HTMLElement[] = [];
      switch (s.kind) {
        case 'part': {
          const all = h('span', { class: 'seg whole' }, label(s.b));
          all.style.setProperty('--n', String(s.b));
          const gap = h('span', { class: 'seg gap' });
          gap.style.setProperty('--n', String(s.a));
          rows.push(row(`${LEO}${TOM}`, all), row(LEO, seg(s.a, true), label(s.a)), row(TOM, gap, seg(s.d, false)));
          break;
        }
        case 'more':
          rows.push(row(LEO, seg(s.a, true), label(s.a)), row(TOM, seg(s.b, false), h('span', { class: 'bar-num more' }, `+${s.d}`)));
          break;
        case 'less':
          rows.push(row(LEO, seg(s.a, true), label(s.a)), row(TOM, seg(s.b, false), h('span', { class: 'bar-num less' }, `−${s.d}`)));
          break;
        case 'diff':
          rows.push(row(LEO, seg(s.b, true), seg(s.d, false, 'extra'), label(s.a)), row(TOM, seg(s.b, true), label(s.b)));
          break;
      }
      r.stage.classList.add('story-stage');
      r.stage.append(h('div', { class: 'bars' }, ...rows));
      r.bubble('Écoute bien…');
      numberChoices(r, s.answer, level.choices, 1, level.max, async (k, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (k === s.answer) {
          return r.win(el, async () => {
            r.stage.querySelectorAll('.seg.unknown').forEach((x) => x.classList.add('open'));
            r.bubble(s.sum);
            await r.say(s.win);
          });
        }
        r.miss(el);
        await r.say(`Ça, c'est le nombre ${W[k]}.`);
        if (r.misses >= 3) return shine(r, numberEl(r, s.answer));
        if (!r.open()) return;
        if (r.misses >= 2) {
          // the hidden part opens, and Pixel counts it with the child
          r.stage.querySelectorAll('.seg.unknown').forEach((x) => x.classList.add('open'));
          await countTogether(r, unknown);
          if (r.open()) await r.say(s.lines[2]);
          return;
        }
        // the whole story again, then the question
        await r.say(s.lines.join(' '));
      });
      return key(item);
    },
    async ask(r) {
      r.bubble('Écoute bien…');
      await r.say(`${s.lines[0]} ${s.lines[1]}`);
      if (!r.open()) return;
      r.bubble('Combien ?');
      await r.say(s.lines[2]);
    },
  };
}

// ---------------------------------------------------------------- up to a hundred
/** a tower of ten (a rod of ten blocks), drawn small */
function rod(type: ReturnType<typeof blockType>, label?: string): HTMLElement {
  const el = h('div', { class: 'rod', 'aria-hidden': 'true' });
  for (let i = 0; i < 10; i++) el.append(h('span', { class: 'rod-cell' }, blockImg(type)));
  if (label !== undefined) el.append(h('span', { class: 'rod-label' }, label));
  return el;
}

export function tens100Game(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (n: number) => `count:tens100:${n}`;
  let n = 21;
  let prev: number | undefined;
  let rods: HTMLElement[] = [];
  let units: HTMLElement[] = [];
  const question = 'Une tour, c’est dix blocs. Combien de blocs en tout ?';

  return {
    praise: COUNTED,
    setup(r) {
      n = pickWeighted(pool, key, prev);
      prev = n;
      const t = Math.floor(n / 10);
      const u = n % 10;
      const type = blockType();
      rods = range(1, t).map(() => rod(type));
      units = range(1, u).map(() => h('span', { class: 'unit-block', 'aria-hidden': 'true' }, blockImg(type)));
      r.stage.classList.add('tens100-stage');
      r.stage.append(h('div', { class: 'tens100' }, h('div', { class: 'rods' }, ...rods), h('div', { class: 'units' }, ...units)));
      r.bubble('Combien de blocs ?');
      fixedChoices(r, shuffle(twoDigitChoices(n, level.choices, level.min - 10, level.max)), async (k, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (k === n) {
          return r.win(el, async () => {
            r.bubble(`${t} dizaines et ${u} : ${n}`);
            const ones = u === 0 ? '' : u === 1 ? ' et une unité…' : ` et ${W[u]} unités…`;
            await r.say(`${cap(W[t])} dizaines…${ones} ${nw(n)} !`);
          });
        }
        r.miss(el);
        await r.say(`Ça, c'est… ${nw(k)} !`);
        if (r.misses >= 3) return shine(r, numberEl(r, n));
        if (!r.open()) return;
        if (r.misses >= 2) {
          // count the tens, then on with the units: « dix, vingt, trente… trente et un, trente-deux »
          r.hold(true);
          await r.say('On compte ensemble !');
          for (let i = 0; i < rods.length; i++) {
            rods[i].classList.add('glow');
            await r.say(nw(10 * (i + 1)), { rate: 1 });
          }
          await countFrom(r, units, 10 * t + 1);
          r.hold(false);
          if (r.open()) await r.say(question);
          return;
        }
        await r.say(`Compte les tours de dix, puis les blocs seuls. ${question}`);
      });
      return key(n);
    },
    ask(r) {
      r.bubble('Combien de blocs ?');
      return r.say(question);
    },
  };
}

export function byTenGame(level: CountLevel): Game {
  const pool = range(Math.ceil(level.min / 10), Math.floor(level.max / 10)).map((x) => x * 10);
  const key = (n: number) => `count:byten:${n}`;
  let target = 20;
  let prev: number | undefined;
  let rods: HTMLElement[] = [];

  return {
    praise: COUNTED,
    setup(r) {
      target = pickWeighted(pool, key, prev);
      prev = target;
      const type = blockType();
      const k = target / 10;
      rods = range(1, k).map((i) => rod(type, i < k ? String(i * 10) : '?'));
      rods[k - 1].classList.add('next');
      r.stage.classList.add('tens100-stage');
      r.stage.append(h('div', { class: 'tens100 byten' }, h('div', { class: 'rods' }, ...rods)));
      r.bubble('Et après ?');
      const near = shuffle([target - 10, target + 10, target + 1, target - 1].filter((x) => x >= 10 && x <= 100));
      fixedChoices(r, shuffle([target, ...near.slice(0, Math.max(1, level.choices - 1))]), async (v, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (v === target) {
          return r.win(el, async () => {
            const last = rods[k - 1];
            last.classList.remove('next');
            last.querySelector('.rod-label')!.textContent = String(target);
            r.bubble(String(target));
            await r.say(`${nw(target)} !`);
          });
        }
        r.miss(el);
        await r.say(`Ça, c'est… ${nw(v)} !`);
        if (r.misses >= 3) return shine(r, numberEl(r, target));
        if (!r.open()) return;
        if (r.misses >= 2) {
          // the new tower counted on by ones: « quarante et un, quarante-deux… cinquante »
          r.hold(true);
          await r.say('On compte ensemble !');
          // the towers before, by tens (recorded clips: « quarante », not « Quarante… »)
          rods.slice(0, k - 1).forEach((x) => x.classList.add('glow'));
          if (k > 1) await r.say(nw(target - 10), { rate: 1 });
          rods.forEach((x) => x.classList.remove('glow'));
          await countFrom(r, [...rods[k - 1].querySelectorAll('.rod-cell')], target - 9);
          r.hold(false);
          if (r.open()) await r.say('Et après ?');
          return;
        }
        await askNext(r);
      });
      return key(target);
    },
    ask(r) {
      return askNext(r);
    },
  };

  /** Pixel counts the towers by tens, each one lighting up, then asks what comes next */
  async function askNext(r: Round): Promise<void> {
    r.bubble('Et après ?');
    r.hold(true);
    for (let i = 0; i < rods.length - 1; i++) {
      rods[i].classList.add('glow');
      await r.say(nw(10 * (i + 1)), { rate: 1 });
    }
    rods.forEach((x) => x.classList.remove('glow'));
    r.hold(false);
    if (r.open()) await r.say('Et après ?');
  }
}

export function line100Game(level: CountLevel): Game {
  const pool = range(level.min, level.max).filter((n) => n % 10 !== 0);
  const key = (n: number) => `count:line:${n}`;
  let n = 21;
  let prev: number | undefined;
  let ticks: HTMLElement[] = [];
  let arrowAt: HTMLElement = h('span');
  const question = 'Quel nombre montre la flèche ?';

  return {
    praise: LOOKED,
    setup(r) {
      n = pickWeighted(pool, key, prev);
      prev = n;
      const base = Math.floor(n / 10) * 10;
      // the whole line from 0 to 100, the window shown below marked on it
      const whole = h('div', { class: 'line-all', 'aria-hidden': 'true' });
      for (let x = 0; x <= 100; x += 10) {
        const t = h('span', { class: 'lt' }, h('span', { class: 'lt-label' }, String(x)));
        t.style.left = `${x}%`;
        whole.append(t);
      }
      const win = h('span', { class: 'line-window' });
      win.style.left = `${base}%`;
      whole.append(win);
      // the zoom: base … base + 10, one tick per number, the two tens written
      const zoom = h('div', { class: 'line-zoom', 'aria-hidden': 'true' });
      ticks = range(0, 10).map((i) => {
        const t = h('span', { class: `zt${i === 0 || i === 10 ? ' ten' : ''}` }, h('span', { class: 'zt-label' }, i === 0 || i === 10 ? String(base + i) : ''));
        t.style.left = `${i * 10}%`;
        return t;
      });
      arrowAt = ticks[n - base];
      arrowAt.append(h('span', { class: 'zt-arrow' }, '▼'));
      zoom.append(h('span', { class: 'zline' }), ...ticks);
      r.stage.classList.add('line-stage');
      r.stage.append(h('div', { class: 'line100' }, whole, zoom));
      r.bubble('Quel nombre ?');
      fixedChoices(r, shuffle(twoDigitChoices(n, level.choices, 11, 99)), async (k, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (k === n) {
          return r.win(el, async () => {
            arrowAt.querySelector('.zt-label')!.textContent = String(n);
            arrowAt.classList.add('found');
            r.bubble(String(n));
            await r.say(`${nw(n)} !`);
          });
        }
        r.miss(el);
        await r.say(`Ça, c'est… ${nw(k)} !`);
        if (r.misses >= 3) return shine(r, numberEl(r, n));
        if (!r.open()) return;
        if (r.misses >= 2) {
          // count the ticks together from the ten before: « trente, trente et un… »
          r.hold(true);
          await r.say('On compte ensemble !');
          await countFrom(r, ticks.slice(0, n - base + 1), base);
          r.hold(false);
          if (r.open()) await r.say(question);
          return;
        }
        await r.say(`Compte les traits à partir de ${nw(base)}. ${question}`);
      });
      return key(n);
    },
    ask(r) {
      r.bubble('Quel nombre ?');
      return r.say(question);
    },
  };
}
