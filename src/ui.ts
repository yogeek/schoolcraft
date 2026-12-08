// Small DOM helpers shared by every screen.
import { sfx } from './audio';
import { withPictures } from './emojiFallback';
import { blockTexture, BLOCK_NAMES, foxSVG } from './pixel';
import { COMMON_BLOCKS, save, state, totalBlocks, type BlockType } from './state';
import { pieceName, pieceSrc, theme } from './theme';

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v);
  }
  // an emoji this device cannot draw (🪰, 🪺 on Windows 10, older tablets) becomes a drawing
  el.append(...children.flatMap((c) => (typeof c === 'string' ? withPictures(c) : [c])));
  return el;
}

/** A counting cube or a reading plaque: the same in every world (the voice says « bloc »). */
export function blockImg(type: BlockType | 'plaque', cls = 'block'): HTMLImageElement {
  return h('img', { class: cls, src: blockTexture(type), alt: type === 'plaque' ? '' : BLOCK_NAMES[type], draggable: 'false' });
}

/** A piece won and built with, drawn in the child's world (theme.ts). */
export function pieceImg(type: BlockType, cls = 'block'): HTMLImageElement {
  return h('img', { class: cls, src: pieceSrc(type), alt: pieceName(type), draggable: 'false' });
}

/** « 3 blocs », « 1 trésor » (labels for screen readers) */
export function piecesLabel(n: number): string {
  return `${n} ${n > 1 ? theme().unit.many : theme().unit.one}`;
}

export function rand<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Display settings of the parents' area, on <body>: `spaced` (reading text spaced out). Called at
 * startup (below) and by the parents' area after a change.
 */
export function applyDisplaySettings(): void {
  try {
    document.body.classList.toggle('spaced', state.settings.letterSpacing);
    document.body.classList.toggle('wide-trace', state.settings.wideTrace);
  } catch {
    /* no document (content checks under Node) */
  }
}
if (typeof document !== 'undefined' && document.body) applyDisplaySettings();

export function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

// ---------- block counter in the top bar ----------
let counterEl: HTMLElement | null = null;

export function counter(): HTMLElement {
  counterEl = h('div', { class: 'counter', role: 'status', 'aria-label': piecesLabel(totalBlocks()) }, pieceImg('grass', 'block mini'), h('span', {}, String(totalBlocks())));
  return counterEl;
}

/** Refresh the top-bar counter after blocks were won or spent. */
export function bumpCounter(): void {
  const span = counterEl?.querySelector('span');
  if (span) span.textContent = String(totalBlocks());
  counterEl?.setAttribute('aria-label', piecesLabel(totalBlocks()));
  if (!reducedMotion()) counterEl?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 300 });
}

