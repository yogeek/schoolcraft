// The drawings of each world (content/themes.ts): its ten pieces (16×16, drawn in code like the
// block textures), the colours of its chest, and Pixel's accessory. All original pixel art.
import type { Slot, ThemeId } from './content/themes';
import { blockTexture, rng, shade, type RGB } from './pixel';

type Paint = (x: number, y: number, n: number, rand: () => number) => string;

/** an 8×8 picture drawn at twice its size over a background (`.` = background) */
function sprite(rows: string[], colors: Record<string, string>, bg: Paint): Paint {
  return (x, y, n, rand) => {
    const ch = rows[y >> 1]?.[x >> 1] ?? '.';
    return ch === '.' ? bg(x, y, n, rand) : colors[ch];
  };
}
const dist = (x: number, y: number, cx: number, cy: number) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

// ---------------------------------------------------------------- the ocean
const WATER: RGB = [40, 110, 170];
const SAND: RGB = [232, 206, 140];
const sandBg: Paint = (_x, _y, n, rand) => (rand() > 0.94 ? '#f6e7bd' : shade(SAND, n));
const waterBg: Paint = (_x, _y, n) => shade(WATER, 0.95 + (n - 0.97) * 0.4);
const OCEAN: Record<Slot, Paint> = {
  grass: (x, y, n) => {
    // kelp: wavy green strands in the water
    const wave = Math.round(Math.sin(y / 2.4 + x) * 1.2);
    const strand = (x + wave + 16) % 5 < 2;
    return strand ? shade([70, 160, 80], n) : shade([30, 95, 85], n);
  },
  dirt: sandBg,
  wood: (x, y, n) => {
    // coral: pink with lighter polyps
    const polyp = (x % 4 === 1 && y % 4 === 1) || (x % 4 === 3 && y % 4 === 3);
    return polyp ? '#ffd5cc' : shade([235, 110, 105], n);
  },
  stone: (x, y, n) => {
    const crack = (x * 3 + y * 5) % 11 === 0 || (x - y + 16) % 9 === 0;
    return crack ? shade([70, 80, 95], 1) : shade([115, 128, 145], n);
  },
  glass: (x, y, n) => {
    // bubbles in clear water
    for (const [cx, cy, r] of [
      [5, 5, 3.2],
      [11.5, 10, 2.6],
      [4, 12.5, 1.8],
      [12, 3.5, 1.4],
    ]) {
      const d = dist(x, y, cx, cy);
      if (d < r && d > r - 1) return '#eafaff';
      if (d < r - 1 && x + 0.5 < cx && y + 0.5 < cy && d > r - 2) return '#ffffff';
    }
    return shade([120, 200, 235], 0.95 + (n - 0.97) * 0.3);
  },
  gold: (x, y, n) => {
    // pearls on a blue shell
    const d = Math.min(dist(x, y, 5, 5), dist(x, y, 11, 10), dist(x, y, 5, 12));
    if (d < 2.6) return d < 1 ? '#ffffff' : (x + y) % 3 === 0 ? '#ffe6f2' : '#f4ecf7';
    return shade([70, 90, 160], n);
  },
  brick: (x, y, n) => {
    // a shell: ribs fanning out from the bottom
    const a = Math.atan2(15 - y, x + 0.5 - 8);
    const r = dist(x, y, 8, 15);
    if (r > 13) return sandBg(x, y, n, Math.random);
    const rib = Math.round(a * 6) % 2 === 0;
    return rib ? shade([250, 180, 140], n) : shade([240, 140, 110], n);
  },
  // a starfish on sand
  leaves: sprite(['...oo...', '...oo...', 'oooyyooo', '.oyyyyo.', '..oyyo..', '.oo..oo.', 'oo....oo', '........'], { o: '#f07a2a', y: '#ffb36b' }, sandBg),
  flower: (x, y, n) => {
    // an anemone: tentacles over a purple foot
    if (y > 11) return shade([110, 60, 140], n);
    const tent = (x + Math.round(Math.sin(y / 1.8) * 1.1) + 16) % 3 === 0;
    return tent ? shade([255, 140, 200], n) : waterBg(x, y, n, Math.random);
  },
  crystal: (x, y, n) => {
    const facet = (x + y) % 7 < 2 || (x - y + 16) % 7 < 1;
    return facet ? '#effffa' : shade([90, 215, 190], 0.85 + ((x * 3 + y * 5) % 7) / 20 + (n - 1) * 0.2);
  },
};

