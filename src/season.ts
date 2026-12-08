// Seasonal look: a Christmas decoration (hats on Pixel and the friends, falling snow, a garland,
// snow on the ground and on the tiles, a gift-wrapped chest). Looks only: no text, voice or rule
// changes. By default it comes by itself from 1 December to 6 January; the parents can force it on
// or off in their area (per device, like the voice choice: not in the child's save).

export type DecorChoice = '' | 'noel' | 'normal';
const DECOR_KEY = 'schoolcraft:decor';

/** '' = automatic (Christmas from 1 December to 6 January), 'noel' = always, 'normal' = never */
export function decorChoice(): DecorChoice {
  try {
    const v = localStorage.getItem(DECOR_KEY);
    return v === 'noel' || v === 'normal' ? v : '';
  } catch {
    return '';
  }
}

export function setDecorChoice(v: DecorChoice): void {
  try {
    if (v) localStorage.setItem(DECOR_KEY, v);
    else localStorage.removeItem(DECOR_KEY);
  } catch {
    /* storage refused: the automatic choice stays */
  }
  applyDecor();
}

/** the Christmas season: December, and the first days of January until Epiphany */
export function christmasTime(d = new Date()): boolean {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
}

/** the Christmas decoration is shown now */
export function festive(): boolean {
  const c = decorChoice();
  return c === 'noel' || (c === '' && christmasTime());
}

/**
 * `html.xmas` and the snow layer (first child of <body>, behind every screen, never tappable).
 * Called at startup and on every screen, so a game left open on 6 January loses its snow by itself.
 */
export function applyDecor(): void {
  if (typeof document === 'undefined' || !document.body) return;
  const on = festive();
  document.documentElement.classList.toggle('xmas', on);
  let snow = document.querySelector('.snowfall');
  if (on && !snow) {
    snow = document.createElement('div');
    snow.className = 'snowfall';
    snow.setAttribute('aria-hidden', 'true');
    const garland = document.createElement('div');
    garland.className = 'garland';
    snow.append(garland);
    document.body.prepend(snow);
  } else if (!on && snow) snow.remove();
}
