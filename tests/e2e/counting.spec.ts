import { expect, test, type Locator, type Page } from '@playwright/test';
import { childSave, open, said } from './helpers';

// The Compter games added in V2: each one is answered right, then answered wrong three times (the
// first help asks the question again, the second counts together or gives a clue, the third makes
// the right answer shine). Window sizes are checked by levels.spec.ts.

const text = async (page: Page) => (await said(page)).join(' | ');
const bubble = (page: Page) => page.locator('.bubble').first().innerText();
const choice = (page: Page, n: number) => page.locator(`.choices .choice[aria-label="${n}"]`);
const otherChoice = (page: Page, n: number) => page.locator(`.choices .choice:not([aria-label="${n}"])`).first();
const WORDS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];

interface Case {
  level: number;
  /** the beginning of the question, as said */
  asked: RegExp;
  right(page: Page): Promise<Locator>;
  wrong(page: Page): Promise<Locator>;
  /** two answers only: the right one shines at the 2nd mistake */
  two?: boolean;
}

async function numberAnswer(page: Page, n: number): Promise<[Locator, Locator]> {
  return [choice(page, n), otherChoice(page, n)];
}

const CASES: Record<string, Case> = {
  numeral: {
    level: 3,
    asked: /Trouve le nombre : /,
    right: async (page) => {
      const w = (await said(page)).filter((s) => s.startsWith('Trouve le nombre')).pop()!.match(/: (\S+) !/)![1];
      return choice(page, WORDS.indexOf(w));
    },
    wrong: async (page) => {
      const w = (await said(page)).filter((s) => s.startsWith('Trouve le nombre')).pop()!.match(/: (\S+) !/)![1];
      return otherChoice(page, WORDS.indexOf(w));
    },
  },
  ordinal: {
    level: 11,
    asked: /Touche le (premier|deuxième|troisième|quatrième|cinquième|sixième) !/,
    right: async (page) => page.locator('.queue-animal').nth(parseInt(await bubble(page)) - 1),
    wrong: async (page) => page.locator('.queue-animal').nth(parseInt(await bubble(page)) === 1 ? 1 : 0),
  },
  shape: {
    level: 17,
    asked: /Touche le (carré|rond|triangle|rectangle) !/,
    right: async (page) => page.locator(`.shape-btn[aria-label="${(await bubble(page)).replace(/\s*\?$/, '').toLowerCase()}"]`),
    wrong: async (page) => page.locator(`.shape-btn:not(.out):not([aria-label="${(await bubble(page)).replace(/\s*\?$/, '').toLowerCase()}"])`).first(),
  },
  'shape (turned)': {
    level: 19,
    asked: /Touche le (carré|rond|triangle|rectangle) !/,
    right: async (page) => page.locator(`.shape-btn[aria-label="${(await bubble(page)).replace(/\s*\?$/, '').toLowerCase()}"]`),
    wrong: async (page) => page.locator(`.shape-btn:not(.out):not([aria-label="${(await bubble(page)).replace(/\s*\?$/, '').toLowerCase()}"])`).first(),
  },
  length: {
    level: 18,
    asked: /Touche le ruban le plus/,
    right: async (page) => {
      const ns = await page.locator('.ribbon-btn').evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.n)));
      const want = (await bubble(page)).includes('long') ? Math.max(...ns) : Math.min(...ns);
      return page.locator(`.ribbon-btn[data-n="${want}"]`);
    },
    wrong: async (page) => {
      const ns = await page.locator('.ribbon-btn').evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset.n)));
      const want = (await bubble(page)).includes('long') ? Math.max(...ns) : Math.min(...ns);
      return page.locator(`.ribbon-btn:not(.out):not([data-n="${want}"])`).first();
    },
  },
  measure: {
    level: 20,
    asked: /Combien de blocs pour mesurer le ruban/,
    right: async (page) => (await numberAnswer(page, await page.locator('.measure-block').count()))[0],
    wrong: async (page) => (await numberAnswer(page, await page.locator('.measure-block').count()))[1],
  },
  double: {
    level: 23,
    asked: /Le double de /,
    right: async (page) => choice(page, 2 * parseInt(await bubble(page))),
    wrong: async (page) => otherChoice(page, 2 * parseInt(await bubble(page))),
  },
  'double (to 20)': {
    level: 28,
    asked: /Le double de /,
    right: async (page) => choice(page, 2 * parseInt(await bubble(page))),
    wrong: async (page) => otherChoice(page, 2 * parseInt(await bubble(page))),
  },
  story: {
    level: 26,
    asked: /Combien (Tom|Léo) en a-t-il/,
    // the hidden part of the bar model is the answer
    right: async (page) => choice(page, await page.locator('.seg.unknown .unit').count()),
    wrong: async (page) => otherChoice(page, await page.locator('.seg.unknown .unit').count()),
  },
  tens100: {
    level: 30,
    asked: /Combien de blocs en tout/,
    right: async (page) => choice(page, 10 * (await page.locator('.rod').count()) + (await page.locator('.unit-block').count())),
    wrong: async (page) => otherChoice(page, 10 * (await page.locator('.rod').count()) + (await page.locator('.unit-block').count())),
  },
  byten: {
    level: 31,
    asked: /Et après \?/,
    right: async (page) => choice(page, 10 * (await page.locator('.rod').count())),
    wrong: async (page) => otherChoice(page, 10 * (await page.locator('.rod').count())),
  },
  line100: {
    level: 32,
    asked: /Quel nombre montre la flèche/,
    right: async (page) => choice(page, await lineAnswer(page)),
    wrong: async (page) => otherChoice(page, await lineAnswer(page)),
  },
  'two-digit numbers': {
    level: 33,
    two: true,
    asked: /Touche le nombre le plus/,
    right: async (page) => choice(page, await bigOrSmall(page, true)),
    wrong: async (page) => choice(page, await bigOrSmall(page, false)),
  },
};