// ---------------------------------------------------------------- space
const SPACE: RGB = [28, 30, 64];
const spaceBg: Paint = (_x, _y, n, rand) => (rand() > 0.95 ? '#ffffff' : shade(SPACE, 0.9 + (n - 0.97) * 0.4));
const METAL: RGB = [160, 170, 185];
const ESPACE: Record<Slot, Paint> = {
  grass: (x, y, n) => {
    // moon rock with craters
    for (const [cx, cy, r] of [
      [5, 5, 2.6],
      [11.5, 11, 3],
      [12, 3.5, 1.4],
      [4, 12.5, 1.6],
    ]) {
      const d = dist(x, y, cx, cy);
      if (d < r - 0.8) return shade([120, 120, 130], n);
      if (d < r + 0.2) return y + 0.5 > cy ? '#e2e2e8' : shade([100, 100, 110], 1);
    }
    return shade([175, 175, 185], n);
  },
  dirt: (x, y, n) => {
    // metal plates with rivets
    const seam = x % 8 === 7 || y % 8 === 7;
    const rivet = (x % 8 === 1 || x % 8 === 5) && (y % 8 === 1 || y % 8 === 5);
    return seam ? shade(METAL, 0.65) : rivet ? '#e8edf3' : shade(METAL, 0.95 + (n - 0.97) * 0.3);
  },
  wood: (x, y, n) => {
    // a porthole
    const d = dist(x, y, 8, 8);
    if (d < 4.6) return x + y < 13 && x + y > 9 && d > 1.5 ? '#d8f0ff' : shade([60, 120, 210], 0.9 + (8 - y) / 40);
    if (d < 6.2) return shade([70, 75, 90], 1);
    const rivet = Math.round(d) === 7 && (x + y) % 4 === 0;
    return rivet ? '#e8edf3' : shade(METAL, 0.95 + (n - 0.97) * 0.3);
  },
  stone: (x, y) => {
    // a solar panel
    const line = x % 5 === 0 || y % 5 === 0;
    return line ? '#9fb8f0' : (x + y) % 9 === 0 ? '#5a7ad6' : '#2c418f';
  },
  glass: (x, y, n) => {
    // pipes, with a band and a shine
    const band = x % 8 === 3 || x % 8 === 4;
    if (y % 8 === 2) return '#ffd2a8';
    if (y % 8 === 7) return shade([120, 60, 30], 1);
    return band ? shade([150, 90, 50], n) : shade([215, 125, 60], n);
  },
  gold: (x, y, n, rand) => {
    const d = Math.min(dist(x, y, 5.5, 6), dist(x, y, 11, 11));
    if (d < 3) return rand() > 0.8 ? '#fff7c2' : shade([250, 205, 60], n);
    return spaceBg(x, y, n, rand);
  },
  brick: sprite(
    ['...rr...', '..rwwr..', '..wbbw..', '..wwww..', '..wwww..', '.rwwwwr.', '.r.yy.r.', '...oo...'],
    { r: '#d9443a', w: '#f2f2f2', b: '#5dade2', y: '#f7d038', o: '#f39c12' },
    spaceBg,
  ),
  leaves: (x, y, n, rand) => {
    // a ringed planet
    const d = dist(x, y, 8, 8);
    const ring = Math.abs((y + 0.5 - 8) - (x + 0.5 - 8) * 0.35) < 0.9 && d > 3.5 && d < 7.5;
    if (ring) return '#f7d38a';
    if (d < 4.6) return y < 8 ? shade([230, 120, 80], n) : shade([200, 90, 70], n);
    return spaceBg(x, y, n, rand);
  },
  flower: (x, y, n, rand) => {
    // a comet and its tail
    const d = dist(x, y, 11.5, 4.5);
    if (d < 2.2) return d < 1 ? '#ffffff' : '#bfefff';
    const along = (x + 0.5 - 11.5) * -0.7 + (y + 0.5 - 4.5) * 0.7;
    const across = Math.abs((x + 0.5 - 11.5) * 0.7 + (y + 0.5 - 4.5) * 0.7);
    if (along > 0 && along < 11 && across < 2.2 - along / 6) return along < 5 ? '#8fd8ff' : '#4f86c6';
    return spaceBg(x, y, n, rand);
  },
  crystal: (x, y, n) => {
    const facet = (x + y) % 8 < 2 || (x - y + 16) % 8 < 1;
    return facet ? '#f6ecff' : shade([175, 140, 240], 0.85 + ((x * 3 + y * 5) % 7) / 20 + (n - 1) * 0.2);
  },
};

