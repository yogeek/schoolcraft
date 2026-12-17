// Jeux de l'activité « Compter » (contenu : src/content/counting.ts).
import { sfx } from '../audio';
import { DICE, NUMBER_WORDS as W, THINGS, numberWord, type CountLevel, type Thing } from '../content/counting';
import { HEROES } from '../content/heroes';
import type { Game, Round } from '../game';
import { heroSVG } from '../heroArt';
import { foxSVG } from '../pixel';
import { COMMON_BLOCKS, pickWeighted, state, type BlockType } from '../state';
import { blockImg, h, rand, reducedMotion, shuffle } from '../ui';
import { byTenGame, doubleGame, giveGame, lengthGame, line100Game, measureGame, numeralGame, ordinalGame, shapeGame, storyGame, tens100Game } from './counting2';
import { blockType, cap, countTogether, numberChoices, numberEl, one, range, shake, shine, type Dots } from './countingKit';
import { plaque } from './reading';

const FLASH_MS = 2000;
const COUNTED = ['Bien compté !', 'Bravo !', 'Super !', 'Oui, bien joué !', 'Génial !'];

export function countingGame(level: CountLevel): Game {
  switch (level.mode) {
    case 'count':
    case 'flash':
    case 'frame':
      return countGame(level);
    case 'compare':
    case 'digits':
      return compareGame(level);
    case 'race':
      return raceGame(level);
    case 'hide':
      return hideGame(level);
    case 'make10':
      return make10Game(level);
    case 'add':
      return addGame(level);
    case 'problem':
      return problemGame(level);
    case 'tens':
      return tensGame(level);
    case 'stick':
      return stickGame(level);
    case 'break':
      return breakGame(level);
    case 'give':
      return giveGame(level);
    case 'numeral':
      return numeralGame(level);
    case 'ordinal':
      return ordinalGame(level);
    case 'shape':
      return shapeGame(level);
    case 'length':
      return lengthGame(level);
    case 'measure':
      return measureGame(level);
    case 'double':
      return doubleGame(level);
    case 'story':
      return storyGame(level);
    case 'tens100':
      return tens100Game(level);
    case 'byten':
      return byTenGame(level);
    case 'line100':
      return line100Game(level);
  }
}

/** the dots under the digits of the first levels (the child cannot read digits yet) */
const dotsOf = (level: CountLevel): Dots => (level.dots ? 'full' : undefined);

// ---------------------------------------------------------------- count, dice, ten-frame
function countGame(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (n: number) => `count:${level.mode}:${n}`;
  let target = 0;
  let prev: number | undefined;
  let counted = 0;
  let flashSeq = 0;
  let pile: HTMLElement = h('div');

  async function flash(r: Round): Promise<void> {
    const my = ++flashSeq;
    pile.classList.remove('covered');
    r.bubble('Regarde bien !');
    await r.say('Regarde bien !');
    if (!(await r.wait(FLASH_MS)) || my !== flashSeq || !r.open()) return;
    pile.classList.add('covered');
    r.bubble('Combien de blocs ?');
    await r.say('Combien y avait-il de blocs ?');
  }

  return {
    praise: COUNTED,
    setup(r) {
      target = pickWeighted(pool, key, prev);
      prev = target;
      counted = 0;
      flashSeq++;
      const type = blockType();
      pile = h('div', { class: 'pile' });
      if (level.mode === 'count') {
        for (let i = 0; i < target; i++) {
          const b = h('button', { class: 'pile-block', 'aria-label': 'bloc' }, blockImg(type));
          b.onclick = () => {
            if (!r.open() || b.classList.contains('counted')) return;
            sfx.tap();
            counted++;
            b.classList.add('counted');
            b.dataset.n = String(counted);
            void r.say(W[counted] ?? String(counted), { rate: 1 });
          };
          pile.append(b);
        }
        r.bubble('Combien de blocs ?');
      } else if (level.mode === 'flash') {
        pile.classList.add('dice', 'covered'); // hidden until "Regarde bien !"
        const cells = DICE[target];
        for (let i = 0; i < 9; i++) pile.append(cells.includes(i) ? h('div', { class: 'pile-block', 'aria-hidden': 'true' }, blockImg(type)) : h('span'));
        r.bubble('Regarde bien !');
      } else {
        pile.classList.add('frame', 'covered');
        for (let i = 0; i < 10; i++) pile.append(h('div', { class: `frame-cell${i < target ? ' full' : ''}`, 'aria-hidden': 'true' }, i < target ? blockImg(type) : ''));
        r.bubble('Regarde bien !');
      }
      r.stage.append(pile);
      numberChoices(r, target, level.choices, Math.max(1, level.min - 1), level.max, async (k, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (k === target) {
          flashSeq++; // stop a pending "hide"
          pile.classList.remove('covered');
          return r.win(el, async () => {
            r.bubble(`Oui, ${target} !`);
            if (level.mode === 'frame' && target > 5) await r.say(`Cinq… et ${W[target - 5]}… ${W[target]} !`);
            else if (level.mode === 'frame' && target === 5) await r.say('Une rangée pleine : cinq !');
            else await r.say(`Il y a ${W[target]} bloc${target > 1 ? 's' : ''} !`);
          });
        }
        r.miss(el);
        if (r.misses >= 2) {
          // the blocks stay in sight and Pixel counts them with the child
          flashSeq++;
          pile.classList.remove('covered');
          pile.querySelectorAll('.counted').forEach((b) => b.classList.remove('counted'));
          counted = 0;
          await r.say(`Ça, c'est le nombre ${W[k]}.`);
          if (r.misses >= 3) return shine(r, numberEl(r, target));
          await countTogether(r, [...pile.querySelectorAll('.pile-block, .frame-cell.full')]);
          if (r.open()) await r.say('Combien y a-t-il de blocs ?');
          return;
        }
        if (level.mode !== 'count') {
          await r.say(`Ça, c'est le nombre ${W[k]}. Regarde encore !`);
          if (r.open()) await flash(r);
          return;
        }
        // help: start the counting again, one by one (and ask again: a child who answered during
        // the level intro has not heard the question yet)
        pile.querySelectorAll('.counted').forEach((b) => b.classList.remove('counted'));
        counted = 0;
        await r.say(`Ça, c'est le nombre ${W[k]}. Compte les blocs avec ton doigt ! Combien y a-t-il de blocs ?`);
      }, dotsOf(level));
      return key(target);
    },
    ask(r) {
      if (level.mode !== 'count') return flash(r);
      r.bubble('Combien de blocs ?');
      return r.say(counted === 0 ? 'Combien y a-t-il de blocs ? Touche-les pour les compter !' : 'Combien y a-t-il de blocs ?');
    },
  };
}

