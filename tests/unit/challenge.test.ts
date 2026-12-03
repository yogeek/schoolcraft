import { describe, expect, it } from 'vitest';
import { loadWith } from './helpers';

const place = (state: { world: (string | null)[][] }, fresh: Set<string>, r: number, c: number, t: string) => {
  state.world[r][c] = t;
  fresh.add(`${r},${c}`);
};

describe("Pixel's challenges", () => {
  it('starts with a tower of 3, and offers nothing without 3 blocks', async () => {
    const { state } = await loadWith();
    const { nextChallenge } = await import('../../src/challenge');
    expect(nextChallenge()).toMatchObject({ kind: 'tower', n: 3, planned: true });
    state.inventory.grass = 0;
    state.inventory.wood = 2;
    expect(nextChallenge()).toBeNull();
  });

  it('offers a smaller challenge when blocks are short, without moving the plan on', async () => {
    const { state } = await loadWith();
    const { nextChallenge } = await import('../../src/challenge');
    state.challenges = 3; // a tower of 5 is planned
    expect(nextChallenge()).toMatchObject({ kind: 'pattern', planned: false }); // the copy of grass-wood-grass-wood fits 2 + 2 blocks
    state.inventory.wood = 0;
    expect(nextChallenge()).toBeNull(); // 2 blocks: not even a tower of 3
  });

  it('a tower counts only when it has exactly n new blocks', async () => {
    const { state } = await loadWith();
    const { solved, freshTower } = await import('../../src/challenge');
    const fresh = new Set<string>();
    const ch = { kind: 'tower', n: 3 } as const;
    place(state, fresh, 6, 2, 'grass');
    place(state, fresh, 5, 2, 'grass');
    expect(solved(ch, fresh)).toBe(false);
    place(state, fresh, 4, 2, 'grass');
    expect(solved(ch, fresh)).toBe(true);
    place(state, fresh, 3, 2, 'grass');
    expect(solved(ch, fresh)).toBe(false);
    expect(freshTower(fresh)).toBe(4);
  });

  it('an old block under the tower makes it too tall', async () => {
    const { state } = await loadWith();
    const { solved } = await import('../../src/challenge');
    state.world[6][0] = 'stone';
    const fresh = new Set<string>();
    for (const r of [5, 4, 3]) place(state, fresh, r, 0, 'grass');
    expect(solved({ kind: 'tower', n: 3 }, fresh)).toBe(false);
  });

  it('recognises a copied pattern and a wrong one', async () => {
    const { state } = await loadWith();
    const { solved, wrongPattern } = await import('../../src/challenge');
    const ch = { kind: 'pattern', model: ['grass', 'wood'], goal: ['grass', 'wood', 'grass', 'wood'] } as const;
    const fresh = new Set<string>();
    ['grass', 'wood', 'grass', 'wood'].forEach((t, c) => place(state, fresh, 6, c + 2, t));
    expect(solved(ch as never, fresh)).toBe(true);
    expect(wrongPattern(ch as never, fresh)).toBeNull();
    state.world[6][5] = 'grass';
    expect(solved(ch as never, fresh)).toBe(false);
    expect(wrongPattern(ch as never, fresh)).toContain('grass,wood,grass,grass');
  });

  it('tells new blocks stacked on the house apart from a tower of new blocks', async () => {
    const { state } = await loadWith();
    const { onOldBlocks } = await import('../../src/challenge');
    state.world[6][0] = 'stone'; // the house
    const fresh = new Set<string>();
    place(state, fresh, 6, 3, 'grass');
    place(state, fresh, 5, 3, 'grass');
    expect(onOldBlocks(fresh)).toBe(false); // beside the house
    place(state, fresh, 5, 0, 'grass');
    expect(onOldBlocks(fresh)).toBe(true); // on the house
  });
});
