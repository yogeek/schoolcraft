import { describe, expect, it } from 'vitest';
import {
  CURSIVE_WORDS,
  cursiveWord,
  endOf,
  glyph,
  GLYPHS,
  LETTER_SPEECH,
  letterIntro,
  NO_JOIN_AFTER,
  shiftPath,
  V6_WRITE_MAP,
  WRITING_LEVELS,
} from '../../src/content/writing';
import { modelFor, speech, tolerances, WIDE } from '../../src/games/trace';

/** every point of a path, with the absolute commands the glyphs use */
function points(d: string): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  let x = 0;
  let y = 0;
  for (const m of d.matchAll(/([MLHVC])([^MLHVC]*)/g)) {
    const n = m[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (m[1] === 'H') for (const v of n) out.push({ x: (x = v), y });
    else if (m[1] === 'V') for (const v of n) out.push({ x, y: (y = v) });
    else for (let i = 0; i < n.length; i += 2) out.push({ x: (x = n[i]), y: (y = n[i + 1]) });
  }
  return out;
}

describe('glyphs', () => {
  it('are absolute paths inside their box', () => {
    for (const g of GLYPHS) {
      const word = g.char.length > 1;
      for (const d of g.strokes) {
        expect(d, `${g.script}:${g.char}`).toMatch(/^M[\d\s.MLHVC-]+$/);
        for (const p of points(d)) {
          expect(p.x, `${g.char} x`).toBeGreaterThanOrEqual(0);
          expect(p.x, `${g.char} x`).toBeLessThanOrEqual(word ? g.w : 100);
          expect(p.y, `${g.char} y`).toBeGreaterThanOrEqual(0);
          expect(p.y, `${g.char} y`).toBeLessThanOrEqual(100);
        }
      }
    }
  });

  it('give every letter of every level a tracing, or the three forms', () => {
    for (const l of WRITING_LEVELS) for (const c of l.chars) expect(() => glyph(l.script, c)).not.toThrow();
  });

  it('the cursive f has a lower loop wide enough for a finger', () => {
    const f = glyph('cur', 'f').strokes[0];
    const lower = points(f.slice(f.indexOf('L16 88'))).filter((p) => p.y > 76);
    // the stem is at x = 16: the loop's other side is more than a road (13 units) away
    expect(Math.max(...lower.map((p) => p.x)) - 16).toBeGreaterThan(16);
  });
});

describe('words in cursive', () => {
  it('shiftPath() moves x only, endOf() finds the end', () => {
    expect(shiftPath('M8 70 C12 62 16 52 18 42 L18 65 H20 V30', 10)).toBe('M18 70 C22 62 26 52 28 42 L28 65 H30 V30');
    expect(endOf('M8 70 C12 62 16 52 18 42 L18 65')).toEqual({ x: 18, y: 65 });
    expect(endOf('M10 42 H32')).toEqual({ x: 32, y: 42 });
  });

  it('are one stroke, then the dots and bars of their letters', () => {
    for (const w of Object.keys(CURSIVE_WORDS)) {
      const g = cursiveWord(w);
      const extras = [...w].reduce((n, c) => n + glyph('cur', c).strokes.length - 1, 0);
      expect(g.strokes.length, w).toBe(1 + extras);
      expect(g.strokes[0].match(/M/g)?.length, `${w}: the word is written without lifting the finger`).toBe(1);
      expect([...w.slice(0, -1)].some((c) => NO_JOIN_AFTER.includes(c)), w).toBe(false);
    }
    expect(cursiveWord('il').strokes).toHaveLength(2); // the dot of the i comes after the word
  });

  it('join each letter where the one before ends', () => {
    // « un »: the n starts on the exit of the u, moved by the u's exit end
    const u = glyph('cur', 'u');
    const un = cursiveWord('un');
    const exit = endOf(u.strokes[0]);
    expect(un.strokes[0].startsWith(u.strokes[0])).toBe(true);
    expect(un.w).toBeGreaterThan(u.w);
    // a word ends with the exit of its last letter
    expect(endOf(un.strokes[0]).x).toBeCloseTo(exit.x + endOf(glyph('cur', 'n').strokes[0]).x - 8, 1);
  });
});

