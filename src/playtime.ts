// Play-time limits chosen by the parents. Only time with the app open and visible counts.
// - per sitting (`settings.limitMin`): a break of 30 minutes or more starts a new sitting;
// - per day (`settings.dayLimitMin`): all the play of the day (`history[today].ms`), until midnight.
// Near either limit (the last 2 minutes) the app stops inviting the child to start something new
// (`nearLimit()`: no glow, no « touche… pour jouer » calls); a parent can allow a little more today.
import { exploring, logTime, save, state, today } from './state';

export const BREAK_MS = 30 * 60 * 1000;
const TICK_MS = 5000;
/** the calls to play are muted this long before a limit */
export const NEAR_MS = 2 * 60_000;
/** per sitting, in minutes (0 = no limit) */
export const SITTING_LIMITS = [0, 10, 15, 20, 30, 45];
/** per day, in minutes (0 = no limit): WHO 2019 says at most one hour before 5, less is better; the French
 *  screens commission (2024) and health ministry (2026) advise an occasional use, with an adult, before 6 */
export const DAY_LIMITS = [0, 15, 20, 30, 45, 60];
/** what « Encore un peu » adds to today's limit */
export const EXTRA_MIN = 10;

export type LimitKind = 'sitting' | 'day';

export interface PlayTimes {
  /** played in this sitting */
  sitMs: number;
  sitLimitMin: number;
  /** played today, minus what the parents added today */
  dayMs: number;
  dayLimitMin: number;
}

/** Which limit is reached (the day's first: it lasts until tomorrow), or null. */
export function limitReached(t: PlayTimes): LimitKind | null {
  if (t.dayLimitMin > 0 && t.dayMs >= t.dayLimitMin * 60_000) return 'day';
  if (t.sitLimitMin > 0 && t.sitMs >= t.sitLimitMin * 60_000) return 'sitting';
  return null;
}

/** Time left before the nearest limit (Infinity without any limit; ≤ 0 once one is reached). */
export function msLeft(t: PlayTimes): number {
  let left = Infinity;
  if (t.dayLimitMin > 0) left = Math.min(left, t.dayLimitMin * 60_000 - t.dayMs);
  if (t.sitLimitMin > 0) left = Math.min(left, t.sitLimitMin * 60_000 - t.sitMs);
  return left;
}

// The daily limit and today's extra time are new fields (V2): read and written through casts, so
// this file works whether or not sanitize() knows them yet.
type V2Settings = { dayLimitMin?: number | null };
type V2State = { dayExtra?: { day: string; min: number } };

/** The daily limit (minutes, 0 = none). */
export function dayLimitMin(): number {
  const v = (state.settings as V2Settings).dayLimitMin;
  return typeof v === 'number' && v > 0 ? v : 0;
}

export function setDayLimit(min: number): void {
  (state.settings as V2Settings).dayLimitMin = min > 0 ? min : null;
  save();
}

/** Minutes the parents added to today's limit (« Encore un peu »). */
export function extraToday(): number {
  const x = (state as unknown as V2State).dayExtra;
  return x && x.day === today() && typeof x.min === 'number' ? x.min : 0;
}

/** A parent allows a little more play today. */
export function addExtraToday(min = EXTRA_MIN): void {
  (state as unknown as V2State).dayExtra = { day: today(), min: extraToday() + min };
  save();
}

/** Time played today. */
export function todayMs(): number {
  return state.history[today()]?.ms ?? 0;
}

function times(): PlayTimes {
  return { sitMs: state.play.ms, sitLimitMin: state.settings.limitMin, dayMs: todayMs() - extraToday() * 60_000, dayLimitMin: dayLimitMin() };
}

/** The limit reached now (never in the parent mode). */
export function limitKind(): LimitKind | null {
  return exploring ? null : limitReached(times());
}

export function overLimit(): boolean {
  return limitKind() !== null;
}

/** The last minutes before a limit: nothing invites the child to start something new. */
export function nearLimit(): boolean {
  return !exploring && msLeft(times()) <= NEAR_MS;
}

/**
 * Add the time elapsed since the last tick (capped, so time spent closed or hidden is not counted).
 * `resting`: the pause screen is shown; that time is a break, not play.
 */
export function tickPlayClock(now = Date.now(), resting = false): void {
  const p = state.play;
  // a hidden tab writes nothing: it must not overwrite what the child does in another tab. Its
  // `last` stays as it was, so time spent hidden counts as a break.
  if (document.hidden) return;
  if (resting) {
    // the pause screen: the break goes on; after 30 minutes a new sitting may start
    if (p.last && now - p.last >= BREAK_MS) {
      p.ms = 0;
      p.last = now;
      save();
    }
    return;
  }
  if (!p.last || now - p.last >= BREAK_MS) p.ms = 0;
  else {
    const d = Math.min(Math.max(0, now - p.last), TICK_MS * 2);
    p.ms += d;
    logTime(d);
  }
  p.last = now;
  save();
}

export function resetPlayClock(): void {
  state.play.ms = 0;
  state.play.last = Date.now();
  save();
}

/** Minutes played in the current sitting (rounded like the week in the parents area). */
export function playedMinutes(): number {
  return Math.round(state.play.ms / 60_000);
}

/** Minutes played today. */
export function todayMinutes(): number {
  return Math.round(todayMs() / 60_000);
}

export function startPlayClock(onTick: () => void, resting: () => boolean = () => false): void {
  tickPlayClock(Date.now(), resting());
  setInterval(() => {
    tickPlayClock(Date.now(), resting());
    onTick();
  }, TICK_MS);
}
