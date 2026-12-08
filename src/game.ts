// Game sessions shared by the three activities (Lire, Écrire, Compter).
//
// A session is a few questions ("rounds"). Each game type only knows how to show a question
// (`setup`, without speaking), how to ask it (`ask`), and calls `r.win()` / `r.miss()`. The engine
// does the rest: progress squares, praise, blocks won at the end (by stars), stats for spaced repetition, the review
// question from an earlier level, the end of the session and the reward screen.
//
// Every question has its own number: speech and timers of an old question never talk over (or
// act on) the next one, and nothing runs once the child left the screen.
import { sfx, type SayOpts } from './audio';
import { endSession, starsOf } from './levels';
import { readyHero } from './screens/heroes';
import { rewardScreen } from './screens/reward';
import type { Ctx } from './screens/types';
import { logGame, logGood, newGame, record, state, type ActivityId } from './state';
import { blockImg, bubble, gameBlocks, giveBlock, h, levelButton, mascot, rand, reducedMotion, setBubble, speakerButton, topBar } from './ui';

/** Options of a right answer. */
export interface WinOpts {
  /** how much a first-try success counts for the item's Leitner box: 0.5 for a question with two
   *  answers only (true/false, compare), where chance alone finds it half the time. Default: 0.5
   *  when the game is `twoChoice`, else 1. */
  weight?: number;
  /** the word found (the reward screen may show it: « Va lire ce mot à un grand ! »); default: the
   *  question's stats key without its prefix (`snd:sapin` → sapin) */
  word?: string;
}

export interface Round {
  /** question material (word, blocks, board…) */
  readonly stage: HTMLElement;
  /** answers */
  readonly choices: HTMLElement;
  bubble(text: string): void;
  /** speak, only while this question is shown */
  say(text: string, opts?: SayOpts): Promise<void>;
  /** this question is shown and waits for an answer */
  open(): boolean;
  /** wait, then tell whether this question is still shown */
  wait(ms: number): Promise<boolean>;
  /** a wrong answer (the first one sends the item back to box 1); `el` shakes */
  miss(el?: Element | null): void;
  /** mistakes on this question so far (the help ladder; a hasty tap answered by « Écoute bien
   *  d'abord… » is not counted here, but it still counts as missed for the stats and the stars) */
  readonly misses: number;
  /** the right answer: praise, then `after` (e.g. say the word), then the next question */
  win(el?: Element | null, after?: () => Promise<void>, opts?: WinOpts): Promise<void>;
  /** block the answers for a moment (an animation is running) */
  hold(on: boolean): void;
  /** this question is a review of an earlier level */
  readonly review: boolean;
}

/** A picture of the level and its name, for the « imagier » shown before a level's first game. */
export interface PreviewItem {
  pic: string;
  /** what the voice says (a word alone: it needs its own clip, see scripts/voice/lines.ts) */
  word: string;
}

export interface Game {
  /** show a new question without speaking; returns the stats key of the question */
  setup(r: Round): string;
  /** speak the question */
  ask(r: Round): Promise<void>;
  /** "listen again" (default: ask again) */
  repeat?(r: Round): Promise<void> | void;
  /** praise fitting this game */
  praise?: string[];
  /** the child answers « oui » or « non » (or vrai / faux): the engine's praise never starts with « Oui »,
   *  which sounded like the verdict before a right « Non » (« Oui ! … Non, on ne l'entend pas ! ») */
  yesNo?: boolean;
  /** no review question in this game (the race keeps its board between turns) */
  noReview?: boolean;
  /** number of questions (default: per activity) */
  rounds?: number;
  /** every question has two answers only (true/false, compare): a first-try success counts half
   *  for the Leitner box (`r.win(…, { weight })` can still set it per question) */
  twoChoice?: boolean;
  /** false: no « Écoute bien d'abord… » for a quick wrong answer (a game whose mistakes are not taps) */
  tapCheck?: boolean;
  /** the pictures of this game, named before a level's first game (the imagier; at most 8 are shown).
   *  Called before the first question with the number of questions: the game then plans its
   *  questions, so every picture named is one the child will see in the game. */
  preview?: (rounds: number) => PreviewItem[];
}

