import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadWith } from './helpers';

afterEach(() => vi.useRealTimers());
const DAY1 = new Date(2026, 11, 3, 10);
const DAY2 = new Date(2026, 11, 4, 10);

describe('v5 → v6 save', () => {
  it('gives a fresh save the new fields, off by default', async () => {
    const { state } = await loadWith();
    expect(state.levels.sounds).toEqual({ current: 1, unlocked: 1, frontier: 1 });
    expect(state).toMatchObject({ alerts: [], failStreak: {}, stepBack: {}, imagier: [] });
    expect(state.settings).toMatchObject({ wideTrace: false, letterSpacing: false, shortGames: false, dayLimitMin: null });
  });

  it('sets the frontier after the highest level passed, or at the level played if higher', async () => {
    const { state, currentLevel } = await loadWith({
      version: 5,
      // a child who went back to level 2 on the map after passing levels 1 to 4 (2 stars or more)
      levels: { sounds: { current: 2, unlocked: 6 }, count: { current: 7, unlocked: 7 }, write: { current: 3, unlocked: 3 } },
      stars: { sounds: [3, 2, 3, 2, 1], count: [3, 3], write: [] },
    });
    expect(state.version).toBe(6);
    // old levels 1–4 passed: old 4 is now 8, so the frontier is 9 (and old 6 unlocked is now 10)
    expect(state.levels.sounds.frontier).toBe(9);
    expect(currentLevel('sounds')).toBe(9);
    expect(state.levels.sounds.current).toBe(2);
    expect(state.levels.count.frontier).toBe(10); // old 7 is now 10: played higher than passed (the parents' choice)
    expect(state.levels.write.frontier).toBe(3);
  });

  it('never puts the frontier above the levels reached', async () => {
    const { state } = await loadWith({ version: 5, levels: { count: { current: 2, unlocked: 3 } }, stars: { count: [3, 3, 3] } });
    // old 1–3 passed (now 1, 4, 5) would put it at 6, but old 3 unlocked is now 5
    expect(state.levels.count.frontier).toBe(5);
  });

  it('keeps a stored v6 frontier, and repairs a bad one', async () => {
    let m = await loadWith({ version: 6, levels: { sounds: { current: 2, unlocked: 9, frontier: 7 } } });
    expect(m.state.levels.sounds.frontier).toBe(7);
    m = await loadWith({ version: 6, levels: { sounds: { current: 2, unlocked: 4, frontier: 'x' } }, stars: { sounds: [2, 2] } });
    expect(m.state.levels.sounds.frontier).toBe(3);
    m = await loadWith({ version: 6, levels: { sounds: { current: 2, unlocked: 4, frontier: 50 } } });
    expect(m.state.levels.sounds.frontier).toBe(4);
  });

  it('maps v5 levels through migrateV6Levels, keeping the best stars when levels merge', async () => {
    const stars = Array(17).fill(0);
    stars[14] = 1; stars[15] = 3; stars[16] = 2; // old reading levels 15, 16 and 17 all become 27
    const { migrateV6Levels, state } = await loadWith({ version: 5, levels: { sounds: { current: 9, unlocked: 12 }, write: { current: 12, unlocked: 12 } }, stars: { sounds: stars } });
    expect([1, 3, 4, 12, 31].map((n) => migrateV6Levels('sounds', n))).toEqual([1, 3, 8, 19, 46]);
    expect(state.levels.sounds).toMatchObject({ current: 16, unlocked: 19 });
    expect(state.levels.write).toMatchObject({ current: 15, unlocked: 15 });
    expect(state.stars.sounds[26]).toBe(3);
  });

  it('repairs the v6 fields', async () => {
    const alerts = Array.from({ length: 25 }, (_, i) => ({ activity: 'count', level: i + 1, day: '2026-12-01', kind: 'stuck' }));
    const { state } = await loadWith({
      version: 6,
      alerts: [{ activity: 'nope', level: 2, day: '2026-12-01', kind: 'stuck' }, { activity: 'sounds', level: 3, day: 'hier', kind: 'stuck' }, ...alerts],
      failStreak: { 'sounds:4': 2, 'sounds:x': 1, 'count:2': -1, 'write:3': 99 },
      stepBack: { sounds: 5, count: 1, write: 'a' },
      imagier: [3, 3, 'a', -1, 12],
      stats: { 'snd:a': { box: 2, ok: 2, ko: 0, day: '2026-12-01', part: 0.5 }, 'snd:b': { box: 2, ok: 1, ko: 0, day: 'x', part: 4 } },
      settings: { grade: 'GS', wideTrace: true, letterSpacing: 'yes', shortGames: true, dayLimitMin: 60 },
    });
    expect(state.alerts).toHaveLength(20);
    expect(state.alerts[0]).toEqual({ activity: 'count', level: 6, day: '2026-12-01', kind: 'stuck' });
    expect(state.failStreak).toEqual({ 'sounds:4': 2, 'write:3': 3 });
    expect(state.stepBack).toEqual({ sounds: 5 });
    expect(state.imagier).toEqual([3, 12]);
    expect(state.stats['snd:a']).toEqual({ box: 2, ok: 2, ko: 0, day: '2026-12-01', part: 0.5 });
    expect(state.stats['snd:b']).toEqual({ box: 2, ok: 1, ko: 0 });
    expect(state.settings).toMatchObject({ wideTrace: true, letterSpacing: false, shortGames: true, dayLimitMin: 60 });
  });

  it('refuses a daily cap out of range', async () => {
    for (const bad of [0, 2, 1000, 'x', NaN]) {
      const { state } = await loadWith({ version: 6, settings: { dayLimitMin: bad } });
      expect(state.settings.dayLimitMin).toBeNull();
    }
  });
});

