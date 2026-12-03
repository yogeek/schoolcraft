import { describe, expect, it } from 'vitest';
import { decode, graphemes } from '../../src/content/reading';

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
