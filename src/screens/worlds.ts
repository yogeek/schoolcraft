// « Choisis ton monde ! »: the child picks the world that dresses their rewards (content/themes.ts).
// Asked once per child, on home; the parents can change it later in their area. A child who cannot
// read hears each world when touching its picture, then confirms with the green button.
import { sfx } from '../audio';
import { PICK_DONE, PICK_WORLD, THEME_IDS, THEMES, type ThemeId } from '../content/themes';
import { foxSVG } from '../pixel';
import { chooseTheme, pieceSrc } from '../theme';
import { ACCESSORIES } from '../themeArt';
import { h, modal } from '../ui';
import type { Ctx } from './types';

/** A little scene of a world: its sky, three of its pieces and Pixel dressed for it. */
export function worldScene(id: ThemeId, size = 64): HTMLElement {
  const pieces = h('span', { class: 'world-pieces' }, ...(['wood', 'grass', 'brick'] as const).map((s) => h('img', { src: pieceSrc(s, id), alt: '', draggable: 'false' })));
  return h('span', { class: 'world-scene', 'data-monde': id }, h('span', { class: 'world-fox', html: foxSVG(size, false, ACCESSORIES[id]) }), pieces);
}

/** The world picker, as a dialog over home. `then` runs once a world is chosen. */
export function worldPicker(ctx: Ctx, then: () => void): void {
  let picked: ThemeId | null = null;
  const go = h('button', { class: 'btn big green' }, PICK_DONE);
  go.disabled = true;
  const cards = THEME_IDS.map((id) => {
    const t = THEMES[id];
    const b = h('button', { class: 'world-card', 'data-monde': id, 'aria-label': t.title.replace(/ !$/, '') }, worldScene(id), h('span', { class: 'world-name' }, t.title.replace(/ !$/, '')));
    b.onclick = () => {
      sfx.unlock();
      sfx.tap();
      picked = id;
      for (const c of cards) c.classList.toggle('picked', c === b);
      go.disabled = false;
      void ctx.say(t.title);
    };
    return b;
  });
  const dlg = modal({ title: 'Choisis ton monde !', body: [h('div', { class: 'world-list' }, ...cards), h('div', { class: 'actions' }, go)], actions: [], cls: 'world-panel', dismissable: false });
  go.onclick = () => {
    if (!picked) return;
    sfx.tap();
    chooseTheme(picked);
    dlg.close();
    then();
  };
  // speech needs a first touch on some devices: a child who just tapped hears the question
  if (navigator.userActivation?.hasBeenActive) void ctx.say(PICK_WORLD);
}
