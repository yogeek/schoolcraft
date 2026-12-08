import { describe, expect, it } from 'vitest';
import { loadWith } from './helpers';

describe('endSession()', () => {
  it('passes at 80 % first-try answers, with 2 or 3 stars', async () => {
    const { endSession, state } = await loadWith();
    const r = endSession('sounds', 1, 5, 6); // 83 %
    expect(r.passed).toBe(true);
    expect(r.stars).toBe(2);
    expect(r.next).toBe(2);
    expect(r.isNew).toBe(true);
    expect(state.levels.sounds.unlocked).toBe(2);
    expect(endSession('sounds', 1, 6, 6).stars).toBe(3);
  });

  it('does not pass under 80 %, 1 star from half the answers', async () => {
    const { endSession, state } = await loadWith();
    expect(endSession('count', 1, 3, 5)).toMatchObject({ passed: false, stars: 1, next: null });
    expect(endSession('count', 1, 2, 5).stars).toBe(0);
    expect(state.levels.count.unlocked).toBe(1);
  });

  it('keeps the best stars of a level', async () => {
    const { endSession, starsOf } = await loadWith();
    endSession('write', 1, 5, 5);
    endSession('write', 1, 1, 5);
    expect(starsOf('write', 1)).toBe(3);
  });

  it('does not open a level after the last one', async () => {
    const { endSession, MAX_LEVEL, parentSetLevel } = await loadWith();
    parentSetLevel('write', MAX_LEVEL.write);
    const r = endSession('write', MAX_LEVEL.write, 5, 5);
    expect(r).toMatchObject({ passed: true, next: null, last: true });
  });

  it('keeps the stars array dense after the parents jumped ahead', async () => {
    const { endSession, parentSetLevel, state } = await loadWith();
    parentSetLevel('count', 6);
    endSession('count', 6, 5, 5);
    expect(state.stars.count).toEqual([0, 0, 0, 0, 0, 3]);
  });
});

describe('applyGrade()', () => {
  it('moves a new child to the class start, never backwards', async () => {
    const { applyGrade, state, GRADE_START } = await loadWith();
    applyGrade('CP');
    expect(state.levels.count.current).toBe(GRADE_START.CP.count);
    applyGrade('MS');
    expect(state.levels.count.unlocked).toBe(GRADE_START.CP.count);
  });
});

describe('reviewLevel()', () => {
  it('picks one of the four levels before, or null', async () => {
    const { reviewLevel } = await loadWith();
    expect(reviewLevel(1, () => true)).toBeNull();
    for (let k = 0; k < 20; k++) {
      const n = reviewLevel(10, () => true)!;
      expect(n).toBeGreaterThanOrEqual(6);
      expect(n).toBeLessThan(10);
    }
    expect(reviewLevel(10, (n) => n === 7)).toBe(7);
  });
});