describe('« acquis »: box 3 on two different days, two-answer questions count half', () => {
  it('does not reach box 3 on the day it reached box 2', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(DAY1);
    const { record, boxOf, state } = await loadWith();
    for (let k = 0; k < 5; k++) record('snd:a', true);
    expect(boxOf('snd:a')).toBe(2);
    expect(state.stats['snd:a']).toMatchObject({ ok: 5, day: '2026-12-03' });
    vi.setSystemTime(DAY2);
    record('snd:a', true);
    expect(boxOf('snd:a')).toBe(3);
  });

  it('needs two half successes per box for a two-answer question', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(DAY1);
    const { record, boxOf, state } = await loadWith();
    record('phrase:x', true, 0.5);
    expect(boxOf('phrase:x')).toBe(1);
    expect(state.stats['phrase:x'].part).toBe(0.5);
    record('phrase:x', true, 0.5);
    expect(boxOf('phrase:x')).toBe(2);
    expect(state.stats['phrase:x'].part).toBeUndefined();
    vi.setSystemTime(DAY2);
    record('phrase:x', true, 0.5);
    expect(boxOf('phrase:x')).toBe(2);
    record('phrase:x', false);
    expect(state.stats['phrase:x']).toMatchObject({ box: 1, ko: 1 });
    expect(state.stats['phrase:x'].part).toBeUndefined();
  });
});

describe('frontier: replaying an older level', () => {
  it('opens the frontier by default, a picked level only right after it was picked', async () => {
    const { parentSetLevel, pickLevel, levelToPlay, currentLevel } = await loadWith();
    parentSetLevel('sounds', 8);
    pickLevel('sounds', 3);
    expect(levelToPlay('sounds')).toEqual({ level: 3, back: false });
    expect(levelToPlay('sounds')).toEqual({ level: 8, back: false }); // the pick is used once
    pickLevel('sounds', 3);
    await Promise.resolve(); // the screen was not opened in the same task (sent to the pause)
    expect(levelToPlay('sounds').level).toBe(8);
    expect(currentLevel('sounds')).toBe(8);
  });

  it('passing an older level does not move the frontier back', async () => {
    const { parentSetLevel, endSession, state, currentLevel } = await loadWith();
    parentSetLevel('count', 9);
    const r = endSession('count', 3, 5, 5);
    expect(r).toMatchObject({ level: 3, passed: true, next: 4 });
    expect(state.levels.count.current).toBe(4);
    expect(currentLevel('count')).toBe(9);
    endSession('count', 9, 5, 5);
    expect(currentLevel('count')).toBe(10);
  });

  it('the class moves the frontier forward, never back', async () => {
    const { applyGrade, currentLevel, GRADE_START, parentSetLevel } = await loadWith();
    applyGrade('GS');
    expect(currentLevel('count')).toBe(GRADE_START.GS.count);
    parentSetLevel('count', 15);
    applyGrade('GS');
    expect(currentLevel('count')).toBe(15);
  });
});

