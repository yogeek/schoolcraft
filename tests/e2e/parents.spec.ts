import { expect, test, type Page } from '@playwright/test';
import { childSave, expectFits, missing, open, said } from './helpers';

// The parents' area (V2): the reading-fluency minute, the check-in, the daily play limit; the
// friends' stories; Kaze's stars never come over one another.
const SIZES = [
  [360, 600], [390, 740], [768, 950], [640, 320], [800, 360], [960, 520], [1024, 690], [1280, 640], [1366, 650],
] as const;

const p2 = (n: number) => String(n).padStart(2, '0');
const d = new Date();
const TODAY = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('schoolcraft:v1')!));

/** Home → Parents → the multiplication. */
async function enterParents(page: Page) {
  await page.getByRole('button', { name: 'Parents' }).first().click();
  const label = (await page.locator('.gate-input').getAttribute('aria-label'))!;
  const [, a, b] = /(\d+) fois (\d+)/.exec(label)!;
  await page.locator('.gate-input').fill(String(Number(a) * Number(b)));
  await page.getByRole('button', { name: 'Entrer' }).click();
  await expect(page.locator('.parents-screen')).toBeVisible();
}

test('the Enter key opens the parents\' area and stays there (it must not press the next screen\'s home button)', async ({ page }) => {
  const errors = await open(page, '', childSave({ version: 5 }));
  await page.getByRole('button', { name: 'Parents' }).first().click();
  const label = (await page.locator('.gate-input').getAttribute('aria-label'))!;
  const [, a, b] = /(\d+) fois (\d+)/.exec(label)!;
  await page.locator('.gate-input').fill(String(Number(a) * Number(b)));
  await page.locator('.gate-input').press('Enter');
  await page.waitForTimeout(800);
  await expect(page.locator('.parents-screen')).toBeVisible();
  expect(errors).toEqual([]);
});