async function lineAnswer(page: Page): Promise<number> {
  return page.evaluate(() => {
    const ticks = [...document.querySelectorAll('.zt')];
    const base = Number(ticks[0].textContent);
    return base + ticks.findIndex((t) => t.querySelector('.zt-arrow'));
  });
}
async function bigOrSmall(page: Page, right: boolean): Promise<number> {
  const ns = await page.locator('.choices .choice').evaluateAll((els) => els.map((e) => Number(e.getAttribute('aria-label'))));
  const big = (await bubble(page)).includes('grand');
  return big === right ? Math.max(...ns) : Math.min(...ns);
}

async function asked(page: Page, re: RegExp, times = 1) {
  await expect.poll(async () => (await said(page)).filter((s) => re.test(s)).length, { timeout: 15_000 }).toBeGreaterThanOrEqual(times);
}

for (const [kind, c] of Object.entries(CASES)) {
  test(`Compter ${kind} (level ${c.level}): a right answer counts`, async ({ page }) => {
    const errors = await open(page, `#play=count:${c.level}`, childSave());
    await asked(page, c.asked);
    await (await c.right(page)).click({ force: true });
    await expect(page.locator('.progress > *').first()).toHaveClass(/done/);
    expect(await text(page)).not.toContain('Tu as réessayé');
    expect(errors).toEqual([]);
  });

  test(`Compter ${kind} (level ${c.level}): three mistakes, then the answer shines`, async ({ page }) => {
    const errors = await open(page, `#play=count:${c.level}`, childSave());
    await asked(page, c.asked);
    const before = (await said(page)).length;
    const right = await c.right(page);
    const wrong = await c.wrong(page);
    await wrong.click({ force: true });
    // the first help ends with the question again
    await expect.poll(async () => (await said(page)).slice(before).some((s) => c.asked.test(s)), { timeout: 10_000 }).toBe(true);
    await page.waitForTimeout(800);
    await wrong.click({ force: true });
    if (!c.two) {
      await page.waitForTimeout(800);
      // the second help (counting together, a clue) is over once the question is asked again or nothing more is said
      await expect.poll(async () => page.locator('.hint').count()).toBe(0);
      await page.waitForTimeout(2500);
      await wrong.click({ force: true });
    }
    await expect.poll(async () => text(page), { timeout: 10_000 }).toContain('Regarde celui qui brille');
    await expect(right).toHaveClass(/hint/);
    await page.waitForTimeout(700);
    await right.click({ force: true });
    await expect(page.locator('.progress > *').first()).toHaveClass(/done/);
    expect(errors).toEqual([]);
  });
}