describe('a child stuck on a level', () => {
  it('after three failed games in a row: a note for the parents, then the level before, once', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(DAY1);
    const { parentSetLevel, endSession, levelToPlay, state, STUCK_GAMES } = await loadWith();
    parentSetLevel('sounds', 6);
    expect(STUCK_GAMES).toBe(3);
    expect(endSession('sounds', 6, 2, 6).stuck).toBe(false);
    expect(endSession('sounds', 6, 3, 6).stuck).toBe(false);
    expect(state.failStreak['sounds:6']).toBe(2);
    expect(endSession('sounds', 6, 1, 6).stuck).toBe(true);
    expect(state.alerts).toEqual([{ activity: 'sounds', level: 6, day: '2026-12-03', kind: 'stuck' }]);
    expect(state.failStreak['sounds:6']).toBeUndefined();
    expect(levelToPlay('sounds')).toEqual({ level: 5, back: true });
    expect(levelToPlay('sounds')).toEqual({ level: 6, back: false });
  });

  it('a passed game ends the streak', async () => {
    const { parentSetLevel, endSession, state } = await loadWith();
    parentSetLevel('count', 4);
    endSession('count', 4, 1, 5);
    endSession('count', 4, 1, 5);
    endSession('count', 4, 5, 5);
    endSession('count', 4, 1, 5);
    expect(state.failStreak['count:4']).toBe(1);
    expect(state.alerts).toHaveLength(0);
  });

  it('level 1 has no level before: only the note', async () => {
    const { endSession, levelToPlay, state } = await loadWith();
    for (let k = 0; k < 3; k++) endSession('write', 1, 0, 5);
    expect(state.alerts).toHaveLength(1);
    expect(state.stepBack.write).toBeUndefined();
    expect(levelToPlay('write')).toEqual({ level: 1, back: false });
  });

  it('keeps the last 20 notes', async () => {
    const { parentSetLevel, endSession, state } = await loadWith();
    parentSetLevel('count', 18);
    for (let k = 0; k < 72; k++) endSession('count', 1 + (k % 8), 0, 5); // 24 notes
    expect(state.alerts.length).toBe(20);
    expect(state.alerts[19].level).toBe(8);
  });
});

describe('passMark()', () => {
  it('allows one mistake, 80 % otherwise', async () => {
    const { passMark, endSession } = await loadWith();
    expect([4, 5, 6, 10].map(passMark)).toEqual([3, 4, 5, 8]);
    expect(endSession('sounds', 1, 3, 4).passed).toBe(true); // the short games: 4 questions
    expect(endSession('sounds', 1, 2, 4).passed).toBe(false);
  });
});

describe('reward screen helpers', () => {
  it('says what a passed level taught, and offers a word to read now and then', async () => {
    const m = await loadWith();
    const { learnedLine, socialWord } = await import('../../src/screens/reward');
    const { READING_LEVELS } = await import('../../src/content/reading');
    const read = READING_LEVELS.findIndex((l) => l.kind === 'read') + 1;
    const lvl = READING_LEVELS[read - 1] as { learned?: string };
    const had = lvl.learned;
    lvl.learned = 'Tu sais lire des mots !';
    const passed = { level: read, firstTry: 6, rounds: 6, passed: true, stars: 3, next: read + 1, isNew: true, last: false, stuck: false };
    expect(learnedLine('sounds', passed)).toBe('Tu sais lire des mots !');
    expect(learnedLine('sounds', { ...passed, passed: false })).toBe('');
    lvl.learned = had;
    expect(socialWord('sounds', passed, 'sapin', 0.9)).toBeNull(); // 2 games in 3: nothing
    expect(socialWord('sounds', passed, 'sapin', 0.1)).toBe('sapin');
    expect(socialWord('sounds', passed, 'sapin', 0.1)).toBeNull(); // never two in a row
    expect(socialWord('sounds', { ...passed, passed: false }, 'sapin', 0.1)).toBeNull();
    expect(socialWord('count', passed, 'sapin', 0.1)).toBeNull();
    void m;
  });
});

