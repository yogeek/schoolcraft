// Jeux de l'activité « Lire » (contenu : src/content/reading.ts).
//   clap     : la voix dit un mot (image) → taper une fois par syllabe sur le tambour
//   rhyme    : quelle image finit comme le mot ? · initial : laquelle commence pareil ?
//   final    : le son… ! quelle image finit par ce son ? · presence : entends-tu le son… dans ce mot ? (oui / non)
//   blend    : la voix dit les sons un à un → l'image du mot · segment : un coup de tambour par son
//   sound    : la voix dit un son / une syllabe → toucher le bon bloc (une lettre nouvelle est d'abord
//              présentée : son, mot repère, assemblage « fff… a… fa ! »)
//   decode   : une syllabe ou un mot écrit, la voix dit trois réponses → toucher celle qui est écrite
//   word     : la voix dit un mot → toucher le mot écrit
//   build    : la voix dit un mot → poser les syllabes dans l'ordre
//   spell    : la voix dit une syllabe ou un mot → l'écrire avec des lettres (encodage)
//   read     : le mot est écrit, la voix ne le dit pas → toucher la bonne image
//   sentence : lire une phrase → vrai ou faux ?  · riddle : lire une devinette → la bonne image
// La voix ne lit jamais ce que l'enfant doit lire lui-même, sauf pour l'aider après une erreur (et dans
// « decode », où elle dit trois lectures possibles : l'enfant choisit celle qui est écrite).
import { sfx, stopSpeech } from '../audio';
import {
  blendClue,
  blendLine,
  decode,
  DECOY_SYLLABLES,
  finalFound,
  finalQuestion,
  finalSound,
  graphemes,
  LOOKALIKE,
  optionLine,
  PIC_WORDS,
  picPhonemes,
  presenceQuestion,
  presentLine,
  foundLine,
  segments,
  listenLine,
  READING_LEVELS,
  soundCount,
  soundsLine,
  spokenSyllables,
  wordLine,
  type Item,
  type PicWord,
  type Present,
  type ReadingLevel,
  type Riddle,
  type Sentence,
  type SoundCheck,
} from '../content/reading';
import type { Game, Round } from '../game';
import { pickWeighted } from '../state';
import { blockImg, h, rand, reducedMotion, shuffle } from '../ui';

/** A block with a letter, syllable, word or picture on it. */
export function plaque(text: string, cls = '', label = text, content: (Node | string)[] = [text]): HTMLButtonElement {
  return h('button', { class: `choice ${cls}`.trim(), 'aria-label': label }, blockImg('plaque'), h('span', { class: `glyph len${Math.min([...text].length, 4)}` }, ...content));
}

/** The letters of a word, the silent ones in grey (« lou[p] »), as in CP reading books. `from`: where `text` starts in the word. */
export function letters(text: string, mute: number[] | undefined, from = 0): (Node | string)[] {
  if (!mute?.length) return [text];
  // one span for the whole word: in a tile's glyph (a grid) each node would go on a row of its own (« lai » over « t »)
  return [h('span', {}, ...[...text].map((ch, i) => (mute.includes(from + i) ? h('span', { class: 'mute' }, ch) : ch)))];
}

export function picture(pic: string, label: string, cls = ''): HTMLButtonElement {
  return h('button', { class: `choice ${cls}`.trim(), 'aria-label': label }, blockImg('plaque'), h('span', { class: 'glyph pic', 'aria-hidden': 'true' }, pic));
}

const slowly = { rate: 0.75 };

/** the last help: the right answer shines (help grows with each mistake, then the child finds it) */
async function showAnswer(r: Round, el: Element | null | undefined): Promise<void> {
  if (!el || !r.open()) return;
  el.classList.add('hint');
  await r.say('Regarde celui qui brille !');
}

/** a first help: the answers already tried fade away, fewer to choose from (except those still needed later) */
function fadeTried(r: Round, needed: string[] = []): void {
  r.choices.querySelectorAll('.choice.tried').forEach((x) => {
    if (!needed.includes(x.getAttribute('aria-label') ?? '')) x.classList.add('out');
  });
}

/**
 * After a word is found: its syllables appear under the answers and light up one by one as the voice
 * says them, then the whole word (« sa · pin → sapin »).
 */
async function sayWord(r: Round, it: Item): Promise<void> {
  const parts = it.parts && it.parts.length > 1 ? it.parts : null;
  // the voice says the syllables heard (« va… lise »): each lights the written parts it covers
  const spoken = parts ? spokenSyllables(it) : [];
  const strip = h('div', { class: 'syl-strip', 'aria-hidden': 'true' });
  const chips: HTMLElement[] = [];
  let from = 0;
  for (const p of parts ?? []) {
    chips.push(h('span', { class: 'syl' }, ...letters(p, it.mute, from)));
    from += p.length;
  }
  const whole = h('span', { class: 'syl word' }, ...letters(it.text, it.mute));
  strip.append(...chips.flatMap((c, i) => (i ? [h('span', { class: 'syl-dot' }, '·'), c] : [c])), ...(parts ? [h('span', { class: 'syl-eq' }, '→')] : []), whole);
  r.choices.append(strip);
  const steps = spoken.length > 1 ? [...spoken.map((x) => x.chips.map((k) => chips[k])), [whole]] : [[whole]];
  const light = (i: number) =>
    steps.forEach((group, k) =>
      group.forEach((c) => {
        c.classList.toggle('on', k === i);
        if (k < i) c.classList.add('said');
      }),
    );
  await r.say(foundLine(it), { onMark: light, marks: steps.length });
  [...chips, whole].forEach((c) => c.classList.remove('on'));
  whole.classList.add('said');
}

export function readingGame(level: ReadingLevel): Game {
  switch (level.kind) {
    case 'sound':
    case 'word':
    case 'read':
      return choiceGame(level);
    case 'decode':
      return decodeGame(level);
    case 'build':
      return buildGame(level.items, knownAt(level));
    case 'spell':
      return spellGame(level.items, knownAt(level));
    case 'clap':
      return clapGame(level.words, 'syl');
    case 'segment':
      return clapGame(level.words, 'pho');
    case 'rhyme':
    case 'initial':
      return soundPicGame(level.words, level.kind, level.choices);
    case 'final':
      return finalGame(level.words, level.choices);
    case 'blend':
      return blendGame(level.words, level.choices);
    case 'presence':
      return presenceGame(level.checks);
    case 'sentence':
      return sentenceGame(level.sentences);
    case 'riddle':
      return riddleGame(level.riddles);
  }
}

