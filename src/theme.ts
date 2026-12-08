// The child's world (content/themes.ts): what it is, and putting it on screen. The world dresses the
// rewards only; the exercises (counting cubes, reading plaques) keep blockTexture() in every world.
import { THEMES, type Slot, type Theme, type ThemeId } from './content/themes';
import { setChestColors, setFoxAccessory } from './pixel';
import { save, state } from './state';
import { ACCESSORIES, CHEST_COLORS, pieceTexture } from './themeArt';

/** the child's world (the block world until one is chosen) */
export function themeId(): ThemeId {
  return state.settings.theme ?? 'blocs';
}
export function theme(): Theme {
  return THEMES[themeId()];
}

/** the picture of a piece in the child's world */
export function pieceSrc(slot: Slot, id: ThemeId = themeId()): string {
  return pieceTexture(id, slot);
}
export function pieceName(slot: Slot): string {
  return theme().pieces[slot].name;
}

let shown: ThemeId | null = null;
/** Dress the page in the child's world: sky and ground colours (style.css, `data-monde`), the
 *  chest, Pixel's accessory. Called before every screen (a save loaded from another tab may have
 *  another world), so it does nothing when the world did not change. */
export function applyTheme(): void {
  const id = themeId();
  if (id === shown) return;
  shown = id;
  document.documentElement.dataset.monde = id;
  setFoxAccessory(ACCESSORIES[id]);
  setChestColors(CHEST_COLORS[id]);
}

/** The child (or the parents) chose a world. */
export function chooseTheme(id: ThemeId): void {
  state.settings.theme = id;
  save();
  applyTheme();
}
