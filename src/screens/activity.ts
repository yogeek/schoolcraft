// The three learning activities share one screen: the session engine (src/game.ts) runs the game
// of the current level, with one review question from an earlier level.
import { COUNT_LEVELS } from '../content/counting';
import { READING_LEVELS } from '../content/reading';
import { WRITING_LEVELS } from '../content/writing';
import { roundsOf, runSession, type Game, type PreviewItem } from '../game';
import { countingGame } from '../games/counting';
import { readingGame } from '../games/reading';
import { writingGame } from '../games/trace';
import { levelToPlay, reviewLevel, starsOf } from '../levels';
import { save, state, type ActivityId } from '../state';
import type { Ctx } from './types';

/** said before the level intro when a stuck child goes one level back (levels.ts: levelToPlay) */
export const STEP_BACK_LINE = "On revoit le niveau d'avant, pour s'entraîner !";

function makeGame(a: ActivityId, n: number): Game {
  switch (a) {
    case 'sounds':
      return readingGame(READING_LEVELS[n - 1]);
    case 'write':
      return writingGame(WRITING_LEVELS[n - 1]);
    case 'count':
      return countingGame(COUNT_LEVELS[n - 1]);
  }
}

function introOf(a: ActivityId, n: number): string {
  return (a === 'sounds' ? READING_LEVELS : a === 'write' ? WRITING_LEVELS : COUNT_LEVELS)[n - 1].intro;
}

/** Levels a review question can come from (the race needs its whole board). */
function canReview(a: ActivityId, n: number): boolean {
  return a !== 'count' || COUNT_LEVELS[n - 1].mode !== 'race';
}

/** reading levels whose pictures are named before their first game: the child picks a picture from
 *  its name (read), or compares the sounds of pictures (rhyme, first sound) */
const PREVIEW_KINDS = ['read', 'rhyme', 'initial'];

/**
 * The pictures of a reading level, for its imagier: the game's own list (`Game.preview`), or the
 * pictures of the level's items / words. Read defensively: the content may change shape.
 */
export function previewOf(n: number, game?: Game, rounds = 6): PreviewItem[] {
  if (game?.preview) return game.preview(rounds);
  const level = READING_LEVELS[n - 1] as unknown as { kind?: string; items?: unknown; words?: unknown } | undefined;
  if (!level || !PREVIEW_KINDS.includes(level.kind ?? '')) return [];
  const out: PreviewItem[] = [];
  const list = Array.isArray(level.items) ? level.items : Array.isArray(level.words) ? level.words : [];
  for (const x of list as { pic?: unknown; word?: unknown; speak?: unknown }[]) {
    const word = typeof x?.word === 'string' ? x.word : typeof x?.speak === 'string' ? x.speak : '';
    if (typeof x?.pic === 'string' && x.pic && word && !out.some((o) => o.pic === x.pic)) out.push({ pic: x.pic, word });
  }
  return out;
}

/** Up to `max` pictures at random (the level may have many). */
function sample<T>(list: T[], max: number): T[] {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, max);
}

export function activityScreen(ctx: Ctx, a: ActivityId): void {
  const { level: n, back } = levelToPlay(a);
  const r = reviewLevel(n, (k) => canReview(a, k));
  const game = makeGame(a, n);
  // the imagier: once per reading level, before its first game (a level already won skips it)
  let preview: PreviewItem[] | null = null;
  if (a === 'sounds' && !state.imagier.includes(n) && starsOf(a, n) === 0) {
    // the game plans its questions now: the pictures named are the ones it will show
    const pics = previewOf(n, game, roundsOf(a, game));
    if (pics.length) {
      preview = sample(pics, 8);
      state.imagier.push(n);
      save();
    }
  }
  runSession(ctx, { activity: a, levelNo: n, intro: introOf(a, n), game, review: r ? makeGame(a, r) : null, before: back ? STEP_BACK_LINE : undefined, preview });
}
