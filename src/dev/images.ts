// A test page for the parents / the author (dev only: npm run dev, then /images.html): every picture
// of the app, its word, where it is used, and the recorded clips that say it, to check that each
// picture shows what the voice says. A box to tick « à revoir », and the list to copy back.
import { THINGS } from '../content/counting';
import { foundLine, PIC_WORDS, READING_LEVELS, RIDDLES, type Item, type PicWord } from '../content/reading';
import { picHTML } from '../emojiFallback';
import voice from '../voice.json';
import { voiceKey } from '../voiceKey';

const clips = voice as Record<string, string>;
const audio = new Audio();
const STORE = 'schoolcraft:images-review';

interface Pic {
  pic: string;
  word: string;
  uses: Set<string>;
  /** sentences that must have a clip (the word alone, and how it is said after a success) */
  core: string[];
}

const pics = new Map<string, Pic>();
function add(pic: string, word: string, use: string, core: string[]): void {
  const k = `${pic} ${word}`;
  const p = pics.get(k) ?? { pic, word, uses: new Set<string>(), core: [] };
  p.uses.add(use);
  for (const c of core) if (!p.core.includes(c)) p.core.push(c);
  pics.set(k, p);
}

const levelName = (i: number) => `Lire ${i + 1}`;
const usesOf = new Map<PicWord, string[]>();
READING_LEVELS.forEach((level, i) => {
  if ('items' in level) for (const it of level.items as Item[]) if (it.pic) add(it.pic, it.speak, levelName(i), [it.speak, foundLine(it)]);
  if ('words' in level) for (const w of level.words as PicWord[]) usesOf.set(w, [...(usesOf.get(w) ?? []), levelName(i)]);
});
for (const w of PIC_WORDS) {
  const uses = usesOf.get(w) ?? [];
  for (const u of uses.length ? uses : ['réponses des jeux de sons et des amis']) add(w.pic, w.word, u, [w.word, `${w.word}…`, `Écoute : ${w.word}.`]);
}
for (const t of THINGS) add(t.pic, t.many, 'Compter (problèmes)', []);

// every clip whose sentence says the word (as a whole word), the shortest first
const keys = Object.keys(clips);
const LETTER = 'a-zàâäçéèêëîïôöûùüÿœæ';
function said(word: string): string[] {
  const w = voiceKey(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(^|[^${LETTER}])${w}($|[^${LETTER}])`);
  return keys.filter((k) => re.test(k)).sort((a, b) => a.length - b.length);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const play = (key: string) => {
  const f = clips[voiceKey(key)];
  if (!f) return;
  audio.src = `voice/${f}`;
  void audio.play();
};

function clipRow(text: string): string {
  const has = !!clips[voiceKey(text)];
  return `<div class="clip${has ? '' : ' none'}"><button data-say="${esc(text)}" ${has ? '' : 'disabled'} aria-label="Écouter">▶</button><span>${esc(text)}</span>${has ? '' : '<b>pas de clip</b>'}</div>`;
}

function card(p: Pic): string {
  const core = p.core;
  const others = said(p.word.replace(/…$/, '')).filter((k) => !core.some((c) => voiceKey(c) === k));
  const id = `${p.pic} ${p.word}`;
  return `<article class="card" data-t="${esc(`${p.word} ${[...p.uses].join(' ')}`.toLowerCase())}">
  <div class="head"><span class="pic">${picHTML(p.pic)}</span><div><h3>${esc(p.word)}</h3><p class="uses">${esc([...p.uses].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })).join(' · '))}</p></div>
  <label class="flag"><input type="checkbox" data-k="${esc(id)}"> à revoir</label></div>
  ${core.map(clipRow).join('')}
  ${others.length ? `<details><summary>Autres phrases qui le disent (${others.length})</summary>${others.slice(0, 30).map((k) => clipRow(k)).join('')}</details>` : ''}
</article>`;
}

function levels(): string {
  return READING_LEVELS.map((level, i) => {
    const list: { pic: string; word: string }[] = [];
    if ('items' in level) for (const it of level.items as Item[]) if (it.pic) list.push({ pic: it.pic, word: it.speak });
    if ('words' in level) for (const w of level.words as PicWord[]) list.push({ pic: w.pic, word: w.word });
    if (!list.length) return '';
    return `<div class="level"><h3>Lire ${i + 1} : ${esc(level.name)} <small>(${level.kind}, ${list.length} images)</small></h3>
    <div class="chips">${list.map((x) => `<button class="chip" data-say="${esc(x.word)}" title="${esc(x.word)}"><span>${picHTML(x.pic)}</span>${esc(x.word)}</button>`).join('')}</div></div>`;
  }).join('');
}

function riddles(): string {
  return RIDDLES.map((r) => `<div class="riddle"><span class="pic">${picHTML(r.pic)}</span>${clipRow(r.text)}<span class="wrong">fausses : ${picHTML(r.wrong.join(' '))}</span></div>`).join('');
}

const all = [...pics.values()].sort((a, b) => a.word.localeCompare(b.word, 'fr'));
const missing = all.filter((p) => p.core.some((c) => !clips[voiceKey(c)]));
const twice = new Map<string, string[]>();
for (const p of all) if (!p.uses.has('Compter (problèmes)')) twice.set(p.pic, [...(twice.get(p.pic) ?? []), p.word]);
const shared = [...twice].filter(([, ws]) => new Set(ws).size > 1);

document.head.insertAdjacentHTML(
  'beforeend',
  `<style>
