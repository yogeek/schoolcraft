import { expect, test, type Page } from '@playwright/test';
import { NEWS } from '../../src/content/news';
import { childSave, expectFits, missing, open, said } from './helpers';

// What's new: Pixel's card on home (once, for a child who already played) and « Quoi de neuf » in
// the parents' area, with the dot on « Parents ».
const NEWEST = NEWS[0];
const LINE = NEWEST.kid!.say;
/** a child who already played, who has not seen the newest card */
const played = (extra: Record<string, unknown> = {}) => childSave({ newsSeen: '', stars: { sounds: [3, 2], write: [], count: [] }, ...extra });
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('schoolcraft:v1')!));
const decor = (page: Page, v: 'noel' | 'normal') => page.addInitScript((d) => localStorage.setItem('schoolcraft:decor', d), v);

test('a child who played sees the Christmas card once; Pixel speaks at the first touch', async ({ page }) => {
  await decor(page, 'noel');
  const errors = await open(page, '', played());
  const card = page.locator('.news-panel');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Il neige');
  await expect(card.locator('svg.hatted')).toHaveCount(1); // Pixel wears the hat
  expect(await said(page)).not.toContain(LINE); // no touch yet: nothing said
  await card.locator('.news-pics').click();
  await expect.poll(() => said(page)).toContain(LINE);
  await card.getByRole('button', { name: 'Super !' }).click();
  await expect(card).toHaveCount(0);
  expect((await saved(page)).newsSeen).toBe(NEWEST.id);
  // the usual home line comes after
  await expect.poll(async () => (await said(page)).at(-1)).toMatch(/aventure du jour|colorier|pause/);
  await page.reload();
  await expect(page.locator('.home')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator('.news-panel')).toHaveCount(0);
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('« Super ! » before any touch: Pixel says the line first, then the card closes', async ({ page }) => {
  await decor(page, 'noel');
  await open(page, '', played());
  await page.getByRole('button', { name: 'Super !' }).click();
  await expect.poll(() => said(page)).toContain(LINE);
  await expect(page.locator('.news-panel')).toHaveCount(0);
  expect((await saved(page)).newsSeen).toBe(NEWEST.id);
});

test('no Christmas card without the decoration, none for a brand-new child, none in parent mode', async ({ page }) => {
  await decor(page, 'normal');
  await open(page, '', played());
  await expect(page.locator('.home')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator('.news-panel')).toHaveCount(0);
  expect((await saved(page)).newsSeen).toBe(''); // still waiting for its moment

  const fresh = await page.context().newPage();
  await decor(fresh, 'noel');
  await open(fresh, '', childSave({ newsSeen: '' })); // has never finished a game
  await expect(fresh.locator('.home')).toBeVisible();
  await fresh.waitForTimeout(500);
  await expect(fresh.locator('.news-panel')).toHaveCount(0);
  expect((await saved(fresh)).newsSeen).toBe(NEWEST.id); // settled silently

  const parent = await page.context().newPage();
  await decor(parent, 'noel');
  await parent.addInitScript(() => localStorage.setItem('schoolcraft:explore', '1'));
  await open(parent, '');
  await expect(parent.locator('.explore-banner')).toBeVisible();
  await parent.waitForTimeout(500);
  await expect(parent.locator('.news-panel')).toHaveCount(0);
});

test('the parents: a dot until « Quoi de neuf » is read, the version, and the card again', async ({ page }) => {
  await decor(page, 'noel');
  await page.addInitScript(() => localStorage.setItem('schoolcraft:parents-seen', '1'));
  const errors = await open(page, '', childSave());
  const parents = page.getByRole('button', { name: 'Parents' }).first();
  await expect(parents).toHaveClass(/unseen/);
  await parents.click();
  const label = (await page.locator('.gate-input').getAttribute('aria-label'))!;
  const [, a, b] = /(\d+) fois (\d+)/.exec(label)!;
  await page.locator('.gate-input').fill(String(Number(a) * Number(b)));
  await page.getByRole('button', { name: 'Entrer' }).click();
  // not read yet: a note first on « Suivi » leads to « Infos », the newest release open
  const note = page.locator('.cards > .card').first();
  await expect(note).toHaveClass(/news-note/);
  await note.getByRole('button', { name: 'Lire' }).click();
  await expect(page.getByRole('tab', { name: 'Infos' })).toHaveAttribute('aria-selected', 'true');
  const news = page.locator('.cards > .card').first();
  await expect(news).toHaveClass(/news-card/);
  await expect(news.locator('details').first()).toHaveAttribute('open', '');
  await expect(news).toContainText(`Version ${NEWEST.id}`);
  await expect(page.locator('.version')).toContainText(`Version ${NEWEST.id} · 8 décembre 2026`);
  await news.getByRole('button', { name: 'Revoir l’annonce de Pixel' }).click();
  await expect(page.locator('.news-panel')).toBeVisible();
  await expect.poll(() => said(page)).toContain(LINE);
  await page.getByRole('button', { name: 'Super !' }).click();
  await expect(page.locator('.news-panel')).toHaveCount(0);
  await page.locator('.topbar button').first().click(); // home
  await expect(page.getByRole('button', { name: 'Parents' }).first()).not.toHaveClass(/unseen/);
  expect(errors).toEqual([]);
});

const SIZES = [
  [360, 600], [390, 740], [768, 950], [640, 320], [800, 360], [960, 520], [1024, 690], [1280, 640], [1366, 650],
] as const;

test('the kid card fits every window', async ({ page }) => {
  await decor(page, 'noel');
  await open(page, '', played());
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(150);
    const panel = page.locator('.news-panel');
    await expect(panel).toBeVisible();
    const box = (await panel.boundingBox())!;
    expect.soft(box.y, `top at ${w}×${h}`).toBeGreaterThanOrEqual(0);
    expect.soft(box.y + box.height, `bottom at ${w}×${h}`).toBeLessThanOrEqual(h + 1);
    // nothing inside the card scrolls, and the hats stay inside the card
    expect.soft(await panel.evaluate((el) => el.scrollHeight <= el.clientHeight + 1), `card scrolls at ${w}×${h}`).toBe(true);
    const hat = await page.locator('.news-pics').boundingBox();
    expect.soft(hat!.y, `pictures at ${w}×${h}`).toBeGreaterThanOrEqual(box.y);
    await expectFits(page, `kid card ${w}×${h}`);
  }
});