// ---------------------------------------------------------------- the enchanted forest
const MOSS: RGB = [85, 145, 60];
const mossBg: Paint = (_x, _y, n, rand) => shade(MOSS, n + (rand() > 0.75 ? 0.15 : 0));
const NIGHT: RGB = [24, 52, 60];
const nightBg: Paint = (_x, _y, n) => shade(NIGHT, 0.95 + (n - 0.97) * 0.4);
const FORET: Record<Slot, Paint> = {
  grass: mossBg,
  dirt: (x, y, n) => {
    // bark: dark vertical grooves
    const groove = (x + Math.round(Math.sin(y / 3) * 1.3) + 16) % 4 === 0;
    return groove ? shade([60, 38, 22], 1) : shade([120, 80, 48], n);
  },
  wood: (x, y, n) => {
    // planks
    const plank = y % 5 === 4 || (x === (Math.floor(y / 5) % 2 ? 4 : 11) && y % 5 !== 4);
    return shade([185, 120, 70], plank ? 0.62 : n);
  },
  stone: (_x, _y, n, rand) => (rand() > 0.88 ? shade([30, 80, 35], 0.9) : shade([60, 135, 55], n + (rand() > 0.7 ? 0.18 : 0))),
  glass: (x, y, n) => {
    // vines on a green shade, with little leaves
    const wave = Math.round(Math.sin(y / 2 + x / 5) * 1.4);
    const vine = (x + wave + 16) % 6 === 0;
    const leaf = (x + wave + 16) % 6 === 1 && y % 4 === 1;
    return leaf ? '#9ed36a' : vine ? shade([70, 110, 40], 1) : shade([150, 195, 120], n);
  },
  gold: sprite(
    ['........', '..bbbb..', '.bbbbbb.', '..gggg..', '.gggggg.', '.gggwgg.', '..gggg..', '...gg...'],
    { b: '#8a5a2b', g: '#f2c230', w: '#fff3a0' },
    (_x, _y, n, rand) => (rand() > 0.93 ? '#fff7c2' : shade([215, 170, 60], n)),
  ),
  brick: sprite(
    ['..rrrr..', '.rwrrwr.', 'rrrrrwrr', 'rwrrrrrr', '..ssss..', '..ssss..', '..ssss..', '.......'],
    { r: '#d9443a', w: '#ffffff', s: '#f2e2c4' },
    mossBg,
  ),
  leaves: sprite(
    ['........', '...bb...', '..bbbb..', 'nnnnnnnn', 'nmnmnmnm', '.nnnnnn.', '..nmmn..', '........'],
    { n: '#8a5a2b', m: '#5c3a1a', b: '#7ec8e3' },
    (_x, _y, n, rand) => shade([60, 135, 55], n + (rand() > 0.7 ? 0.18 : 0)),
  ),
  flower: sprite(
    ['...kk...', '..kkkk..', '.kyyyyk.', '.kyooyk.', '.kyooyk.', '.kyyyyk.', '..kkkk..', '........'],
    { k: '#2b2b2b', y: '#ffe680', o: '#ffb347' },
    nightBg,
  ),
  crystal: (x, y, n) => {
    // fireflies in the night
    for (const [cx, cy] of [
      [4, 4],
      [11, 6],
      [6, 11],
      [12.5, 12.5],
    ]) {
      const d = dist(x, y, cx, cy);
      if (d < 1) return '#fffbd0';
      if (d < 2.2) return '#e8e05a';
    }
    return nightBg(x, y, n, Math.random);
  },
};