// ---------------------------------------------------------------- the biggest pile / number
function compareGame(level: CountLevel): Game {
  const digits = level.mode === 'digits';
  /** two-digit numbers (up to 99): compared by their tens, then their units */
  const large = level.max > 20;
  const pairs: [number, number][] = [];
  // up to 99, only the pairs worth comparing: the same tens (look at the units), swapped digits
  // (« 34 » and « 43 »), or tens next to each other
  const worth = (a: number, b: number) => {
    const [ta, tb] = [Math.floor(a / 10), Math.floor(b / 10)];
    return ta === tb || ta - tb === 1 || (a % 10) * 10 + ta === b;
  };
  for (let a = level.min; a <= level.max; a++) for (let b = level.min; b < a; b++) if (!large || worth(a, b)) pairs.push([a, b]);
  const key = (p: [number, number]) => `count:${level.mode}:${p[0]}>${p[1]}`;
  let pair: [number, number] = pairs[0];
  let prev: [number, number] | undefined;
  let more = true;
  const word = () => (digits ? (more ? 'le plus grand' : 'le plus petit') : more ? 'le plus' : 'le moins');

  return {
    praise: COUNTED,
    twoChoice: true, // two piles or numbers: a first-try success counts half (game.ts)
    setup(r) {
      pair = pickWeighted(pairs, key, prev);
      prev = pair;
      more = Math.random() < (digits ? 0.75 : 0.7);
      const [big, small] = pair;
      const want = more ? big : small;
      const sides = shuffle([big, small]);
      r.bubble(digits ? (more ? 'Le plus grand ?' : 'Le plus petit ?') : more ? 'Le plus de blocs ?' : 'Le moins de blocs ?');
      r.choices.classList.add('kind-compare');
      r.choices.append(
        ...sides.map((n) => {
          let b: HTMLElement;
          if (digits) b = plaque(String(n), 'big-number');
          else {
            const type = blockType();
            // blocks spread at random in a 3 × 3 grid: the length of a row is no clue
            const cells = shuffle(range(0, 8)).slice(0, n);
            b = h('button', { class: 'pile-choice', 'aria-label': `tas de ${n}` });
            for (let i = 0; i < 9; i++) b.append(cells.includes(i) ? blockImg(type) : h('span'));
          }
          b.onclick = async () => {
            if (!r.open()) return;
            sfx.unlock();
            if (n === want) {
              return r.win(b, async () => {
                r.bubble(more ? `${big} > ${small}` : `${small} < ${big}`);
                if (large) {
                  // « Quarante-deux ! C'est plus grand que… trente-sept ! » (played piece by piece)
                  await r.say(more ? `${cap(numberWord(big))} ! C'est plus grand que… ${numberWord(small)} !` : `${cap(numberWord(small))} ! C'est plus petit que… ${numberWord(big)} !`);
                  return;
                }
                await r.say(more ? `${W[big]}, c'est plus ${small === 1 ? "qu'un" : `que ${W[small]}`} !` : `${W[small]}, c'est moins que ${W[big]} !`);
              });
            }
            r.miss(b);
            // two answers only: the hint first, then the right one shines
            if (r.misses >= 2) return shine(r, [...r.choices.children].find((x) => x !== b));
            // name what was touched, then the question again
            if (!digits) return void (await r.say(`Ce tas a ${n === 1 ? 'un bloc' : `${W[n]} blocs`}. Touche le tas qui a ${word()} de blocs !`));
            if (!large) return void (await r.say(`Ça, c'est ${W[n]}. Touche le nombre ${word()} !`));
            // two-digit numbers: the tens first
            await r.say(`Ça, c'est… ${numberWord(n)} ! Regarde d'abord les dizaines. Touche le nombre ${word()} !`);
          };
          return b;
        }),
      );
      return key(pair);
    },
    ask(r) {
      r.bubble(digits ? (more ? 'Le plus grand ?' : 'Le plus petit ?') : more ? 'Le plus de blocs ?' : 'Le moins de blocs ?');
      return r.say(digits ? `Touche le nombre ${word()} !` : `Touche le tas qui a ${word()} de blocs !`);
    },
  };
}

// ---------------------------------------------------------------- the number race (linear board game)
/** `parts` random numbers in [1, max] adding up to `sum`. */
function split(sum: number, parts: number, max: number): number[] {
  for (let guard = 0; guard < 500; guard++) {
    const out = Array.from({ length: parts }, () => 1 + Math.floor(Math.random() * max));
    const s = out.reduce((a, b) => a + b, 0);
    if (s === sum) return out;
  }
  // fallback: as even as possible
  const out = Array.from({ length: parts }, (_, i) => Math.floor(sum / parts) + (i < sum % parts ? 1 : 0));
  return out.map((v) => Math.min(max, Math.max(1, v)));
}