test('Compter « Donne-moi »: put the right number in the basket, then ✔', async ({ page }) => {
  const errors = await open(page, '#play=count:2', childSave());
  await asked(page, /Donne-moi : /);
  const n = parseInt(await bubble(page));
  for (let i = 0; i < n; i++) await page.locator('.give-pile .give-item').first().click({ force: true });
  await expect(page.locator('.give-basket .give-item')).toHaveCount(n);
  await page.locator('.give-ok').click({ force: true });
  await expect(page.locator('.progress > *').first()).toHaveClass(/done/);
  expect(errors).toEqual([]);
});

test('Compter « Donne-moi »: three wrong baskets, then Pixel fills it and ✔ shines', async ({ page }) => {
  const errors = await open(page, '#play=count:2', childSave());
  await asked(page, /Donne-moi : /);
  const n = parseInt(await bubble(page));
  // an empty basket is not a mistake: Pixel shows how to play
  await page.locator('.give-ok').click({ force: true });
  await expect.poll(() => text(page)).toContain('pour les mettre dans le panier');
  await page.waitForTimeout(800);
  for (let i = 0; i < n + 1; i++) await page.locator('.give-pile .give-item').first().click({ force: true });
  const before = (await said(page)).length;
  await page.locator('.give-ok').click({ force: true });
  await expect.poll(async () => (await said(page)).slice(before).join(' ')).toMatch(/dans le panier\..*Donne-moi : /);
  await page.waitForTimeout(800);
  await page.locator('.give-ok').click({ force: true });
  await expect.poll(async () => (await said(page)).slice(before).join(' ')).toContain('On compte ensemble');
  await page.waitForTimeout(2000);
  await page.locator('.give-ok').click({ force: true });
  await expect.poll(() => text(page)).toContain('Regarde celui qui brille');
  await expect(page.locator('.give-basket .give-item')).toHaveCount(n);
  await expect(page.locator('.give-ok')).toHaveClass(/hint/);
  await page.locator('.give-ok').click({ force: true });
  await expect(page.locator('.progress > *').first()).toHaveClass(/done/);
  expect(errors).toEqual([]);
});

test('Compter 1: the digits carry their dots in the first chapter, not later', async ({ page }) => {
  await open(page, '#play=count:1', childSave());
  await expect(page.locator('.choices .choice.with-dots').first()).toBeVisible();
  await open(page, '#play=count:8', childSave());
  await page.reload();
  await expect(page.locator('.choices .choice').first()).toBeVisible();
  await expect(page.locator('.choices .choice.with-dots')).toHaveCount(0);
});

for (const [level, question] of [
  [21, 'Combien font : '],
  [22, 'Combien en manque-t-il pour faire dix ?'],
  [25, 'Combien '],
] as const) {
  test(`Compter ${level}: the first help asks the question again`, async ({ page }) => {
    await open(page, `#play=count:${level}`, childSave());
    // a wrong answer during the level intro: the child has not heard the question yet
    await expect(page.locator('.choices .choice').first()).toBeVisible();
    const labels = await page.locator('.choices .choice').evaluateAll((els) => els.map((e) => Number(e.getAttribute('aria-label'))));
    const bubbleText = await bubble(page);
    let wrong = labels[0];
    const sum = bubbleText.match(/^(\d+)\s\+\s(\d+)\s=\s\?$/);
    const ten = bubbleText.match(/^(\d+)\s\+\s\?\s=\s10$/);
    if (sum) wrong = labels.find((k) => k !== Number(sum[1]) + Number(sum[2]))!;
    if (ten) wrong = labels.find((k) => k !== 10 - Number(ten[1]))!;
    if (level === 25) {
      // the story is told first: then the bubble shows the operation
      await asked(page, /^Combien /);
      const op = (await bubble(page)).match(/^(\d+)\s(\+|−)\s(\d+)\s=\s\?$/)!;
      const result = op[2] === '+' ? Number(op[1]) + Number(op[3]) : Number(op[1]) - Number(op[3]);
      wrong = labels.find((k) => k !== result)!;
    }
    await choice(page, wrong).click({ force: true });
    await page.waitForTimeout(1500);
    const all = await said(page);
    expect(all[all.length - 1]).toContain(question);
  });
}
