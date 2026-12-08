// Pieces shared by the Compter games (games/counting.ts, games/counting2.ts).
import { DICE, NUMBER_WORDS as W, numberWord } from '../content/counting';
import type { Round } from '../game';
import { COMMON_BLOCKS, type BlockType } from '../state';
import { h, rand, shuffle } from '../ui';
import { plaque } from './reading';

export const blockType = (): BlockType => rand(COMMON_BLOCKS.filter((t) => t !== 'glass'));
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** « un » / « une » */
export const one = (n: number, fem: boolean) => (n === 1 ? (fem ? 'une' : 'un') : W[n]);
/** a number said alone, 0 to 100 */
export const say100 = (n: number) => numberWord(n);

/** how the dots under a written digit show: in full, faint (the child starts reading the digit), or none */
export type Dots = 'full' | 'faint' | undefined;

/** the dots of `n` (1 to 10) laid out as on a die or a domino; ten is two rows of five */
export function dotsEl(n: number): HTMLElement {
  const box = h('span', { class: `dots-of${n === 10 ? ' ten' : ''}`, 'aria-hidden': 'true' });
  if (n === 10) for (let i = 0; i < 10; i++) box.append(h('span', { class: 'dot' }));
  else for (let i = 0; i < 9; i++) box.append(h('span', { class: DICE[n]?.includes(i) ? 'dot' : '' }));
  return box;
}

/** a number answer: its digits, with the dots of the number under them in the first levels */
export function numberButton(k: number, dots?: Dots): HTMLButtonElement {
  if (!dots || k < 1 || k > 10) return plaque(String(k));
  return plaque(String(k), `with-dots dots-${dots}`, String(k), [h('span', { class: 'digit' }, String(k)), dotsEl(k)]);
}

/** Number answers around `target`, inside [lo, hi] (no "7" when counting up to 4). */
export function numberChoices(r: Round, target: number, n: number, lo: number, hi: number, onPick: (k: number, el: HTMLElement) => void, dots?: Dots): void {
  const options = new Set<number>([target]);
  const top = Math.min(hi, target + 3);
  const bottom = Math.max(lo, Math.min(target - 3, top - n + 1));
  for (let guard = 0; options.size < n && guard < 200; guard++) options.add(bottom + Math.floor(Math.random() * (top - bottom + 1)));
  r.choices.classList.add('numbers');
  r.choices.append(...shuffle([...options]).map((k) => answerButton(r, k, onPick, dots)));
}

/** the given number answers, in this order */
export function fixedChoices(r: Round, values: number[], onPick: (k: number, el: HTMLElement) => void, dots?: Dots): void {
  r.choices.classList.add('numbers');
  if (values.some((v) => v >= 10)) r.choices.classList.add('two-digits');
  r.choices.append(...values.map((k) => answerButton(r, k, onPick, dots)));
}

function answerButton(_r: Round, k: number, onPick: (k: number, el: HTMLElement) => void, dots?: Dots): HTMLButtonElement {
  const b = numberButton(k, dots);
  b.onclick = () => onPick(k, b);
  return b;
}

/** after two mistakes, Pixel counts with the child: each thing lights up as its number is said */
export async function countTogether(r: Round, els: Element[], from = 1): Promise<void> {
  if (!r.open() || !els.length) return;
  r.hold(true);
  await r.say('On compte ensemble !');
  for (let i = 0; i < els.length; i++) {
    els[i].classList.add('glow');
    await r.say(say100(i + from), { rate: 1 });
  }
  r.hold(false);
}

/** the last help, after the child was counted with: the right answer shines (as in Lire) */
export async function shine(r: Round, el: Element | null | undefined): Promise<void> {
  if (!el || !r.open()) return;
  el.classList.add('hint');
  await r.say('Regarde celui qui brille !');
}

/** the number button showing `n` */
export const numberEl = (r: Round, n: number) => [...r.choices.querySelectorAll('.choice')].find((e) => e.getAttribute('aria-label') === String(n));

export function shake(el: Element): void {
  el.classList.remove('shake');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('shake');
}