describe('what the voice says', () => {
  it('a consonant: its name, then its sound with a word', () => {
    expect(letterIntro('l')).toBe('Voici la lettre : l. Elle fait : lll, comme lune.');
    expect(letterIntro('B')).toBe('Voici la lettre : b. Elle fait : beu, comme ballon.');
    expect(letterIntro('h')).toBe('Voici la lettre : hache. Elle ne fait pas de bruit, comme hibou.');
  });
  it('a vowel: its name with its word (its sound is its name)', () => {
    expect(letterIntro('a')).toBe('Voici la lettre : a, comme ananas.');
    expect(letterIntro('e')).toBe("Voici la lettre : euh. On l'entend dans : cheval.");
    expect(letterIntro('I')).toBe('Voici la lettre : i, comme île.');
  });
  it('every sound has its IPA for the recorded voice', () => {
    for (const [c, s] of Object.entries(LETTER_SPEECH)) if (s.sound) expect(s.ipa, c).toBeTruthy();
  });
  it('a word, a letter, a digit', () => {
    expect(speech(glyph('cur', 'lune'))).toEqual({ intro: 'Voici le mot : lune.', done: 'Tu as écrit : lune !' });
    expect(speech(glyph('cap', 'M')).intro).toBe('Voici la lettre : m. Elle fait : mmm, comme moto.');
    expect(speech(glyph('dig', '3'))).toEqual({ intro: 'Voici le chiffre : trois.', done: 'trois !' });
  });
});

describe('levels', () => {
  it('each has 5 items or more, and says what was learned', () => {
    for (const l of WRITING_LEVELS) {
      expect(l.chars.length, l.name).toBeGreaterThanOrEqual(5);
      expect(l.learned, l.name).toMatch(/^Tu .+ !$/);
    }
  });

  it('the model fades question by question', () => {
    const cursive = WRITING_LEVELS.find((l) => l.script === 'cur' && l.fade === 'hide')!;
    expect([1, 2, 3, 4, 5].map((n) => modelFor(cursive, n))).toEqual(['full', 'full', 'light', 'light', 'hide']);
    const caps = WRITING_LEVELS[0];
    expect([1, 2, 3, 4, 5].map((n) => modelFor(caps, n))).toEqual(['full', 'full', 'light', 'light', 'light']);
    expect(modelFor(WRITING_LEVELS.find((l) => l.memory)!, 1)).toBe('memory');
  });

  it('the wide setting widens the off-path distance and the start, not the ink', () => {
    const n = tolerances(3, false, false);
    const w = tolerances(3, false, true);
    expect(w.off).toBeCloseTo(n.off * WIDE);
    expect(w.start).toBeCloseTo(n.start * WIDE);
    expect(w.adv).toBe(n.adv);
  });
});

describe('V6_WRITE_MAP', () => {
  // the levels before V2, by name, and the letters of each
  const OLD = [
    ['Les traits droits', 'cap'],
    ['Les traits penchés', 'cap'],
    ['Les ronds', 'cap'],
    ['Les chiffres de 1 à 5', 'dig'],
    ['Les chiffres de 6 à 0', 'dig'],
    ['Les ronds', 'cur'],
    ['Les coupes', 'cur'],
    ['Les ponts', 'cur'],
    ['Les boucles', 'cur'],
    ['Les jambages', 'cur'],
    ['Les lettres spéciales', 'cur'],
    ['Sans modèle', 'cur'],
  ];
  it('sends every old level to the same level now, in order', () => {
    expect(V6_WRITE_MAP).toHaveLength(OLD.length + 1);
    expect(V6_WRITE_MAP[0]).toBe(0);
    OLD.forEach(([name, script], i) => {
      const now = WRITING_LEVELS[V6_WRITE_MAP[i + 1] - 1];
      expect(now.name, `old level ${i + 1}`).toBe(name);
      expect(now.script).toBe(script);
      if (i > 0) expect(V6_WRITE_MAP[i + 1]).toBeGreaterThan(V6_WRITE_MAP[i]);
    });
  });
  it('the new levels are the three forms and the words', () => {
    const fresh = WRITING_LEVELS.map((_, i) => i + 1).filter((n) => !V6_WRITE_MAP.includes(n));
    expect(fresh.map((n) => WRITING_LEVELS[n - 1].kind ?? (WRITING_LEVELS[n - 1].chars[0].length > 1 ? 'words' : 'trace'))).toEqual(['forms', 'words', 'words']);
  });
});
