import { beforeEach, describe, expect, it } from 'vitest';
import { christmasTime, decorChoice, festive, setDecorChoice } from '../../src/season';

describe('Christmas decoration', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    document.querySelector('.snowfall')?.remove();
  });

  it('comes by itself from 1 December to 6 January', () => {
    expect(christmasTime(new Date(2026, 10, 30))).toBe(false);
    expect(christmasTime(new Date(2026, 11, 1))).toBe(true);
    expect(christmasTime(new Date(2026, 11, 31))).toBe(true);
    expect(christmasTime(new Date(2027, 0, 6))).toBe(true);
    expect(christmasTime(new Date(2027, 0, 7))).toBe(false);
    expect(christmasTime(new Date(2027, 6, 14))).toBe(false);
  });

  it('the parents can force it on or off, and the snow follows', () => {
    expect(decorChoice()).toBe('');
    setDecorChoice('noel');
    expect(festive()).toBe(true);
    expect(document.documentElement.classList.contains('xmas')).toBe(true);
    expect(document.querySelectorAll('.snowfall')).toHaveLength(1);
    setDecorChoice('noel'); // a second call adds no second layer
    expect(document.querySelectorAll('.snowfall')).toHaveLength(1);
    setDecorChoice('normal');
    expect(festive()).toBe(false);
    expect(document.documentElement.classList.contains('xmas')).toBe(false);
    expect(document.querySelector('.snowfall')).toBeNull();
    setDecorChoice('');
    expect(localStorage.getItem('schoolcraft:decor')).toBeNull();
    expect(festive()).toBe(christmasTime());
  });

  it('puts a hat on Pixel only while it is shown', async () => {
    const { foxSVG } = await import('../../src/pixel');
    setDecorChoice('normal');
    expect(foxSVG()).not.toContain('hatted');
    setDecorChoice('noel');
    expect(foxSVG()).toContain('hatted');
  });
});
