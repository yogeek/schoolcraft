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

// Drawn always, on every device: the emoji does not show the word (👔 is a tie, 🎀 a bow, 🧱 a single brick)
const SHIRT = svg(
  '<path d="M21 9 11 13 3 27l9 6 6-6v29h28V27l6 6 9-6-8-14-10-4z" fill="#8cc4ee" stroke="#2b2b2b" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M18 27v29M46 27v29" stroke="#5f9ccc" stroke-width="2"/>' +
    '<path d="M32 21v35" stroke="#2b2b2b" stroke-width="2"/>' +
    '<path d="M21 9 32 21 25 25 18 13zM43 9 32 21 39 25 46 13z" fill="#fff" stroke="#2b2b2b" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<circle cx="32" cy="31" r="1.8" fill="#2b2b2b"/><circle cx="32" cy="40" r="1.8" fill="#2b2b2b"/><circle cx="32" cy="49" r="1.8" fill="#2b2b2b"/>' +
    '<path d="M36.5 30h7v7h-7z" fill="none" stroke="#2b2b2b" stroke-width="1.8"/>',
);

const RIBBON = svg(
  '<path d="M1.8 27.0 L3.1 25.9 L4.5 24.8 L6.0 23.6 L7.5 22.5 L9.2 21.5 L10.9 20.5 L12.8 19.7 L14.8 19.1 L16.8 18.6 L19.0 18.5 L21.2 18.6 L23.2 19.1 L25.2 19.7 L27.1 20.5 L28.8 21.5 L30.5 22.5 L32.0 23.6 L33.5 24.8 L34.9 25.9 L36.2 27.0 L37.5 28.1 L38.7 29.1 L39.8 30.0 L40.9 30.8 L41.8 31.4 L42.7 31.8 L43.4 32.2 L44.0 32.4 L44.6 32.5 L45.0 32.5 L45.4 32.5 L46.0 32.4 L46.6 32.2 L47.3 31.8 L48.2 31.4 L49.1 30.8 L50.2 30.0 L51.3 29.1 L52.5 28.1 L53.8 27.0 L53.0 32.0 L62.2 37.0 L60.9 38.1 L59.5 39.2 L58.0 40.4 L56.5 41.5 L54.8 42.5 L53.1 43.5 L51.2 44.3 L49.2 44.9 L47.2 45.4 L45.0 45.5 L42.8 45.4 L40.8 44.9 L38.8 44.3 L36.9 43.5 L35.2 42.5 L33.5 41.5 L32.0 40.4 L30.5 39.2 L29.1 38.1 L27.8 37.0 L26.5 35.9 L25.3 34.9 L24.2 34.0 L23.1 33.2 L22.2 32.6 L21.3 32.2 L20.6 31.8 L20.0 31.6 L19.4 31.5 L19.0 31.5 L18.6 31.5 L18.0 31.6 L17.4 31.8 L16.7 32.2 L15.8 32.6 L14.9 33.2 L13.8 34.0 L12.7 34.9 L11.5 35.9 L10.2 37.0 L11.0 32.0Z" fill="#e8473b" stroke="#2b2b2b" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M8.3 26.7 L9.7 25.7 L11.2 24.8 L12.6 24.0 L14.2 23.3 L15.7 22.8 L17.4 22.5 L19.0 22.4 L20.6 22.5 L22.3 22.8 L23.8 23.3 L25.4 24.0 L26.8 24.8 L28.3 25.7 L29.7 26.7 L31.0 27.8 L32.4 28.9 L33.7 30.0 L35.0 31.1 L36.2 32.1 L37.5 33.1 L38.7 34.0 L39.8 34.7 L41.0 35.3 L42.0 35.8 L43.1 36.1 L44.0 36.3 L45.0 36.4 L46.0 36.3 L46.9 36.1 L48.0 35.8 L49.0 35.3 L50.2 34.7 L51.3 34.0 L52.5 33.1" fill="none" stroke="#ff9a8c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M32.6 36.7 L34.0 37.7 L35.4 38.8 L36.9 39.7 L38.4 40.5 L40.0 41.2 L41.6 41.8 L43.3 42.1 L45.0 42.2 L46.7 42.1 L48.4 41.8 L50.0 41.2" fill="none" stroke="#b8322a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
);

const WALL = svg(
  '<clipPath id="w"><rect x="5" y="10" width="54" height="44" rx="2"/></clipPath>' +
    '<rect x="5" y="10" width="54" height="44" rx="2" fill="#e9dfcf"/>' +
    '<g clip-path="url(#w)" fill="#c4553a">' +
    [0, 1, 2, 3]
      .map((row) => {
        const y = 11.5 + row * 10.8;
        const shift = row % 2 ? -9 : 0;
        return [0, 1, 2, 3, 4]
          .map((k) => `<rect x="${5 + shift + k * 18.5}" y="${y}" width="16.5" height="9" rx="1.2"/>`)
          .join('');
      })
      .join('') +
    '</g><g clip-path="url(#w)" fill="#9e3f29">' +
    [0, 1, 2, 3].map((row) => `<rect x="5" y="${18.7 + row * 10.8}" width="54" height="1.8"/>`).join('') +
    '</g><rect x="5" y="10" width="54" height="44" rx="2" fill="none" stroke="#2b2b2b" stroke-width="2.6"/>' +
    '<path d="M2 57h60" stroke="#5d9e3a" stroke-width="4" stroke-linecap="round"/>',
);

/** emoji newer than Emoji 12 (drawn only where the device cannot), and emoji that never show the word */
const FALLBACK: Record<string, string> = { '🪰': FLY, '🪺': NEST, '👔': SHIRT, '🎀': RIBBON, '🧱': WALL };
const ALWAYS = new Set(['👔', '🎀', '🧱']);
const KEYS = Object.keys(FALLBACK);
/** the emoji that have a drawing (npm run check refuses the other emoji newer than Emoji 12) */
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
    if (!ALWAYS.has(key) && canDraw(key)) { out.push(rest.slice(0, at + key.length)); rest = rest.slice(at + key.length); continue; }
    if (at) out.push(rest.slice(0, at));
    const img = document.createElement('img');
    img.className = 'emoji-img';
    img.src = FALLBACK[key];
    img.alt = '';
    img.dataset.pic = key; // the emoji it stands for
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
