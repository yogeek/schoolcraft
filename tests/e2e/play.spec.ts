import { expect, test, type Page } from '@playwright/test';
import { childSave, open, said } from './helpers';

/** The right number in Compter level 1: the blocks of the pile. */
const answer = (page: Page) => page.locator('.stage .pile-block').count();
const plaque = (page: Page, n: number) => page.locator(`.choices .choice[aria-label="${n}"]`);

test('Compter 1 played to the end: 3 stars, blocks, the next level opens', async ({ page }) => {
  const errors = await open(page, '#play=count:1', childSave());
  for (let round = 0; round < 5; round++) {
    // the next question is on screen once it is asked (the praise keeps the old one a moment)
    await expect.poll(async () => (await said(page)).filter((t) => t.startsWith('Combien y a-t-il de blocs')).length).toBe(round + 1);
    const n = await answer(page);
    await plaque(page, n).click({ force: true });
    await expect(page.locator('.progress > *').nth(round)).toHaveClass(/done/);
  }
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('schoolcraft:v1')!).stars.count[0])).toBe(3);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('schoolcraft:v1')!));
  expect(saved.levels.count.unlocked).toBe(2);
  expect(saved.inventory.gold).toBe(1); // 3 stars: two common blocks and a gold one
  expect(errors).toEqual([]);
});

test('a double tap on a wrong answer counts as one mistake (the first help is given)', async ({ page }) => {
  await open(page, '#play=count:1', childSave());
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Combien y a-t-il de blocs');
  const n = await answer(page);
  const wrong = page.locator('.choices .choice').filter({ hasNot: page.locator(`[aria-label="${n}"]`) }).and(page.locator(`:not([aria-label="${n}"])`)).first();
  await wrong.click({ force: true });
  await wrong.click({ force: true, delay: 0 });
  await page.waitForTimeout(800);
  const text = (await said(page)).join(' ');
  expect(text).toContain('Compte les blocs avec ton doigt');
  expect(text).not.toContain('On compte ensemble');
  expect(text).not.toContain('Regarde celui qui brille');
});

test('after three mistakes the answer shines, and finding it is not praised as a retry', async ({ page }) => {
  await open(page, '#play=count:1', childSave());
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Combien y a-t-il de blocs');
  const n = await answer(page);
  for (let k = 0; k < 3; k++) {
    await page.locator(`.choices .choice:not([aria-label="${n}"])`).first().click({ force: true });
    await page.waitForTimeout(900);
  }
  await expect(plaque(page, n)).toHaveClass(/hint/);
  await plaque(page, n).click({ force: true });
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Oui !');
  expect((await said(page)).join(' ')).not.toContain('Tu as réessayé');
});