function raceGame(level: CountLevel): Game {
  const turns = 5;
  const die = level.die ?? 3;
  const end = level.max;
  const mine = split(end, turns, die); // the child reaches the last square on the last turn
  // Pixel's small rolls stay a little behind; a turn where the child made a mistake, Pixel rolls
  // the highest number instead: a child who counts well wins, one who often misses can lose
  const fox = split(Math.max(turns - 1, Math.round(end * 0.6)), turns - 1, die);
  // twice Pixel asks « J'ai bien compté ? »: once honest, once one square too far (the child checks)
  const [slipTurn, checkTurn] = shuffle(range(1, turns - 1)).slice(0, 2);
  let pos = 0;
  let foxPos = 0;
  let turn = 0;
  let rolled = 0;
  let foxWon = false;
  const lastHero = HEROES.find((x) => x.id === state.heroes.done[state.heroes.done.length - 1]);

  return {
    praise: ['Bien compté !', 'Bravo !', 'Super !', 'Oui !'],
    noReview: true,
    rounds: turns,
    setup(r) {
      rolled = 0;
      const roll = mine[turn];
      const target = pos + roll;
      r.bubble('Lance le dé !');
      r.stage.classList.add('race-stage');
      // the board: a line of squares from the start to `end`, ten per row
      const track = h('div', { class: `track${end > 10 ? ' two-rows' : ''}` });
      const squares: HTMLElement[] = [];
      const start = h('div', { class: 'square start', 'aria-label': 'départ' }, h('span', { class: 'sq-label' }, '🏁'));
      squares.push(start);
      for (let n = 1; n <= end; n++) {
        const sq = h('button', { class: `square${n === end ? ' finish' : ''}`, 'aria-label': `case ${n}` }, h('span', { class: 'sq-label' }, String(n)));
        sq.onclick = () => void land(n, sq);
        squares.push(sq);
      }
      if (end > 10) {
        // one path that turns back (11 right under 10): the numbers stay neighbours all along,
        // which is what makes a linear board work; the start sits before 1
        const row1 = h('div', { class: 'track-row' }, start, ...squares.slice(1, 11));
        const row2 = h('div', { class: 'track-row back' }, ...squares.slice(11), h('div', { class: 'square ghost' }));
        track.append(row1, h('div', { class: 'track-turn', 'aria-hidden': 'true' }, '↓'), row2);
      } else track.append(...squares);
      const me = h('div', { class: 'token me', 'aria-hidden': 'true', html: lastHero ? heroSVG(lastHero, 'all', 30) : '' });
      if (!lastHero) me.append(blockImg('gold'), h('span', { class: 'token-star' }, '★'));
      const px = h('div', { class: 'token fox', 'aria-hidden': 'true', html: foxSVG(30) });
      const put = (tok: HTMLElement, at: number) => squares[at].append(tok);
      put(px, foxPos);
      put(me, pos);
      r.stage.append(track);

      const dieBtn = h('button', { class: 'die call', 'aria-label': 'Lancer le dé' }, h('span', { class: 'die-face' }, '?'));
      r.choices.classList.add('kind-race');
      r.choices.append(dieBtn);

      const showFace = (v: number) => {
        const face = h('span', { class: 'die-face dots' });
        for (let i = 0; i < 9; i++) face.append(h('span', { class: DICE[v].includes(i) ? 'dot' : '' }));
        dieBtn.replaceChildren(face);
        dieBtn.setAttribute('aria-label', `Le dé : ${v}`);
      };

      // the die tumbles, then stops on `v` (the child's roll, or Pixel's on its turn)
      const tumble = async (v: number): Promise<boolean> => {
        sfx.roll();
        dieBtn.classList.add('rolling');
        for (let i = 0; i < 6 && !reducedMotion(); i++) {
          showFace(1 + Math.floor(Math.random() * die));
          if (!(await r.wait(80))) return false;
        }
        dieBtn.classList.remove('rolling');
        showFace(v);
        return true;
      };

      dieBtn.onclick = async () => {
        if (!r.open() || rolled) return;
        sfx.unlock();
        dieBtn.classList.remove('call');
        r.hold(true);
        if (!(await tumble(roll))) return;
        rolled = roll;
        r.hold(false);
        r.bubble(`Le dé : ${roll}`);
        await r.say(`${W[roll]} ! Touche la case où tu arrives.`);
      };

      const hop = async (tok: HTMLElement, from: number, to: number, speak: boolean) => {
        for (let n = from + 1; n <= to; n++) {
          put(tok, n);
          sfx.hop();
          if (!reducedMotion()) tok.animate([{ transform: 'translateY(-14px)' }, { transform: 'translateY(0)' }], { duration: 220 });
          squares[n].classList.add('passed');
          if (speak) await r.say(W[n], { rate: 1.05 });
          else if (!(await r.wait(260))) return;
        }
      };

      const land = async (n: number, sq: HTMLElement) => {
        if (!r.open()) return;
        sfx.unlock();
        if (!rolled) {
          shake(dieBtn);
          r.bubble("Lance d'abord le dé !");
          await r.say("Lance d'abord le dé !");
          return;
        }
        if (n !== target) {
          r.miss(sq);
          await r.say(`Tu es sur ${pos === 0 ? 'le départ' : `le ${W[pos]}`}. ${roll === 1 ? "Tu avances d'une case." : `Tu avances de ${W[roll]} cases.`}`);
          if (r.misses >= 3) return shine(r, squares[target]);
          if (r.misses === 1 && r.open()) await r.say('Touche la case où tu arrives.');
          if (r.misses >= 2 && r.open()) {
            // count the squares together, without moving
            r.hold(true);
            for (let k = pos + 1; k <= target; k++) {
              squares[k].classList.add('glow');
              await r.say(W[k], { rate: 1 });
            }
            r.hold(false);
            if (r.open()) await r.say('Touche la dernière case !');
          }
          return;
        }
        squares.forEach((s) => s.classList.remove('glow', 'hint'));
        r.hold(true);
        await hop(me, pos, target, true);
        pos = target;
        r.hold(false);
        turn++;
        await r.win(sq, async () => {
          if (pos >= end) {
            sfx.fanfare();
            if (foxWon) {
              r.bubble('Arrivé !');
              await r.say('Tu as fini la course ! Cette fois, Pixel est arrivé le premier. La prochaine fois, tu gagneras peut-être !');
            } else {
              r.bubble('Gagné !');
              await r.say('Tu as gagné la course ! Bravo !');
            }
            return;
          }
          if (foxWon) return; // Pixel waits at the finish; the child ends the race
          // Pixel's turn: a big roll after a mistake of the child
          const v = r.misses > 0 ? die : (fox[turn - 1] ?? 1);
          r.bubble('À Pixel !');
          dieBtn.classList.add('fox-turn');
          dieBtn.setAttribute('aria-label', 'Pixel lance le dé');
          if (!(await tumble(v))) return;
          r.bubble(`À Pixel : ${v}`);
          await r.say(`À moi ! Le dé dit : ${W[v]}.`);
          const to = Math.min(end, foxPos + v);
          const slip = turn === slipTurn && to + 1 < end; // one square too far (never onto the finish)
          const from = foxPos;
          await hop(px, from, slip ? to + 1 : to, false);
          foxPos = slip ? to + 1 : to;
          if (slip || turn === checkTurn) await check(from, to, v);
          if (foxPos >= end) {
            foxWon = true;
            r.bubble('Pixel est arrivé !');
            await r.say("J'ai gagné la course ! Toi, finis ta course !");
          }
          await r.wait(300);
        });
      };
      /** « J'ai bien compté ? »: the child checks Pixel's move with ✔ or ✘ (no right answer recorded) */
      const check = async (from: number, to: number, v: number): Promise<void> => {
        const slipped = foxPos !== to;
        r.bubble("J'ai bien compté ?");
        const yes = h('button', { class: 'btn big green check-btn', 'aria-label': 'Oui, Pixel a bien compté' }, '✔');
        const no = h('button', { class: 'btn big red check-btn', 'aria-label': "Non, Pixel s'est trompé" }, '✘');
        const row = h('div', { class: 'check-row' }, yes, no);
        dieBtn.style.display = 'none';
        r.choices.append(row);
        const said = r.say("J'ai bien compté ?");
        const ok = await new Promise<boolean>((done) => {
          yes.onclick = () => done(true);
          no.onclick = () => done(false);
        });
        void said;
        sfx.tap();
        row.remove();
        dieBtn.style.display = '';
        if (slipped && !ok) {
          sfx.good();
          r.bubble('Bien vu !');
          await r.say("Oups, tu as raison ! J'ai avancé d'une case de trop.");
          put(px, to);
          foxPos = to;
          return;
        }
        if (!slipped && ok) {
          r.bubble('Merci !');
          await r.say('Oui, bien vérifié !');
          return;
        }
        // the child did not see it, or thought Pixel was wrong: count Pixel's squares together
        await r.say(slipped ? 'Hmm, regarde bien. Je recompte !' : "Si, j'ai bien compté. Regarde !");
        put(px, from);
        for (let n = from + 1; n <= to; n++) {
          put(px, n);
          squares[n].classList.add('glow');
          await r.say(W[n], { rate: 1 });
        }
        for (let n = from + 1; n <= to; n++) squares[n].classList.remove('glow');
        foxPos = to;
        if (slipped) await r.say(`Le dé dit : ${W[v]}. J'avais avancé d'une case de trop !`);
      };
      return `count:race:${target}`;
    },
    ask(r) {
      if (rolled) {
        r.bubble('Où arrives-tu ?');
        return r.say(`Le dé dit : ${W[rolled]}. Touche la case où tu arrives.`);
      }
      r.bubble('Lance le dé !');
      return r.say(turn === 0 ? 'Touche le dé pour le lancer !' : 'À toi ! Lance le dé.');
    },
  };
}

