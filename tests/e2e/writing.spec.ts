import { expect, test, type Page } from '@playwright/test';
import { childSave, expectFits, open, said } from './helpers';

// Écrire V2: « Trois façons d'écrire » (find the same letter in another form) and words in cursive.
const FORMS = '#play=write:9';
const WORDS = '#play=write:13';
const SIZES = [
  [360, 600], [390, 740], [768, 950], [640, 320], [800, 360], [960, 520], [1024, 690], [1280, 640], [1366, 650],
] as const;

const asked = (page: Page, n: number) => expect.poll(async () => (await said(page)).filter((t) => t.startsWith('Trouve la même lettre')).length).toBeGreaterThanOrEqual(n);
const target = (page: Page) => page.locator('.stage .form-model').getAttribute('data-letter');

test('three forms: the same letter in another form is the answer', async ({ page }) => {
  const errors = await open(page, FORMS, childSave());
  await asked(page, 1);
  const c = await target(page);
  // the answers show one form, the model another
  const model = await page.locator('.stage .form-model').getAttribute('class');
  const answers = await page.locator('.choices .choice').first().getAttribute('class');
  expect(model!.match(/form-(cap|script|cur)\b/)![1]).not.toBe(answers!.match(/form-(cap|script|cur)\b/)![1]);
  await expect(page.locator('.choices .choice')).toHaveCount(3);
  await page.locator(`.choices .choice[data-letter="${c}"]`).click({ force: true });
  await expect(page.locator('.progress > *').first()).toHaveClass(/done/);
  // once found, the letter is shown in its three forms and named
  await expect.poll(async () => (await said(page)).join(' ')).toContain(', comme ');
  await asked(page, 2);
  expect(errors).toEqual([]);
});

test('three forms: help grows with each mistake, then the answer shines', async ({ page }) => {
  await open(page, FORMS, childSave());
  await asked(page, 1);
  const c = await target(page);
  const wrong = page.locator(`.choices .choice:not([data-letter="${c}"])`);
  const first = wrong.first();
  const second = wrong.nth(1);
  await first.click({ force: true });
  await page.waitForTimeout(900);
  let text = (await said(page)).join(' ');
  expect(text).toContain("Ça, c'est la lettre");
  expect(text).not.toContain('Cherche la lettre');
  await first.click({ force: true });
  await page.waitForTimeout(900);
  text = (await said(page)).join(' ');
  expect(text).toContain('Cherche la lettre');
  await expect(first).toHaveClass(/out/); // the answer tried fades away
  expect(text).not.toContain('Regarde celui qui brille');
  await second.click({ force: true });
  await page.waitForTimeout(900);
  const answer = page.locator(`.choices .choice[data-letter="${c}"]`);
  await expect(answer).toHaveClass(/hint/);
  expect((await said(page)).join(' ')).toContain('Regarde celui qui brille');
  await answer.click({ force: true });
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Oui !');
  expect((await said(page)).join(' ')).not.toContain('Tu as réessayé');
});

test('three forms: fits every window size', async ({ page }) => {
  const errors = await open(page, FORMS, childSave());
  await asked(page, 1);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(120);
    await test.step(`${width}×${height}`, () => expectFits(page));
    // the model and the answers do not overlap
    const m = (await page.locator('.stage .form-model').boundingBox())!;
    const a = (await page.locator('.choices .choice').first().boundingBox())!;
    expect.soft(m.y + m.height, `model above the answers at ${width}×${height}`).toBeLessThanOrEqual(a.y + 1);
  }
  expect(errors).toEqual([]);
});

test('a word in cursive opens on a wide board, fits, and is traced in one stroke', async ({ page }) => {
  const errors = await open(page, WORDS, childSave());
  await expect(page.locator('.trace-board.wide')).toBeVisible();
  expect((await said(page)).join(' ')).toMatch(/Niveau 13/);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(120);
    await test.step(`${width}×${height}`, () => expectFits(page));
  }
  await page.setViewportSize({ width: 390, height: 740 });
  // Pixel names the word and shows it, then the child traces
  await expect.poll(async () => (await said(page)).join(' '), { timeout: 20_000 }).toContain('Pose ton doigt sur le point vert');
  expect((await said(page)).join(' ')).toMatch(/Voici le mot : \w+\./);
  const strokes = await page.evaluate(() => {
    const view = document.querySelector('.trace-svg') as SVGSVGElement;
    const m = view.getScreenCTM()!;
    return [...view.querySelectorAll<SVGPathElement>('.trace-road')].map((p) => {
      const len = p.getTotalLength();
      const n = Math.ceil(len);
      return Array.from({ length: n + 1 }, (_, i) => {
        const q = p.getPointAtLength((len * i) / n);
        const s = new DOMPoint(q.x, q.y).matrixTransform(m);
        return { x: s.x, y: s.y };
      });
    });
  });
  for (const s of strokes) {
    await page.mouse.move(s[0].x, s[0].y);
    await page.mouse.down();
    for (const p of s.slice(1)) await page.mouse.move(p.x, p.y);
    await page.mouse.up();
  }
  await expect(page.locator('.progress > *').first()).toHaveClass(/done/);
  await expect.poll(async () => (await said(page)).join(' ')).toMatch(/Tu as écrit : \w+ !/);
  expect(errors).toEqual([]);
});
