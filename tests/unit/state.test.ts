import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadWith } from './helpers';

afterEach(() => vi.useRealTimers());

describe('loading a save', () => {
  it('starts afresh with 2 grass and 2 wood blocks', async () => {
    const { state } = await loadWith();
    expect(state.version).toBe(6);
    expect(state.inventory.grass).toBe(2);
    expect(state.inventory.wood).toBe(2);
    expect(state.settings.grade).toBeNull();
  });

  it('keeps an unreadable save aside instead of losing it', async () => {
    const { state } = await loadWith('{not json');
    expect(state.levels.sounds.current).toBe(1);
    expect(localStorage.getItem('schoolcraft:v1:broken')).toBe('{not json');
  });

  it('repairs malformed fields without throwing', async () => {
    const { state } = await loadWith({
      version: 5,
      inventory: { grass: -3, dirt: 'x', gold: 2.7 },
      world: [[1, 2]],
      levels: { sounds: { current: 99999, unlocked: 'a' } },
      stats: { '3': { box: 3 }, 'snd:a': { box: 7, ok: 2 } },
      settings: { limitMin: 13, grade: 'CE1' },
      history: { 'pas-une-date': { ms: 5 }, '2026-12-01': { ms: 1000, good: 4 } },
    });
    expect(state.inventory.grass).toBe(0);
    expect(state.inventory.dirt).toBe(0);
    expect(state.inventory.gold).toBe(2);
    expect(state.world).toHaveLength(7);
    expect(state.levels.sounds.unlocked).toBeGreaterThanOrEqual(state.levels.sounds.current);
    expect(state.stats['3']).toBeUndefined();
    expect(state.stats['snd:a']).toEqual({ box: 1, ok: 2, ko: 0 });
    expect(state.settings.limitMin).toBe(0);
    expect(state.settings.grade).toBeNull();
    expect(Object.keys(state.history)).toEqual(['2026-12-01']);
  });

  it('clamps stored levels to the levels that exist', async () => {
    const { currentLevel, unlockedLevel, MAX_LEVEL } = await loadWith({ version: 6, levels: { count: { current: 500, unlocked: 500 } } });
    expect(unlockedLevel('count')).toBe(MAX_LEVEL.count);
    expect(currentLevel('count')).toBe(MAX_LEVEL.count);
  });

  it('moves v4 counting levels and stars through the v5 and v6 numbers', async () => {
    // v4 level 9 became level 11 in v5 (two levels inserted, after 1 and after 8), then 15 in v6
    const { state } = await loadWith({ version: 4, levels: { count: { current: 9, unlocked: 9 } }, stars: { count: [3, 2, 1, 0, 0, 0, 0, 0, 3] } });
    expect(state.levels.count.current).toBe(15);
    expect(state.stars.count[0]).toBe(3); // level 1 stays level 1
    expect(state.stars.count[4]).toBe(2); // v4 level 2 → v5 level 3 → v6 level 5
    expect(state.stars.count[14]).toBe(3); // v4 level 9 → v5 level 11 → v6 level 15
    expect(state.stars.count[1]).toBe(0); // the new level 2 has no stars
  });

  it('moves a v2 save through every renumbering', async () => {
    const { state } = await loadWith({ version: 2, levels: { sounds: { current: 3, unlocked: 5 }, count: { current: 2, unlocked: 2 } } });
    // v2 reading 3 → v3 6 → v4 6 → v6 10; v2 counting 2 → v3 2 → v5 3 → v6 5
    expect(state.levels.sounds.current).toBe(10);
    expect(state.levels.count.current).toBe(5);
  });

  it('drops the free grass floor of a v1 save and gives other floor blocks back', async () => {
    const world = Array.from({ length: 7 }, () => Array(8).fill(null));
    world[6] = ['grass', 'grass', 'stone', null, null, null, null, null];
    world[5][0] = 'wood';
    const { state } = await loadWith({ version: 1, world, inventory: {} });
    expect(state.inventory.stone).toBe(1);
    expect(state.inventory.grass).toBe(0);
    expect(state.world[6][0]).toBe('wood'); // the house moved down one row
  });
});