// ---------------------------------------------------------------- the bakery
const CREAM: RGB = [255, 244, 225];
const creamBg: Paint = (_x, _y, n) => shade(CREAM, 0.97 + (n - 0.97) * 0.15);
const PINK: RGB = [250, 200, 220];
const pinkBg: Paint = (_x, _y, n) => shade(PINK, 0.97 + (n - 0.97) * 0.2);
const GATEAU: Record<Slot, Paint> = {
  grass: (_x, _y, n, rand) => (rand() > 0.9 ? shade([200, 160, 80], 1) : shade([242, 208, 120], n)),
  dirt: (x, y, n) => {
    // a chocolate bar
    const line = x % 8 === 7 || y % 8 === 7;
    const shine = x % 8 === 0 || y % 8 === 0;
    return line ? shade([70, 40, 25], 1) : shine ? shade([150, 95, 60], 1) : shade([112, 66, 40], 0.95 + (n - 0.97) * 0.3);
  },
  wood: (x, y, n) => {
    // a biscuit with its little holes
    const hole = x % 5 === 2 && y % 5 === 2;
    const edge = x === 0 || y === 0 || x === 15 || y === 15;
    return hole ? shade([150, 100, 50], 1) : edge ? shade([190, 135, 70], 1) : shade([222, 170, 100], n);
  },
  stone: (x, y, n) => {
    // whipped cream swirls
    const swirl = (Math.round(dist(x, y, 8, 8) * 1.2) + Math.round(Math.atan2(y - 8, x - 8) * 2)) % 4 === 0;
    return swirl ? shade([235, 220, 200], 1) : creamBg(x, y, n, Math.random);
  },
  glass: (x, y, n) => {
    // red jelly, shiny
    const shine = (x - y === 4 || x - y === 6) && x > 4 && x < 13;
    return shine ? '#ffd0dc' : shade([225, 70, 100], 0.95 + (n - 0.97) * 0.3);
  },
  gold: (_x, _y, n, rand) => (rand() > 0.82 ? '#fffbe0' : rand() > 0.7 ? '#ffd24a' : shade([240, 190, 70], n)),
  brick: sprite(
    ['...gg...', '..gggg..', '.rrrrrr.', 'rryrrryr', 'rrrryrrr', '.ryrrry.', '..rrrr..', '...rr...'],
    { g: '#3fa34d', r: '#e2303f', y: '#ffe680' },
    creamBg,
  ),
  leaves: sprite(
    ['.....g..', '....gg..', '...g.g..', '..g...g.', '.rr...rr', 'rwrr.rwr', 'rrrr.rrr', '.rr...rr'],
    { g: '#3f7a2a', r: '#c0182c', w: '#ffb3bd' },
    pinkBg,
  ),
  flower: sprite(
    ['........', 'p......p', 'pp.yy.pp', 'ppyyyypp', 'ppyyyypp', 'pp.yy.pp', 'p......p', '........'],
    { p: '#e85aa0', y: '#ffd24a' },
    (_x, _y, n) => shade([190, 225, 250], 0.97 + (n - 0.97) * 0.2),
  ),
  crystal: sprite(
    ['...ww...', '..wwww..', '..wpww..', '.wwwwpw.', '.wpwwww.', 'wwwwwpww', 'wwpwwwww', '.wwwwww.'],
    { w: '#ffffff', p: '#f9c4dc' },
    pinkBg,
  ),
};

const PAINTERS: Record<Exclude<ThemeId, 'blocs'>, Record<Slot, Paint>> = { ocean: OCEAN, espace: ESPACE, foret: FORET, gateau: GATEAU };

const cache = new Map<string, string>();

