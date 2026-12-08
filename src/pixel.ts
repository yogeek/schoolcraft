// Procedural pixel-art: 16×16 block textures and the mascot "Pixel" the fox.
// Everything is original artwork generated in code (no external assets).
import { festive } from './season.ts'; // with its extension: scripts/voice/lines.ts runs this file under Node
import type { BlockType } from './state';

export function rng(seed: number): () => number {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export type RGB = [number, number, number];
export const shade = ([r, g, b]: RGB, k: number): string =>
  `rgb(${Math.max(0, Math.min(255, r * k)) | 0},${Math.max(0, Math.min(255, g * k)) | 0},${Math.max(0, Math.min(255, b * k)) | 0})`;

const BASE: Record<BlockType, RGB> = {
  grass: [134, 96, 67],
  dirt: [134, 96, 67],
  wood: [176, 133, 80],
  stone: [128, 128, 128],
  glass: [190, 230, 245],
  gold: [250, 205, 60],
  brick: [178, 72, 52],
  leaves: [70, 150, 60],
  flower: [95, 170, 60],
  crystal: [120, 210, 230],
};

const cache = new Map<string, string>();

export function blockTexture(type: BlockType | 'plaque'): string {
  const hit = cache.get(type);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  const rand = rng(type.length * 97 + type.charCodeAt(0));
  const px = (x: number, y: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(x, y, 1, 1);
  };

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = 0.82 + rand() * 0.3;
      switch (type) {
        case 'grass': {
          const edge = 3 + ((x * 7) % 3 === 0 ? 1 : 0);
          px(x, y, y < edge ? shade([95, 170, 60], n) : shade(BASE.dirt, n));
          break;
        }
        case 'wood': {
          const plank = y % 4 === 3 || (x === (y < 8 ? 5 : 11) && y % 4 !== 3);
          px(x, y, shade(BASE.wood, plank ? 0.7 : n));
          break;
        }
        case 'glass': {
          const frame = x === 0 || y === 0 || x === 15 || y === 15;
          const shine = (x - y === 4 || x - y === 6) && x > 4 && x < 13;
          px(x, y, frame ? '#e8f8ff' : shine ? '#ffffff' : shade(BASE.glass, 0.95 + rand() * 0.05));
          break;
        }
        case 'gold': {
          const spark = rand() > 0.93;
          px(x, y, spark ? '#fff7c2' : shade(BASE.gold, n));
          break;
        }
        case 'plaque':
          px(x, y, shade([214, 206, 190], 0.93 + rand() * 0.1));
          break;
        case 'brick': {
          // staggered bricks with light mortar
          const row = Math.floor(y / 4);
          const mortar = y % 4 === 3 || (x + (row % 2) * 4) % 8 === 7;
          px(x, y, mortar ? '#d9cbb8' : shade(BASE.brick, n));
          break;
        }
        case 'leaves': {
          const hole = rand() > 0.9;
          px(x, y, hole ? shade([40, 100, 40], 0.9) : shade(BASE.leaves, n + (rand() > 0.7 ? 0.15 : 0)));
          break;
        }
        case 'flower': {
          // grass with little flowers
          const petal = (x % 6 === 2 && y % 6 === 2) || (x % 6 === 4 && y % 6 === 5);
          const heart = (x % 6 === 3 && y % 6 === 3) || (x % 6 === 5 && y % 6 === 0);
          px(x, y, heart ? '#fff27a' : petal ? (x + y) % 4 < 2 ? '#ff7eb6' : '#ffffff' : shade(BASE.flower, n));
          break;
        }
        case 'crystal': {
          const facet = (x + y) % 8 < 2 || (x - y + 16) % 8 < 1;
          px(x, y, facet ? '#f0fdff' : shade(BASE.crystal, 0.85 + ((x * 3 + y * 5) % 7) / 20));
          break;
        }
        default:
          px(x, y, shade(BASE[type], n));
      }
    }
  }
  // bevel to give the "block" look
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.fillRect(0, 0, 16, 1);
  g.fillRect(0, 0, 1, 16);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(0, 15, 16, 1);
  g.fillRect(15, 0, 1, 16);

  const url = c.toDataURL();
  cache.set(type, url);
  return url;
}

