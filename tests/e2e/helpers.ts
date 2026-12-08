import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { NEWS } from '../../src/content/news';
import { pieces, voiceKey } from '../../src/voiceKey';

/** Open the app (muted: the voice is logged in window.__said) and collect page errors. A save has
 *  seen the newest « what's new » card unless it says otherwise (`newsSeen: ''` to see it), and its
 *  child has chosen the block world unless it says otherwise (`theme: null` for « Choisis ton monde ! »). */
export async function open(page: Page, hash = '', save?: Record<string, unknown>) {
  const errors: string[] = [];
  if (save && !('newsSeen' in save)) save = { newsSeen: NEWS[0].id, ...save };
  const settings = save?.settings as Record<string, unknown> | undefined;
  if (settings && !('theme' in settings)) save = { ...save, settings: { ...settings, theme: 'blocs' } };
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
/** Sentences written but not recorded yet (tests/e2e/unrecorded.json, a flat JSON array of sentences):
 *  the device voice says them until they are recorded. A sentence played piece by piece (« Ça, c'est…
 *  quarante-deux ! ») is allowed when each of its pieces is either listed or recorded. */
const UNRECORDED = new Set<string>((JSON.parse(readFileSync(new URL('./unrecorded.json', import.meta.url), 'utf8')) as string[]).map(voiceKey));
const RECORDED = new Set(Object.keys(JSON.parse(readFileSync(new URL('../../src/voice.json', import.meta.url), 'utf8')) as Record<string, string>));
const allowed = (s: string) => UNRECORDED.has(voiceKey(s)) || pieces(s).every((p) => UNRECORDED.has(voiceKey(p)) || RECORDED.has(voiceKey(p)));
/** Sentences said without a recorded clip (and not listed as waiting for a recording). */
export const missing = async (page: Page) =>
  (await page.evaluate(() => [...((window as unknown as { __missing: Set<string> | string[] }).__missing ?? [])])).filter((s) => !allowed(s));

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
