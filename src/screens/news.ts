// What's new. For the child: a card on home where Pixel says what changed (one per visit, the
// newest). For the parents: « Quoi de neuf » in their area, with the version.
import { sfx } from '../audio';
import { HEROES } from '../content/heroes';
import { frenchDate, NEWS, type NewsPicture, type Release } from '../content/news';
import { heroSVG } from '../heroArt';
import { APP_VERSION, latestKid, markNewsSeen } from '../news';
import { chestSVG, foxSVG } from '../pixel';
import { festive } from '../season';
import { state } from '../state';
import { fr, h, modal, userTouched } from '../ui';
import type { Ctx } from './types';

/** short hash of the build's commit (vite.config.ts), '' in the unit tests */
declare const __BUILD__: string;
const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : '';

function pictureSVG(p: NewsPicture, size: number): string {
  if (p === 'pixel') return foxSVG(size);
  if (p === 'chest') return chestSVG(size);
  // the child's last friend woken up, else the first friend (its hat shows at Christmas)
  const last = HEROES.find((x) => x.id === state.heroes.done[state.heroes.done.length - 1]);
  return heroSVG(last ?? HEROES[0], 'all', size, 'idle');
}

/**
 * The kid card: the picture, Pixel's line written under it, and a big « Super ! ». Pixel says the
 * line at once if the page was already touched, else at the first touch on the card (« Super ! »
 * included: the line is said, then the card closes). Tapping the picture says it again.
 */
export function kidNewsCard(ctx: Ctx, release: Release, then?: () => void): void {
  const kid = release.kid;
  if (!kid) return then?.();
  let said = false;
  const tell = () => {
    said = true;
    sfx.unlock();
    return ctx.say(kid.say);
  };
  const pics = h('button', { class: 'news-pics', 'aria-label': 'Réécouter', html: kid.picture.map((p) => pictureSVG(p, 96)).join('') });
  pics.onclick = () => void tell();
  let closing = false;
  const dlg = modal({
    title: 'Nouveau !',
    cls: 'news-panel',
    dismissable: false,
    body: [pics, h('p', { class: 'news-line' }, fr(kid.say))],
    actions: [
      {
        label: 'Super !',
        cls: 'green big',
        onClick: () => {
          if (closing) return false;
          sfx.unlock();
          sfx.tap();
          if (said) return finish();
          closing = true; // never heard (no touch before the card): hear it, then close
          void tell().then(() => {
            if (!ctx.alive()) return;
            dlg.close();
            finish();
          });
          return false;
        },
      },
    ],
  });
  // a touch anywhere else on the card (not a button) also lets Pixel speak, once
  dlg.panel.addEventListener('click', () => {
    if (!said) void tell();
  });
  const finish = () => {
    then?.();
    return true;
  };
  if (userTouched()) void tell();
}

/** The newest kid card, from the parents' area (to see what the child was shown). */
export function replayButton(ctx: Ctx): HTMLElement | null {
  const r = latestKid(festive());
  if (!r) return null;
  const b = h('button', { class: 'btn small' }, 'Revoir l’annonce de Pixel');
  b.onclick = () => kidNewsCard(ctx, r);
  return b;
}

/** Home: the card of the newest announcement this child has not seen, then `then`. Closing it marks
 *  every release as seen. */
export function showKidNews(ctx: Ctx, release: Release, then: () => void): void {
  kidNewsCard(ctx, release, () => {
    markNewsSeen();
    then();
  });
}

/** « Quoi de neuf » for the parents: every release folded, the newest open while it is new to them. */
export function newsCard(ctx: Ctx, openNewest = true): HTMLElement {
  const release = (r: Release, open: boolean) => {
    const d = h('details', { class: 'news-release' }, h('summary', {}, `Version ${r.id} · ${frenchDate(r.date)}`), h('ul', {}, ...r.parents.map((l) => h('li', {}, fr(l)))));
    d.open = open;
    return d;
  };
  const replay = replayButton(ctx);
  return h(
    'section',
    { class: 'card news-card' },
    h('h2', {}, 'Quoi de neuf'),
    ...NEWS.map((r, i) => release(r, openNewest && i === 0)),
    replay ?? '',
    replay ? h('p', { class: 'muted' }, 'Pixel montre une seule annonce à chaque enfant, sur l’accueil, quand une nouveauté le concerne.') : '',
  );
}

/** « Version 2.0 · 8 décembre 2026 », and the build in small grey, at the bottom of the parents' area */
export function versionLine(): HTMLElement {
  return h('p', { class: 'muted center version' }, `Version ${APP_VERSION} · ${frenchDate(NEWS[0].date)}`, BUILD ? h('span', { class: 'build' }, ` (${BUILD})`) : '');
}