/** what a child can read at a level (codes of `decode()`): decoys are taken among them */
function knownAt(level: ReadingLevel): Set<string> | null {
  const at = READING_LEVELS.indexOf(level);
  if (at < 0) return null;
  return new Set(READING_LEVELS.slice(0, at + 1).flatMap((l) => l.teaches ?? []));
}
const readable = (known: Set<string> | null, text: string) => !known || decode(text).every((c) => known.has(c));

// ---------------------------------------------------------------- a new grapheme, presented
/** the key word with its grapheme in gold (« f » of « fusée ») */
function keyWord(p: Present): (Node | string)[] {
  const at = p.word.indexOf(p.g);
  if (at < 0) return [p.word];
  return [p.word.slice(0, at), h('span', { class: 'lead' }, p.g), p.word.slice(at + p.g.length)];
}

/** the card shown before the question: the letters big, the key word and its picture, the blend */
function presentCard(p: Present): HTMLButtonElement {
  const blend = p.vowel ? h('div', { class: 'present-blend', 'aria-hidden': 'true' }, h('span', { class: 'pb-c' }, p.g), h('span', { class: 'pb-v' }, p.vowel)) : null;
  const card = h(
    'button',
    { class: 'present-card', 'aria-label': `Nouveau son : ${p.g}, comme ${p.word}. Toucher pour passer.` },
    h('span', { class: 'present-g', lang: 'fr' }, p.g),
    h('span', { class: 'present-key' }, h('span', { class: 'present-pic', 'aria-hidden': 'true' }, p.pic), h('span', { class: 'present-word', lang: 'fr' }, ...keyWord(p))),
    ...(blend ? [blend] : []),
  );
  // a tap skips it, even during the level's intro: the question comes at once
  card.onclick = () => {
    if (card.classList.contains('skipped')) return;
    card.classList.add('skipped');
    stopSpeech();
  };
  return card;
}

/**
 * Explicit teaching of a grapheme (CSEN, Kalulu): its sound held, a key word with its picture, then
 * the sound put together with a vowel while the two letters slide together (« fff… a… fa ! »).
 * About five seconds; a tap on the card skips it. The answers wait meanwhile.
 */
async function presentIt(r: Round, p: Present, card: HTMLButtonElement, target: Item): Promise<void> {
  const going = async () => !card.classList.contains('skipped') && (await r.wait(0));
  r.hold(true);
  r.bubble(`« ${p.g} »`);
  card.classList.add('on');
  if (await going()) await r.say(presentLine(p));
  card.classList.remove('on');
  if (p.vowel && (await going())) {
    const blend = card.querySelector('.present-blend');
    const [c, v] = [blend?.querySelector('.pb-c'), blend?.querySelector('.pb-v')];
    blend?.classList.add('shown');
    if ((await r.wait(250)) && (await going())) {
      await r.say(blendLine(p, target.speak), {
        onMark: (i) => {
          c?.classList.toggle('lit', i === 0);
          v?.classList.toggle('lit', i === 1);
          if (i === 2) blend?.classList.add('joined');
        },
        marks: 3,
      });
      blend?.classList.add('joined');
    }
  }
  if (await going()) await r.wait(reducedMotion() ? 200 : 600);
  card.remove();
  r.choices.classList.remove('presenting');
  r.hold(false);
}

// ---------------------------------------------------------------- sound / word / read
/** How alike two items are: shared consonant / vowel / syllable. */
function likeness(a: Item, b: Item): number {
  if (a.parts && b.parts) {
    let s = a.parts.filter((p) => b.parts!.includes(p)).length * 2;
    if (a.parts[0] === b.parts[0]) s += 1;
    if (a.parts[a.parts.length - 1] === b.parts[b.parts.length - 1]) s += 2; // bateau / gâteau : il faut lire le début
    if (a.parts.length === b.parts.length) s += 1;
    return s;
  }
  const cons = (t: string) => t.replace(/[aiouéeny]+$/, '');
  const vow = (t: string) => t.slice(cons(t).length);
  let s = 0;
  if (cons(a.text) && cons(a.text) === cons(b.text)) s += 2;
  if (vow(a.text) === vow(b.text)) s += 2;
  // confusions visuelles classiques
  const pairs = ['bd', 'db', 'pb', 'bp', 'pq', 'mn', 'nm', 'ft', 'tf'];
  if (pairs.includes(a.text[0] + b.text[0])) s += 3;
  return s;
}

const statKey = (it: Item) => `snd:${it.text}`;
/** « o », « au » and « eau » are one sound: a game asks another sound before coming back to it */
const sameSound = (it: Item) => `snd:${it.group ?? it.text}`;

const READ_ASK = 'Lis le mot, et touche la bonne image.';

