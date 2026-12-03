// Play-time limit chosen by the parents. Only time with the app open and visible counts.
// A break of 30 minutes or more starts a new sitting (the counter goes back to zero).
import { logTime, save, state } from './state';

export const BREAK_MS = 30 * 60 * 1000;
const TICK_MS = 5000;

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

export function overLimit(): boolean {
  const lim = state.settings.limitMin;
  return lim > 0 && state.play.ms >= lim * 60_000;
}

export function resetPlayClock(): void {
  state.play.ms = 0;
  state.play.last = Date.now();
  save();
}

/** Minutes played in the current sitting. */
export function playedMinutes(): number {
  return Math.floor(state.play.ms / 60_000);
}

export function startPlayClock(onTick: () => void, resting: () => boolean = () => false): void {
  tickPlayClock(Date.now(), resting());
  setInterval(() => {
    tickPlayClock(Date.now(), resting());
    onTick();
  }, TICK_MS);
}