// Mascot: a little block fox. '.' = transparent.
const FOX = [
  '.o..........o.',
  '.oo........oo.',
  '.oko......oko.',
  '.oooooooooooo.',
  'oooooooooooooo',
  'oowkooooooowko',
  'oookoooooookoo',
  'ooooooooooooo.',
  '.owwwwkkwwwwo.',
  '..wwwwwwwwww..',
  '...wwwwwwww...',
  '....oooooo....',
  '...oo.oo.oo...',
];
const FOX_COLORS: Record<string, string> = { o: '#f08a24', k: '#2b1a10', w: '#fff4e6' };
// same fox, eyes closed (pause screen)
const FOX_SLEEP = FOX.map((row, y) => (y === 5 ? 'oooooooooooooo' : y === 6 ? 'ookkoooooookko' : row));

/** pixels drawn over the fox by the child's world (themeArt.ts ACCESSORIES); y < 0 is above its head */
let foxExtra: [number, number, string][] = [];
export function setFoxAccessory(extra: [number, number, string][]): void {
  foxExtra = extra;
}

// Christmas: a red hat between the ears, leaning to the right. Its rows start 3 above the fox (it
// pokes out of the picture, which keeps its size: the layout does not move).
const FOX_HAT = [
  '..........ww..',
  '.........rww..',
  '......drrr....',
  '.....drrrr....',
  '....drrrrr....',
  '...wwwwwwww...',
  '...ssssssss...',
];
const HAT_COLORS: Record<string, string> = { r: '#d7262e', d: '#a3151c', w: '#ffffff', s: '#dbe6ef' };

export function foxSVG(size = 120, sleeping = false, extra = foxExtra): string {
  const rows = sleeping ? FOX_SLEEP : FOX;
  const w = rows[0].length;
  // at Christmas the red hat takes the place of a world's headwear (helmet, crown, chef's hat)
  const hat = festive();
  if (hat && extra.some(([, y]) => y < 0)) extra = [];
  const top = Math.max(0, ...extra.map(([, y]) => -y));
  const h = rows.length + top;
  let rects = '';
  const rect = (x: number, y: number, col: string) => (rects += `<rect x="${x}" y="${y + top}" width="1.02" height="1.02" fill="${col}"/>`);
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = FOX_COLORS[ch];
      if (col) rect(x, y, col);
    }),
  );
  // a sleeping fox keeps its eyes closed under a mask
  for (const [x, y, col] of extra) if (!(sleeping && (y === 5 || y === 6) && col === '#a8e4ff')) rect(x, y, col);
  if (hat)
    FOX_HAT.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        const col = HAT_COLORS[ch];
        if (col) rect(x, y - 3, col);
      }),
    );
  // the fox keeps its size: a world's hat makes the picture taller, not the fox smaller
  return `<svg class="fox${hat ? ' hatted' : ''}" viewBox="0 0 ${w} ${h}" width="${size}" height="${(size * h) / w}" shape-rendering="crispEdges" aria-hidden="true"${hat ? ' overflow="visible"' : ''}>${rects}</svg>`;
}

/** « de bois », « d'or », « d'herbe » */
export function ofBlock(t: BlockType): string {
  const n = BLOCK_NAMES[t];
  return /^[aeiouéh]/.test(n) ? `d'${n}` : `de ${n}`;
}

export const BLOCK_NAMES: Record<BlockType, string> = {
  grass: 'herbe',
  dirt: 'terre',
  wood: 'bois',
  stone: 'pierre',
  glass: 'verre',
  gold: 'or',
  brick: 'brique',
  leaves: 'feuilles',
  flower: 'fleurs',
  crystal: 'cristal',
};
/** the special blocks as the chest says them, with their article (« des briques et des feuilles ») */
export const CHEST_NAMES: Partial<Record<BlockType, string>> = { brick: 'des briques', leaves: 'des feuilles', flower: 'des fleurs', crystal: 'du cristal' };

// The daily adventure's chest. '.' = transparent.
const CHEST = [
  '..kkkkkkkkkkkk..',
  '.kwwwwwwwwwwwwk.',
  'kwbbbbbbbbbbbbwk',
  'kwbbbbbbbbbbbbwk',
  'kkkkkkkggkkkkkkk',
  'kwbbbbbgybbbbbwk',
  'kwbbbbbggbbbbbwk',
  'kwbbbbbbbbbbbbwk',
  'kwbbbbbbbbbbbbwk',
  'kkkkkkkkkkkkkkkk',
];
const CHEST_OPEN = [
  '..kkkkkkkkkkkk..',
  '.kwwwwwwwwwwwwk.',
  'kwbbbbbbbbbbbbwk',
  'kkkkkkkkkkkkkkkk',
  'kyyyyyyyyyyyyyyk',
  'kwbbbbbggbbbbbwk',
  'kwbbbbbgybbbbbwk',
  'kwbbbbbbbbbbbbwk',
  'kwbbbbbbbbbbbbwk',
  'kkkkkkkkkkkkkkkk',
];
let CHEST_COLORS: Record<string, string> = { k: '#3b2412', w: '#a0662f', b: '#7a4b2a', g: '#f7c843', y: '#fff3a0' };
/** the chest of the child's world (themeArt.ts CHEST_COLORS) */
export function setChestColors(colors: Record<string, string>): void {
  CHEST_COLORS = colors;
}