test('three tabs: « Suivi » first, a setting changed keeps « Réglages » open, back to « Suivi » next time', async ({ page }) => {
  const errors = await open(page, '', childSave({ alerts: [{ activity: 'sounds', level: 3, day: TODAY, kind: 'stuck' }] }));
  await enterParents(page);
  await expect(page.getByRole('tab', { name: 'Suivi' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#alerts')).toContainText('Lire, niveau 3');
  await expect(page.locator('.act')).toHaveCount(3);
  // an activity opens on its level, its skills and the ideas of its chapter
  await page.locator('.act summary').first().click();
  await expect(page.getByRole('combobox', { name: 'Niveau Lire' })).toBeVisible();
  await expect(page.locator('.act .tips').first()).toBeVisible();
  // the class: the area is drawn again, still on « Réglages »
  await page.getByRole('tab', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Grande section' }).click();
  await expect(page.getByRole('tab', { name: 'Réglages' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.parents-screen .saved').first()).toContainText('✓');
  await page.getByRole('tab', { name: 'Infos' }).click();
  await expect(page.locator('#method')).toBeVisible();
  await expect(page.locator('.version')).toBeVisible();
  await page.getByRole('button', { name: 'Accueil' }).click();
  await enterParents(page);
  await expect(page.getByRole('tab', { name: 'Suivi' })).toHaveAttribute('aria-selected', 'true');
  expect(errors).toEqual([]);
});

test('fluency minute: the parent marks errors, then the last word read; the child hears nothing', async ({ page }) => {
  await page.clock.install();
  const errors = await open(page, '', childSave({ settings: { grade: 'CP', limitMin: 0 }, levels: { sounds: { current: 18, unlocked: 18 } } }));
  await enterParents(page);
  const before = (await said(page)).length;
  // the parents' text is large enough to read comfortably
  expect(await page.locator('#fluency p').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(17);
  await page.locator('#fluency').getByRole('button', { name: 'Commencer' }).click();
  const words = page.locator('.flu-word');
  expect(await words.count()).toBeGreaterThanOrEqual(10);
  await page.getByRole('button', { name: 'Partez !' }).click();
  await words.nth(1).click();
  await words.nth(4).click();
  await words.nth(4).click(); // touched again: not an error after all
  await words.nth(6).click();
  await expect(words.nth(1)).toHaveClass(/wrong/);
  await expect(words.nth(4)).not.toHaveClass(/wrong/);
  await page.clock.fastForward('01:01');
  await expect(page.locator('.flu-help')).toContainText('dernier mot');
  await words.nth(9).click(); // ten words reached, two errors
  await expect(page.locator('.flu-score')).toHaveText('8 mots lus correctement par minute');
  // the panel stays in the window (the parents' area behind it scrolls: it is a list)
  const box = (await page.locator('.flu-panel').boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
  const s = await saved(page);
  expect(s.fluency).toEqual([{ day: TODAY, wcpm: 8, read: 10, errors: 2, secs: 60 }]);
  await page.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.locator('#fluency .flu-n')).toHaveText(['8']);
  expect((await said(page)).length).toBe(before); // Pixel stayed silent
  expect(errors).toEqual([]);
});

test('check-in: five items marked by the parent, the result shown to the parent only', async ({ page }) => {
  const errors = await open(page, '', childSave({ levels: { count: { current: 8, unlocked: 8 } } }));
  await enterParents(page);
  await page.locator('#checkin').getByRole('button', { name: 'Compter' }).click();
  for (let k = 0; k < 5; k++) {
    await expect(page.locator('.check-step')).toHaveText(`${k + 1} sur 5`);
    await page.getByRole('button', { name: k === 2 ? '✘ Pas encore' : '✔ Réussi' }).click();
  }
  await expect(page.locator('.check-ask')).toHaveText('4 sur 5.');
  expect((await saved(page)).checkins[0].items.filter((x: { ok: boolean }) => x.ok)).toHaveLength(4);
  await page.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.locator('#checkin')).toContainText('4 sur 5');
  expect(errors).toEqual([]);
});

test('daily limit: in its last two minutes, home stops calling the child to play', async ({ page }) => {
  // a child who played before (no introduction of Pixel)
  const errors = await open(page, '', childSave({ history: { [TODAY]: { ms: 29 * 60_000, good: 3 } }, stats: { 'count:count:3': { box: 2, ok: 1, ko: 0 } } }));
  await enterParents(page);
  await page.getByRole('tab', { name: 'Réglages' }).click();
  await page.getByRole('combobox', { name: 'Temps de jeu par jour' }).selectOption('30');
  await page.getByRole('button', { name: 'Accueil' }).click();
  await expect(page.locator('.screen.home')).toHaveClass(/quiet/);
  await expect(page.locator('.home .bubble')).toHaveText(/Bientôt la pause/);
  expect(errors).toEqual([]);
});

test('daily limit reached: the pause says « à demain », a parent can allow ten more minutes', async ({ page }) => {
  const errors = await open(page, '', childSave({ history: { [TODAY]: { ms: 31 * 60_000, good: 3 } } }));
  await enterParents(page);
  await page.getByRole('tab', { name: 'Réglages' }).click();
  await page.getByRole('combobox', { name: 'Temps de jeu par jour' }).selectOption('30');
  await page.getByRole('button', { name: 'Accueil' }).click();
  await expect(page.locator('.screen.pause.day-over')).toBeVisible();
  await expect.poll(async () => (await said(page)).join(' ')).toContain("C'est fini pour aujourd'hui");
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(80);
    await expectFits(page, `pause ${width}×${height}`);
  }
  await page.setViewportSize({ width: 390, height: 740 });
  await page.getByRole('button', { name: 'Parents' }).click();
  const label = (await page.locator('.gate-input').getAttribute('aria-label'))!;
  const [, a, b] = /(\d+) fois (\d+)/.exec(label)!;
  await page.locator('.gate-input').fill(String(Number(a) * Number(b)));
  await page.getByRole('button', { name: 'Entrer' }).click();
  await page.getByRole('button', { name: 'Encore 10 minutes' }).click();
  await expect(page.locator('.screen.home')).toBeVisible();
  expect(errors).toEqual([]);
});

const awake = (extra: Record<string, unknown> = {}) => childSave({ heroes: { filled: {}, done: ['kaze'] }, games: { open: ['kaze'], medals: { kaze: 1 } }, stars: { sounds: [3, 3], write: [], count: [] }, ...extra });

test('a friend tells a story, and the help grows until the right picture is found', async ({ page }) => {
  const errors = await open(page, '', awake());
  await page.locator('button', { hasText: 'Mes héros' }).click();
  await page.getByRole('button', { name: 'Kaze, le petit ninja' }).click({ force: true });
  await page.getByRole('button', { name: 'Histoire' }).click();
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Qui était coincé sous la branche ?');
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(80);
    const box = (await page.locator('.story-panel').boundingBox())!;
    expect.soft(box.y + box.height, `story at ${width}×${height}`).toBeLessThanOrEqual(height + 1);
    expect.soft(box.y, `story at ${width}×${height}`).toBeGreaterThanOrEqual(-1);
  }
  await page.setViewportSize({ width: 390, height: 740 });
  await page.getByRole('button', { name: 'tortue' }).click();
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Écoute bien ! Un lapin est coincé sous une grosse branche !');
  await page.getByRole('button', { name: 'cochon' }).click();
  await expect(page.getByRole('button', { name: 'lapin' })).toHaveClass(/hint/);
  await page.getByRole('button', { name: 'lapin' }).click({ force: true });
  await expect.poll(async () => (await said(page)).at(-1)).toBe('Oui !');
  expect((await saved(page)).stories).toEqual({ kaze: false });
  expect((await saved(page)).inventory.gold).toBe(0); // free: no blocks
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('a friend who wakes up tells its story; understood on the first try', async ({ page }) => {
  // Kaze has three colours of four: the last one wakes it up
  const errors = await open(page, '', childSave({ heroes: { filled: { kaze: ['b', 'g', 's'] }, done: [] }, stars: { sounds: [3, 3], write: [], count: [] } }));
  await page.locator('button', { hasText: 'Mes héros' }).click();
  await page.locator('.hero-card.current').click({ force: true });
  await page.locator('.px.zone[data-n="4"]').first().click({ force: true });
  await expect(page.locator('.story-panel')).toBeVisible({ timeout: 10_000 });
  await expect.poll(async () => (await said(page)).join(' ')).toContain("Écoute l'histoire de Kaze !");
  await page.getByRole('button', { name: 'lapin' }).click();
  await expect.poll(async () => (await said(page)).at(-1)).toBe('Bravo, tu as bien écouté !');
  expect((await saved(page)).stories).toEqual({ kaze: true });
  expect(errors).toEqual([]);
});

test('Kaze: the stars never come over one another', async ({ page }) => {
  for (const tier of [1, 2]) {
    await open(page, `#play=game:kaze:${tier}`, childSave());
    await page.waitForTimeout(800);
    for (const [width, height] of [[390, 740], [360, 600], [800, 360], [1280, 640]] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(300); // the layout settles after the resize
      for (let k = 0; k < 8; k++) {
        await page.waitForTimeout(170);
        const overlaps = await page.evaluate(() => {
          const r = [...document.querySelectorAll('.choice.shuriken')].map((e) => e.getBoundingClientRect());
          const out: string[] = [];
          for (let i = 0; i < r.length; i++)
            for (let j = i + 1; j < r.length; j++) {
              const x = Math.min(r[i].right, r[j].right) - Math.max(r[i].left, r[j].left);
              const y = Math.min(r[i].bottom, r[j].bottom) - Math.max(r[i].top, r[j].top);
              if (x > 1 && y > 1) out.push(`${i}/${j}: ${x.toFixed(0)}×${y.toFixed(0)}`);
            }
          return out;
        });
        expect.soft(overlaps, `tier ${tier} at ${width}×${height}`).toEqual([]);
      }
    }
  }
});

test('Ma maison: a tower stacked on the house is told to be built beside it', async ({ page }) => {
  const world = Array.from({ length: 7 }, () => Array(8).fill(null));
  world[6][0] = 'stone';
  world[5][0] = 'stone';
  const errors = await open(page, '', childSave({ world, inventory: { grass: 4 } }));
  await page.locator('button', { hasText: 'Ma maison' }).click();
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Construis une tour de trois blocs');
  await page.locator('.world .cell').nth(4 * 8).click({ force: true }); // on the house, column 0
  await expect.poll(async () => (await said(page)).at(-1), { timeout: 5000 }).toBe('Construis ta tour à côté de ta maison !');
  expect(errors).toEqual([]);
});
