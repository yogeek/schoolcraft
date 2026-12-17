// End-of-session screen: stars, blocks won, level reached, then: go on with today's adventure (or
// open its chest), colour a hero, next level / replay.
import { sfx } from '../audio';
import { heroSVG } from '../heroArt';
import { levelInfo, pickLevel, type SessionResult } from '../levels';
import { beginScreen } from '../nav';
import { state, type ActivityId, type BlockType } from '../state';
import { blockImg, bubble, fr, h, mascot, topBar } from '../ui';
import { speakChoices, type Choice } from '../choices';
import { CHOICE_LINES } from '../content/choices';
import { chestReady, missionStrip, nextInMission, openChest } from './chest';
import { readyHero } from './heroes';
import type { Ctx } from './types';

const VERB: Record<ActivityId, string> = { sounds: 'lire', write: 'écrire', count: 'compter' };

/** the social prompt: a word read in the game, read again to an adult (no reward attached) */
export const SOCIAL_LINE = 'Va lire ce mot à un grand !';
/** reading levels where the child reads (or writes) whole words */
const WORD_KINDS = ['read', 'word', 'build', 'spell'];
/** the last reward screen showed the social prompt (never two in a row) */
let socialLast = false;

/** The word to read to an adult, about one passed reading game in three (never two in a row). */
export function socialWord(a: ActivityId, result: SessionResult, found: string, roll = Math.random()): string | null {
  const kind = levelInfo(a, result.level)?.kind;
  const ok = a === 'sounds' && result.passed && typeof kind === 'string' && WORD_KINDS.includes(kind) && /^[a-zà-ÿœ' -]{2,14}$/i.test(found) && !socialLast && roll < 1 / 3;
  socialLast = ok;
  return ok ? found : null;
}

/** What the level taught, when it was passed (`learned` of the content, e.g. « Tu sais lire : ch ! »). */
export function learnedLine(a: ActivityId, result: SessionResult): string {
  const learned = levelInfo(a, result.level)?.learned;
  return result.passed && typeof learned === 'string' ? learned.trim() : '';
}

/**
 * `advanced`: this game moved today's adventure on (its first game of this activity today);
 * `newFriend`: its stars made a hero ready to colour; `found`: the word of the last question found.
 */
export function rewardScreen(prev: Ctx, won: BlockType[], replay: ActivityId, result: SessionResult, { advanced = true, newFriend = false, found = '' } = {}): void {
  // a new screen: the activity's pending speech and timers stop here
  const ctx: Ctx = { go: prev.go, root: prev.root, ...beginScreen(prev.root) };
  sfx.fanfare();
  const n = won.length;
  const blocks = `Tu as gagné ${n} bloc${n > 1 ? 's' : ''} !`;
  const hero = readyHero();
  const next = nextInMission();
  const chest = chestReady();
  // the next step of the adventure is announced once, when this game advanced it: a child who chose to
  // go on with the same activity (« Niveau suivant ») does not hear « on va écrire » after every level
  // (the « Continuer » button still shows the adventure)
  // no question the child cannot answer (« On continue ? »), and never "ton héros" / "tes héros" in speech: voices sometimes glue the words (« tes-z-héros »)
  const invite = [
    newFriend ? 'Tes étoiles réveillent un ami !' : '',
    chest ? "Tu as fini l'aventure du jour : un coffre t'attend !" : next && advanced ? `Maintenant, on va ${VERB[next]} !` : hero ? 'Tu veux colorier un ami ?' : 'Tu peux construire ta maison !',
  ]
    .filter(Boolean)
    .join(' ');
  // what was learned, then (sometimes) a word to read to an adult
  const learned = learnedLine(replay, result);
  const word = socialWord(replay, result, found);
  const extra = [learned, word ? SOCIAL_LINE : ''].filter(Boolean).join(' ');
  const done = extra ? `${blocks} ${extra}` : blocks;
  let title = 'Bravo !';
  let speech: string;
  if (result.next && result.isNew) {
    title = `Niveau ${result.next} débloqué !`;
    speech = `Bravo ! ${done} Et tu passes au niveau ${result.next} ! ${invite}`;
  } else if (result.next) {
    title = `Niveau ${result.next} !`;
    speech = `Bravo ! ${done} On passe au niveau ${result.next}. ${invite}`;
  } else if (result.passed) {
    speech = `Bravo ! ${done} Tu as réussi le dernier niveau ! ${invite}`;
  } else {
    title = 'Bien joué !';
    speech = `Bien joué ! ${blocks} ${result.last ? "Encore un peu d'entraînement et tu réussiras ce niveau !" : "Encore un peu d'entraînement et tu passeras au niveau suivant !"} ${invite}`;
  }

  const loot = h('div', { class: 'loot', 'aria-label': blocks });
  won.forEach((t, i) => {
    const b = blockImg(t);
    b.style.animationDelay = `${i * 120}ms`;
    loot.append(b);
  });
  // the word to read to an adult, big, next to the blocks (no extra row: the screen must fit)
  if (word) loot.append(h('span', { class: 'social-word', lang: 'fr', 'aria-label': fr(`${SOCIAL_LINE} ${word}`) }, word));

  const stars = h('div', { class: 'stars big', role: 'img', 'aria-label': `${result.stars} étoile${result.stars > 1 ? 's' : ''} sur 3` });
  for (let i = 0; i < 3; i++) {
    const s = h('span', { class: i < result.stars ? 'on' : '' }, '★');
    s.style.animationDelay = `${300 + i * 250}ms`;
    stars.append(s);
  }

  const actions = h('div', { class: 'actions' });
  // each button, named by Pixel while it glows (the child may not read them yet)
  const choices: Choice[] = [];
  if (chest) {
    const b = h('button', { class: 'btn big gold' }, 'Le coffre !');
    b.onclick = () => openChest(ctx, () => ctx.go('home'));
    actions.append(b);
    choices.push({ el: b, line: CHOICE_LINES.chest });
  } else if (next) {
    const b = h('button', { class: 'btn big gold' }, 'Continuer', h('span', { class: 'btn-strip' }, missionStrip()));
    b.onclick = () => ctx.go(next);
    actions.append(b);
    choices.push({ el: b, line: CHOICE_LINES.continue });
  }
  const colour = hero
    ? h('button', { class: 'btn big green' }, h('span', { class: 'btn-hero', html: heroSVG(hero, new Set(state.heroes.filled[hero.id] ?? []), 34) }), 'Colorier')
    : h('button', { class: 'btn big green' }, blockImg('wood', 'block mini'), 'Ma maison');
  colour.onclick = () => ctx.go(hero ? 'color' : 'build');
  const again = h('button', { class: 'btn big' }, result.next ? 'Niveau suivant' : 'Rejouer');
  // the next level, or this one again (an older level replayed from the map keeps the frontier)
  again.onclick = () => {
    pickLevel(replay, result.next ?? result.level);
    ctx.go(replay);
  };
  actions.append(colour, again);
  choices.push({ el: colour, line: hero ? CHOICE_LINES.colour : CHOICE_LINES.house }, { el: again, line: result.next ? CHOICE_LINES.next : CHOICE_LINES.again });
  const sayAgain = speakChoices(ctx, speech, choices, 'reward');

  ctx.root.append(
    h(
      'main',
      { class: 'screen reward' },
      topBar(() => ctx.go('home')),
      h('div', { class: 'hero' }, mascot(140, sayAgain), bubble(title)),
      stars,
      loot,
      actions,
    ),
  );
}
