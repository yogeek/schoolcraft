import { expect, test, type Page } from '@playwright/test';
import { READING_LEVELS } from '../../src/content/reading';
import { childSave, expectFits, missing, open, said } from './helpers';

// The V2 engine: « Écoute bien d'abord… », a wrong answer during the intro, the imagier, the
// frontier, the step back of a stuck child, keyboard focus across questions.
const SIZES = [
  [360, 600], [390, 740], [768, 950], [640, 320], [800, 360], [960, 520], [1024, 690], [1280, 640], [1366, 650],
] as const;

const text = async (page: Page) => (await said(page)).join(' | ');
const blocks = (page: Page) => page.locator('.stage .pile-block').count();
const wrongChoice = async (page: Page) => page.locator(`.choices .choice:not([aria-label="${await blocks(page)}"])`).first();
const QUESTION = 'Combien y a-t-il de blocs';
const today = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

test('a hasty wrong answer: « Écoute bien d\'abord… », the question again, and no step on the help ladder', async ({ page }) => {
  const errors = await open(page, '&hasty#play=count:1', childSave());
  await expect.poll(() => text(page)).toContain(QUESTION);
  await (await wrongChoice(page)).click({ force: true });
  await expect.poll(() => text(page)).toContain("Écoute bien d'abord…");
  // the question is asked again
  await expect.poll(async () => (await said(page)).filter((t) => t.startsWith(QUESTION)).length).toBe(2);
  // a wrong answer after listening is the first mistake of the ladder (not the second)
  await page.waitForTimeout(1200);
  await (await wrongChoice(page)).click({ force: true });
  await expect.poll(() => text(page)).toContain('Compte les blocs avec ton doigt');
  expect(await text(page)).not.toContain('On compte ensemble');
  expect(errors).toEqual([]);
});

test('a wrong answer during the level intro: the question is still asked', async ({ page }) => {
  // tap a wrong answer as soon as the first question is on screen (the intro is being said)
  await page.addInitScript(() => {
    const obs = new MutationObserver(() => {
      const choices = [...document.querySelectorAll<HTMLElement>('.choices .choice')];
      if (!choices.length) return;
      obs.disconnect();
      const n = document.querySelectorAll('.stage .pile-block').length;
      const w = choices.find((c) => c.getAttribute('aria-label') !== String(n));
      w?.click();
    });
    obs.observe(document, { childList: true, subtree: true }); // no <html> yet when this runs
  });
  const errors = await open(page, '#play=count:1', childSave());
  await expect.poll(() => text(page)).toContain("Écoute bien d'abord…");
  await expect.poll(() => text(page)).toContain(QUESTION);
  const all = await said(page);
  expect(all.findIndex((t) => t.startsWith(QUESTION))).toBeGreaterThan(all.indexOf("Écoute bien d'abord…"));
  expect(errors).toEqual([]);
});

const READ_LEVEL = READING_LEVELS.findIndex((l) => l.kind === 'read') + 1;

test('the imagier names the pictures before a reading level\'s first game, a tap skips it', async ({ page }) => {
  const errors = await open(page, `#play=sounds:${READ_LEVEL}`, childSave());
  await expect(page.locator('.imagier')).toBeVisible();
  await expect.poll(() => text(page)).toContain('Regarde les images, et écoute leurs noms !');
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(80);
    await test.step(`${width}×${height}`, () => expectFits(page, 'imagier'));
  }
  await page.setViewportSize({ width: 390, height: 740 });
  await page.locator('.imagier').click();
  await expect(page.locator('.imagier')).toHaveCount(0);
  await expect(page.locator('.choices .choice').first()).toBeVisible();
  await expect.poll(() => text(page)).toContain(`Niveau ${READ_LEVEL}.`);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('schoolcraft:v1')!));
  expect(saved.imagier).toContain(READ_LEVEL);
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('replaying an older level from the map keeps home and the adventure on the frontier', async ({ page }) => {
  const save = { ...childSave(), version: 6, levels: { count: { current: 5, unlocked: 5, frontier: 5 } }, stars: { count: [3, 3, 3, 3] } };
  const errors = await open(page, '', save);
  await page.locator('.tile.t-count').click();
  await page.getByRole('button', { name: /^Niveau 2 :/ }).click();
  await expect(page.locator('.level-btn')).toContainText('Niveau 2');
  await page.getByRole('button', { name: 'Accueil' }).click();
  await expect(page.locator('.tile.t-count .tile-level')).toHaveText('Niveau 5');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('schoolcraft:v1')!));
  expect(saved.levels.count).toMatchObject({ current: 2, frontier: 5 });
  expect(errors).toEqual([]);
});

test('a stuck child goes one level back, once, with Pixel saying why', async ({ page }) => {
  const save = { ...childSave(), version: 6, levels: { count: { current: 3, unlocked: 3, frontier: 3 } }, stars: { count: [3, 3] }, stepBack: { count: 3 }, mission: { day: today(), done: ['sounds', 'write'], chest: false } };
  const errors = await open(page, '', save);
  await page.locator('.adventure').click(); // today's adventure: Compter
  await expect(page.locator('.level-btn')).toContainText('Niveau 2');
  await expect.poll(() => text(page)).toContain("On revoit le niveau d'avant, pour s'entraîner !");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('schoolcraft:v1')!));
  expect(saved.stepBack).toEqual({});
  expect(saved.levels.count.frontier).toBe(3);
  expect(errors).toEqual([]);
});

test('keyboard: the focus moves to the next question\'s answers', async ({ page }) => {
  await open(page, '#play=count:1', childSave());
  await expect.poll(() => text(page)).toContain(QUESTION);
  await page.keyboard.press('Tab');
  await page.locator(`.choices .choice[aria-label="${await blocks(page)}"]`).focus();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await said(page)).filter((t) => t.startsWith(QUESTION)).length).toBe(2);
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('.choices'))).toBe(true);
});
