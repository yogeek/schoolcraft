// Pictures for the few emoji that older devices cannot draw. 🪰 (Emoji 13, 2020) and 🪺 (Emoji 14, 2021)
// are missing from Windows 10, Android before 11 / 12 and iOS before 14 / 15.4: the child saw an empty card.
// When this device draws them as a missing glyph, `h()` (ui.ts) shows these drawings instead.

const svg = (body: string): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`)}`;

const FLY = svg(
  '<g stroke="#2a2d33" stroke-width="2.6" stroke-linecap="round" fill="none">' +
    '<path d="M27 30l-9-3-5-7M26 37l-10 3-5 8M28 43l-7 8-1 8M37 30l9-3 5-7M38 37l10 3 5 8M36 43l7 8 1 8"/></g>' +
    '<ellipse cx="32" cy="42" rx="9.5" ry="15" fill="#3b414b"/>' +
    '<path d="M23.5 40h17M24 46h16M26 52h12" stroke="#59616d" stroke-width="2.4"/>' +
    '<ellipse cx="32" cy="28" rx="9" ry="7" fill="#2c3038"/>' +
    '<ellipse cx="21" cy="39" rx="8" ry="16" transform="rotate(30 21 39)" fill="#d8efff" fill-opacity=".85" stroke="#86b9e0" stroke-width="2"/>' +
    '<ellipse cx="43" cy="39" rx="8" ry="16" transform="rotate(-30 43 39)" fill="#d8efff" fill-opacity=".85" stroke="#86b9e0" stroke-width="2"/>' +
    '<path d="M18 32q3 9 0 18M46 32q-3 9 0 18" stroke="#a9cde9" stroke-width="1.6" fill="none"/>' +
    '<circle cx="32" cy="17" r="8.5" fill="#2c3038"/>' +
    '<circle cx="26" cy="15" r="6" fill="#c23a2b"/><circle cx="38" cy="15" r="6" fill="#c23a2b"/>' +
    '<circle cx="24.5" cy="13" r="1.8" fill="#fff"/><circle cx="36.5" cy="13" r="1.8" fill="#fff"/>',
);

const NEST = svg(
  '<ellipse cx="32" cy="34" rx="27" ry="8" fill="#5c3a1d"/>' +
    '<ellipse cx="21" cy="29" rx="7.5" ry="9.5" fill="#bfe4f5" stroke="#8cc3dd" stroke-width="1.5"/>' +
    '<ellipse cx="43" cy="29" rx="7.5" ry="9.5" fill="#bfe4f5" stroke="#8cc3dd" stroke-width="1.5"/>' +
    '<ellipse cx="32" cy="31" rx="7.5" ry="9.5" fill="#d3eefa" stroke="#8cc3dd" stroke-width="1.5"/>' +
    '<circle cx="29" cy="27" r="1.3" fill="#8cc3dd"/><circle cx="19" cy="26" r="1.1" fill="#8cc3dd"/><circle cx="45" cy="25" r="1.2" fill="#8cc3dd"/>' +
    '<path d="M4 33q28 10 56 0q-3 22-28 22T4 33z" fill="#9a6535"/>' +
    '<g stroke-width="2.6" stroke-linecap="round" fill="none">' +
    '<path d="M6 36q14 6 30 2M28 41q14 1 28-6M10 44q12 5 26 1M30 48q12-1 22-8M16 51q10 3 20 1" stroke="#6b4220"/>' +
    '<path d="M3 32l8 4M61 32l-9 5M12 40q10 7 22 4M36 45q10-1 18-7M22 53q8 1 16-2" stroke="#c48a4f"/></g>',
);

const FALLBACK: Record<string, string> = { '🪰': FLY, '🪺': NEST };
const KEYS = Object.keys(FALLBACK);
/** the emoji newer than Emoji 12 that have a drawing (npm run check refuses the others) */
export const DRAWN_EMOJI: readonly string[] = KEYS;
const drawn = new Map<string, boolean>();

/** whether this device draws the emoji (a missing glyph is drawn like any unassigned character, or not at all) */
function canDraw(emoji: string): boolean {
  let known = drawn.get(emoji);
  if (known !== undefined) return known;
  known = true;
  try {
    if (!/jsdom/i.test(navigator.userAgent)) {
      const c = document.createElement('canvas');
      c.width = c.height = 40;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (g) {
        const look = (t: string): string => {
          g.clearRect(0, 0, 40, 40);
          g.font = '32px sans-serif';
          g.textBaseline = 'top';
          g.fillText(t, 0, 0);
          const d = g.getImageData(0, 0, 40, 40).data;
          let ink = 0;
          let sum = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { ink++; sum = (sum * 31 + d[i] + 7 * d[i + 1] + 13 * d[i + 2] + d[i + 3]) | 0; }
          return ink ? `${ink}:${sum}` : '';
        };
        const seen = look(emoji);
        known = seen !== '' && seen !== look('\u{1FAFF}');
      }
    }
  } catch {
    known = true;
  }
  drawn.set(emoji, known);
  return known;
}

/** the text as nodes, a drawing in place of each emoji this device cannot draw (the text itself when it can) */
export function withPictures(text: string): (Node | string)[] {
  if (!KEYS.some((k) => text.includes(k))) return [text];
  const out: (Node | string)[] = [];
  let rest = text;
  for (;;) {
    let at = -1;
    let key = '';
    for (const k of KEYS) {
      const i = rest.indexOf(k);
      if (i >= 0 && (at < 0 || i < at)) { at = i; key = k; }
    }
    if (at < 0) break;
    if (canDraw(key)) { out.push(rest.slice(0, at + key.length)); rest = rest.slice(at + key.length); continue; }
    if (at) out.push(rest.slice(0, at));
    const img = document.createElement('img');
    img.className = 'emoji-img';
    img.src = FALLBACK[key];
    img.alt = '';
    img.draggable = false;
    out.push(img);
    rest = rest.slice(at + key.length);
  }
  if (rest) out.push(rest);
  return out;
}

/** the same, as HTML (pages built from template strings) */
export function picHTML(text: string): string {
  return withPictures(text).map((x) => (typeof x === 'string' ? x : (x as HTMLElement).outerHTML)).join('');
}
