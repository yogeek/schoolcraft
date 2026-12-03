import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { childSave, expectFits, missing, open } from './helpers';

// Every level opens, asks its first question with recorded clips only, and fits the window at every
// size listed in CLAUDE.md (phones and tablets, upright and sideways, computers).
const SIZES = [
  [360, 600], [390, 740], [768, 950], [640, 320], [800, 360], [960, 520], [1024, 690], [1280, 640], [1366, 650],
] as const;

async function fitsEverywhere(page: Page) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(120);
    await test.step(`${width}×${height}`, () => expectFits(page));
  }
}
const LEVELS = { sounds: 31, write: 12, count: 33 } as const;
const GAMES = ['kaze', 'flammeche', 'corail', 'bulle', 'tao', 'pousse', 'luna', 'orageon', 'robo', 'glacon', 'brume', 'astro'];

for (const [activity, n] of Object.entries(LEVELS)) {
  for (let level = 1; level <= n; level++) {
    test(`${activity} level ${level} opens`, async ({ page }) => {
      const errors = await open(page, `#play=${activity}:${level}`, childSave());
      await expect(page.locator('.topbar')).toBeVisible();
      await page.waitForTimeout(1200); // intro and first question
      await fitsEverywhere(page);
      expect(await missing(page), 'sentences without a recorded clip').toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

for (const id of GAMES) {
  for (const tier of [0, 1, 2]) {
    test(`game of ${id}, tier ${tier}, opens`, async ({ page }) => {
      const errors = await open(page, `#play=game:${id}:${tier}`, childSave());
      await page.waitForTimeout(1200);
      await fitsEverywhere(page);
      expect(await missing(page)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}