// ---------------------------------------------------------------- the cave (how many are hidden?)
function hideGame(level: CountLevel): Game {
  const pairs: [number, number][] = [];
  for (let n = level.min; n <= level.max; n++) for (let k = 1; k < n; k++) pairs.push([n, k]);
  const key = (p: [number, number]) => `count:hide:${p[0]}-${p[1]}`;
  let pair: [number, number] = pairs[0];
  let prev: [number, number] | undefined;
  let hidden = false;
  let blocks: HTMLElement[] = [];
  let cave: HTMLElement = h('div');

  async function hideThem(r: Round): Promise<void> {
    const [n, k] = pair;
    r.hold(true);
    r.bubble(`Il y a ${n} blocs`);
    await r.say(`Il y a ${W[n]} blocs.`);
    if (!hidden) {
      if (!(await r.wait(300))) return;
      // the last k blocks walk into the cave
      blocks.slice(n - k).forEach((b, i) => setTimeout(() => b.classList.add('in-cave'), i * 160));
      sfx.place();
      if (!(await r.wait(500 + k * 160))) return;
      hidden = true;
      cave.classList.add('full');
    }
    r.hold(false);
    r.bubble('Combien sont cachés ?');
    await r.say(`Il en reste ${W[n - k]} dehors. Combien sont cachés dans la grotte ?`);
  }

  return {
    praise: COUNTED,
    setup(r) {
      pair = pickWeighted(pairs, key, prev);
      prev = pair;
      hidden = false;
      const [n, k] = pair;
      const type = blockType();
      r.stage.classList.add('cave-stage');
      const sign = h('div', { class: 'sign', 'aria-label': `${n} blocs en tout` }, String(n));
      const row = h('div', { class: 'cave-row' });
      blocks = range(1, n).map(() => h('div', { class: 'pile-block small', 'aria-hidden': 'true' }, blockImg(type)));
      row.append(...blocks);
      cave = h('div', { class: 'cave', 'aria-label': 'la grotte' }, h('span', { class: 'cave-q' }, '?'));
      const ghosts = h('div', { class: 'cave-ghosts' });
      for (let i = 0; i < k; i++) ghosts.append(h('span'));
      cave.append(ghosts);
      r.stage.append(sign, h('div', { class: 'cave-scene' }, row, cave));
      r.bubble(`Il y a ${n} blocs`);
      numberChoices(r, k, level.choices, 1, n - 1, async (v, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (v === k) {
          return r.win(el, async () => {
            cave.classList.remove('full');
            cave.classList.add('open');
            blocks.forEach((b) => b.classList.remove('in-cave'));
            r.bubble(`${n - k} + ${k} = ${n}`);
            await r.say(`${k === 1 ? 'Un caché' : `${W[k]} cachés`} ! ${W[n - k]} et ${W[k]}, ça fait ${W[n]}.`);
          });
        }
        r.miss(el);
        await r.say(`Il y avait ${W[n]} blocs. Il en reste ${W[n - k]} dehors.`);
        if (r.misses >= 3) return shine(r, numberEl(r, k));
        // after two mistakes, the hidden places show (count them)
        if (r.misses >= 2) cave.classList.add('hint');
        if (r.open()) await r.say(r.misses >= 2 ? 'Compte les places dans la grotte !' : 'Combien sont cachés ?');
      });
      return key(pair);
    },
    ask(r) {
      return hideThem(r);
    },
  };
}