const PRAISE = ['Bravo !', 'Super !', 'Génial !', 'Oui, bien joué !', 'Trop bien !', 'Magnifique !'];
/** a second miss within this time after one is a bounce or a double tap, not a new answer */
const MISS_COOLDOWN_MS = 600;
/** a wrong answer this soon after the question was asked (or while it is asked) was not listened to */
export const HASTY_MS = 1000;
/** two wrong answers this close together: tapping at random */
export const DOUBLE_MISS_MS = 1500;
const LISTEN_FIRST = "Écoute bien d'abord…";
/** said before the pictures of a level's first game */
export const IMAGIER_LINE = 'Regarde les images, et écoute leurs noms !';
const IMAGIER_MAX = 8;

// The « listen first » check is a timing heuristic: in the browser tests (`?mute`, where every
// sentence lasts 60 ms) it is off unless `&hasty` is in the address too. A wrong answer before the
// question was asked at all is always answered by « Écoute bien d'abord… » and the question.
const TAP_CHECK = !(import.meta.env.DEV && /[?&]mute\b/.test(location.search)) || /[?&]hasty\b/.test(location.search);

/** after a mistake: praise the effort, not the child (process praise) */
const RETRY_PRAISE = ['Tu as réessayé, et tu as trouvé !', "Bravo, tu n'as rien lâché !", 'Oui ! En cherchant bien, tu as trouvé.', 'Bien joué, tu as continué !'];

const ROUNDS: Record<ActivityId, number> = { sounds: 6, write: 5, count: 5 };
/** questions per level with the parents' « short games » setting */
export const SHORT_ROUNDS = 4;

/** the number of questions of a game (its own, else 6 / 5, 4 with the parents' « short games ») */
export function roundsOf(activity: ActivityId, game: Game, free = false): number {
  return game.rounds ?? (state.settings.shortGames && !free ? SHORT_ROUNDS : ROUNDS[activity]);
}

export interface SessionSpec {
  activity: ActivityId;
  levelNo: number;
  intro: string;
  game: Game;
  /** a game from an earlier level, for one review question */
  review?: Game | null;
  /** said before « Niveau N. » (the step back of a stuck child) */
  before?: string;
  /** the imagier: pictures named before the intro (a level's first game) */
  preview?: PreviewItem[] | null;
  /** a hero's little game (screens/heroGame.ts), not a level: its own top bar and end, no level
   *  number in the intro, no stars, no blocks, not part of the daily adventure */
  free?: { top: Node; finish(firstTry: number, rounds: number): void };
}