function choiceGame(level: Extract<ReadingLevel, { items: Item[] }>): Game {
  let target: Item = level.items[0];
  let prev: Item | undefined;
  let answer: HTMLElement | null = null;
  // the new graphemes, presented one before each of the first questions (never in a review question)
  const toPresent = [...(level.present ?? [])];
  let presenting: { p: Present; card: HTMLButtonElement } | null = null;
  // the game planned when its pictures were named first (the imagier): its words, asked in turn,
  // and the pictures the wrong answers are taken from first, so the child knows every name
  let planned: Item[] = [];
  let pictured: Item[] = [];
  let readAsked = 0;

  function distractors(n: number): Item[] {
    // never another way to write the same sound (o, au, eau): both would be right
    const sound = (i: Item) => i.group ?? i.text;
    const differs = (i: Item) => i.text !== target.text && sound(i) !== sound(target);
    // nor a block that holds the sound asked (« toi » when the sound is « oi »), when there are enough others
    const apart = (i: Item) => differs(i) && !(level.kind === 'sound' && i.text.length > target.text.length && i.text.includes(target.text));
    const ok = level.items.filter(apart).length >= n ? apart : differs;
    const known = pictured.filter(ok);
    // the named pictures first; too few of them (short games): all of them, then others
    const others =
      known.length >= n ? known : known.length ? [...known, ...shuffle(level.items.filter((i) => ok(i) && !known.includes(i))).slice(0, n - known.length)] : level.items.filter(ok);
    if (level.similar) {
      // half alike, half random, so it stays fair
      const alike = shuffle([...others]).sort((a, b) => likeness(target, b) - likeness(target, a));
      const strong = alike.slice(0, Math.ceil(n / 2));
      const rest = shuffle(others.filter((o) => !strong.includes(o))).slice(0, n - strong.length);
      return [...strong, ...rest];
    }
    return shuffle(others).slice(0, n);
  }

  async function after(r: Round, el: HTMLElement): Promise<void> {
    r.bubble(`« ${target.text} »`);
    if (target.parts) return sayWord(r, target);
    // a sound or a syllable: its block pulses while it is said
    el.classList.add('saying');
    await r.say(target.example ? `${target.speak}, ${target.example}.` : `${target.speak} !`);
    el.classList.remove('saying');
  }

  const named = (it: Item) => `Celui-là, c'est : ${it.speak}.`;
  const seek = () => `Cherche : ${target.speak}.`;

  async function pick(r: Round, it: Item, el: HTMLElement): Promise<void> {
    if (!r.open()) return;
    sfx.unlock();
    if (it.text === target.text) return r.win(el, () => after(r, el));
    r.miss(el);
    el.classList.add('tried');
    // help grows: name what was touched; then fewer answers and a clue; then the answer shines
    if (level.kind === 'read') {
      await r.say(`Ça, c'est : ${it.speak}. Lis encore le mot !`);
      if (r.misses === 2) {
        fadeTried(r);
        if (target.parts && r.open()) await r.say(listenLine(target));
      }
      if (r.misses >= 3) await showAnswer(r, answer);
    } else if (r.misses >= 3) {
      await r.say(named(it));
      await showAnswer(r, answer);
    } else if (r.misses === 2) {
      await r.say(named(it));
      fadeTried(r);
      if (!r.open()) return;
      // the clue: the syllables of the word, or the sound with its word
      if (target.parts && target.parts.length > 1) await r.say(listenLine(target));
      else if (target.example) await r.say(`${target.speak}, ${target.example}.`);
      else {
        // a syllable: its consonant, then its vowel (« fe… i… fi ! »)
        const blend = blendClue(level.present, target);
        await r.say(blend ?? seek());
      }
    } else {
      await r.say(`${named(it)} Essaie encore !`);
      if (r.open()) await r.say(seek());
    }
  }

  return {
    praise: level.kind === 'read' ? ['Bien lu !', 'Bravo, tu as lu le mot !', 'Super lecture !', 'Oui, bravo !'] : undefined,
    preview:
      level.kind === 'read'
        ? (rounds) => {
            const pool = level.items.filter((it) => it.pic);
            for (let k = 0; k < Math.min(rounds, pool.length, 8); k++) planned.push(pickWeighted(pool, statKey, planned[k - 1], sameSound));
            pictured = [...planned];
            return planned.map((it) => ({ pic: it.pic!, word: it.speak }));
          }
        : undefined,
    setup(r) {
      const p = !r.review && toPresent.length ? toPresent.shift()! : null;
      const shown = p ? level.items.filter((it) => it.text === p.target) : [];
      const next = !r.review && !shown.length ? planned.shift() : undefined;
      target = next ?? pickWeighted(shown.length ? shown : level.items, statKey, prev, sameSound);
      prev = target;
      presenting = p ? { p, card: presentCard(p) } : null;
      if (presenting) {
        r.stage.append(presenting.card);
        r.choices.classList.add('presenting');
      }
      r.choices.classList.add(`kind-${level.kind}`);
      if (level.kind === 'read') {
        r.bubble('Lis le mot !');
        r.stage.append(h('div', { class: 'word-card', lang: 'fr', 'aria-label': target.text }, ...letters(target.text, target.mute)));
        r.choices.append(...shuffle([target, ...distractors(level.choices - 1)]).map((it) => {
          const b = picture(it.pic ?? '?', it.text);
          b.onclick = () => void pick(r, it, b);
          if (it === target) answer = b;
          return b;
        }));
      } else {
        r.bubble('Écoute bien…');
        r.choices.append(
          ...shuffle([target, ...distractors(level.choices - 1)]).map((it) => {
            const text = level.mixedCase && Math.random() < 0.5 ? it.text.toUpperCase() : it.text;
            const b = plaque(text, '', text, text === it.text ? letters(text, it.mute) : [text]);
            b.onclick = () => void pick(r, it, b);
            if (it === target) answer = b;
            return b;
          }),
        );
      }
      return statKey(target);
    },
    async ask(r) {
      if (presenting) {
        const { p, card } = presenting;
        presenting = null;
        await presentIt(r, p, card, target);
        if (!(await r.wait(100))) return;
      }
      // never print the answer before the child finds it (except in "read" mode, where reading IS the task)
      switch (level.kind) {
        case 'sound':
          r.bubble('Écoute bien…');
          return r.say(`Touche le bloc qui fait le son : ${target.speak} !`);
        case 'word':
          r.bubble('Écoute bien…');
          return r.say(`Touche le mot : ${target.speak} !`);
        default:
          r.bubble('Lis le mot !');
          // the level intro has just said it (Lire 19, 26): not twice in a row
          if (!readAsked++ && level.intro.endsWith(READ_ASK)) return Promise.resolve();
          return r.say(READ_ASK);
      }
    },
  };
}

// ---------------------------------------------------------------- written → oral (decode)
const isWord = (it: Item) => !!it.parts && it.parts.length > 1;