// ---------------------------------------------------------------- make ten (ten-frame)
function make10Game(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (n: number) => `count:make10:${n}`;
  let n = 5;
  let prev: number | undefined;

  return {
    praise: COUNTED,
    setup(r) {
      n = pickWeighted(pool, key, prev);
      prev = n;
      const type = blockType();
      const frame = h('div', { class: 'pile frame' });
      const empty: HTMLElement[] = [];
      for (let i = 0; i < 10; i++) {
        const cell = h('div', { class: `frame-cell${i < n ? ' full' : ''}`, 'aria-hidden': 'true' }, i < n ? blockImg(type) : '');
        if (i >= n) empty.push(cell);
        frame.append(cell);
      }
      r.stage.append(frame);
      r.bubble(`${n} + ? = 10`);
      numberChoices(r, 10 - n, level.choices, 1, 6, async (v, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (v === 10 - n) {
          return r.win(el, async () => {
            r.bubble(`${n} + ${10 - n} = 10`);
            for (let i = 0; i < empty.length; i++) {
              empty[i].replaceChildren(blockImg('gold'));
              empty[i].classList.add('full', 'new');
              sfx.place();
              await r.say(W[n + i + 1], { rate: 1.05 });
            }
            await r.say(`${W[n]} et ${W[10 - n]}, ça fait dix !`);
          });
        }
        r.miss(el);
        empty.forEach((c) => c.classList.add('glow'));
        if (r.misses >= 3) {
          empty.forEach((c) => c.classList.remove('glow'));
          await shine(r, numberEl(r, 10 - n));
        } else if (r.misses >= 2) {
          empty.forEach((c) => c.classList.remove('glow'));
          await countTogether(r, empty);
          if (r.open()) await r.say('Combien en manque-t-il pour faire dix ?');
        } else await r.say('Compte les cases vides ! Combien en manque-t-il pour faire dix ?');
      });
      return key(n);
    },
    ask(r) {
      r.bubble(`${n} + ? = 10`);
      return r.say(`Il y a ${W[n]} blocs. Combien en manque-t-il pour faire dix ?`);
    },
  };
}

// ---------------------------------------------------------------- additions with two piles
function addGame(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (n: number) => `count:add:${n}`;
  let target = 0;
  let a = 0;
  let prev: number | undefined;

  return {
    praise: COUNTED,
    setup(r) {
      target = pickWeighted(pool, key, prev);
      prev = target;
      a = 1 + Math.floor(Math.random() * (target - 1));
      const typeA = blockType();
      const typeB = rand(COMMON_BLOCKS.filter((t) => t !== 'glass' && t !== typeA));
      const groupA = h('div', { class: 'group' });
      const groupB = h('div', { class: 'group' });
      const pileBlock = (t: BlockType) => {
        const b = h('button', { class: 'pile-block', 'aria-label': 'bloc' }, blockImg(t));
        b.onclick = () => {
          if (!r.open() || b.classList.contains('counted')) return;
          sfx.tap();
          const n = pile.querySelectorAll('.counted').length + 1;
          b.classList.add('counted');
          b.dataset.n = String(n);
          void r.say(W[n] ?? String(n), { rate: 1 });
        };
        return b;
      };
      for (let i = 0; i < a; i++) groupA.append(pileBlock(typeA));
      for (let i = 0; i < target - a; i++) groupB.append(pileBlock(typeB));
      const pile = h('div', { class: 'pile sum' }, groupA, h('div', { class: 'plus', 'aria-hidden': 'true' }, '+'), groupB);
      r.stage.append(pile);
      r.bubble(`${a} + ${target - a} = ?`);
      numberChoices(r, target, level.choices, 1, level.max, async (k, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (k === target) {
          return r.win(el, async () => {
            r.bubble(`${a} + ${target - a} = ${target}`);
            await r.say(`${W[a]}… plus… ${W[target - a]}… ça fait : ${W[target]} !`);
          });
        }
        r.miss(el);
        pile.querySelectorAll('.counted').forEach((b) => b.classList.remove('counted'));
        if (r.misses >= 2) {
          await r.say(`Ça, c'est le nombre ${W[k]}.`);
          if (r.misses >= 3) return shine(r, numberEl(r, target));
          await countTogether(r, [...pile.querySelectorAll('.pile-block')]);
          if (r.open()) await r.say(`Combien font : ${W[a]}… plus… ${W[target - a]} ?`);
          return;
        }
        await r.say(`Ça, c'est le nombre ${W[k]}. Compte tous les blocs avec ton doigt ! Combien font : ${W[a]}… plus… ${W[target - a]} ?`);
      });
      return key(target);
    },
    ask(r) {
      r.bubble(`${a} + ${target - a} = ?`);
      return r.say(`Combien font : ${W[a]}… plus… ${W[target - a]} ?`);
    },
  };
}

// ---------------------------------------------------------------- little story problems
function problemGame(level: CountLevel): Game {
  let thing: Thing = THINGS[0];
  let a = 0;
  let b = 0;
  let sub = false;
  let told = false;
  let items: HTMLElement[] = [];
  const result = () => (sub ? a - b : a + b);
  const qty = (n: number) => (n === 1 ? thing.one : `${W[n]} ${thing.many}`);
  const story = () =>
    sub
      ? [`Pixel a ${qty(a)}.`, thing.gone.replace('{n}', one(b, thing.fem)), 'Combien lui en reste-t-il ?']
      : [`Pixel a ${qty(a)}.`, `Il en trouve ${one(b, thing.fem)} de plus.`, 'Combien en a-t-il maintenant ?'];

  return {
    praise: ['Bravo, problème résolu !', 'Bien calculé !', 'Super !', 'Oui, bravo !'],
    setup(r) {
      thing = rand(THINGS);
      sub = !!level.sub && Math.random() < 0.4;
      if (sub) {
        a = 3 + Math.floor(Math.random() * (level.max - 2)); // 3 … max
        b = 1 + Math.floor(Math.random() * Math.min(4, a - 1));
      } else {
        const total = level.min + Math.floor(Math.random() * (level.max - level.min + 1));
        b = 1 + Math.floor(Math.random() * Math.min(4, total - 1));
        a = total - b;
      }
      told = false;
      const row = h('div', { class: 'things' });
      items = range(1, a).map(() => h('span', { class: 'thing', 'aria-hidden': 'true' }, thing.pic));
      row.append(...items);
      r.stage.classList.add('problem-stage');
      r.stage.append(row);
      r.bubble('Écoute bien…');
      numberChoices(r, result(), level.choices, 0, 10, async (k, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (k === result()) {
          return r.win(el, async () => {
            r.bubble(`${a} ${sub ? '−' : '+'} ${b} = ${result()}`);
            await r.say(`${W[a]} ${sub ? 'moins' : 'plus'} ${W[b]}, ça fait ${W[result()]} !`);
          });
        }
        r.miss(el);
        if (r.misses >= 3) return shine(r, numberEl(r, result()));
        if (r.misses >= 2) {
          await countTogether(r, [...r.stage.querySelectorAll('.thing:not(.gone)')]);
          if (r.open()) await r.say(story()[2]);
          return;
        }
        await r.say(sub ? `Compte les ${thing.many} qui restent !` : `Compte ${thing.fem ? 'toutes' : 'tous'} les ${thing.many} !`);
        if (r.open()) await r.say(story()[2]);
      });
      return `count:problem:${sub ? 'moins' : 'plus'}:${result()}`;
    },
    async ask(r) {
      const [s1, s2, q] = story();
      r.hold(true);
      r.bubble('Écoute bien…');
      await r.say(s1);
      if (!told) {
        told = true;
        if (!(await r.wait(200))) return;
        if (sub) {
          items.slice(a - b).forEach((it, i) => setTimeout(() => it.classList.add('gone'), i * 200));
        } else {
          const row = items[0]?.parentElement;
          row?.append(h('span', { class: 'thing-plus', 'aria-hidden': 'true' }, '+'));
          for (let i = 0; i < b; i++) {
            const it = h('span', { class: 'thing added', 'aria-hidden': 'true' }, thing.pic);
            it.style.animationDelay = `${i * 200}ms`;
            row?.append(it);
          }
        }
        sfx.place();
      }
      await r.say(s2);
      r.hold(false);
      r.bubble(`${a} ${sub ? '−' : '+'} ${b} = ?`);
      await r.say(q);
    },
  };
}

