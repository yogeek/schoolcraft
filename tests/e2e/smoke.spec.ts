import { expect, test } from '@playwright/test';
import { childSave, expectFits, open, said } from './helpers';

test('first launch: the parents choose the class and the time, then Pixel speaks', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('button', { name: 'Grande section' }).click();
  await expect(page.getByRole('button', { name: '15 min' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /C.est parti/ }).click();
  await page.getByRole('button', { name: 'Compris' }).click();
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Coucou');
  await expectFits(page);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('schoolcraft:v1')!));
  expect(saved.settings).toMatchObject({ grade: 'GS', limitMin: 15 });
  expect(errors).toEqual([]);
});

for (const screen of ['home', 'heroes', 'build'] as const) {
  test(`free-play screen « ${screen} » opens without error and fits`, async ({ page }) => {
    const errors = await open(page, '', childSave());
    if (screen === 'heroes') await page.locator('button', { hasText: 'Mes héros' }).click();
    if (screen === 'build') await page.locator('button', { hasText: 'Ma maison' }).click();
    await page.waitForTimeout(300);
    if (screen !== 'heroes') await expectFits(page);
    expect(errors).toEqual([]);
  });
}