/** The texture of a piece in a world (the block world: the block textures). */
export function pieceTexture(theme: ThemeId, slot: Slot): string {
  if (theme === 'blocs') return blockTexture(slot);
  const id = `${theme}:${slot}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  const rand = rng(id.length * 131 + id.charCodeAt(0) * 7 + slot.charCodeAt(1));
  const paint = PAINTERS[theme][slot];
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      g.fillStyle = paint(x, y, 0.82 + rand() * 0.3, rand);
      g.fillRect(x, y, 1, 1);
    }
  // the same bevel as a block: every piece is a tile of the grid
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.fillRect(0, 0, 16, 1);
  g.fillRect(0, 0, 1, 16);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(0, 15, 16, 1);
  g.fillRect(15, 0, 1, 16);
  const url = c.toDataURL();
  cache.set(id, url);
  return url;
}

// ---------------------------------------------------------------- the chest of each world
/** k = outline, w = rim, b = body, g = lock, y = light inside (see CHEST in pixel.ts) */
export const CHEST_COLORS: Record<ThemeId, Record<string, string>> = {
  blocs: { k: '#3b2412', w: '#a0662f', b: '#7a4b2a', g: '#f7c843', y: '#fff3a0' },
  ocean: { k: '#17324a', w: '#3f9a8a', b: '#2f6f80', g: '#f7c843', y: '#e8fbff' },
  espace: { k: '#232838', w: '#c3ccd8', b: '#7f8b9c', g: '#5ce1ff', y: '#e0fbff' },
  foret: { k: '#2e1d0e', w: '#6b9a3a', b: '#6b4426', g: '#f2c230', y: '#fff3a0' },
  gateau: { k: '#8a3d5c', w: '#ffd1e3', b: '#f59ac0', g: '#ffffff', y: '#fff3a0' },
};

// ---------------------------------------------------------------- Pixel's accessory
/** pixels drawn over the fox (14 wide, 13 high); y < 0 is above its head */
export type Accessory = [x: number, y: number, color: string][];

const row = (y: number, from: number, to: number, color: string): Accessory => Array.from({ length: to - from + 1 }, (_, i) => [from + i, y, color]);

export const ACCESSORIES: Record<ThemeId, Accessory> = {
  blocs: [],
  // a diving mask and its snorkel
  ocean: [
    ...row(4, 1, 5, '#1f5fa8'),
    ...row(4, 9, 13, '#1f5fa8'),
    [1, 5, '#1f5fa8'],
    [5, 5, '#1f5fa8'],
    [9, 5, '#1f5fa8'],
    [13, 5, '#1f5fa8'],
    [1, 6, '#1f5fa8'],
    [5, 6, '#1f5fa8'],
    [9, 6, '#1f5fa8'],
    [13, 6, '#1f5fa8'],
    ...row(5, 6, 8, '#1f5fa8'),
    ...row(7, 1, 5, '#1f5fa8'),
    ...row(7, 9, 13, '#1f5fa8'),
    [2, 5, '#a8e4ff'],
    [4, 5, '#a8e4ff'],
    [2, 6, '#a8e4ff'],
    [4, 6, '#a8e4ff'],
    [10, 5, '#a8e4ff'],
    [10, 6, '#a8e4ff'],
    [12, 6, '#a8e4ff'],
    [13, 0, '#e74c3c'],
    [13, 1, '#ffd23f'],
    [13, 2, '#ffd23f'],
    [13, 3, '#ffd23f'],
  ],
  // a space helmet: a glass dome and a collar
  espace: [
    ...row(-2, 4, 9, '#dbe9f5'),
    [2, -1, '#dbe9f5'],
    [3, -1, '#dbe9f5'],
    [10, -1, '#dbe9f5'],
    [11, -1, '#dbe9f5'],
    [1, 0, '#dbe9f5'],
    [12, 0, '#dbe9f5'],
    [0, 1, '#dbe9f5'],
    [13, 1, '#dbe9f5'],
    [0, 2, '#dbe9f5'],
    [13, 2, '#dbe9f5'],
    [0, 3, '#dbe9f5'],
    [13, 3, '#dbe9f5'],
    ...row(-1, 5, 7, '#ffffff'),
    ...row(10, 2, 11, '#9aa5b1'),
    [4, 10, '#e74c3c'],
    [9, 10, '#5dade2'],
  ],
  // a crown of leaves with a berry
  foret: [...row(2, 3, 10, '#3fa34d'), [3, 1, '#5cb85c'], [5, 1, '#5cb85c'], [8, 1, '#5cb85c'], [10, 1, '#5cb85c'], [6, 0, '#e74c3c'], [7, 1, '#e74c3c'], [4, 0, '#5cb85c'], [9, 0, '#5cb85c']],
  // a chef's hat
  gateau: [
    ...row(-3, 5, 8, '#e3dcd2'),
    ...row(-2, 5, 8, '#ffffff'),
    ...row(-1, 5, 8, '#ffffff'),
    [4, -2, '#e3dcd2'],
    [9, -2, '#e3dcd2'],
    [4, -1, '#e3dcd2'],
    [9, -1, '#e3dcd2'],
    ...row(0, 5, 8, '#ffffff'),
    ...row(1, 4, 9, '#e3dcd2'),
    ...row(2, 4, 9, '#e3dcd2'),
  ],
};