/** Give a block to the child, with a flying animation from `from` to the counter. */
export function giveBlock(type: BlockType, from?: Element): void {
  state.inventory[type]++;
  save();
  if (!from || !counterEl || reducedMotion()) return bumpCounter();
  const a = from.getBoundingClientRect();
  const b = counterEl.getBoundingClientRect();
  const fly = pieceImg(type, 'block flying');
  fly.style.left = `${a.left + a.width / 2 - 24}px`;
  fly.style.top = `${a.top + a.height / 2 - 24}px`;
  document.body.append(fly);
  const dx = b.left - a.left - a.width / 2 + 24;
  const dy = b.top - a.top - a.height / 2 + 12;
  fly
    .animate(
      [
        { transform: 'translate(0,0) scale(1) rotate(0)' },
        { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 80}px) scale(1.3) rotate(180deg)`, offset: 0.4 },
        { transform: `translate(${dx}px, ${dy}px) scale(.5) rotate(360deg)` },
      ],
      { duration: 800, easing: 'ease-in' },
    )
    .finished.catch(() => {})
    .then(() => {
      fly.remove();
      bumpCounter();
    });
}

/** Blocks for a finished game: one per star (at least one for finishing), the third one gold;
 *  a single block when the game does not beat the level's record (replaying it is fine, farming it
 *  is not: what pays is doing better). */
export function gameBlocks(stars: number, before: number): BlockType[] {
  if (stars <= before) return [rand(COMMON_BLOCKS)];
  if (stars >= 3) return [rand(COMMON_BLOCKS), rand(COMMON_BLOCKS), 'gold'];
  return Array.from({ length: Math.max(1, stars) }, () => rand(COMMON_BLOCKS));
}

export function topBar(onHome: () => void, title?: string | Node): HTMLElement {
  const home = h('button', { class: 'btn-icon', 'aria-label': 'Accueil' }, h('span', { html: HOUSE_SVG }));
  home.onclick = () => {
    sfx.tap();
    onHome();
  };
  return h('header', { class: 'topbar' }, home, h('div', { class: 'title' }, title ?? ''), counter());
}

/** Pixel the fox. Tapping it makes it jump and runs `onTap` (usually: repeat the instruction). */
export function mascot(size: number, onTap?: () => void): HTMLElement {
  const fox = h('button', { class: 'fox-btn', 'aria-label': 'Pixel le renard : réécouter', html: foxSVG(size) });
  fox.onclick = () => {
    sfx.unlock();
    if (!reducedMotion()) fox.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-18px)' }, { transform: 'translateY(0)' }], { duration: 380 });
    onTap?.();
  };
  return fox;
}

// Safari before 16.4 has no navigator.userActivation: note the first touch ourselves
let touchedOnce = false;
if (typeof document !== 'undefined') document.addEventListener('pointerdown', () => (touchedOnce = true), { capture: true, once: true });
/** the page was touched at least once (before that, speech may be refused on some devices) */
export const userTouched = (): boolean => navigator.userActivation?.hasBeenActive ?? touchedOnce;

/** French typography: no-break space before ! ? : ; and inside « » (a lone "!" never starts a line). */
export function fr(text: string): string {
  return text.replace(/ ([!?:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
}

/** Speech bubble; screen readers announce its changes. */
export function bubble(text = ''): HTMLElement {
  return h('div', { class: 'bubble', 'aria-live': 'polite' }, fr(text));
}

export function setBubble(el: HTMLElement, text: string): void {
  el.textContent = fr(text);
}

/** "Niveau N" button in the top bar; opens the map of the activity. */
export function levelButton(level: number, openMap: () => void): HTMLElement {
  const b = h('button', { class: 'level-btn', 'aria-label': `Niveau ${level} : voir la carte` }, `Niveau ${level}`, h('span', { class: 'chev', 'aria-hidden': 'true' }, '▾'));
  b.onclick = () => {
    sfx.tap();
    openMap();
  };
  return b;
}

// ---------- modal dialog ----------
export interface ModalAction {
  label: string;
  cls?: string;
  /** return false to keep the dialog open */
  onClick?: () => boolean | void;
}

/** In-app dialog (no window.prompt/confirm: they are blocked in some web views and break the game look). */
export function modal(opts: { title: string; body?: (Node | string)[]; actions: ModalAction[]; dismissable?: boolean; cls?: string }): { close(): void; panel: HTMLElement } {
  const buttons = opts.actions.map((a) => {
    const b = h('button', { class: `btn ${a.cls ?? ''}`.trim() }, a.label);
    b.onclick = () => {
      if (a.onClick?.() === false) return;
      close();
    };
    return b;
  });
  const panel = h('div', { class: `panel ${opts.cls ?? ''}`.trim(), role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title }, h('h2', {}, fr(opts.title)), ...(opts.body ?? []), h('div', { class: 'panel-actions' }, ...buttons));
  const overlay = h('div', { class: 'overlay' }, panel);
  // keyboard and screen readers: focus goes into the dialog, and back where it was when it closes
  const before = document.activeElement as HTMLElement | null;
  panel.tabIndex = -1;
  const close = () => {
    overlay.remove();
    if (before?.isConnected) before.focus({ preventScroll: true });
  };
  if (opts.dismissable !== false) overlay.onclick = (e) => e.target === overlay && close();
  document.body.append(overlay);
  panel.focus({ preventScroll: true });
  return { close, panel };
}

export const HOUSE_SVG =
  '<svg viewBox="0 0 8 8" width="32" height="32" shape-rendering="crispEdges" aria-hidden="true"><path fill="#7a4b2a" d="M1 4h6v4H1z"/><path fill="#c0392b" d="M0 4h8V3H7V2H6V1H5V0H3v1H2v1H1v1H0z"/><path fill="#3b2412" d="M3 5h2v3H3z"/></svg>';
export const SPEAKER_SVG =
  '<svg viewBox="0 0 10 10" width="40" height="40" shape-rendering="crispEdges" aria-hidden="true"><path fill="#2b2b2b" d="M1 3h2V2h1V1h1v8H4V8H3V7H1z"/><path fill="#2b2b2b" d="M6 3h1v4H6zM8 2h1v6H8z"/></svg>';

/** Big "listen again" button. */
export function speakerButton(onTap: () => void): HTMLElement {
  const b = h('button', { class: 'btn-icon speaker', 'aria-label': 'Réécouter', html: SPEAKER_SVG });
  b.onclick = () => {
    sfx.unlock();
    onTap();
  };
  return b;
}

// ---------- reliable taps for small fingers ----------
// Browsers drop the `click` when a finger moves a little, presses for long (image callout / context
// menu) or lands on the 3D shadow under a block. Young children do all of this. So we activate a
// button ourselves on `pointerup` when the finger is still on (or near) the element it pressed.
// The browser's own click for that same touch must then never arrive: the screen may already have
// changed, and that "ghost" click would land on whatever is now under the finger (a new answer!).
const TAPPABLE = 'button:not(:disabled), .px.zone';
const SLOP = 28; // px of tolerance around the element

export function installTapFix(): void {
  let downEl: HTMLElement | null = null;
  let downId = -1;
  let handled = false; // the current gesture was turned into a click by us
  let swallowUntil = 0;

  const clear = () => {
    downEl?.classList.remove('pressed');
    downEl = null;
    downId = -1;
  };

  document.addEventListener(
    'pointerdown',
    (e) => {
      handled = false; // a new gesture: its own native click is legitimate unless we handle it
      swallowUntil = 0;
      if (e.button > 0) return;
      const el = (e.target as Element | null)?.closest<HTMLElement>(TAPPABLE);
      if (!el) return;
      downEl = el;
      downId = e.pointerId;
      el.classList.add('pressed');
    },
    true,
  );

  document.addEventListener(
    'pointerup',
    (e) => {
      if (!downEl || e.pointerId !== downId) return;
      const el = downEl;
      clear();
      const r = el.getBoundingClientRect();
      const inside = e.clientX >= r.left - SLOP && e.clientX <= r.right + SLOP && e.clientY >= r.top - SLOP && e.clientY <= r.bottom + SLOP;
      if (!el.isConnected) {
        // the pressed button was replaced (next question) before the finger lifted: the browser's
        // own click would land on whatever is there now, a new answer the child never chose
        handled = true;
        swallowUntil = performance.now() + 1000;
        return;
      }
      if (!inside) return;
      handled = true;
      swallowUntil = performance.now() + 1000;
      el.click();
    },
    true,
  );

  // touch: cancel the browser's click for a gesture we already handled (no ghost click)
  document.addEventListener(
    'touchend',
    (e) => {
      if (handled && e.cancelable) e.preventDefault();
    },
    { capture: true, passive: false },
  );

  // the page started scrolling: this was not a tap
  document.addEventListener('pointercancel', clear, true);

  // mouse (and any browser that still sends it): drop the native click of a handled gesture,
  // whatever element it lands on. Keyboard clicks (Enter/Space) are not affected.
  document.addEventListener(
    'click',
    (e) => {
      // detail = number of clicks of a finger/mouse; keyboard activation has detail 0 and always goes through
      if (e.isTrusted && e.detail > 0 && handled && performance.now() < swallowUntil) {
        e.stopPropagation();
        e.preventDefault();
        handled = false;
      }
    },
    true,
  );

  // Tab stays inside an open dialog (the welcome dialog, the parents' question…): the buttons of
  // the screen behind it must not be reachable
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const dialogs = document.querySelectorAll<HTMLElement>('.overlay [aria-modal="true"], .overlay [role="dialog"]');
    const dlg = dialogs[dialogs.length - 1];
    if (!dlg) return;
    const items = [...dlg.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, [href], [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const inside = dlg.contains(document.activeElement);
    if (!inside || (e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });

  // no "save image" / context menu on long press
  document.addEventListener('contextmenu', (e) => {
    if ((e.target as Element | null)?.closest('#app, .overlay')) e.preventDefault();
  });

  keepFocus();
}

// ---------- keyboard focus across re-renders ----------
// The games rebuild their answers for each question (and the screens their whole page): the focused
// button leaves the page and the focus falls back to <body>, so a keyboard user had to tab through
// the top bar again. When that happens to a keyboard user, the focus goes to the same button if it
// is still there (same label), else to the first answer of the new question.
function keepFocus(): void {
  let last: { el: HTMLElement; label: string; area: string } | null = null;
  let keyboard = false;
  // the focus ring only for a keyboard: some tablet browsers (Android WebView) draw it on the button
  // under the finger of the next screen, which gave the answer away
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ' || e.key.startsWith('Arrow')) {
      keyboard = true;
      document.documentElement.classList.add('kbd');
    }
  }, true);
  document.addEventListener('pointerdown', () => {
    keyboard = false;
    document.documentElement.classList.remove('kbd');
  }, true);
  const AREAS = '.choices, .stage, .actions, .tiles, .map, .topbar';
  document.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement | null;
    if (!el || el === document.body || !el.matches?.('button, [tabindex]')) return;
    let visible = keyboard;
    try {
      visible ||= el.matches(':focus-visible');
    } catch {
      /* old browsers */
    }
    last = visible ? { el, label: el.getAttribute('aria-label') ?? el.textContent ?? '', area: el.closest(AREAS)?.className.split(' ')[0] ?? '' } : null;
  });
  const app = document.getElementById('app') ?? document.body;
  new MutationObserver(() => {
    if (!last || last.el.isConnected || !keyboard) return;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    const lost = last;
    last = null;
    const ok = (b: HTMLElement) => b.offsetParent !== null && !(b as HTMLButtonElement).disabled;
    const buttons = [...app.querySelectorAll<HTMLElement>('button')].filter(ok);
    const area = (b: HTMLElement) => b.closest(AREAS)?.className.split(' ')[0] ?? '';
    const same = buttons.find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '') === lost.label && area(b) === lost.area);
    // never a top bar button (home, back): a key still held could press it
    const next = same ?? buttons.find((b) => b.closest('.choices')) ?? buttons.find((b) => b.closest('.stage'));
    next?.focus({ preventScroll: true });
  }).observe(app, { childList: true, subtree: true });
}