/** a written syllable or word; the voice says three readings in turn, the child touches the one written */
function decodeGame(level: Extract<ReadingLevel, { items: Item[] }>): Game {
  let target: Item = level.items[0];
  let prev: Item | undefined;
  let options: { it: Item; el: HTMLElement }[] = [];
  let card: HTMLElement | null = null;
  const key = (it: Item) => `dec:${it.text}`;

  /** the three readings, each button lighting up while it is said */
  async function name(r: Round): Promise<void> {
    for (const [i, o] of options.entries()) {
      if (o.el.classList.contains('out')) continue;
      if (!(await r.wait(0))) break;
      o.el.classList.add('naming');
      await r.say(optionLine(i, o.it));
      o.el.classList.remove('naming');
      if (!(await r.wait(200))) break;
    }
    options.forEach((o) => o.el.classList.remove('naming'));
  }

  /** the help after a 2nd mistake: the written word cut into its sounds (graphemes), in two colours */
  function split(): void {
    if (!card) return;
    const segs = segments(target.text, target.mute);
    const kids: (Node | string)[] = [];
    let at = 0;
    segs.forEach((g, k) => {
      if (g.at > at) kids.push(h('span', { class: 'mute' }, target.text.slice(at, g.at)));
      kids.push(h('span', { class: `gr gr${k % 2}` }, target.text.slice(g.at, g.at + g.len)));
      at = g.at + g.len;
    });
    if (at < target.text.length) kids.push(h('span', { class: 'mute' }, target.text.slice(at)));
    card.replaceChildren(...kids);
    card.classList.add('split');
  }

  async function pick(r: Round, it: Item, el: HTMLElement): Promise<void> {
    if (!r.open()) return;
    sfx.unlock();
    if (it === target) {
      return r.win(el, async () => {
        r.bubble(`« ${target.text} »`);
        if (isWord(target)) return sayWord(r, target);
        el.classList.add('saying');
        await r.say(`${target.speak} !`);
        el.classList.remove('saying');
      });
    }
    r.miss(el);
    el.classList.add('tried');
    // help grows: what was heard; then fewer answers and the word cut into its sounds; then it shines
    if (r.misses >= 3) {
      await showAnswer(r, options.find((o) => o.it === target)?.el);
    } else if (r.misses === 2) {
      fadeTried(r);
      split();
      await r.say('Lis lettre par lettre, puis écoute encore !');
      await name(r);
    } else await r.say(`Ça, c'est : ${it.speak}. Lis encore !`);
  }

  return {
    praise: ['Bien lu !', 'Bravo, tu as lu !', 'Super lecture !', 'Oui, bravo !'],
    setup(r) {
      target = pickWeighted(level.items, key, prev);
      prev = target;
      r.bubble('Lis !');
      card = h('div', { class: 'word-card decode-card', lang: 'fr', 'aria-label': target.text }, ...letters(target.text, target.mute));
      r.stage.append(card);
      // the other readings: syllables with syllables, words with words, and alike (fa / va / fo)
      const others = level.items.filter((x) => x !== target && isWord(x) === isWord(target) && x.speak !== target.speak);
      const alike = shuffle([...others]).sort((a, b) => likeness(target, b) - likeness(target, a));
      const wrong = [alike[0], ...shuffle(alike.slice(1)).slice(0, level.choices - 2)].filter(Boolean);
      r.choices.classList.add('kind-decode');
      options = shuffle([target, ...wrong]).map((it, i) => {
        const b = h(
          'button',
          { class: 'choice listen', 'aria-label': `Réponse ${i + 1}` },
          blockImg('plaque'),
          h('span', { class: 'glyph listen-glyph', 'aria-hidden': 'true' }, h('span', { class: 'listen-ear' }, '🔊'), h('span', { class: 'listen-n' }, String(i + 1))),
        );
        b.onclick = () => void pick(r, it, b);
        return { it, el: b };
      });
      r.choices.append(...options.map((o) => o.el));
      return key(target);
    },
    async ask(r) {
      r.bubble('Lis !');
      await r.say('Lis, puis écoute bien.');
      await name(r);
      if (r.open()) r.bubble('Lequel est écrit ?');
    },
  };
}

// ---------------------------------------------------------------- the sounds of words (GS)
/** the voice names each picture while it lights up (the child cannot read) */
async function namePictures(r: Round, options: { w: PicWord; el: HTMLElement }[]): Promise<void> {
  for (const o of options) {
    if (o.el.classList.contains('out')) continue;
    if (!(await r.wait(0))) break;
    o.el.classList.add('naming');
    await r.say(o.w.word);
    o.el.classList.remove('naming');
    if (!(await r.wait(150))) break;
  }
  options.forEach((o) => o.el.classList.remove('naming'));
}

/** a big ear: touching it says the question again */
const earCard = (label: string) => h('button', { class: 'pic-card ear-card', 'aria-label': label }, h('span', { 'aria-hidden': 'true' }, '👂'));

/** « Le son : lll ! Quelle image finit par ce son ? » (the last sound, not the rhyme: « bol », « fil ») */
function finalGame(words: PicWord[], choices: number): Game {
  let target: PicWord = words[0];
  let prev: PicWord | undefined;
  let options: { w: PicWord; el: HTMLElement }[] = [];
  const key = (w: PicWord) => `fin:${w.word}`;
  const sound = () => finalSound(target);

  return {
    praise: ['Oui, bien écouté !', 'Bravo, super oreille !', 'Oui, bravo !'],
    setup(r) {
      target = pickWeighted(words, key, prev);
      prev = target;
      // wrong pictures: other last sounds, each different, never the same rhyme either
      const wrong: PicWord[] = [];
      for (const w of shuffle(words.filter((x) => x !== target && finalSound(x) !== sound() && x.rime !== target.rime)))
        if (wrong.length < choices - 1 && !wrong.some((x) => finalSound(x) === finalSound(w))) wrong.push(w);
      r.bubble('Écoute la fin !');
      const ear = earCard('Réécouter la question');
      ear.onclick = () => void r.say(finalQuestion(sound()));
      r.stage.append(ear);
      r.choices.classList.add('kind-pic');
      options = shuffle([target, ...wrong]).map((w) => {
        const b = picture(w.pic, w.word);
        b.onclick = async () => {
          if (!r.open()) return;
          sfx.unlock();
          if (w === target) {
            return r.win(b, async () => {
              b.classList.add('naming');
              await r.say(`${w.word}…`);
              b.classList.remove('naming');
              await r.say(finalFound(sound()));
            });
          }
          r.miss(b);
          b.classList.add('tried');
          // help grows: the word touched, slowly; then fewer pictures, named again; then the answer shines
          await r.say(`${w.word}…`, slowly);
          if (r.misses >= 3) await showAnswer(r, options.find((o) => o.w === target)?.el);
          else if (r.misses === 2) {
            fadeTried(r);
            await r.say(finalQuestion(sound()));
            await namePictures(r, options);
          } else {
            await r.say('Écoute bien la fin du mot !');
            await r.say(finalQuestion(sound()));
          }
        };
        return { w, el: b };
      });
      r.choices.append(...options.map((o) => o.el));
      return key(target);
    },
    async ask(r) {
      r.bubble('Écoute la fin !');
      r.hold(true);
      await r.say(finalQuestion(sound()));
      r.hold(false);
      await namePictures(r, options);
    },
  };
}