describe('the imagier', () => {
  it('names the pictures of a read level (at most once per picture)', async () => {
    await loadWith();
    const { previewOf } = await import('../../src/screens/activity');
    const { READING_LEVELS } = await import('../../src/content/reading');
    const read = READING_LEVELS.findIndex((l) => l.kind === 'read') + 1;
    const pics = previewOf(read);
    expect(pics.length).toBeGreaterThan(0);
    expect(new Set(pics.map((p) => p.pic)).size).toBe(pics.length);
    for (const p of pics) expect(p.word).toMatch(/^[a-zà-ÿœ -]+$/);
    const sound = READING_LEVELS.findIndex((l) => l.kind === 'sound') + 1;
    expect(previewOf(sound)).toEqual([]);
    expect(previewOf(read, { setup: () => '', ask: async () => {}, preview: () => [{ pic: '🐱', word: 'chat' }] })).toEqual([{ pic: '🐱', word: 'chat' }]);
  });

  it('names only pictures the game then shows, and every question of a read level uses them', async () => {
    await loadWith();
    const { READING_LEVELS } = await import('../../src/content/reading');
    const { readingGame } = await import('../../src/games/reading');
    const { newGame } = await import('../../src/state');
    // jsdom draws nothing: the block textures need a canvas context that does nothing
    const g = new Proxy({}, { get: () => () => {}, set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(g as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:,');
    READING_LEVELS.forEach((level) => {
      if (!['read', 'rhyme', 'initial'].includes(level.kind)) return;
      for (let run = 0; run < 20; run++) {
        const game = readingGame(level);
        const named = game.preview!(6);
        expect(named.length, level.name).toBeGreaterThan(0);
        expect(named.length).toBeLessThanOrEqual(8);
        newGame();
        let shown = '';
        for (let q = 0; q < 6; q++) {
          const r = { stage: document.createElement('div'), choices: document.createElement('div'), bubble: () => {}, review: false } as never;
          game.setup(r);
          // a drawn picture (👔, 🎀, 🧱) is an <img> standing for its emoji
          const said = (el: HTMLElement) => { const c = el.cloneNode(true) as HTMLElement; c.querySelectorAll<HTMLElement>('img[data-pic]').forEach((i) => i.replaceWith(i.dataset.pic!)); return c.textContent!; };
          const text = said((r as { stage: HTMLElement }).stage) + said((r as { choices: HTMLElement }).choices);
          shown += text;
          // a read level: the pictures of every question are named ones
          if (level.kind === 'read' && named.length > level.choices)
            for (const b of (r as { choices: HTMLElement }).choices.querySelectorAll('button')) expect(named.map((n) => n.pic), `${level.name}: ${said(b)}`).toContain(said(b).trim());
        }
        for (const n of named) expect(shown, `${level.name}: ${n.word}`).toContain(n.pic);
      }
    });
  });
});

describe('display settings', () => {
  it('spaces reading text out when the parents ask', async () => {
    const { state } = await loadWith({ version: 6, settings: { letterSpacing: true } });
    const { applyDisplaySettings } = await import('../../src/ui');
    expect(document.body.classList.contains('spaced')).toBe(true);
    state.settings.letterSpacing = false;
    applyDisplaySettings();
    expect(document.body.classList.contains('spaced')).toBe(false);
  });
});

describe("the parents' tools in the save", () => {
  it('keeps valid fluency minutes, check-ins, stories and extra minutes, and drops broken ones', async () => {
    const { state } = await loadWith({
      version: 6,
      dayExtra: { day: '2026-12-03', min: 10 },
      fluency: [{ day: '2026-12-01', wcpm: 22, read: 25, errors: 3, secs: 60 }, { day: 'hier', wcpm: 5 }, null],
      checkins: [{ day: '2026-12-02', activity: 'sounds', items: [{ label: 'ch', ok: true }, { nope: 1 }] }, { day: '2026-12-02', activity: 'x', items: [] }],
      stories: { kaze: true, 'bad key!': true, luna: 'oui' },
    });
    expect(state.dayExtra).toEqual({ day: '2026-12-03', min: 10 });
    expect(state.fluency).toEqual([{ day: '2026-12-01', wcpm: 22, read: 25, errors: 3, secs: 60 }]);
    expect(state.checkins).toEqual([{ day: '2026-12-02', activity: 'sounds', items: [{ label: 'ch', ok: true }] }]);
    expect(state.stories).toEqual({ kaze: true });
  });
});