export function runSession(ctx: Ctx, spec: SessionSpec): void {
  const { activity, levelNo, game } = spec;
  const n = roundsOf(activity, game, !!spec.free);
  newGame(); // nothing asked yet: no question comes twice while others are left
  // one review question near the end (spaced, interleaved practice); it does not count for passing
  const plan: Game[] = Array.from({ length: n }, () => game);
  const review = spec.review && !game.noReview ? spec.review : null;
  if (review) plan.splice(n - 1, 0, review);

  let index = 0;
  let firstTry = 0;
  let good = 0;
  let seq = 0;
  let locked = true;
  let held = false;
  /** the help ladder of this question */
  let misses = 0;
  /** any wrong answer on this question (stats, first-try count, praise) */
  let missed = false;
  let key = '';
  let asked = false;
  /** the question is being asked, and when that ended */
  let asking = false;
  let askEnd = 0;
  /** the last counted miss of this question */
  let lastMissAt = 0;
  /** « Écoute bien d'abord… » is being said (the game's help is silenced, answers wait) */
  let listenFirst = false;
  /** it was said for this question already (only once: then mistakes climb the ladder) */
  let listened = false;
  /** the last sentence of the question (the help after a mistake during the intro must end first) */
  let lastSay: Promise<unknown> = Promise.resolve();
  /** the word of the last question of the level found (for the reward screen) */
  let found = '';

  const progress = h('div', { class: 'progress', role: 'img', 'aria-label': `${plan.length} questions` });
  plan.forEach((g) => progress.append(h('span', { class: g === game ? '' : 'review' })));
  const bub = bubble();
  const stage = h('div', { class: 'stage' });
  const choices = h('div', { class: 'choices' });
  const screen = h('main', { class: `screen activity act-${activity}` });
  const fox = mascot(90, () => repeat());
  const repeat = () => {
    if (locked || held || listenFirst) return;
    // during the level intro: ask the question now (the engine would ask it again after the intro)
    if (!asked) return ask();
    void (current().repeat ?? current().ask).call(current(), r);
  };
  const current = () => plan[index];

  screen.append(
    topBar(() => ctx.go('home'), spec.free?.top ?? levelButton(levelNo, () => ctx.go('map', activity))),
    progress,
    h('div', { class: 'hero small' }, fox, bub, speakerButton(repeat)),
    stage,
    choices,
    h('div', { class: 'ground' }),
  );
  ctx.root.append(screen);

  const react = (cls: 'cheer' | 'hmm') => {
    if (reducedMotion()) return;
    fox.classList.remove('cheer', 'hmm');
    void fox.offsetWidth;
    fox.classList.add(cls);
  };

  let r: Round;

  function makeRound(): Round {
    const my = seq;
    const shown = () => ctx.alive() && my === seq;
    // A second tap right after a miss (a double tap, a finger that bounces) must not count as a
    // second mistake: it would cut the first help and jump straight to the next one. Answers stay
    // closed for 600 ms after a miss (less when the help sentence is over sooner). Code that runs in
    // the same task as the miss (the game's own help, `shine()`…) still sees the round open.
    let missAt = 0;
    let missTask = false;
    const cooling = () => missAt > 0 && !missTask && performance.now() - missAt < MISS_COOLDOWN_MS;
    // speech or a pause begun after the miss (the help) reopens the answers once it is over;
    // the question cut short by the help must not
    const settles = () => {
      const at = missAt;
      return <T>(v: T): T => {
        if (at && at === missAt) missAt = 0;
        return v;
      };
    };
    /** a hasty answer: Pixel asks the child to listen, then asks the question (again) */
    const listenFirstThenAsk = () => {
      listened = true;
      listenFirst = true;
      setBubble(bub, LISTEN_FIRST);
      void ctx.say(LISTEN_FIRST).then(async () => {
        if (!shown()) return;
        listenFirst = false;
        missAt = 0;
        if (!(await ctx.wait(120)) || !shown() || locked) return;
        if (!asked) ask();
        else ask(true);
      });
    };
    return {
      stage,
      choices,
      review: current() !== game,
      bubble: (text) => setBubble(bub, text),
      // while « Écoute bien d'abord… » is said, the game's own help is dropped
      say: (text, opts) => {
        if (!shown() || listenFirst) return Promise.resolve();
        const p = ctx.say(text, opts).then(settles());
        lastSay = p;
        return p;
      },
      open: () => shown() && !locked && !held && !cooling() && !listenFirst,
      wait: async (ms) => {
        const done = settles();
        return done(await ctx.wait(ms)) && shown();
      },
      get misses() {
        return misses;
      },
      hold(on) {
        held = on;
      },
      miss(el) {
        if (!shown() || locked || cooling() || listenFirst) return;
        const now = performance.now();
        // not listened: before the question was asked, while it is asked or just after, or a second
        // wrong answer right after the first. Said once per question; tracing slips are not taps.
        const checks = activity !== 'write' && current().tapCheck !== false && !listened;
        const hasty = checks && (!asked || (TAP_CHECK && (asking || now - askEnd < HASTY_MS || (lastMissAt > 0 && now - lastMissAt < DOUBLE_MISS_MS))));
        missAt = now;
        missTask = true;
        queueMicrotask(() => (missTask = false));
        if (!missed) record(key, false); // a question counts as missed once
        missed = true;
        sfx.oops();
        react('hmm');
        if (el) {
          el.classList.remove('shake');
          void (el as HTMLElement).offsetWidth; // restart the CSS animation
          el.classList.add('shake');
        }
        if (hasty) return listenFirstThenAsk();
        misses++;
        lastMissAt = now;
        setBubble(bub, 'Essaie encore !');
      },
      async win(el, after, opts) {
        if (!shown() || locked) return;
        locked = true;
        const isReview = current() !== game;
        if (!missed) {
          record(key, true, opts?.weight ?? (current().twoChoice ? 0.5 : 1));
          if (!isReview) firstTry++;
        }
        if (!isReview) found = opts?.word ?? key.slice(key.indexOf(':') + 1);
        good++;
        logGood();
        sfx.good();
        react('cheer');
        el?.classList.add('good');
        progress.children[index]?.classList.add('done');
        // after the answer was shown (it shines), « Tu as réessayé, et tu as trouvé ! » would not be
        // true: a plain « Oui ! » (praise that does not match what happened can backfire)
        const shownAnswer = el instanceof Element && el.classList.contains('hint');
        const yesNo = current().yesNo;
        const retry = yesNo ? RETRY_PRAISE.filter((p) => !p.startsWith('Oui')) : RETRY_PRAISE;
        const praise = !missed ? rand(current().praise ?? PRAISE) : shownAnswer ? (yesNo ? 'Bravo !' : 'Oui !') : rand(retry);
        setBubble(bub, praise);
        // praise and item are said separately: no liaison can glue them together
        await ctx.say(praise);
        if (after && shown()) await after();
        if ((await ctx.wait(250)) && shown()) next();
      },
    };
  }

  function setupRound(): void {
    seq++;
    locked = false;
    held = false;
    misses = 0;
    missed = false;
    asked = false;
    asking = false;
    listened = false;
    listenFirst = false;
    lastMissAt = 0;
    stage.replaceChildren();
    stage.className = 'stage';
    choices.replaceChildren();
    choices.className = 'choices';
    r = makeRound();
    key = current().setup(r);
  }

  /** ask the question (`again`: as « listen again » does) */
  function ask(again = false): void {
    asked = true;
    asking = true;
    const my = seq;
    const g = current();
    let p: Promise<unknown>;
    if (again) p = Promise.resolve((g.repeat ?? g.ask).call(g, r));
    else if (r.review) {
      setBubble(bub, 'Petite révision !');
      p = r.say('Petite révision !').then(() => (r.open() ? g.ask(r) : undefined));
    } else p = g.ask(r);
    void p.then(() => {
      if (my !== seq) return;
      asking = false;
      askEnd = performance.now();
    });
  }

  /** the help of a mistake made during the intro is over (true), or the screen was left */
  async function settled(): Promise<boolean> {
    for (;;) {
      const p = lastSay;
      await p;
      if (!(await ctx.wait(150))) return false;
      if (p === lastSay) return true;
    }
  }

  function next(): void {
    index++;
    if (index >= plan.length) {
      locked = true;
      const rounds = plan.filter((g) => g === game).length;
      if (spec.free) return spec.free.finish(firstTry, rounds);
      const advanced = logGame(activity);
      // blocks come with the finished game, by its stars: a game that does not beat the level's record brings one
      const before = starsOf(activity, levelNo);
      const hadFriend = readyHero() !== null;
      const result = endSession(activity, levelNo, firstTry, rounds);
      const won = gameBlocks(result.stars, before);
      for (const t of won) giveBlock(t);
      return rewardScreen(ctx, won, activity, result, { advanced, newFriend: !hadFriend && readyHero() !== null, found });
    }
    setupRound();
    ask();
  }

  // the first question is visible right away; it is asked once the level is introduced. A wrong
  // answer during the intro cuts it: the question is asked once the help is over.
  const start = () => {
    setupRound();
    const first = seq;
    const intro = spec.free ? spec.intro : `Niveau ${levelNo}. ${spec.intro}`;
    void ctx.say(spec.before ? `${spec.before} ${intro}` : intro).then(async () => {
      if (!(await settled())) return;
      if (first === seq && !locked && !asked && !listenFirst) ask();
    });
  };
  if (spec.preview?.length) imagier(spec.preview, start);
  else start();

  /** The pictures of the level, named one by one before its first game; a tap skips them. */
  function imagier(items: PreviewItem[], then: () => void): void {
    const list = items.slice(0, IMAGIER_MAX);
    const cards = list.map((p) => h('span', { class: 'choice imagier-card' }, blockImg('plaque'), h('span', { class: 'glyph pic', 'aria-hidden': 'true' }, p.pic)));
    const board = h('button', { class: 'imagier', 'aria-label': 'Les images du niveau : passer' }, ...cards);
    stage.className = 'stage imagier-stage';
    stage.append(board);
    setBubble(bub, 'Les images !');
    let done = false;
    const finish = () => {
      if (done || !ctx.alive()) return;
      done = true;
      stage.replaceChildren();
      then();
    };
    board.onclick = () => {
      sfx.unlock();
      sfx.tap();
      finish();
    };
    void (async () => {
      await ctx.say(IMAGIER_LINE);
      for (let i = 0; i < list.length; i++) {
        if (done || !ctx.alive()) return;
        cards[i].classList.add('saying');
        await ctx.say(list[i].word);
        cards[i].classList.remove('saying');
        if (done || !(await ctx.wait(200))) return;
      }
      if (!done && (await ctx.wait(300))) finish();
    })();
  }
}