/** « Écoute : lune. Tu entends le son : lll ? » : oui or non */
function presenceGame(checks: SoundCheck[]): Game {
  let target: SoundCheck = checks[0];
  let prev: SoundCheck | undefined;
  const key = (c: SoundCheck) => `pho:${c.w.word}:${c.p}`;

  return {
    // never « Oui… » before the verdict: the right answer may be « Non »
    praise: ['Bravo, bien écouté !', 'Bravo, super oreille !', 'Super oreille !'],
    yesNo: true,
    setup(r) {
      target = pickWeighted(checks, key, prev);
      prev = target;
      r.bubble('Tu entends le son ?');
      const card = h('button', { class: 'pic-card', 'aria-label': `${target.w.word} : réécouter` }, h('span', { 'aria-hidden': 'true' }, target.w.pic));
      card.onclick = () => void r.say(`Écoute : ${target.w.word}.`);
      r.stage.append(card);
      r.choices.classList.add('kind-truth');
      let right: HTMLElement | undefined;
      const make = (yes: boolean) => {
        const b = h('button', { class: `truth ${yes ? 'yes' : 'no'}`, 'aria-label': yes ? 'Oui' : 'Non' }, h('span', { class: 'truth-icon', 'aria-hidden': 'true' }, yes ? '✔' : '✘'), h('span', {}, yes ? 'Oui' : 'Non'));
        if (yes === target.yes) right = b;
        b.onclick = async () => {
          if (!r.open()) return;
          sfx.unlock();
          if (yes === target.yes) {
            return r.win(b, async () => {
              await r.say(`${target.w.word}…`);
              await r.say(target.yes ? "Oui, on l'entend !" : "Non, on ne l'entend pas !");
            });
          }
          r.miss(b);
          // two answers only: the word again, slowly, and the question; then the answer shines
          if (r.misses >= 2) return showAnswer(r, right);
          await r.say(`${target.w.word}…`, slowly);
          await r.say(presenceQuestion(target.p));
        };
        return b;
      };
      r.choices.append(make(true), make(false));
      return key(target);
    },
    async ask(r) {
      r.bubble('Tu entends le son ?');
      await r.say(`Écoute : ${target.w.word}.`);
      await r.say(presenceQuestion(target.p));
    },
  };
}

/** the voice says the sounds one by one (« fff… é »), a dot lighting up with each: which picture is it? */
function blendGame(words: PicWord[], choices: number): Game {
  let target: PicWord = words[0];
  let prev: PicWord | undefined;
  let options: { w: PicWord; el: HTMLElement }[] = [];
  let beats: HTMLElement | null = null;
  const key = (w: PicWord) => `fus:${w.word}`;

  async function sounds(r: Round): Promise<void> {
    const n = picPhonemes(target).length;
    beats?.replaceChildren(...Array.from({ length: n }, () => h('span', { class: 'beat' })));
    await r.say(soundsLine(target), { onMark: (i) => beats?.children[i]?.classList.add('on'), marks: n });
  }

  return {
    praise: ['Oui, bien assemblé !', 'Bravo, super oreille !', 'Oui, bravo !'],
    setup(r) {
      target = pickWeighted(words, key, prev);
      prev = target;
      const ph = picPhonemes(target).join('');
      // wrong pictures: a word that shares a sound with it (same first or last sound), then others
      const first = picPhonemes(target)[0];
      const last = finalSound(target);
      const near = shuffle(PIC_WORDS.filter((w) => w !== target && picPhonemes(w).join('') !== ph && w.syl.length <= 2 && (picPhonemes(w)[0] === first || finalSound(w) === last)));
      const far = shuffle(words.filter((w) => w !== target && w !== near[0]));
      const wrong = [...near.slice(0, 1), ...far].slice(0, choices - 1);
      r.bubble('Assemble les sons !');
      r.stage.classList.add('clap-stage');
      const ear = earCard('Réécouter les sons');
      ear.onclick = () => {
        if (r.open()) void sounds(r);
      };
      beats = h('div', { class: 'beats', 'aria-hidden': 'true' });
      r.stage.append(ear, beats);
      r.choices.classList.add('kind-pic');
      options = shuffle([target, ...wrong]).map((w) => {
        const b = picture(w.pic, w.word);
        b.onclick = async () => {
          if (!r.open()) return;
          sfx.unlock();
          if (w === target) return r.win(b, () => r.say(wordLine(target.word)));
          r.miss(b);
          b.classList.add('tried');
          // help grows: the picture touched; then fewer pictures, the sounds and the names again; then it shines
          await r.say(`${w.word}…`, slowly);
          if (r.misses >= 3) await showAnswer(r, options.find((o) => o.w === target)?.el);
          else if (r.misses === 2) {
            fadeTried(r);
            await sounds(r);
            await namePictures(r, options);
          } else {
            await r.say('Écoute encore, et colle les sons ensemble !');
            await sounds(r);
          }
        };
        return { w, el: b };
      });
      r.choices.append(...options.map((o) => o.el));
      return key(target);
    },
    async ask(r) {
      r.bubble('Assemble les sons !');
      r.hold(true);
      await sounds(r);
      await r.say('Quelle image ça fait ?');
      r.hold(false);
      await namePictures(r, options);
    },
  };
}

// ---------------------------------------------------------------- build words from syllables
function buildGame(items: Item[], known: Set<string> | null): Game {
  // decoys the child can read (a syllable with a letter not taught yet would be a guess)
  const pool = DECOY_SYLLABLES.filter((s) => readable(known, s));
  let target: Item = items[0];
  let prev: Item | undefined;
  let built = 0;

  return {
    setup(r) {
      target = pickWeighted(items, statKey, prev);
      prev = target;
      built = 0;
      r.bubble('Construis le mot !');
      r.choices.classList.add('kind-build');
      const parts = target.parts!;
      const slots = h('div', { class: 'slots' });
      parts.forEach(() => slots.append(h('div', { class: 'slot-box' })));
      r.stage.append(slots);
      const decoys = shuffle((pool.length >= 4 ? pool : DECOY_SYLLABLES).filter((s) => !parts.includes(s))).slice(0, Math.max(2, 5 - parts.length));
      r.choices.append(
        ...shuffle([...parts, ...decoys]).map((s) => {
          const b = plaque(s);
          b.onclick = async () => {
            if (!r.open() || b.classList.contains('used')) return;
            sfx.unlock();
            if (s === parts[built]) {
              sfx.place();
              b.classList.add('used');
              const box = slots.children[built] as HTMLElement;
              const from = parts.slice(0, built).join('').length;
              box.replaceChildren(blockImg('plaque'), h('span', { class: `glyph len${Math.min(s.length, 4)}` }, ...letters(s, target.mute, from)));
              box.classList.add('filled');
              built++;
              r.choices.querySelectorAll('.hint').forEach((x) => x.classList.remove('hint'));
              if (built === parts.length) {
                return r.win(box, async () => {
                  r.bubble(`« ${target.text} »`);
                  await sayWord(r, target);
                });
              }
            } else {
              r.miss(b);
              b.classList.add('tried');
              await r.say(`Celui-là, c'est : ${s}.`);
              if (r.misses >= 3) {
                // the next syllable shines
                const next = [...r.choices.querySelectorAll<HTMLElement>('.choice:not(.used)')].find((x) => x.getAttribute('aria-label') === parts[built]);
                await showAnswer(r, next);
              } else if (r.misses === 2) {
                fadeTried(r, parts.slice(built));
                if (r.open()) await r.say(`Cherche : ${parts[built]}.`);
              } else if (r.open()) await r.say(listenLine(target));
            }
          };
          return b;
        }),
      );
      return statKey(target);
    },
    ask(r) {
      r.bubble('Construis le mot !');
      return r.say(`Construis le mot : ${target.speak} !`);
    },
  };
}

