import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { voiceKey } from '../../src/voiceKey';

/** Sentences written in the code but not recorded yet (tests/e2e/unrecorded.json, a flat array of
 *  strings): the device voice says them until they are recorded, so the "no missing clips" checks
 *  let them through. Remove them from the file once recorded. */
const UNRECORDED = new Set((JSON.parse(readFileSync(new URL('./unrecorded.json', import.meta.url), 'utf8')) as string[]).map(voiceKey));

/** Open the app (muted: the voice is logged in window.__said) and collect page errors. */
export async function open(page: Page, hash = '', save?: Record<string, unknown>) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript((s) => {
    if (s && !sessionStorage.getItem('e2e-init')) {
      sessionStorage.setItem('e2e-init', '1');
      localStorage.setItem('schoolcraft:v1', JSON.stringify(s));
    }
  }, save ?? null);
  await page.goto(`/?mute${hash}`);
  await expect(page.locator('#app')).not.toBeEmpty();
  return errors;
}

/** Everything Pixel said so far. */
export const said = (page: Page) => page.evaluate(() => (window as unknown as { __said: string[] }).__said.slice());
/** Sentences said without a recorded clip (apart from those listed in unrecorded.json). */
export const missing = async (page: Page) =>
  (await page.evaluate(() => [...((window as unknown as { __missing: Set<string> | string[] }).__missing ?? [])])).filter((s) => !UNRECORDED.has(voiceKey(s)));

/** The page fits the window: no scroll bar, nothing wider than the screen. */
export async function expectFits(page: Page, what = '') {
  const m = await page.evaluate(() => ({
    h: document.scrollingElement!.scrollHeight,
    w: document.scrollingElement!.scrollWidth,
    ih: innerHeight,
    iw: innerWidth,
  }));
  expect.soft(m.h, `${what} page height at ${m.iw}×${m.ih}`).toBeLessThanOrEqual(m.ih + 1);
  expect.soft(m.w, `${what} page width at ${m.iw}×${m.ih}`).toBeLessThanOrEqual(m.iw + 1);
}

/** A save of a child whose class is set (no welcome dialog). */
export const childSave = (extra: Record<string, unknown> = {}) => ({ version: 5, settings: { grade: 'GS', limitMin: 0 }, ...extra });
