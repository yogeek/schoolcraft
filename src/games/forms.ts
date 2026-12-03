// Écrire, « Trois façons d'écrire » : the same letter as a capital, in script (as printed in books)
// and in cursive (as the child writes it). Pixel shows the letter in one form; the child finds the
// same letter written another way, among three. Help grows with each mistake: Pixel names the letter
// touched and asks again; then the answers tried fade away and Pixel names the letter to find; then
// the right one shines. Once found, the three forms of the letter are shown side by side.
import { sfx } from '../audio';
import { glyph, LETTER_SPEECH, type WritingLevel } from '../content/writing';
import type { Game, Round } from '../game';
import { pickWeighted } from '../state';
import { blockImg, h, shuffle } from '../ui';

export type Form = 'cap' | 'script' | 'cur';
const FORMS: Form[] = ['cap', 'script', 'cur'];

/** the question, by the form to find */
export const FORM_ASK: Record<Form, string> = {
  cap: 'Trouve la même lettre, en capitale !',
  script: 'Trouve la même lettre, en script !',
  cur: 'Trouve la même lettre, en attaché !',
};
const BUBBLE: Record<Form, string> = { cap: 'En capitale ?', script: 'En script ?', cur: 'En attaché ?' };

/** shown form → form to find, in turn, so that every form is shown and looked for */
export const FORM_PAIRS: readonly (readonly [Form, Form])[] = [
  ['cap', 'script'],
  ['script', 'cur'],
  ['cur', 'cap'],
  ['script', 'cap'],
  ['cur', 'script'],
  ['cap', 'cur'],
];

const NS = 'http://www.w3.org/2000/svg';
const name = (c: string) => LETTER_SPEECH[c].name;

/** the face of a block: the letter in one form (cursive is drawn with the strokes the child traces) */
export function formFace(c: string, f: Form): HTMLElement {
  if (f !== 'cur') return h('span', { class: 'glyph' }, f === 'cap' ? c.toUpperCase() : c);
  const gl = glyph('cur', c);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `${(gl.w - 100) / 2} 2 100 98`);
  svg.setAttribute('aria-hidden', 'true');
  for (const d of gl.strokes) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return h('span', { class: 'glyph cursive' }, svg);
}

export function formsGame(level: WritingLevel): Game {
  let target = '';
  let prev: string | undefined;
  let turn = Math.floor(Math.random() * FORM_PAIRS.length);
  let to: Form = 'script';
  let answer: HTMLButtonElement | null = null;
  const key = (c: string) => `write:forms:${c}`;

  /** the last help: the right answer shines */
  async function shine(r: Round): Promise<void> {
    if (!answer || !r.open()) return;
    answer.classList.add('hint');
    await r.say('Regarde celui qui brille !');
  }

  async function pick(r: Round, c: string, b: HTMLButtonElement): Promise<void> {
    if (!r.open()) return;
    sfx.unlock();
    if (c === target) {
      return r.win(b, async () => {
        // the three forms of the letter, side by side
        const strip = h('div', { class: 'form-strip', 'aria-hidden': 'true' }, ...FORMS.map((f) => h('div', { class: `choice static form-${f}` }, blockImg('plaque'), formFace(target, f))));
        r.stage.replaceChildren(strip);
        r.bubble(`${target.toUpperCase()}  ${target}`);
        const s = LETTER_SPEECH[target];
        await r.say(`${s.name}, comme ${s.ex} !`);
      });
    }
    r.miss(b);
    b.classList.add('tried');
    const n = r.misses;
    await r.say(`Ça, c'est la lettre : ${name(c)}.`);
    if (!r.open()) return;
    if (n >= 3) return shine(r);
    if (n === 1) {
      await r.say(FORM_ASK[to]);
      return;
    }
    // fewer answers, and the letter to find is named
    r.choices.querySelectorAll('.choice.tried').forEach((x) => x.classList.add('out'));
    await r.say(`Cherche la lettre : ${name(target)}.`);
    // only the right one is left: show it
    if (r.choices.querySelectorAll('.choice:not(.out)').length === 1) await shine(r);
  }

  return {
    rounds: 5,
    praise: ['Bravo, tu as reconnu la lettre !', 'Bien vu !', 'Oui, bien regardé !', 'Bravo !'],
    setup(r) {
      target = pickWeighted(level.chars, key, prev);
      prev = target;
      const [from, find] = FORM_PAIRS[turn++ % FORM_PAIRS.length];
      to = find;
      r.stage.classList.add('forms-stage');
      r.choices.classList.add('kind-forms');
      r.stage.append(h('div', { class: `choice static form-model form-${from}`, role: 'img', 'aria-label': `la lettre ${name(target)}`, 'data-letter': target }, blockImg('plaque'), formFace(target, from)));
      const others = shuffle(level.chars.filter((c) => c !== target)).slice(0, 2);
      answer = null;
      r.choices.append(
        ...shuffle([target, ...others]).map((c) => {
          const b = h('button', { class: `choice form-${to}`, 'aria-label': `la lettre ${name(c)}`, 'data-letter': c }, blockImg('plaque'), formFace(c, to));
          b.onclick = () => void pick(r, c, b);
          if (c === target) answer = b;
          return b;
        }),
      );
      r.bubble(BUBBLE[to]);
      return key(target);
    },
    ask(r) {
      r.bubble(BUBBLE[to]);
      return r.say(FORM_ASK[to]);
    },
  };
}