// ---------------------------------------------------------------- spell with letters (encoding)
/** how the voice says each sound taught in the sound levels (« Cherche : euh. » is recorded for them) */
const SOUNDS = new Map(READING_LEVELS.flatMap((l) => (l.kind === 'sound' ? l.items.map((it) => [it.text, it.speak] as const) : [])));

function spellGame(items: Item[], known: Set<string> | null): Game {
  const knownLetter = (l: string) => !known || known.has(l);
  let target: Item = items[0];
  let prev: Item | undefined;
  let built = 0;
  const key = (it: Item) => `spell:${it.text}`;
  const isWord = (it: Item) => !!it.parts && it.parts.length > 1;

  return {
    praise: ['Bien écrit !', 'Bravo, tu as écrit le mot !', 'Super !', 'Oui, bravo !'],
    setup(r) {
      target = pickWeighted(items, key, prev);
      prev = target;
      built = 0;
      const gs = graphemes(target.text, target.parts);
      r.bubble(isWord(target) ? 'Écris le mot !' : 'Écris la syllabe !');
      r.choices.classList.add('kind-spell');
      const slots = h('div', { class: 'slots letters' });
      gs.forEach(() => slots.append(h('div', { class: 'slot-box' })));
      r.stage.append(slots);
      // pièges : lettres qui se ressemblent, puis d'autres lettres
      const decoys = new Set<string>();
      for (const x of gs) for (const l of LOOKALIKE[x] ?? '') if (!gs.includes(l) && knownLetter(l)) decoys.add(l);
      for (const l of shuffle([...'mlrsfvptaioué'])) if (decoys.size < Math.max(3, 7 - gs.length) && !gs.includes(l) && knownLetter(l)) decoys.add(l);
      const tiles = shuffle([...gs, ...shuffle([...decoys]).slice(0, Math.max(2, 7 - gs.length))]);
      r.choices.append(
        ...tiles.map((t) => {
          const b = plaque(t, 'letter');
          b.onclick = async () => {
            if (!r.open() || b.classList.contains('used')) return;
            sfx.unlock();
            if (t === gs[built]) {
              sfx.place();
              b.classList.add('used');
              const box = slots.children[built] as HTMLElement;
              box.replaceChildren(blockImg('plaque'), h('span', { class: 'glyph len1' }, t));
              box.classList.add('filled');
              built++;
              r.choices.querySelectorAll('.hint').forEach((x) => x.classList.remove('hint'));
              if (built === gs.length) {
                return r.win(box, async () => {
                  r.bubble(`« ${target.text} »`);
                  if (isWord(target)) await sayWord(r, target);
                  else await r.say(`${target.speak} !`);
                });
              }
            } else {
              r.miss(b);
              b.classList.add('tried');
              // help grows: the word again; then fewer letters and its syllables; then the next letter shines
              if (r.misses >= 3) {
                const next = [...r.choices.querySelectorAll<HTMLElement>('.choice:not(.used)')].find((x) => x.getAttribute('aria-label') === gs[built]);
                await showAnswer(r, next);
              } else if (r.misses === 2) {
                fadeTried(r, gs.slice(built));
                // a word: its syllables; a syllable: the sound of the letter to find (« Cherche : a. »)
                const letter = SOUNDS.get(gs[built]);
                if (!r.open()) return;
                if (isWord(target)) await r.say(listenLine(target));
                else if (letter) await r.say(`Cherche : ${letter}.`);
                else await r.say(`${target.speak} !`); // « Le son : sa ! » (no clip for a consonant alone)
              } else await r.say(`Écoute bien : ${target.speak}.`, slowly);
            }
          };
          return b;
        }),
      );
      return key(target);
    },
    ask(r) {
      r.bubble(isWord(target) ? 'Écris le mot !' : 'Écris la syllabe !');
      return r.say(isWord(target) ? `Écris le mot : ${target.speak} !` : `Écris la syllabe : ${target.speak} !`);
    },
  };
}

