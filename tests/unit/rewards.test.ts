import { describe, expect, it } from 'vitest';
import { loadWith } from './helpers';

describe('gameBlocks()', () => {
  it('pays by stars, gold for 3, one block when the record is not beaten', async () => {
    await loadWith();
    const { gameBlocks } = await import('../../src/ui');
    expect(gameBlocks(0, 0)).toHaveLength(1);
    expect(gameBlocks(1, 0)).toHaveLength(1);
    expect(gameBlocks(2, 1)).toHaveLength(2);
    const three = gameBlocks(3, 2);
    expect(three).toHaveLength(3);
    expect(three[2]).toBe('gold');
    expect(gameBlocks(3, 3)).toHaveLength(1);
    expect(gameBlocks(2, 3)).toHaveLength(1);
  });
});

describe('heroes wake up with stars', () => {
  it('needs 3 + 5 i stars for hero i', async () => {
    await loadWith();
    const { starsNeeded, starsLine } = await import('../../src/screens/heroes');
    expect(starsNeeded(0)).toBe(3);
    expect(starsNeeded(11)).toBe(58);
    expect(starsLine(1)).toBe('Encore une étoile, et un ami se réveille !');
    expect(starsLine(3)).toBe('Encore trois étoiles, et un ami se réveille !');
  });

  it('gives each season 2 hero stable additions with different sums from 2 to 9', async () => {
    await loadWith();
    const { additionsOf } = await import('../../src/screens/heroes');
    const { HEROES, ADDITION_HEROES_FROM } = await import('../../src/content/heroes');
    expect(additionsOf(HEROES[0])).toBeNull();
    for (const hero of HEROES.slice(ADDITION_HEROES_FROM)) {
      const a = additionsOf(hero)!;
      expect(additionsOf(hero)).toEqual(a);
      const sums = Object.values(a).map((x) => x.sum);
      expect(new Set(sums).size).toBe(sums.length);
      for (const x of Object.values(a)) {
        expect(x.a + x.b).toBe(x.sum);
        expect(x.a).toBeGreaterThanOrEqual(1);
        expect(x.b).toBeGreaterThanOrEqual(1);
        expect(x.sum).toBeLessThanOrEqual(9);
      }
    }
  });
});

describe("the friends' games", () => {
  it('gives the first game when Kaze is awake, then one per chest key', async () => {
    const { state } = await loadWith();
    const g = await import('../../src/heroGames');
    expect(g.giftFirstGame()).toBe(false);
    state.heroes.done.push('kaze', 'flammeche');
    expect(g.giftFirstGame()).toBe(true);
    expect(g.openNextGame()?.id).toBe('flammeche');
    expect(g.openNextGame()).toBeNull();
    expect(state.games.open).toEqual(['kaze', 'flammeche']);
  });

  it('wins a medal with 4 first-try answers out of 5, up to 3', async () => {
    await loadWith();
    const g = await import('../../src/heroGames');
    expect(g.endHeroGame('kaze', 3, 5)).toEqual({ before: 0, after: 0 });
    expect(g.gameIsNew('kaze')).toBe(false);
    expect(g.endHeroGame('kaze', 4, 5)).toEqual({ before: 0, after: 1 });
    g.endHeroGame('kaze', 5, 5);
    g.endHeroGame('kaze', 5, 5);
    expect(g.endHeroGame('kaze', 5, 5)).toEqual({ before: 3, after: 3 });
  });
});
