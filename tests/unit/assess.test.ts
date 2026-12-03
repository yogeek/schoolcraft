import { describe, expect, it } from 'vitest';
import { loadWith } from './helpers';

describe('fluency minute', () => {
  it('words correct per minute', async () => {
    await loadWith();
    const { wcpm } = await import('../../src/assess');
    expect(wcpm(30, 4, 60)).toBe(26);
    expect(wcpm(20, 2, 30)).toBe(36); // every word read in 30 s
    expect(wcpm(5, 9, 60)).toBe(0); // more errors than words reached
    expect(wcpm(10, 0, 0)).toBe(0);
  });

  it('takes the written words of the reading levels passed, not the lone sounds', async () => {
    await loadWith({ version: 6, settings: { grade: 'GS', limitMin: 0 }, levels: { sounds: { current: 4, unlocked: 4 } } });
    const { fluencyWords, wordsOf } = await import('../../src/assess');
    expect(fluencyWords()).toEqual([]); // phonology only, no written words yet
    const words = wordsOf([{ items: [{ text: 'a' }, { text: 'moto', parts: ['mo', 'to'] }, { text: 'lit', parts: ['lit'], mute: [2] }, { text: 'moto', parts: ['mo', 'to'] }] }, { words: [] }, null]);
    expect(words).toEqual([
      { text: 'moto', mute: [] },
      { text: 'lit', mute: [2] },
    ]);
  });

  it('a level is passed with 2 stars, or when a later level is open', async () => {
    const { READING_LEVELS } = await import('../../src/content/reading');
    const firstWords = READING_LEVELS.findIndex((l) => 'items' in l && l.items.some((it) => it.parts)) + 1;
    await loadWith({ version: 6, settings: { grade: 'GS', limitMin: 0 }, levels: { sounds: { current: firstWords + 1, unlocked: firstWords + 1 } } });
    const { fluencyWords, passed, addFluency, fluencyHistory } = await import('../../src/assess');
    expect(passed('sounds', firstWords)).toBe(true);
    expect(passed('sounds', firstWords + 1)).toBe(false);
    expect(fluencyWords().length).toBeGreaterThanOrEqual(5);
    addFluency({ wcpm: 12, read: 14, errors: 2, secs: 60 }, '2026-12-01');
    expect(fluencyHistory()).toEqual([{ day: '2026-12-01', wcpm: 12, read: 14, errors: 2, secs: 60 }]);
  });
});

describe('check-in', () => {
  it('gives five different items per activity, from the levels passed', async () => {
    await loadWith({ version: 6, settings: { grade: 'CP', limitMin: 0 }, levels: { sounds: { current: 12, unlocked: 12 }, write: { current: 6, unlocked: 6 }, count: { current: 15, unlocked: 15 } } });
    const { checkItems, addCheckIn, checkHistory } = await import('../../src/assess');
    for (const a of ['sounds', 'write', 'count'] as const) {
      const items = checkItems(a);
      expect(items).toHaveLength(5);
      expect(new Set(items.map((x) => x.label)).size).toBe(5);
      for (const it of items) expect(it.ask.length).toBeGreaterThan(10);
    }
    addCheckIn('sounds', [{ label: 'ch', ok: false }], '2026-12-02');
    expect(checkHistory()).toEqual([{ day: '2026-12-02', activity: 'sounds', items: [{ label: 'ch', ok: false }] }]);
  });

  it('with no level passed yet, the current level is used', async () => {
    await loadWith();
    const { checkItems } = await import('../../src/assess');
    expect(checkItems('count').length).toBe(5);
    expect(checkItems('write').length).toBe(5);
  });
});

describe('alerts and the method table', () => {
  it('reads and dismisses the stuck-child alerts', async () => {
    const { state } = await loadWith();
    const { alerts, dismissAlert } = await import('../../src/assess');
    expect(alerts()).toEqual([]);
    const a = { activity: 'count', level: 7, day: '2026-12-01', kind: 'stuck' } as const;
    (state as unknown as { alerts: unknown[] }).alerts = [a, { junk: true }];
    expect(alerts()).toEqual([a]);
    dismissAlert(a);
    expect(alerts()).toEqual([]);
  });

  it('derives class and CP period from the chapters', async () => {
    await loadWith();
    const { periodRows } = await import('../../src/assess');
    const levels = [0, 0, 1, 1, 2, 2, 2, 3, 3, 3].map((chapter) => ({ chapter }));
    const rows = periodRows(levels, ['A', 'B', 'C', 'D'], 3, 5);
    expect(rows.map((r) => [r.from, r.to])).toEqual([
      [1, 2],
      [3, 4],
      [5, 7],
      [8, 10],
    ]);
    expect(rows[0].when).toBe('Moyenne section');
    expect(rows[1].when).toBe('Grande section');
    expect(rows[2].when).toMatch(/^CP, septembre/);
    expect(rows[3].when).toMatch(/mai–juin$/);
  });
});

describe("friends' stories", () => {
  it('every season 1 friend has a short story whose pictures exist', async () => {
    const { HEROES, STORIES, ADDITION_HEROES_FROM } = await import('../../src/content/heroes');
    const { PIC_WORDS } = await import('../../src/content/reading');
    const words = new Set(PIC_WORDS.map((w) => w.word));
    for (const hero of HEROES.slice(0, ADDITION_HEROES_FROM)) {
      const s = STORIES[hero.id];
      expect(s, hero.id).toBeDefined();
      expect(s.lines.length).toBeGreaterThanOrEqual(4);
      expect(s.lines.length).toBeLessThanOrEqual(6);
      expect(s.key).toBeLessThan(s.lines.length);
      expect(s.question).toMatch(/\?$/);
      for (const w of [s.answer, ...s.others]) expect(words.has(w), `${hero.id}: ${w}`).toBe(true);
      expect(new Set([s.answer, ...s.others]).size).toBe(3);
    }
  });
});