// ---------------------------------------------------------------- clap the syllables
/** `syl`: one tap per syllable; `pho`: one tap per sound (« chat »: ch, a) */
function clapGame(words: PicWord[], mode: 'syl' | 'pho'): Game {
  let target: PicWord = words[0];
  let prev: PicWord | undefined;
  const pho = mode === 'pho';
  const key = (w: PicWord) => `${pho ? 'seg' : 'clap'}:${w.word}`;
  const units = (w: PicWord) => (pho ? picPhonemes(w).length : w.syl.length);
  const counted = (n: number) => (pho ? soundCount(n) : n === 1 ? 'Une syllabe !' : `${['', '', 'Deux', 'Trois', 'Quatre'][n]} syllabes !`);
  let drum: HTMLButtonElement | null = null;
  /** the drum waits for the end of the instruction (a child taps as soon as it shows) */
  const ready = (on: boolean) => {
    if (!drum) return;
    drum.classList.toggle('waiting', !on);
    drum.setAttribute('aria-disabled', String(!on));
    if (on) {
      drum.classList.remove('hit');
      drum.classList.add('pop');
      drum.addEventListener('animationend', () => drum?.classList.remove('pop'), { once: true });
    }
  };

  return {
    praise: ['Bravo, bien tapé !', 'Super, tu as bien écouté !', 'Oui, bravo !', 'Génial !'],
    setup(r) {
      target = pickWeighted(words, key, prev);
      prev = target;
      let taps = 0;
      let tapSeq = 0;
      const n = units(target);
      r.bubble(pho ? 'Un jeton par son !' : 'Tape les syllabes !');
      const card = h('button', { class: 'pic-card', 'aria-label': `${target.word} : réécouter` }, h('span', { 'aria-hidden': 'true' }, target.pic));
      card.onclick = () => void r.say(`Écoute : ${target.word}.`);
      const beats = h('div', { class: 'beats', 'aria-live': 'polite' });
      r.stage.classList.add('clap-stage');
      r.stage.append(card, beats);
      // sounds are counted with tokens, as in class (the drum is for syllables): the two games must not look alike
      const d = h('button', { class: `drum waiting${pho ? ' pho-token' : ''}`, 'aria-label': pho ? 'Poser un jeton pour un son' : 'Tambour : taper une syllabe', 'aria-disabled': 'true' }, h('span', { 'aria-hidden': 'true' }, pho ? '🔴' : '🥁'));
      drum = d;
      r.choices.classList.add('kind-clap');
      r.choices.append(d);

      const light = async (count: number) => {
        // the syllables in one go (said alone, a syllable could sound English or like an abbreviation),
        // a beat lights up with each
        beats.replaceChildren();
        for (let i = 0; i < count; i++) beats.append(h('span', { class: 'beat' }));
        const on = (i: number) => {
          beats.children[i]?.classList.add('on');
          sfx.drum();
        };
        if (count === 1) on(0);
        else if (pho) await r.say(soundsLine(target), { onMark: on, marks: count });
        else await r.say(`Écoute : ${target.syl.join('… ')}.`, { onMark: on, marks: count });
      };

      d.onclick = async () => {
        if (!r.open() || d.classList.contains('waiting')) return;
        sfx.unlock();
        sfx.drum();
        d.classList.remove('hit', 'pop');
        void d.offsetWidth;
        d.classList.add('hit');
        if (taps >= 6) return;
        taps++;
        // after a mistake the empty boxes show how many syllables: each tap fills the next one
        const empty = beats.querySelector('.beat:not(.on)');
        if (empty) empty.classList.add('on');
        else beats.append(h('span', { class: 'beat on' }));
        const my = ++tapSeq;
        // the child stops tapping (a young child thinks between two syllables): count the taps
        if (!(await r.wait(2200)) || my !== tapSeq || !r.open()) return;
        if (taps === n) {
          return r.win(d, async () => {
            r.bubble(pho ? `${n} son${n > 1 ? 's' : ''}` : `${n} syllabe${n > 1 ? 's' : ''}`);
            await light(n);
            await r.say(`${wordLine(target.word)} ${counted(n)}`);
          });
        }
        r.miss(d);
        r.hold(true);
        // help grows: the syllables again; then their number, and one box per syllable to fill;
        // then Pixel taps them with the child
        await r.say(taps < n ? 'Il en manque !' : "C'est trop !");
        if (r.misses >= 3) await r.say('On compte ensemble !');
        // one syllable: the beat alone does not say the word again (the picture card's clip does)
        if (n === 1) await r.say(`Écoute : ${target.word}.`);
        await light(n);
        if (r.misses >= 2) await r.say(counted(n));
        await r.wait(400);
        beats.replaceChildren();
        if (r.misses >= 2) for (let i = 0; i < n; i++) beats.append(h('span', { class: 'beat' }));
        taps = 0;
        r.hold(false);
        if (r.open()) await r.say(pho ? 'À toi ! Un jeton par son.' : 'À toi ! Tape les syllabes.');
      };
      return key(target);
    },
    async ask(r) {
      r.bubble('Écoute bien…');
      ready(false);
      await r.say(pho ? `Un jeton pour chaque son du mot : ${target.word} !` : `Tape les syllabes du mot : ${target.word} !`);
      ready(true);
      r.bubble(pho ? 'Un jeton par son !' : 'Tape les syllabes !');
    },
  };
}

// ---------------------------------------------------------------- rhymes and first sounds
/** the first sound of a written word, as letters (« ch » of « chat », « c » of « cœur ») */
const firstLetters = (word: string): string => {
  const s = segments(word)[0];
  return s ? word.slice(s.at, s.at + s.len) : '';
};

/**
 * After a first-sound answer is found: the two words written under the pictures, their shared
 * beginning in gold. The task stays a listening one (shown only afterwards), and only when both
 * words start with the same letters: « cadeau » and « kiwi » share a sound, not a letter.
 */
