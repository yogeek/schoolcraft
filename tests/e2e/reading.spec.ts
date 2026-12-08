import { expect, test, type Page } from '@playwright/test';
import { BLEND_WORDS, DECODE_SYLLABLES, finalSound, OPTION_NAMES, PIC_WORDS, phonemeText, picPhonemes, READING_LEVELS, soundsLine } from '../../src/content/reading';
import { childSave, expectFits, missing, open, said } from './helpers';

// The Lire games added in V2: the sounds of words (last sound, « do you hear », blending, counting
// sounds), reading syllables aloud (written → oral), and a new grapheme presented before its question.
const SIZES = [
  [360, 600], [390, 740], [768, 950], [640, 320], [800, 360], [960, 520], [1024, 690], [1280, 640], [1366, 650],
] as const;
async function fitsEverywhere(page: Page) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    await test.step(`${width}×${height}`, () => expectFits(page));
  }
}

const level = (kind: string) => READING_LEVELS.findIndex((l) => l.kind === kind) + 1;
const named = (name: string) => READING_LEVELS.findIndex((l) => l.name === name) + 1;
const word = (w: string) => PIC_WORDS.find((x) => x.word === w)!;
/** the last thing said that starts with `prefix` (waits for it) */
async function lastSaid(page: Page, prefix: string, count = 1): Promise<string> {
  await expect.poll(async () => (await said(page)).filter((t) => t.startsWith(prefix)).length, { timeout: 8000 }).toBeGreaterThanOrEqual(count);
  return (await said(page)).filter((t) => t.startsWith(prefix)).pop()!;
}
const pictures = (page: Page) => page.locator('.choices .choice');
const labels = async (page: Page) => (await pictures(page).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? '')));
const done = (page: Page, round: number) => expect(page.locator('.progress > *').nth(round)).toHaveClass(/done/);
const wrongs = (page: Page, right: string) => page.locator(`.choices .choice:not([aria-label="${right}"])`);