:root{--bg:#fffdf6;--fg:#222;--muted:#666;--line:#e6dfcc;--card:#fff;--bad:#b00020;--warn:#fff3d6}
@media (prefers-color-scheme:dark){:root{--bg:#1d1b17;--fg:#eee;--muted:#aaa;--line:#3a362d;--card:#27241e;--bad:#ff7a8a;--warn:#3d3520}}
body{font-family:system-ui,sans-serif;background:var(--bg);color:var(--fg);margin:0 auto;max-width:1100px;padding:12px 16px 180px}
h1{margin:.2em 0}h2{margin-top:1.6em;border-bottom:2px solid var(--line)}
.note{background:var(--warn);padding:8px 12px;border-radius:8px}
input[type=search]{width:100%;font-size:1rem;padding:10px;box-sizing:border-box;margin:8px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px}
.card.bad{outline:3px solid var(--bad)}
.head{display:flex;align-items:center;gap:10px}.head h3{margin:0}.head>div{flex:1}
.pic{font-size:56px;line-height:1}.emoji-img{display:inline-block;width:1em;height:1em;vertical-align:-.12em}.uses{margin:2px 0;color:var(--muted);font-size:.85rem}
.flag{font-size:.85rem;display:flex;align-items:center;gap:4px;min-height:44px}
.clip{display:flex;align-items:center;gap:8px;padding:2px 0}.clip button{min-width:44px;min-height:40px;font-size:1.1rem}
.clip.none{color:var(--bad)}details summary{cursor:pointer;color:var(--muted);margin:4px 0;min-height:32px}
.level{margin:10px 0}.level h3{margin:6px 0}.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{display:flex;flex-direction:column;align-items:center;min-width:70px;padding:4px;border-radius:8px;border:1px solid var(--line);background:var(--card);color:var(--fg);font-size:.8rem}
.chip span{font-size:34px}
.riddle{display:flex;align-items:center;gap:10px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding:4px 0}.wrong{color:var(--muted);font-size:.9rem}
#out{position:fixed;left:0;right:0;bottom:0;background:var(--warn);border-top:2px solid var(--fg);padding:8px 16px}
textarea{width:100%;height:70px;box-sizing:border-box}
</style>`,
);

document.body.innerHTML = `<h1>Images et voix</h1>
<p>Chaque image de l'appli, son mot, les niveaux où elle sert, et les clips qui la nomment. Touche ▶ pour écouter. Coche « à revoir » quand l'image ne montre pas ce que dit la voix (ou que la voix dit mal le mot), puis copie la liste en bas.</p>
<p class="note">${all.length} images. ${missing.length ? `${missing.length} sans clip pour le mot seul : ${missing.map((p) => esc(p.word)).join(', ')}.` : 'Chaque mot a son clip.'}
${shared.length ? `<br>Même image pour deux mots : ${shared.map(([p, ws]) => `${picHTML(p)} ${esc([...new Set(ws)].join(' / '))}`).join(' ; ')}.` : ''}</p>
<input type="search" id="q" placeholder="Chercher un mot ou un niveau (ex. : Lire 12)…">
<h2>Toutes les images</h2><div class="grid" id="grid">${all.map(card).join('')}</div>
<h2>Par niveau de Lire</h2><p>Les images de chaque niveau (touche une image pour entendre son nom). L'imagier du début d'un niveau montre celles de la partie qui suit.</p>${levels()}
<h2>Devinettes</h2>${riddles()}
<div id="out"><b>À revoir (<span id="n">0</span>) :</b><textarea id="list" readonly></textarea></div>`;

let marked = new Set<string>();
try {
  marked = new Set(JSON.parse(localStorage.getItem(STORE) ?? '[]') as string[]);
} catch {
  /* private window: the list is not kept */
}
const sync = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify([...marked]));
  } catch {
    /* not kept */
  }
  (document.getElementById('list') as HTMLTextAreaElement).value = [...marked].join('\n');
  document.getElementById('n')!.textContent = String(marked.size);
};
document.querySelectorAll<HTMLInputElement>('input[data-k]').forEach((c) => {
  const k = c.dataset.k!;
  c.checked = marked.has(k);
  c.closest('.card')!.classList.toggle('bad', c.checked);
  c.onchange = () => {
    if (c.checked) marked.add(k);
    else marked.delete(k);
    c.closest('.card')!.classList.toggle('bad', c.checked);
    sync();
  };
});
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-say]');
  if (b) play(b.dataset.say!);
});
(document.getElementById('q') as HTMLInputElement).oninput = (e) => {
  const q = (e.target as HTMLInputElement).value.toLowerCase();
  document.querySelectorAll<HTMLElement>('.card').forEach((c) => (c.hidden = !!q && !c.dataset.t!.includes(q)));
};
sync();