function showOnset(r: Round, a: PicWord, b: PicWord): void {
  const lead = firstLetters(a.word);
  if (!lead || lead !== firstLetters(b.word)) return;
  const written = (w: PicWord) => h('span', { class: 'syl word said' }, h('span', { class: 'lead' }, lead), w.word.slice(lead.length));
  r.choices.append(h('div', { class: 'syl-strip onset-strip', 'aria-label': `${a.word} et ${b.word} commencent par ${lead}` }, written(a), h('span', { class: 'syl-dot' }, '·'), written(b)));
}
function soundPicGame(words: PicWord[], kind: 'rhyme' | 'initial', choices: number): Game {
  const prop = (w: PicWord) => (kind === 'rhyme' ? w.rime : w.onset);
  const key = (w: PicWord) => `${kind === 'rhyme' ? 'rime' : 'onset'}:${w.word}`;
  let model: PicWord = words[0];
  let answer: PicWord = words[0];
  let prev: PicWord | undefined;
  let options: { w: PicWord; el: HTMLElement }[] = [];
  const question = () => (kind === 'rhyme' ? `Quelle image finit comme : ${model.word} ?` : `Quelle image commence comme : ${model.word} ?`);
  // the questions planned when the pictures were named first (the imagier)
  const planned: { model: PicWord; answer: PicWord; wrong: PicWord[] }[] = [];

  /** a question: the model, a picture with the same sound, and wrong ones (another sound, and
   *  not the same last (or first) syllable either) */
  function plan(m: PicWord): { model: PicWord; answer: PicWord; wrong: PicWord[] } {
    const same = PIC_WORDS.filter((w) => w !== m && prop(w) === prop(m));
    const syl = (w: PicWord) => (kind === 'rhyme' ? w.syl[w.syl.length - 1] : w.syl[0]);
    const others = shuffle(PIC_WORDS.filter((w) => w !== m && prop(w) && prop(w) !== prop(m) && syl(w) !== syl(m)));
    const wrong: PicWord[] = [];
    for (const w of others) if (wrong.length < choices - 1 && !wrong.some((x) => prop(x) === prop(w))) wrong.push(w);
    return { model: m, answer: rand(same), wrong };
  }

  /** the voice names each picture while it lights up (the child cannot read) */
  async function name(r: Round): Promise<void> {
    for (const o of options) {
      if (!r.open()) break;
      o.el.classList.add('naming');
      await r.say(o.w.word);
      o.el.classList.remove('naming');
      if (!(await r.wait(150))) break;
    }
    options.forEach((o) => o.el.classList.remove('naming'));
  }

  return {
    praise: kind === 'rhyme' ? ['Oui, ça rime !', 'Bravo, bien écouté !', 'Super oreille !'] : ['Oui, le même son !', 'Bravo, bien écouté !', 'Super oreille !'],
    preview(rounds) {
      // the game is planned now, and the imagier names its model pictures, then its answers
      for (let k = 0; k < Math.min(rounds, words.length); k++) planned.push(plan(pickWeighted(words, key, planned[k - 1]?.model)));
      const pics = [...planned.map((q) => q.model), ...planned.map((q) => q.answer)].filter((w, i, all) => all.indexOf(w) === i);
      return pics.slice(0, 8).map((w) => ({ pic: w.pic, word: w.word }));
    },
    setup(r) {
      const q = (!r.review && planned.shift()) || plan(pickWeighted(words, key, prev));
      model = q.model;
      answer = q.answer;
      const wrong = q.wrong;
      prev = model;
      r.bubble(kind === 'rhyme' ? 'Ça rime ?' : 'Le même début ?');
      const card = h('button', { class: 'pic-card', 'aria-label': `${model.word} : réécouter` }, h('span', { 'aria-hidden': 'true' }, model.pic));
      card.onclick = () => void r.say(`Écoute : ${model.word}.`);
      r.stage.append(card);
      r.choices.classList.add('kind-pic');
      options = shuffle([answer, ...wrong]).map((w) => {
        const b = picture(w.pic, w.word);
        b.onclick = async () => {
          if (!r.open()) return;
          sfx.unlock();
          if (w === answer) {
            return r.win(b, async () => {
              r.bubble(kind === 'rhyme' ? 'Ça rime !' : 'Le même son !');
              // each picture lights up while its word is said
              for (const el of [card, b]) {
                el.classList.add('naming');
                await r.say(`${el === card ? model.word : answer.word}…`);
                el.classList.remove('naming');
              }
              if (kind === 'initial') showOnset(r, model, answer);
              await r.say(kind === 'rhyme' ? 'Ça finit pareil !' : 'Ça commence pareil !');
            });
          }
          r.miss(b);
          b.classList.add('tried');
          await r.say(`${model.word}… ${w.word}…`, slowly);
          if (r.misses >= 3) await showAnswer(r, options.find((o) => o.w === answer)?.el);
          else if (r.misses === 2) {
            // fewer pictures, and the model word again
            fadeTried(r);
            if (r.open()) await r.say(`Écoute : ${model.word}. ${question()}`);
          } else if (r.open()) await r.say(kind === 'rhyme' ? 'Ça ne finit pas pareil. Essaie encore !' : 'Ça ne commence pas pareil. Essaie encore !');
        };
        return { w, el: b };
      });
      r.choices.append(...options.map((o) => o.el));
      return key(model);
    },
    async ask(r) {
      r.bubble(kind === 'rhyme' ? 'Ça rime ?' : 'Le même début ?');
      r.hold(true);
      await r.say(`Écoute : ${model.word}. ${question()}`);
      r.hold(false);
      await name(r);
    },
  };
}

// ---------------------------------------------------------------- true or false
function sentenceGame(sentences: Sentence[]): Game {
  let target: Sentence = sentences[0];
  let prev: Sentence | undefined;
  const key = (s: Sentence) => `phrase:${s.text}`;

  return {
    praise: ['Bien lu !', 'Bravo, tu as compris !', 'Super lecture !'],
    yesNo: true,
    twoChoice: true, // true or false: a first-try success counts half (game.ts)
    setup(r) {
      target = pickWeighted(sentences, key, prev);
      prev = target;
      r.bubble('Lis la phrase !');
      r.stage.append(h('div', { class: 'word-card sentence', lang: 'fr' }, target.text));
      r.choices.classList.add('kind-truth');
      const make = (truth: boolean) => {
        const b = h('button', { class: `truth ${truth ? 'yes' : 'no'}`, 'aria-label': truth ? 'Vrai' : 'Faux' }, h('span', { class: 'truth-icon', 'aria-hidden': 'true' }, truth ? '👍' : '👎'), h('span', {}, truth ? 'Vrai' : 'Faux'));
        b.onclick = async () => {
          if (!r.open()) return;
          sfx.unlock();
          if (truth === target.truth) {
            return r.win(b, async () => {
              await r.say(target.text);
              await r.say(target.truth ? "C'est vrai !" : "C'est faux !");
            });
          }
          r.miss(b);
          // help grows: the voice reads the sentence; then the right answer shines
          if (r.misses >= 2) return showAnswer(r, b.parentElement?.querySelector(`.truth.${target.truth ? 'yes' : 'no'}`));
          await r.say('Écoute bien :');
          await r.say(target.text, slowly);
          if (r.open()) await r.say('Alors : vrai, ou faux ?');
        };
        return b;
      };
      r.choices.append(make(true), make(false));
      return key(target);
    },
    ask(r) {
      r.bubble('Lis la phrase !');
      return r.say('Lis la phrase. Est-ce que c’est vrai, ou faux ?');
    },
  };
}

// ---------------------------------------------------------------- riddles
function riddleGame(riddles: Riddle[]): Game {
  let target: Riddle = riddles[0];
  let prev: Riddle | undefined;
  const key = (x: Riddle) => `devinette:${x.pic}`;

  return {
    praise: ['Bien lu !', 'Bravo, tu as trouvé !', 'Super lecture !'],
    setup(r) {
      target = pickWeighted(riddles, key, prev);
      prev = target;
      r.bubble('Qui suis-je ?');
      r.stage.append(h('div', { class: 'word-card sentence', lang: 'fr' }, target.text));
      r.choices.classList.add('kind-pic');
      let right: HTMLElement | undefined;
      r.choices.append(
        ...shuffle([target.pic, ...target.wrong]).map((pic, i) => {
          const b = picture(pic, `image ${i + 1}`);
          if (pic === target.pic) right = b;
          b.onclick = async () => {
            if (!r.open()) return;
            sfx.unlock();
            if (pic === target.pic) return r.win(b, () => r.say(target.text));
            r.miss(b);
            b.classList.add('tried');
            // the child must read: first a nudge; then the voice reads it, fewer pictures; then the answer shines
            if (r.misses >= 3) return showAnswer(r, right);
            if (r.misses < 2) {
              await r.say('Relis bien la devinette !');
              return;
            }
            fadeTried(r);
            await r.say('Écoute bien :');
            await r.say(target.text, slowly);
          };
          return b;
        }),
      );
      return key(target);
    },
    ask(r) {
      r.bubble('Qui suis-je ?');
      return r.say('Lis la devinette, et touche la bonne image.');
    },
  };
}