// ---------------------------------------------------------------- ten and more (11–20)
function tensGame(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (n: number) => `count:tens:${n}`;
  let n = 11;
  let prev: number | undefined;

  return {
    praise: COUNTED,
    setup(r) {
      n = pickWeighted(pool, key, prev);
      prev = n;
      const type = blockType();
      const scene = h('div', { class: 'tens' });
      const towers = Math.floor(n / 10);
      for (let t = 0; t < towers; t++) {
        const tower = h('div', { class: 'tower', 'aria-label': 'une tour de dix' });
        for (let i = 0; i < 10; i++) tower.append(blockImg(type));
        tower.append(h('span', { class: 'tower-label' }, '10'));
        scene.append(tower);
      }
      const loose = h('div', { class: 'loose' });
      const singles = range(1, n - towers * 10).map(() => h('div', { class: 'pile-block small', 'aria-hidden': 'true' }, blockImg(type)));
      loose.append(...singles);
      if (singles.length) scene.append(loose);
      r.stage.append(scene);
      r.bubble('Combien de blocs ?');
      numberChoices(r, n, level.choices, level.min, level.max, async (k, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (k === n) {
          return r.win(el, async () => {
            r.bubble(n === 20 ? '10 + 10 = 20' : `10 + ${n - 10} = ${n}`);
            await r.say(n === 20 ? 'Dix et dix : vingt !' : `Dix et ${W[n - 10]} : ${W[n]} !`);
          });
        }
        r.miss(el);
        if (n === 20) {
          if (r.misses >= 2) return shine(r, numberEl(r, n));
          await r.say('Deux tours de dix. Dix, et encore dix ! Combien de blocs en tout ?');
          return;
        }
        if (r.misses >= 3) return shine(r, numberEl(r, n));
        if (r.misses === 1) return void (await r.say('Une tour, c’est dix. Compte à partir de dix ! Combien de blocs en tout ?'));
        await r.say('Une tour, c’est dix. Compte à partir de dix !');
        if (r.open()) {
          r.hold(true);
          await r.say('Dix…');
          for (let i = 0; i < singles.length; i++) {
            singles[i].classList.add('glow');
            await r.say(W[11 + i], { rate: 1 });
          }
          r.hold(false);
          if (r.open()) await r.say('Combien de blocs en tout ?');
        }
      });
      return key(n);
    },
    ask(r) {
      r.bubble('Combien de blocs ?');
      return r.say(n === 20 ? 'Combien de blocs en tout ?' : 'Une tour, c’est dix blocs. Combien de blocs en tout ?');
    },
  };
}

// ---------------------------------------------------------------- number towers (one whole made of units)
// A number is shown as one tower of joined blocks with its number on top: sticking a block on it
// makes the next number (« trois, et encore un : quatre »), cutting it shows its two parts.
// The idea (a number is a whole you can join and cut, rather than the last word of the count)
// follows R. Brissiaud; the look is our own blocks.

/** a number tower: blocks stacked bottom-up (child 0 is the bottom one), its number on top */
function numberTower(type: BlockType, n: number): { tower: HTMLElement; label: HTMLElement; blocks: HTMLElement[] } {
  const label = h('span', { class: 'nt-label' }, String(n));
  const blocks = range(1, n).map(() => h('div', { class: 'nt-block', 'aria-hidden': 'true' }, blockImg(type)));
  const tower = h('div', { class: 'ntower' }, ...blocks, label);
  return { tower, label, blocks };
}

const blocksWord = (n: number) => (n === 1 ? 'un bloc' : `${W[n]} blocs`);