test('the last sound: the right picture, then two mistakes leave only the answer', async ({ page }) => {
  const errors = await open(page, `#play=sounds:${level('final')}`, childSave());
  const answer = async () => {
    const q = await lastSaid(page, 'Le son : ');
    const sound = q.split(': ')[1].split(' !')[0];
    return (await labels(page)).find((l) => phonemeText(finalSound(word(l))) === sound)!;
  };
  await expect(pictures(page)).toHaveCount(3);
  const first = await answer();
  await page.locator(`.choices .choice[aria-label="${first}"]`).click();
  await done(page, 0);
  await lastSaid(page, 'Le son : ', 2);
  const right = await answer();
  await wrongs(page, right).first().click();
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Écoute bien la fin du mot !');
  await page.waitForTimeout(700);
  await wrongs(page, right).locator(':scope:not(.tried)').first().click();
  await expect(wrongs(page, right).first()).toHaveClass(/out/);
  await expect(wrongs(page, right).last()).toHaveClass(/out/);
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('« do you hear the sound »: yes or no, and the answer shines after two mistakes', async ({ page }) => {
  const errors = await open(page, `#play=sounds:${level('presence')}`, childSave());
  const answer = async (n: number) => {
    const q = await lastSaid(page, 'Tu entends le son', n);
    const sound = q.split(': ')[1].replace(' ?', '');
    const w = (await page.locator('.stage .pic-card').getAttribute('aria-label'))!.split(' : ')[0];
    return picPhonemes(word(w)).map(phonemeText).includes(sound) ? 'Oui' : 'Non';
  };
  await page.getByRole('button', { name: await answer(1), exact: true }).click();
  await done(page, 0);
  // the praise never starts with « Oui », which sounded like the verdict before a right « Non »
  const verdict = () => said(page).then((s) => s.findIndex((t) => /on (ne )?l'entend/.test(t)));
  await expect.poll(verdict).toBeGreaterThan(1);
  expect((await said(page))[(await verdict()) - 2]).not.toMatch(/^Oui/);
  const right = await answer(2);
  const wrong = right === 'Oui' ? 'Non' : 'Oui';
  await page.getByRole('button', { name: wrong, exact: true }).click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: wrong, exact: true }).click();
  await expect(page.getByRole('button', { name: right, exact: true })).toHaveClass(/hint/);
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Regarde celui qui brille');
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('blending sounds: the dots light with each sound, the right picture, help after mistakes', async ({ page }) => {
  const errors = await open(page, `#play=sounds:${level('blend')}`, childSave());
  const answer = async (n: number) => {
    const line = await lastSaid(page, 'Écoute : ', n);
    return (await labels(page)).find((l) => BLEND_WORDS.some((w) => w.word === l && soundsLine(w) === line))!;
  };
  await lastSaid(page, 'Quelle image ça fait');
  await expect(page.locator('.beats .beat.on').first()).toBeVisible();
  await page.locator(`.choices .choice[aria-label="${await answer(1)}"]`).click();
  await done(page, 0);
  await lastSaid(page, 'Quelle image ça fait', 2);
  const right = await answer(2);
  await wrongs(page, right).first().click();
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Écoute encore, et colle les sons ensemble !');
  await page.waitForTimeout(700);
  await wrongs(page, right).locator(':scope:not(.tried)').first().click();
  await expect(wrongs(page, right).first()).toHaveClass(/out/);
  await expect(wrongs(page, right).last()).toHaveClass(/out/);
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('counting sounds: one tap per sound, and Pixel counts with the child after three mistakes', async ({ page }) => {
  const errors = await open(page, `#play=sounds:${level('segment')}`, childSave());
  const drum = page.locator('.drum');
  const tap = async (n: number) => {
    await expect(drum).not.toHaveClass(/waiting/);
    for (let k = 0; k < n; k++) await drum.click();
  };
  const sounds = async () => picPhonemes(word((await page.locator('.stage .pic-card').getAttribute('aria-label'))!.split(' : ')[0])).length;
  await lastSaid(page, 'Un jeton pour chaque son du mot');
  await tap(await sounds());
  await done(page, 0);
  await lastSaid(page, 'Un jeton pour chaque son du mot', 2);
  const n = await sounds();
  for (let k = 0; k < 3; k++) {
    await tap(n + 1);
    await expect.poll(async () => (await said(page)).filter((t) => t === "C'est trop !").length, { timeout: 8000 }).toBe(k + 1);
    await lastSaid(page, 'À toi ! Un jeton par son.', k + 1);
  }
  const text = (await said(page)).join(' ');
  expect(text).toContain('On compte ensemble !');
  expect(text).toContain(['', '', 'Deux sons !', 'Trois sons !'][n]);
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('reading a syllable: Pixel says three readings, the child touches the one written', async ({ page }) => {
  const errors = await open(page, `#play=sounds:${named('Lire des syllabes')}`, childSave());
  /** the button whose reading is the written syllable */
  const answer = async (n: number) => {
    await lastSaid(page, 'Trois : ', n);
    const text = (await page.locator('.decode-card').getAttribute('aria-label'))!;
    const speak = DECODE_SYLLABLES.find((it) => it.text === text)!.speak;
    const lines = (await said(page)).filter((t) => /^(Un|Deux|Trois) : /.test(t)).slice(-3);
    return `Réponse ${OPTION_NAMES.findIndex((o) => lines.includes(`${o} : ${speak}.`)) + 1}`;
  };
  await page.locator(`.choices .choice[aria-label="${await answer(1)}"]`).click();
  await done(page, 0);
  const right = await answer(2);
  await wrongs(page, right).first().click();
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Lis encore !');
  await page.waitForTimeout(700);
  await wrongs(page, right).locator(':scope:not(.tried)').first().click();
  await expect(page.locator('.decode-card')).toHaveClass(/split/);
  await expect(wrongs(page, right).first()).toHaveClass(/out/);
  await expect.poll(async () => (await said(page)).join(' ')).toContain('Lis lettre par lettre, puis écoute encore !');
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('a new grapheme is presented (sound, key word, blend), then asked', async ({ page }) => {
  const errors = await open(page, `#play=sounds:${named('f, ch, v')}`, childSave());
  await expect(page.locator('.present-card')).toBeVisible();
  await expect(page.locator('.choices')).toBeHidden();
  await lastSaid(page, 'Touche le bloc qui fait le son : fa');
  const text = (await said(page)).join(' | ');
  expect(text).toContain('Voici le son : fe, comme : fusée !');
  expect(text).toContain('fe… a… fa !');
  await expect(page.locator('.present-card')).toHaveCount(0);
  await expect(page.locator('.choices .choice[aria-label="fa"]')).toBeVisible();
  await page.locator('.choices .choice[aria-label="fa"]').click();
  await done(page, 0);
  // the second question presents the next grapheme
  await lastSaid(page, 'Voici le son : che');
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('a tap on the presented grapheme skips it', async ({ page }) => {
  await open(page, `#play=sounds:${named('f, ch, v')}`, childSave());
  await page.locator('.present-card').click();
  await lastSaid(page, 'Touche le bloc qui fait le son : fa');
  expect((await said(page)).join(' | ')).not.toContain('fe… a… fa !');
  await expect(page.locator('.present-card')).toHaveCount(0);
});

// Every new screen fits the window (the clock is stopped while the question or the presentation shows)
const SCREENS: [string, number, string][] = [
  ['last sound', level('final'), '.choices .choice'],
  ['do you hear', level('presence'), '.truth'],
  ['blending', level('blend'), '.beats'],
  ['counting sounds', level('segment'), '.drum'],
  ['reading syllables', named('Lire des syllabes'), '.decode-card'],
  ['reading words', named('Lire des mots'), '.decode-card'],
  ['presentation with a blend', named('f, ch, v'), '.present-card .present-blend.shown'],
  ['presentation of a vowel', named('ain, ein, oin'), '.present-card.on'],
];
for (const [what, n, sel] of SCREENS) {
  test(`${what} fits the window`, async ({ page }) => {
    // the time only moves when the test says so: the intro and the question run until the element
    // shows, then everything stays as it is while the window changes size
    const t0 = new Date('2026-01-05T10:00:00');
    await page.clock.install({ time: t0 });
    await page.clock.pauseAt(new Date(t0.getTime() + 1000));
    const errors = await open(page, `#play=sounds:${n}`, childSave());
    await expect.poll(async () => {
      await page.clock.runFor(20);
      return page.locator(sel).first().isVisible();
    }, { timeout: 15000 }).toBe(true);
    await fitsEverywhere(page);
    await expect(page.locator(sel).first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}
