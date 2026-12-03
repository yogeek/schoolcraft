import { describe, expect, it } from 'vitest';
import { pieces, sentences, voiceKey } from '../../src/voiceKey';

describe('sentences()', () => {
  it('cuts after . ! ? and keeps « : » and « … » inside a sentence', () => {
    expect(sentences('Bravo ! Touche le mot : avion. pa… pi… yon')).toEqual(['Bravo !', 'Touche le mot : avion.', 'pa… pi… yon']);
  });
  it('keeps a text without final punctuation', () => {
    expect(sentences('Coucou')).toEqual(['Coucou']);
  });
  it('never returns an empty list', () => {
    expect(sentences('   ')).toEqual(['']);
  });
});

describe('pieces()', () => {
  it('cuts after each ellipsis', () => {
    expect(pieces('mouton… bateau… sapin')).toEqual(['mouton…', 'bateau…', 'sapin']);
  });
});

describe('voiceKey()', () => {
  it('ignores case, curly quotes and spaces before punctuation', () => {
    expect(voiceKey('L’Orange  !')).toBe(voiceKey("l'orange!"));
    expect(voiceKey('Touche le mot : avion')).toBe('touche le mot: avion');
  });
});