// Christmas: the chest is wrapped like a present (red, with a gold ribbon down the middle)
const GIFT_COLORS: Record<string, string> = { k: '#3a0d10', w: '#e0393f', b: '#b81f2a', g: '#f7c843', y: '#fff3a0' };
const ribbon = (rows: string[]) => rows.map((row) => [...row].map((ch, x) => ((x === 7 || x === 8) && (ch === 'b' || ch === 'w') ? 'g' : ch)).join(''));
const GIFT = ribbon(CHEST);
const GIFT_OPEN = ribbon(CHEST_OPEN);

export function chestSVG(size = 120, open = false): string {
  const gift = festive();
  const rows = gift ? (open ? GIFT_OPEN : GIFT) : open ? CHEST_OPEN : CHEST;
  const colors = gift ? GIFT_COLORS : CHEST_COLORS;
  let rects = '';
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = colors[ch];
      if (col) rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${col}"/>`;
    }),
  );
  return `<svg class="chest" viewBox="0 0 16 10" width="${size}" height="${(size * 10) / 16}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

/** A sprite drawn from rows of letters (`.` is empty), one colour per letter. */
function spriteSVG(rows: string[], colors: Record<string, string>): string {
  let rects = '';
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = colors[ch];
      if (col) rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${col}"/>`;
    }),
  );
  return `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

// Corail's treasure map: what stands in the water around the way
const OBSTACLES = {
  rock: [
    '............',
    '...kkkkk....',
    '..kllgggk...',
    '.kllgggggk..',
    '.klgggggggk.',
    'kgggggggggdk',
    'kggggggggddk',
    'kgggggggdddk',
    '.kgggggddddk',
    '..kkddddddk.',
    '....kkkkkk..',
    '............',
  ],
  palm: [
    '...ff..ff...',
    '.fffFffFfff.',
    'ff..fFFf..ff',
    'f..ffccff..f',
    '...f.tc.f...',
    '.....t......',
    '.....tt.....',
    '......t.....',
    '......t.....',
    '...ssstsss..',
    '.ssssssssSs.',
    '..SSSSSSSS..',
  ],
  tree: [
    '....kkkk....',
    '..kkfflfkk..',
    '.kffllfffFk.',
    '.kflfffffFk.',
    'kfffffffFFFk',
    'kffffffFFFFk',
    '.kFfffFFFFk.',
    '..kkFFFFkk..',
    '.....tt.....',
    '...sstts....',
    '.ssssssssSs.',
    '..SSSSSSSS..',
  ],
  lily: [
    '............',
    '............',
    '.....pp.....',
    '....pPPp....',
    '...pPwwPp...',
    '..kkpPPpkk..',
    '.kfffppfffk.',
    'kfflffffffFk',
    'kffff.ffFFFk',
    'kfff...FFFFk',
    '.kFF...FFFk.',
    '..kk...kkk..',
  ],
} satisfies Record<string, string[]>;
export type Obstacle = keyof typeof OBSTACLES;
export const OBSTACLE_KINDS = Object.keys(OBSTACLES) as Obstacle[];
const OBSTACLE_COLORS: Record<string, string> = {
  k: '#2b2b2b',
  l: '#b3bac6',
  g: '#8a93a3',
  d: '#5c6370',
  f: '#4caf50',
  F: '#2e7d32',
  t: '#8d5a32',
  c: '#6b4423',
  s: '#f2d38a',
  S: '#d9b25e',
  p: '#f8a5c2',
  P: '#e05a8a',
  w: '#fff3b0',
};
// the tree's light leaves are green, not the rock's grey
const TREE_COLORS = { ...OBSTACLE_COLORS, l: '#8bd17c' };
export function obstacleSVG(kind: Obstacle): string {
  return spriteSVG(OBSTACLES[kind], kind === 'rock' ? OBSTACLE_COLORS : TREE_COLORS);
}