function stickGame(level: CountLevel): Game {
  const pool = range(level.min, level.max);
  const key = (n: number) => `count:stick:${n}`;
  let n = 1;
  let prev: number | undefined;
  let stuck = false;
  let tower: HTMLElement = h('div');
  let label: HTMLElement = h('span');
  let loose: HTMLElement = h('div');
  const question = () => (n === 1 ? 'Un bloc, et encore un. Ça fait combien ?' : `Une tour de ${W[n]}, et encore un bloc. Ça fait combien ?`);

  /**
   * The loose block jumps onto the tower, in an arc. A copy flies above the scene while the tower
   * stays as it is; the real block joins the tower only when the copy lands, so the tower's outline
   * and its number grow at that moment, not before (nothing else moves).
   */
  const stick = async (r: Round): Promise<void> => {
    if (stuck) return;
    stuck = true;
    const home = loose.parentElement;
    const plus = r.stage.querySelector('.nt-plus');
    const join = () => {
      home?.classList.add('nt-left');
      plus?.classList.add('nt-left');
      tower.insertBefore(loose, label);
    };
    if (reducedMotion() || !home) {
      join();
      sfx.place();
      return;
    }
    const from = loose.getBoundingClientRect();
    // where it will sit: measured by putting it there and back, before anything is painted
    tower.insertBefore(loose, label);
    const to = loose.getBoundingClientRect();
    home.append(loose);
    const fly = loose.cloneNode(true) as HTMLElement;
    Object.assign(fly.style, { position: 'fixed', left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, margin: '0', zIndex: '50', pointerEvents: 'none' });
    document.body.append(fly);
    home.classList.add('nt-left');
    plus?.classList.add('nt-left');
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const lift = Math.max(40, to.height);
    const jump = fly.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)`, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
        { transform: `translate(${dx * 0.45}px, ${Math.min(dy, 0) - lift}px)`, offset: 0.5, easing: 'cubic-bezier(0.4, 0, 0.7, 1)' },
        { transform: 'translate(0, 0)' },
      ],
      { duration: 600 },
    );
    await jump.finished.catch(() => undefined);
    tower.insertBefore(loose, label);
    fly.remove();
    sfx.place();
    loose.animate([{ transform: 'scaleY(0.85)', transformOrigin: '50% 100%' }, { transform: 'scaleY(1)', transformOrigin: '50% 100%' }], { duration: 160, easing: 'ease-out' });
  };

  return {
    praise: COUNTED,
    setup(r) {
      n = pickWeighted(pool, key, prev);
      prev = n;
      stuck = false;
      const type = blockType();
      ({ tower, label } = numberTower(type, n));
      loose = h('div', { class: 'nt-block', 'aria-hidden': 'true' }, blockImg(type));
      r.stage.classList.add('nt-stage');
      // the loose block sits in a one-block frame like the tower's, so it keeps its size when it joins
      r.stage.append(h('div', { class: 'nt-scene' }, tower, h('span', { class: 'nt-plus', 'aria-hidden': 'true' }, '+ 1'), h('div', { class: 'ntower nt-loose' }, loose)));
      r.bubble(`${n} + 1 = ?`);
      numberChoices(r, n + 1, level.choices, 1, level.max + 2, async (k, el) => {
        if (!r.open()) return;
        sfx.unlock();
        if (k === n + 1) {
          return r.win(el, async () => {
            await stick(r);
            label.textContent = String(n + 1);
            label.classList.add('nt-new-label');
            r.bubble(`${n} + 1 = ${n + 1}`);
            await r.say(`${cap(W[n])}, et encore un : ${W[n + 1]} !`);
          });
        }
        r.miss(el);
        await r.say(`Ça, c'est le nombre ${W[k]}.`);
        if (r.misses >= 3) return shine(r, numberEl(r, n + 1));
        if (r.misses >= 2) {
          // the block sticks (look and check), and Pixel counts the tower with the child
          await stick(r);
          if (!r.open()) return; // the right answer was touched during the animation
          label.textContent = '?';
          await countTogether(r, [...tower.querySelectorAll('.nt-block')]);
          if (r.open()) await r.say('Combien de blocs dans la tour ?');
          return;
        }
        await r.say(n === 1 ? 'Il y a un bloc. Avec un de plus, ça fait combien ?' : `La tour a ${W[n]} blocs. Avec un de plus, ça fait combien ?`);
      }, dotsOf(level));
      return key(n);
    },
    ask(r) {
      r.bubble(`${n} + 1 = ?`);
      return r.say(stuck ? 'Combien de blocs dans la tour ?' : question());
    },
  };
}

