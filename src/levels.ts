// Level progression shared by the activities.
// A session passed with ≥ 80 % of answers right on the first try opens the next level.
import { COUNT_CHAPTERS, COUNT_LEVELS } from './content/counting';
import { READING_CHAPTERS, READING_LEVELS, READING_GRADE_START } from './content/reading';
import { WRITING_CHAPTERS, WRITING_LEVELS } from './content/writing';
import { MAX_ALERTS, save, state, STUCK_GAMES, today, type ActivityId, type Grade } from './state';

export const PASS_RATIO = 0.8;

/** First-try answers needed to pass a game of `rounds` questions: 80 %, but always one mistake
 *  allowed (4 of 5, 5 of 6, and 3 of 4 in the short games). */
export function passMark(rounds: number): number {
  return Math.max(1, rounds - Math.max(1, Math.floor(rounds * (1 - PASS_RATIO) + 1e-9)));
}

interface LevelInfo {
  name: string;
  chapter: number;
}

const LEVELS: Record<ActivityId, LevelInfo[]> = {
  sounds: READING_LEVELS,
  write: WRITING_LEVELS,
  count: COUNT_LEVELS,
};

export const CHAPTERS: Record<ActivityId, string[]> = {
  sounds: READING_CHAPTERS,
  write: WRITING_CHAPTERS,
  count: COUNT_CHAPTERS,
};

export const ACTIVITY_NAMES: Record<ActivityId, string> = { sounds: 'Lire', write: 'Écrire', count: 'Compter' };

export const MAX_LEVEL: Record<ActivityId, number> = {
  sounds: READING_LEVELS.length,
  write: WRITING_LEVELS.length,
  count: COUNT_LEVELS.length,
};

export const LEVEL_NAMES: Record<ActivityId, string[]> = {
  sounds: READING_LEVELS.map((l) => l.name),
  write: WRITING_LEVELS.map((l) => l.name),
  count: COUNT_LEVELS.map((l) => l.name),
};

/** The content object of a level (read optional fields such as `learned` or `kind` defensively). */
export function levelInfo(a: ActivityId, n: number): (LevelInfo & { learned?: unknown; kind?: unknown }) | undefined {
  return LEVELS[a][n - 1];
}

/** Chapter (map section) of a level, 0-based. */
export function chapterOf(a: ActivityId, n: number): number {
  return LEVELS[a][n - 1]?.chapter ?? 0;
}

/** Keep stored levels inside the levels that exist (content can change between versions). */
function clamped(a: ActivityId) {
  const l = state.levels[a];
  const max = MAX_LEVEL[a];
  l.unlocked = Math.min(Math.max(1, l.unlocked), max);
  l.current = Math.min(Math.max(1, l.current), l.unlocked);
  l.frontier = Math.min(Math.max(1, l.frontier || l.current), l.unlocked);
  return l;
}

/** The level the child is working on (the frontier): home's « Niveau N », the daily adventure, the
 *  parents' area. Replaying an older level from the map does not change it. */
export function currentLevel(a: ActivityId): number {
  return clamped(a).frontier;
}

// The map and the reward screen open a chosen level; everything else (the daily adventure, home)
// opens the frontier. The choice is kept for the activity screen opened in the same task only
// (`ctx.go(a)` right after): a screen sent to the pause instead does not keep it for later.
let picked: { a: ActivityId; n: number } | null = null;

/** The child picks a level already reached (map, « Niveau suivant », « Rejouer »); call `ctx.go(a)` right after. */
export function pickLevel(a: ActivityId, n: number): void {
  const l = clamped(a);
  l.current = Math.max(1, Math.min(n, l.unlocked));
  picked = { a, n: l.current };
  queueMicrotask(() => (picked = null));
  save();
}

/**
 * The level the activity screen plays now: the one just picked, or the frontier. A level the child
 * is stuck on (three failed games in a row, `state.stepBack`) is played one level lower, once:
 * `back` is then true (Pixel says « On revoit le niveau d'avant »).
 */
export function levelToPlay(a: ActivityId): { level: number; back: boolean } {
  const l = clamped(a);
  const n = picked?.a === a ? picked.n : l.frontier;
  picked = null;
  const stuck = state.stepBack[a];
  let back = false;
  if (stuck !== undefined) {
    delete state.stepBack[a]; // offered once, on the next game of this activity
    back = stuck === n && n > 1;
  }
  l.current = back ? n - 1 : n;
  save();
  return { level: l.current, back };
}

export function unlockedLevel(a: ActivityId): number {
  return clamped(a).unlocked;
}

/** All the stars won so far, over the three activities (they wake the heroes up). */
export function totalStars(): number {
  let n = 0;
  for (const a of ['sounds', 'write', 'count'] as const) for (const v of state.stars[a]) n += v ?? 0;
  return n;
}

