import { describe, expect, it } from 'vitest';
import { COUNT_LEVELS, STORY_KINDS, THINGS, V6_COUNT_MAP, numberWord, storyProblem, twoDigitChoices } from '../../src/content/counting';

/** a seeded random generator: the same numbers every run */
function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

describe('numberWord()', () => {
  it('writes the numbers up to a hundred as in France', () => {
    expect(numberWord(7)).toBe('sept');
    expect(numberWord(21)).toBe('vingt et un');
    expect(numberWord(34)).toBe('trente-quatre');
    expect(numberWord(70)).toBe('soixante-dix');
    expect(numberWord(71)).toBe('soixante et onze');
    expect(numberWord(77)).toBe('soixante-dix-sept');
    expect(numberWord(80)).toBe('quatre-vingts');
    expect(numberWord(81)).toBe('quatre-vingt-un');
    expect(numberWord(91)).toBe('quatre-vingt-onze');
    expect(numberWord(99)).toBe('quatre-vingt-dix-neuf');
    expect(numberWord(100)).toBe('cent');
    expect(new Set(Array.from({ length: 101 }, (_, n) => numberWord(n))).size).toBe(101);
  });
});

describe('storyProblem()', () => {
  it('makes stories whose numbers fit (1 to 10) and whose answer is right', () => {
    const rnd = seeded(7);
    for (const kind of STORY_KINDS)
      for (const d of [1, 2, 3, 4])
        for (let k = 0; k < 30; k++) {
          const s = storyProblem(kind, d, THINGS[k % THINGS.length], 10, rnd);
          for (const x of [s.a, s.b, s.d, s.answer]) {
            expect(x).toBeGreaterThanOrEqual(1);
            expect(x).toBeLessThanOrEqual(10);
          }
          if (kind === 'part') expect(s.a + s.answer).toBe(s.b);
          if (kind === 'more') expect(s.answer).toBe(s.a + d);
          if (kind === 'less') expect(s.answer).toBe(s.a - d);
          if (kind === 'diff') expect(s.b + s.answer).toBe(s.a);
          expect(s.lines.join(' ')).not.toMatch(/undefined|NaN/);
          expect(s.lines[2]).toMatch(/\?$/);
          expect(s.win).toMatch(/ça fait/);
          // the small number of the closing sentence stays within the recorded ones
          expect(s.d).toBeLessThanOrEqual(4);
        }
  });

  it('tells a comparison the way a CP child hears it', () => {
    const s = storyProblem('more', 2, THINGS.find((t) => t.many === 'bonbons')!, 10, () => 0.3);
    expect(s.lines).toEqual([`Léo a ${s.a === 1 ? 'un bonbon' : `${numberWord(s.a)} bonbons`}.`, 'Tom en a deux de plus.', 'Combien Tom en a-t-il ?']);
  });
});

describe('twoDigitChoices()', () => {
  it('offers the number, its digits swapped, all different and in range', () => {
    const rnd = seeded(3);
    for (let n = 21; n <= 99; n++) {
      const c = twoDigitChoices(n, 4, 11, 99, rnd);
      expect(c).toHaveLength(4);
      expect(new Set(c).size).toBe(4);
      expect(c[0]).toBe(n);
      for (const k of c) expect(k >= 11 && k <= 99).toBe(true);
      const swap = (n % 10) * 10 + Math.floor(n / 10);
      if (swap !== n && swap >= 11) expect(c).toContain(swap);
    }
  });
});

describe('V6_COUNT_MAP', () => {
  // the 18 counting levels of version 5 of the save
  const OLD = [
    ['count', 1, 5], ['stick', 1, 5], ['count', 1, 6], ['compare', 1, 6], ['flash', 1, 6],
    ['count', 3, 10], ['race', 1, 10], ['frame', 3, 10], ['hide', 3, 5], ['break', 4, 6], ['digits', 1, 10], ['hide', 6, 10],
    ['add', 2, 6], ['make10', 4, 9], ['add', 4, 10], ['problem', 2, 10],
    ['tens', 11, 20], ['race', 1, 20],
  ] as const;

  it('sends every old level to the same game at its new number', () => {
    expect(V6_COUNT_MAP).toHaveLength(OLD.length + 1);
    expect(V6_COUNT_MAP[0]).toBe(0);
    OLD.forEach(([mode, min, max], i) => {
      const l = COUNT_LEVELS[V6_COUNT_MAP[i + 1] - 1];
      expect(l, `old level ${i + 1}`).toMatchObject({ mode, min, max });
    });
  });

  it('keeps the order and never sends two levels to one', () => {
    const news = V6_COUNT_MAP.slice(1);
    news.forEach((n, i) => i > 0 && expect(n).toBeGreaterThan(news[i - 1]));
    expect(Math.max(...news)).toBeLessThanOrEqual(COUNT_LEVELS.length);
  });
});

describe('COUNT_LEVELS', () => {
  it('names what every level teaches', () => {
    for (const l of COUNT_LEVELS) expect(l.learned, l.name).toMatch(/^Tu .+[!.]$/);
  });
});