describe('Leitner boxes and spaced repetition', () => {
  it('a success moves an item up, a mistake sends it back to box 1', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 3, 10));
    const { record, boxOf } = await loadWith();
    record('snd:a', true);
    record('snd:a', true);
    vi.setSystemTime(new Date(2026, 11, 4, 10)); // box 3 needs another day
    record('snd:a', true);
    expect(boxOf('snd:a')).toBe(3);
    record('snd:a', false);
    expect(boxOf('snd:a')).toBe(1);
  });

  it('never asks the same item twice in a game while others are left', async () => {
    const { pickWeighted, newGame } = await loadWith();
    const items = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (let run = 0; run < 50; run++) {
      newGame();
      const seen = new Set<string>();
      let last: string | undefined;
      for (let k = 0; k < items.length; k++) {
        last = pickWeighted(items, (x) => `snd:${x}`, last);
        seen.add(last);
      }
      expect(seen.size).toBe(items.length);
    }
  });

  it('treats items with the same `same` key as one question', async () => {
    const { pickWeighted, newGame } = await loadWith();
    newGame();
    const items = ['o', 'au', 'eau', 'i'];
    const same = (x: string) => (['o', 'au', 'eau'].includes(x) ? 'o' : x);
    const first = pickWeighted(items, (x) => `snd:${x}`, undefined, same);
    const second = pickWeighted(items, (x) => `snd:${x}`, first, same);
    expect(same(first)).not.toBe(same(second));
  });
});

describe('daily adventure and history', () => {
  it('resets the adventure on a new day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 3, 10));
    const { logGame, mission } = await loadWith();
    expect(logGame('sounds')).toBe(true);
    expect(logGame('sounds')).toBe(false);
    expect(mission().done).toEqual(['sounds']);
    vi.setSystemTime(new Date(2026, 11, 4, 8));
    expect(mission().done).toEqual([]);
  });

  it('keeps 60 days of history at most', async () => {
    const history: Record<string, { ms: number; good: number }> = {};
    for (let d = 0; d < 80; d++) history[new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10)] = { ms: 1, good: 1 };
    const { state } = await loadWith({ version: 5, history });
    expect(Object.keys(state.history)).toHaveLength(60);
  });
});

describe('profiles', () => {
  it('keeps each child on their own save', async () => {
    const profiles = JSON.stringify({ current: 'p2', list: [{ id: 'p1', name: 'A', avatar: 0 }, { id: 'p2', name: 'B', avatar: 1 }] });
    const { state, currentProfile } = await loadWith({ version: 5, chests: 7 }, { 'schoolcraft:profiles': profiles, 'schoolcraft:v1:p2': JSON.stringify({ version: 5, chests: 2 }) });
    expect(currentProfile().id).toBe('p2');
    expect(state.chests).toBe(2);
  });

  it('ignores a malformed profile list', async () => {
    const { profiles } = await loadWith(undefined, { 'schoolcraft:profiles': '{"list":[{"id":"../x"},{"id":"p3","name":42}]}' });
    expect(profiles.list.map((p) => p.id)).toEqual(['p3']);
    expect(profiles.list[0].name).toBe('');
  });

  it('starts with one child when there is no list, and lets the first child be removed', async () => {
    let m = await loadWith();
    expect(m.profiles.list.map((p) => p.id)).toEqual(['p1']);
    const profiles = JSON.stringify({ current: 'p2', list: [{ id: 'p2', name: 'B', avatar: 1 }] });
    m = await loadWith(undefined, { 'schoolcraft:profiles': profiles });
    expect(m.profiles.list.map((p) => p.id)).toEqual(['p2']);
    expect(m.currentProfile().id).toBe('p2');
  });
});

describe('a save from a newer version', () => {
  it('is played but never overwritten by this older version', async () => {
    const newer = JSON.stringify({ version: 99, chests: 4, somethingNew: true });
    const { state, save } = await loadWith(newer);
    expect(state.chests).toBe(4);
    state.chests = 5;
    save();
    expect(localStorage.getItem('schoolcraft:v1')).toBe(newer);
  });
});
