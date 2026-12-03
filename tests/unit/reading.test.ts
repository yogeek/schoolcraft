import { describe, expect, it } from 'vitest';
import {
  BLEND_WORDS,
  decode,
  FINAL_WORDS,
  finalSound,
  graphemes,
  isVowelSound,
  PHONEME_TEXT,
  PIC_WORDS,
  picPhonemes,
  READING_LEVELS,
  SEGMENT_WORDS,
  SOUND_CHECKS,
  soundsLine,
  V6_READING_MAP,
} from '../../src/content/reading';

const pic = (word: string) => PIC_WORDS.find((w) => w.word === word)!;

describe('graphemes()', () => {
  it('cuts a word syllable by syllable', () => {
    expect(graphemes('chapeau', ['cha', 'peau'])).toEqual(['ch', 'a', 'p', 'eau']);
    expect(graphemes('domino', ['do', 'mi', 'no'])).toEqual(['d', 'o', 'm', 'i', 'n', 'o']);
  });
  it('reads a vowel before n as nasal only when no vowel follows', () => {
    expect(graphemes('lapin', ['la', 'pin'])).toEqual(['l', 'a', 'p', 'in']);
    expect(graphemes('ami', ['a', 'mi'])).toEqual(['a', 'm', 'i']);
  });
});

describe('decode()', () => {
  it('gives the codes needed to read a word', () => {
    expect(decode('moto')).toEqual(['m', 'o', 't', 'o']);
    expect(decode('chat', [3])).toContain('ch');
  });
});

describe('phonemes of the picture words', () => {
  it('cuts a word into its sounds, a nasal vowel being one sound', () => {
    expect(picPhonemes(pic('chat'))).toEqual(['ʃ', 'a']);
    expect(picPhonemes(pic('lune'))).toEqual(['l', 'y', 'n']);
    expect(picPhonemes(pic('main'))).toEqual(['m', 'ɛ̃']);
    expect(picPhonemes(pic('bus'))).toEqual(['b', 'y', 's']); // its s is said
  });
  it('finds the last sound', () => {
    expect(finalSound(pic('bol'))).toBe('l');
    expect(finalSound(pic('vache'))).toBe('ʃ');
  });
  it('every sound used by the games has a name for the voice', () => {
    for (const w of [...FINAL_WORDS, ...BLEND_WORDS, ...SEGMENT_WORDS]) for (const p of picPhonemes(w)) expect(PHONEME_TEXT[p], `${w.word} /${p}/`).toBeTruthy();
    expect(soundsLine(pic('chat'))).toBe('Écoute : che… a.');
  });
  it('the last-sound words end with a consonant, and there are enough of them', () => {
    expect(FINAL_WORDS.length).toBeGreaterThanOrEqual(6);
    for (const w of FINAL_WORDS) expect(isVowelSound(finalSound(w)), w.word).toBe(false);
  });
  it('words to count or blend have 2 to 4 sounds', () => {
    for (const w of [...BLEND_WORDS, ...SEGMENT_WORDS]) expect(picPhonemes(w).length).toBeGreaterThanOrEqual(2);
    for (const w of SEGMENT_WORDS) expect(picPhonemes(w).length).toBeLessThanOrEqual(3);
  });
  it('« do you hear the sound » questions have the right answer, half yes and half no', () => {
    for (const c of SOUND_CHECKS) expect(picPhonemes(c.w).includes(c.p), `${c.w.word} /${c.p}/`).toBe(c.yes);
    const yes = SOUND_CHECKS.filter((c) => c.yes).length;
    expect(Math.abs(yes * 2 - SOUND_CHECKS.length)).toBeLessThanOrEqual(2);
  });
});

describe('the order of the reading levels', () => {
  /** the level that first teaches a grapheme */
  const at = (code: string) => READING_LEVELS.findIndex((l) => l.teaches?.includes(code)) + 1;

  it('every word to read only needs graphemes taught before (or at) its level', () => {
    const known = new Set<string>();
    READING_LEVELS.forEach((l, i) => {
      for (const c of l.teaches ?? []) known.add(c);
      if (!('items' in l) || l.kind === 'sound') return;
      for (const it of l.items) {
        if (l.kind === 'spell' && !it.parts) continue;
        const unknown = decode(it.text, it.mute).filter((c) => !known.has(c));
        expect(unknown, `level ${i + 1}: ${it.text}`).toEqual([]);
      }
    });
  });
  it('follows the CSEN progression: é and ou early, held consonants before plosives, on/an before p, t', () => {
    expect(at('é')).toBeLessThan(at('f'));
    expect(at('ou')).toBeLessThan(at('f'));
    for (const held of ['f', 'ch', 'v', 'j', 's', 'l', 'r', 'm', 'n']) for (const plosive of ['p', 't', 'b', 'd']) expect(at(held), `${held} before ${plosive}`).toBeLessThan(at(plosive));
    expect(at('on')).toBeLessThan(at('p'));
    expect(at('an')).toBeLessThan(at('p'));
  });
  it('never teaches b and d in the same level or two levels in a row, nor more than 4 graphemes at once', () => {
    expect(Math.abs(at('b') - at('d'))).toBeGreaterThanOrEqual(2);
    for (const l of READING_LEVELS) expect((l.teaches ?? []).length, l.name).toBeLessThanOrEqual(4);
  });
  it('the sounds of words (phonemes) come before the letters', () => {
    const kinds = READING_LEVELS.map((l) => l.kind);
    for (const k of ['final', 'presence', 'blend', 'segment'] as const) expect(kinds.indexOf(k)).toBeLessThan(at('a') - 1);
  });
  it('every level says what was learned, and has enough items for 6 questions', () => {
    for (const l of READING_LEVELS) {
      expect(l.learned, l.name).toMatch(/^Tu .+!$/);
      const n = 'items' in l ? l.items.length : 'words' in l ? l.words.length : 'checks' in l ? l.checks.length : 'sentences' in l ? l.sentences.length : l.riddles.length;
      expect(n, l.name).toBeGreaterThanOrEqual(6);
    }
  });
});

describe('V6_READING_MAP (old level → new level)', () => {
  it('maps the 31 old levels onto existing levels, never going back', () => {
    expect(V6_READING_MAP).toHaveLength(32);
    expect(V6_READING_MAP[0]).toBe(0);
    for (let old = 1; old <= 31; old++) {
      expect(V6_READING_MAP[old]).toBeGreaterThanOrEqual(1);
      expect(V6_READING_MAP[old]).toBeLessThanOrEqual(READING_LEVELS.length);
      if (old > 1) expect(V6_READING_MAP[old]).toBeGreaterThanOrEqual(V6_READING_MAP[old - 1]);
    }
  });
  it('sends each old level to one that teaches the same thing', () => {
    const name = (old: number) => READING_LEVELS[V6_READING_MAP[old] - 1].name;
    expect(name(1)).toBe('Taper les syllabes');
    expect(name(3)).toBe('Le premier son');
    expect(name(14)).toBe('Les lettres muettes');
    expect(name(26)).toBe('Les sons accrochés');
    expect(name(31)).toBe('Devinettes');
    expect(V6_READING_MAP[31]).toBe(READING_LEVELS.length);
  });
});