export function starsOf(a: ActivityId, n: number): number {
  return state.stars[a][n - 1] ?? 0;
}

/** Parents: jump straight to any level (unlocks it and every level below; it becomes the frontier). */
export function parentSetLevel(a: ActivityId, n: number): void {
  const l = clamped(a);
  l.current = Math.max(1, Math.min(n, MAX_LEVEL[a]));
  l.unlocked = Math.max(l.unlocked, l.current);
  l.frontier = l.current;
  delete state.stepBack[a];
  save();
}

/** Parent mode: every level of every activity open, the current ones unchanged. */
export function unlockAll(): void {
  for (const a of ['sounds', 'write', 'count'] as const) clamped(a).unlocked = MAX_LEVEL[a];
  save();
}

/** Where a child of each class starts (the levels below stay open, to review). */
export const GRADE_START: Record<Grade, Record<ActivityId, number>> = {
  MS: { sounds: 1, write: 1, count: 1 },
  GS: { sounds: READING_GRADE_START.GS, write: 4, count: 8 },
  CP: { sounds: READING_GRADE_START.CP, write: 6, count: 15 },
};

export const GRADE_NAMES: Record<Grade, string> = { MS: 'Moyenne section', GS: 'Grande section', CP: 'CP' };

/** Parents chose the class: move each activity forward to its starting level (never backwards); true when a level moved. */
export function applyGrade(g: Grade): boolean {
  state.settings.grade = g;
  let moved = false;
  for (const a of Object.keys(GRADE_START[g]) as ActivityId[]) {
    const l = clamped(a);
    const start = Math.min(GRADE_START[g][a], MAX_LEVEL[a]);
    if (l.unlocked < start) {
      l.unlocked = start;
      l.current = start;
    }
    const frontier = Math.max(l.frontier, Math.min(start, l.unlocked));
    if (frontier !== l.frontier) moved = true;
    l.frontier = frontier;
  }
  save();
  return moved;
}

/** An earlier level to slip one review question from (one of the last four levels before). */
export function reviewLevel(n: number, accept: (level: number) => boolean): number | null {
  const options: number[] = [];
  for (let k = Math.max(1, n - 4); k < n; k++) if (accept(k)) options.push(k);
  return options.length ? options[Math.floor(Math.random() * options.length)] : null;
}

export interface SessionResult {
  /** the level played */
  level: number;
  firstTry: number;
  rounds: number;
  passed: boolean;
  /** stars won this time (0–3) */
  stars: number;
  /** the level the child moves to, when they passed and a next level exists */
  next: number | null;
  /** true when `next` was never reached before */
  isNew: boolean;
  /** this is the last level of the activity */
  last: boolean;
  /** this game was the STUCK_GAMES-th failed one in a row on this level: the parents got an alert,
   *  and the next game of the activity goes one level back */
  stuck: boolean;
}

export function endSession(a: ActivityId, levelNo: number, firstTry: number, rounds: number): SessionResult {
  const l = clamped(a);
  const passed = firstTry >= passMark(rounds);
  const stars = passed ? (firstTry === rounds ? 3 : 2) : firstTry * 2 >= rounds ? 1 : 0;
  state.stars[a][levelNo - 1] = Math.max(starsOf(a, levelNo), stars);
  let next: number | null = null;
  let isNew = false;
  if (passed && levelNo < MAX_LEVEL[a]) {
    next = levelNo + 1;
    isNew = next > l.unlocked;
    l.unlocked = Math.max(l.unlocked, next);
    l.current = next;
    // an older level replayed from the map does not move the frontier back
    l.frontier = Math.max(l.frontier, next);
  }
  // a child stuck on a level: after STUCK_GAMES failed games in a row, a note for the parents and,
  // on the next game, the level before (once)
  const streakKey = `${a}:${levelNo}`;
  let stuck = false;
  if (passed) delete state.failStreak[streakKey];
  else {
    const fails = (state.failStreak[streakKey] ?? 0) + 1;
    if (fails >= STUCK_GAMES) {
      stuck = true;
      delete state.failStreak[streakKey];
      if (levelNo > 1) state.stepBack[a] = levelNo;
      state.alerts.push({ activity: a, level: levelNo, day: today(), kind: 'stuck' });
      state.alerts = state.alerts.slice(-MAX_ALERTS);
    } else state.failStreak[streakKey] = fails;
  }
  // fill holes (a level reached by the parents' choice has no stars yet): keep the array dense
  for (let i = 0; i < state.stars[a].length; i++) state.stars[a][i] ??= 0;
  save();
  return { level: levelNo, firstTry, rounds, passed, stars, next, isNew, last: levelNo >= MAX_LEVEL[a], stuck };
}