function breakGame(level: CountLevel): Game {
  const pairs: [number, number][] = [];
  for (let n = level.min; n <= level.max; n++) for (let k = 1; k < n; k++) pairs.push([n, k]);
  const key = (p: [number, number]) => `count:break:${p[0]}-${p[1]}`;
  let pair: [number, number] = pairs[0];
  let prev: [number, number] | undefined;
  let busy = false;
  /** the gesture was shown once in this game */
  let demoed = false;
  /** removes the gesture listeners of the previous question (the stage element is kept between questions) */
  let listening: AbortController | null = null;
  /** shows the cutting gesture across the seam above `j` blocks (set by setup) */
  let demo: (j: number, keep?: boolean) => Promise<void> = async () => undefined;
  const want = () => (pair[1] === 1 ? 'Coupe la tour pour garder un seul bloc en bas !' : `Coupe la tour pour garder ${W[pair[1]]} blocs en bas !`);
  /** a seam to show the gesture on that is not the answer (near the top) */
  const demoSeam = () => (pair[1] === pair[0] - 1 ? pair[0] - 2 : pair[0] - 1);

  return {
    praise: ['Bien coupé !', 'Bravo !', 'Super !', 'Oui, bien joué !'],
    setup(r) {
      pair = pickWeighted(pairs, key, prev);
      prev = pair;
      busy = false;
      const [n, k] = pair;
      const type = blockType();
      const scene = h('div', { class: 'nt-scene' });
      const { tower, label, blocks } = numberTower(type, n);
      // the cutting area: the tower with room on both sides for the finger to start and end
      const line = h('div', { class: 'nt-cutline', 'aria-hidden': 'true' });
      const scissors = h('div', { class: 'nt-scissors', 'aria-hidden': 'true' }, '✂️');
      const finger = h('div', { class: 'nt-finger', 'aria-hidden': 'true' }, '👆');
      const zone = h('div', { class: 'nt-cut', role: 'img', 'aria-label': `une tour de ${n} blocs à couper` }, tower, line, scissors, finger);
      const top = h('div', { class: 'ntower nt-top' });
      const topLabel = h('span', { class: 'nt-label' });
      scene.append(zone);
      r.stage.classList.add('nt-stage', 'nt-cutting');
      r.stage.append(scene);
      r.bubble(`Garde ${k} en bas`);

      /** y of the seam above `j` blocks, in the zone (blocks[0] is the bottom one) */
      const seamY = (j: number) => {
        const z = zone.getBoundingClientRect();
        return (blocks[j - 1].getBoundingClientRect().top + blocks[j].getBoundingClientRect().bottom) / 2 - z.top;
      };
      /** the seam nearest to a y in the zone, or 0 when the finger is not along the tower */
      const nearestSeam = (y: number) => {
        const z = zone.getBoundingClientRect();
        const topY = blocks[n - 1].getBoundingClientRect().top - z.top;
        const bottomY = blocks[0].getBoundingClientRect().bottom - z.top;
        const unit = (bottomY - topY) / n;
        if (y < topY + unit * 0.25 || y > bottomY - unit * 0.25) return 0;
        let best = 1;
        for (let j = 2; j < n; j++) if (Math.abs(seamY(j) - y) < Math.abs(seamY(best) - y)) best = j;
        return best;
      };
      const showLine = (j: number, cls = 'preview') => {
        line.className = `nt-cutline ${cls}`;
        line.style.top = `${seamY(j)}px`;
      };
      const hideLine = () => (line.className = 'nt-cutline');

      demo = async (j, keep = false) => {
        if (!r.open()) return;
        const w = zone.clientWidth;
        showLine(j, 'demo');
        finger.style.top = `${seamY(j)}px`;
        finger.classList.add('on');
        if (!reducedMotion()) {
          const a = finger.animate([{ transform: 'translate(0, 0)' }, { transform: `translate(${w - 40}px, 0)` }], { duration: 1300, easing: 'ease-in-out' });
          line.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1300, easing: 'ease-in-out' });
          await a.finished.catch(() => undefined);
        } else await r.wait(1300);
        finger.classList.remove('on');
        if (!keep) hideLine();
      };

      /** split the tower above block `i`: the top piece steps aside, each piece shows its number */
      const split = (i: number) => {
        sfx.place();
        top.replaceChildren(...blocks.slice(i), topLabel);
        topLabel.textContent = String(n - i);
        label.textContent = String(i);
        scene.append(top);
      };
      /** the pieces stick back together (after a wrong cut) */
      const rejoin = (i: number) => {
        for (const b of blocks.slice(i)) tower.insertBefore(b, label);
        top.remove();
        label.textContent = String(n);
      };

      // ---- the gesture: a finger sliding across the tower, from one side to the other.
      // It is caught on the whole question area (a finger often starts far from the tower), and
      // never ignored while Pixel talks or shows the gesture: only a cut being shown blocks it.
      let track: { x: number; y: number }[] | null = null;
      let lastHint = 0;
      listening?.abort();
      listening = new AbortController();
      const on = { signal: listening.signal };
      const local = (e: PointerEvent) => {
        const z = zone.getBoundingClientRect();
        return { x: e.clientX - z.left, y: e.clientY - z.top };
      };
      const moveScissors = (p: { x: number; y: number }) => {
        scissors.style.transform = `translate(${p.x}px, ${p.y}px)`;
      };
      r.stage.addEventListener('pointerdown', (e) => {
        if (!r.open() || busy || !e.isPrimary) return;
        sfx.unlock();
        r.stage.setPointerCapture(e.pointerId);
        track = [local(e)];
        scissors.classList.add('on');
        moveScissors(track[0]);
      }, on);
      r.stage.addEventListener('pointermove', (e) => {
        if (!track || !e.isPrimary) return;
        // a fast finger: the browser merges moves, take them all
        for (const ev of e.getCoalescedEvents?.() ?? [e]) track.push(local(ev));
        const p = local(e);
        moveScissors(p);
        const j = nearestSeam(p.y);
        if (j) showLine(j);
        else hideLine();
      }, on);
      /** the height where the finger crossed the middle of the tower (between two moves if it went fast) */
      const crossingY = (pts: { x: number; y: number }[], mid: number): number | null => {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1];
          const c = pts[i];
          if ((a.x - mid) * (c.x - mid) <= 0 && a.x !== c.x) return a.y + ((c.y - a.y) * (mid - a.x)) / (c.x - a.x);
        }
        return null;
      };
      const end = (e: PointerEvent) => {
        if (!track || !e.isPrimary) return;
        const pts = track;
        track = null;
        scissors.classList.remove('on');
        hideLine();
        if (busy || !r.open()) return;
        const t = tower.getBoundingClientRect();
        const z = zone.getBoundingClientRect();
        const left = t.left - z.left;
        const right = t.right - z.left;
        const xs = pts.map((p) => p.x);
        // across: the slide went over the middle of the tower and covered most of its width
        const span = Math.min(Math.max(...xs), right) - Math.max(Math.min(...xs), left);
        const y = span >= t.width * 0.6 ? crossingY(pts, (left + right) / 2) : null;
        const j = y === null ? 0 : nearestSeam(y);
        if (j) return void cut(j);
        // a tap, or a slide that did not cross the tower: show the gesture again (not a mistake)
        if (Date.now() - lastHint < 3000) return;
        lastHint = Date.now();
        r.bubble('Glisse ton doigt !');
        void r.say('Glisse ton doigt d’un côté à l’autre de la tour !');
        void demo(demoSeam());
      };
      r.stage.addEventListener('pointerup', end, on);
      r.stage.addEventListener('pointercancel', end, on);

      const cut = async (i: number) => {
        if (!r.open() || busy) return;
        blocks.forEach((b) => b.classList.remove('glow'));
        // a cut during the demonstration stops it
        finger.getAnimations().forEach((a) => a.cancel());
        line.getAnimations().forEach((a) => a.cancel());
        finger.classList.remove('on');
        hideLine();
        busy = true;
        split(i);
        if (i === k) {
          return r.win(top, async () => {
            r.bubble(`${k} + ${n - k} = ${n}`);
            await r.say(`${W[k]} et ${W[n - k]}, ça fait ${W[n]}.`);
          });
        }
        r.miss(top);
        r.hold(true);
        await r.say(`Ce morceau a ${blocksWord(i)}.`);
        if (!(await r.wait(600))) return;
        rejoin(i);
        r.hold(false);
        if (r.misses >= 3) {
          // the last help: the cut to make is shown, and its line stays
          busy = false;
          r.bubble('Coupe ici !');
          await Promise.all([r.say('Regarde : coupe ici !'), demo(k, true)]);
          return;
        }
        if (r.misses >= 2) {
          // count from the bottom together, up to the piece to keep (a cut meanwhile still counts)
          busy = false;
          await r.say('On compte ensemble !');
          for (let j = 0; j < k && !top.isConnected; j++) {
            blocks[j].classList.add('glow');
            await r.say(W[j + 1], { rate: 1 });
          }
          if (r.open() && !top.isConnected) await r.say('Coupe juste au-dessus !');
          return;
        }
        busy = false;
        await r.say(k === 1 ? 'Il en faut un seul.' : `Il en faut ${W[k]}.`);
        if (r.open()) await r.say(want());
      };
      return key(pair);
    },
    async ask(r) {
      r.bubble(`Garde ${pair[1]} en bas`);
      await r.say(`Voici une tour de ${W[pair[0]]}. ${want()}`);
      if (demoed || !r.open()) return;
      // the first time, Pixel shows the gesture (on another seam: it does not give the answer)
      demoed = true;
      await Promise.all([r.say('Regarde : on glisse le doigt, comme des ciseaux.'), demo(demoSeam())]);
    },
  };
}
