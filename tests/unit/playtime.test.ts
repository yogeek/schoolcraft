import { describe, expect, it } from 'vitest';
import { loadWith } from './helpers';

const MIN = 60_000;

describe('play-time limits', () => {
  it('the daily limit comes first, then the sitting', async () => {
    await loadWith();
    const { limitReached, msLeft } = await import('../../src/playtime');
    const t = { sitMs: 0, sitLimitMin: 15, dayMs: 0, dayLimitMin: 30 };
    expect(limitReached(t)).toBeNull();
    expect(limitReached({ ...t, sitMs: 15 * MIN })).toBe('sitting');
    expect(limitReached({ ...t, sitMs: 15 * MIN, dayMs: 30 * MIN })).toBe('day');
    expect(limitReached({ ...t, sitLimitMin: 0, dayMs: 29 * MIN })).toBeNull();
    expect(limitReached({ sitMs: 99 * MIN, sitLimitMin: 0, dayMs: 99 * MIN, dayLimitMin: 0 })).toBeNull();
    // time left: the nearest limit
    expect(msLeft({ ...t, sitMs: 14 * MIN, dayMs: 20 * MIN })).toBe(MIN);
    expect(msLeft({ ...t, sitMs: 5 * MIN, dayMs: 29 * MIN })).toBe(MIN);
    expect(msLeft({ sitMs: 0, sitLimitMin: 0, dayMs: 0, dayLimitMin: 0 })).toBe(Infinity);
  });

  it("reads today's play, the daily setting and the parents' extra time", async () => {
    const { state, today } = await loadWith({ version: 5, settings: { grade: 'GS', limitMin: 0 } });
    const pt = await import('../../src/playtime');
    state.history[today()] = { ms: 28 * MIN, good: 0 };
    expect(pt.overLimit()).toBe(false);
    expect(pt.nearLimit()).toBe(false);
    pt.setDayLimit(30);
    expect(pt.dayLimitMin()).toBe(30);
    expect(pt.nearLimit()).toBe(true); // 2 minutes left: no more calls to play
    state.history[today()].ms = 31 * MIN;
    expect(pt.limitKind()).toBe('day');
    pt.addExtraToday(); // « Encore 10 minutes »
    expect(pt.overLimit()).toBe(false);
    expect(pt.extraToday()).toBe(pt.EXTRA_MIN);
    pt.setDayLimit(0);
    expect(pt.dayLimitMin()).toBe(0);
    expect((state.settings as { dayLimitMin?: unknown }).dayLimitMin).toBeNull();
  });

  it('extra time is for today only', async () => {
    const { state } = await loadWith();
    const pt = await import('../../src/playtime');
    (state as unknown as { dayExtra: unknown }).dayExtra = { day: '2000-01-01', min: 30 };
    expect(pt.extraToday()).toBe(0);
  });
});
