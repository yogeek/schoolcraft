// Vérifie le contenu du jeu (héros dessinés, mots, niveaux) et explique les erreurs en français.
// Lancer : npm run check   (Node 22.6+ : les types TypeScript sont simplement ignorés)
import { ANIMALS, COUNT_CHAPTERS, COUNT_LEVELS, DICE, GIVE_THINGS, LENGTH_SETS, NUMBER_WORDS, ORDINALS, SHAPES, STORY_KINDS, STORY_THINGS, THINGS, V6_COUNT_MAP, numberWord } from '../src/content/counting.ts';
import { HEROES, regions } from '../src/content/heroes.ts';
import { DRAWN_EMOJI } from '../src/emojiFallback.ts';
import { ARTICLES, decode, DECOY_SYLLABLES, finalSound, graphemes, ipa, isVowelSound, PHONEME_TEXT, PIC_WORDS, picPhonemes, READING_CHAPTERS, READING_LEVELS, SIGHT_WORDS, soundIpa, V6_READING_MAP } from '../src/content/reading.ts';
import { NEWS, NEWS_PICTURES } from '../src/content/news.ts';
import { SLOTS, THEME_IDS, THEMES } from '../src/content/themes.ts';
import { TIPS } from '../src/content/tips.ts';
import { CURSIVE_WORDS, GLYPHS, LETTER_SPEECH, NO_JOIN_AFTER, V6_WRITE_MAP, WRITING_CHAPTERS, WRITING_LEVELS } from '../src/content/writing.ts';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const errors: string[] = [];
const err = (m: string) => errors.push(m);

// ---------------------------------------------------------------- héros
const ROWS = 14;
const COLS = 12;
const ids = new Set<string>();
for (const h of HEROES) {
  const who = `Héros « ${h.name} »`;
  if (ids.has(h.id)) err(`${who} : l'identifiant « ${h.id} » existe déjà`);
  ids.add(h.id);
  if (h.rows.length !== ROWS) err(`${who} : ${h.rows.length} lignes, il en faut ${ROWS}`);
  const zones = regions(h);
  if (zones.length === 0) err(`${who} : aucune couleur dans la palette`);
  if (zones.length > 6) err(`${who} : ${zones.length} couleurs, 6 au maximum (les chiffres restent simples)`);
  for (const z of zones) if (z.length !== 1 || '.ke'.includes(z)) err(`${who} : « ${z} » ne peut pas être une couleur (lettres réservées : . k e)`);
  h.rows.forEach((row, i) => {
    const cells = [...row];
    if (cells.length !== COLS) err(`${who}, ligne ${i + 1} : ${cells.length} cases, il en faut ${COLS}`);
    for (const ch of cells) if (!'.ke'.includes(ch) && !(ch in h.palette)) err(`${who}, ligne ${i + 1} : la lettre « ${ch} » n'est pas dans la palette`);
  });
  const drawn = h.rows.join('');
  for (const z of zones) if (!drawn.includes(z)) err(`${who} : la couleur « ${z} » (${h.palette[z].name}) n'est dessinée nulle part`);
  for (const [z, p] of Object.entries(h.palette)) {
    if (!/^#[0-9a-f]{6}$/i.test(p.color)) err(`${who} : couleur « ${z} » invalide (${p.color}), format attendu #rrggbb`);
    if (!p.name.trim()) err(`${who} : la couleur « ${z} » n'a pas de nom (la voix le dit)`);
  }
  if (!h.line.trim() || !h.title.trim()) err(`${who} : il manque le titre ou la phrase`);
}

// ---------------------------------------------------------------- lecture
// a word with a liaison just before a vowel makes the voice say « dans-z-école »
const LIAISON = /\b(dans|les|des|mes|tes|ses|nos|vos|aux|c'est|plus|très|deux|trois|six|dix|un|mon|ton|son|en|on|nous|vous|ils|elles|tout|chez|quand)\s+[aeiouyéèêàâîôûœ]/i;

const chapters = (name: string, levels: { chapter: number }[], titles: string[]) => {
  levels.forEach((l, i) => {
    if (l.chapter < 0 || l.chapter >= titles.length) err(`${name}, niveau ${i + 1} : chapitre ${l.chapter} inconnu`);
    if (i > 0 && l.chapter < levels[i - 1].chapter) err(`${name}, niveau ${i + 1} : les chapitres doivent se suivre`);
  });
};
chapters('Lire', READING_LEVELS, READING_CHAPTERS);
chapters('Compter', COUNT_LEVELS, COUNT_CHAPTERS);
chapters('Écrire', WRITING_LEVELS, WRITING_CHAPTERS);

READING_LEVELS.forEach((l, i) => {
  const where = `Lire, niveau ${i + 1} (${l.name})`;
  if (!l.intro.trim()) err(`${where} : consigne vide`);
  if (l.learned !== undefined && (!l.learned.trim() || LIAISON.test(l.learned))) err(`${where} : « ${l.learned} » (ce qui est appris) est vide ou fait une liaison`);
  if (l.kind === 'clap' || l.kind === 'rhyme' || l.kind === 'initial' || l.kind === 'final' || l.kind === 'blend' || l.kind === 'segment') {
    // a game asks 6 questions: at least as many pictures, so none comes twice
    if (l.words.length < 6) err(`${where} : trop peu d'images (${l.words.length})`);
    for (const w of l.words) {
      const ph = picPhonemes(w);
      if (l.kind === 'clap' && (w.syl.length < 1 || w.syl.length > 4)) err(`${where} : « ${w.word} » doit avoir de 1 à 4 syllabes`);
      if (l.kind === 'rhyme' && !w.rime) err(`${where} : « ${w.word} » n'a pas de rime`);
      if (l.kind === 'initial' && !w.onset) err(`${where} : « ${w.word} » n'a pas de premier son`);
      if (l.kind === 'final' && isVowelSound(finalSound(w))) err(`${where} : « ${w.word} » finit par une voyelle (c'est la rime, pas le dernier son)`);
      if ((l.kind === 'blend' || l.kind === 'segment') && (ph.length < 2 || ph.length > 4)) err(`${where} : « ${w.word} » a ${ph.length} sons (de 2 à 4)`);
      if (l.kind !== 'clap' && l.kind !== 'rhyme' && l.kind !== 'initial') for (const p of ph) if (!PHONEME_TEXT[p]) err(`${where} : « ${w.word} » : le son /${p}/ n'a pas de nom pour la voix`);
    }
    if (l.kind === 'final' && new Set(l.words.map(finalSound)).size < l.choices) err(`${where} : pas assez de derniers sons différents`);
    return;
  }
  if (l.kind === 'presence') {
    if (l.checks.filter((x) => x.yes).length < 3 || l.checks.filter((x) => !x.yes).length < 3) err(`${where} : il faut au moins 3 mots avec le son et 3 sans`);
    for (const x of l.checks) if (picPhonemes(x.w).includes(x.p) !== x.yes) err(`${where} : « ${x.w.word} » et le son /${x.p}/ : la réponse est fausse`);
    return;
  }
  if (l.kind === 'sentence') {
    if (l.sentences.filter((x) => x.truth).length < 3 || l.sentences.filter((x) => !x.truth).length < 3) err(`${where} : il faut au moins 3 phrases vraies et 3 fausses`);
    for (const x of l.sentences) if (!/[.!?]$/.test(x.text)) err(`${where} : « ${x.text} » doit finir par un point`);
    return;
  }
  if (l.kind === 'riddle') {
    for (const x of l.riddles) {
      if (new Set([x.pic, ...x.wrong]).size !== 3) err(`${where} : la devinette « ${x.text} » a deux images identiques`);
    }
    return;
  }
  const texts = l.items.map((it) => it.text);
  const dup = texts.filter((t, k) => texts.indexOf(t) !== k);
  if (dup.length) err(`${where} : en double : ${[...new Set(dup)].join(', ')}`);
  const free = l.kind === 'build' || l.kind === 'spell';
  if (!free && l.items.length < l.choices) err(`${where} : ${l.items.length} éléments pour ${l.choices} choix`);
  if (!free && l.choices < 2) err(`${where} : il faut au moins 2 choix`);
  if (l.items.length < 6) err(`${where} : ${l.items.length} éléments pour 6 questions (un élément reviendrait)`);
  if (l.kind === 'decode' && l.choices !== 3) err(`${where} : Pixel dit trois réponses (Un, Deux, Trois) : 3 choix`);
  for (const p of l.present ?? []) {
    if (!l.items.some((it) => it.text === p.target)) err(`${where} : la présentation de « ${p.g} » demande « ${p.target} », qui n'est pas dans le niveau`);
    if (!(l.teaches ?? []).includes(p.g)) err(`${where} : « ${p.g} » est présenté mais pas dans ce que le niveau apprend`);
    if (LIAISON.test(`comme ${p.word}`)) err(`${where} : « ${p.word} »`);
  }
  for (const it of l.items) {
    if (!it.speak.trim()) err(`${where} : « ${it.text} » n'a rien à dire pour la voix`);
    if (l.kind !== 'sound' && l.kind !== 'spell' && !(l.kind === 'decode' && !it.parts) && (!it.parts || it.parts.join('') !== it.text)) err(`${where} : « ${it.text} » doit être découpé en syllabes (ex. mo-to)`);
    if (l.kind === 'build' && it.parts && it.parts.length > 4) err(`${where} : « ${it.text} » a plus de 4 syllabes (trop large pour l'écran)`);
    if (l.kind === 'spell' && graphemes(it.text, it.parts).length > 6) err(`${where} : « ${it.text} » a trop de lettres pour l'écran`);
    if (l.kind === 'read' && !it.pic) err(`${where} : « ${it.text} » n'a pas d'image`);
    if (it.example && LIAISON.test(it.example)) err(`${where} : « ${it.example} » fait une liaison avant une voyelle (écrire « comme école », pas « comme dans école »)`);
  }
  if (l.kind === 'read') {
    const pics = l.items.map((it) => it.pic);
    if (new Set(pics).size !== pics.length) err(`${where} : deux mots ont la même image`);
  }
});

// déchiffrable : chaque mot à lire ne demande que des sons appris aux niveaux d'avant (ou à celui-ci)
{
  const known = new Set<string>();
  /** a word of a sentence: final silent letters as in most words (e, s, t, d, x, z, p, h), a silent h first */
  const sentenceWord = (w: string) => {
    const mute: number[] = [];
    if (w.startsWith('h')) mute.push(0);
    let end = w.length - 1;
    if (end > 1 && 'stdxzph'.includes(w[end])) mute.push(end--);
    if (end > 1 && w[end] === 'e' && !'aeiouéè'.includes(w[end - 1])) mute.push(end);
    return decode(w, mute);
  };
  READING_LEVELS.forEach((l, i) => {
    for (const c of l.teaches ?? []) known.add(c);
    const where = `Lire, niveau ${i + 1} (${l.name})`;
    const check = (what: string, codes: string[]) => {
      const unknown = [...new Set(codes.filter((c) => !known.has(c)))];
      if (unknown.length) err(`${where} : « ${what} » demande des sons pas encore appris : ${unknown.join(', ')}`);
    };
    if ('items' in l && l.kind !== 'sound') {
      for (const it of l.items) {
        if (it.mute && !known.has('muette')) err(`${where} : « ${it.text} » a une lettre muette avant le niveau des lettres muettes`);
        if (l.kind !== 'spell' || it.parts) check(it.text, decode(it.text, it.mute));
      }
    }
    // (« Vrai » et « Faux » sont écrits sur les boutons)
    const sentence = (text: string) => {
      for (const w of text.toLowerCase().split(/[^a-zàâçéèêëîïôûùœ']+/).filter(Boolean)) {
        const bare = w.replace(/^[a-z]'/, '');
        if (!bare || SIGHT_WORDS.includes(bare)) continue;
        check(w, sentenceWord(bare));
      }
    };
    if (l.kind === 'sentence') ['vrai', 'faux', ...l.sentences.map((x) => x.text)].forEach(sentence);
    if (l.kind === 'riddle') l.riddles.forEach((x) => sentence(x.text));
  });
}
// lettres qui se ressemblent en miroir : jamais apprises au même niveau, ni à deux niveaux qui se suivent
for (const [a, b] of [['b', 'd'], ['p', 'qu'], ['b', 'p']]) {
  const at = (c: string) => READING_LEVELS.findIndex((l) => l.teaches?.includes(c));
  const [i, j] = [at(a), at(b)];
  if (i >= 0 && j >= 0 && Math.abs(i - j) < 2) err(`Lire : « ${a} » (niveau ${i + 1}) et « ${b} » (niveau ${j + 1}) se confondent, il faut un niveau entre les deux`);
}
// au plus trois lettres ou sons nouveaux par niveau (de quoi les présenter un par un)
READING_LEVELS.forEach((l, i) => {
  if (l.kind === 'sound' && (l.teaches?.length ?? 0) > 4) err(`Lire, niveau ${i + 1} (${l.name}) : ${l.teaches!.length} sons nouveaux d'un coup`);
});
// la sauvegarde : chaque ancien niveau (31) a sa place dans le nouvel ordre
if (V6_READING_MAP.length !== 32 || V6_READING_MAP[0] !== 0) err('Lire : V6_READING_MAP doit avoir 32 cases (0, puis les 31 anciens niveaux)');
V6_READING_MAP.forEach((n, i) => {
  if (i && (n < 1 || n > READING_LEVELS.length)) err(`Lire : l'ancien niveau ${i} va au niveau ${n}, qui n'existe pas`);
  if (i > 1 && n < V6_READING_MAP[i - 1]) err(`Lire : V6_READING_MAP recule à l'ancien niveau ${i}`);
});

// même son : deux blocs d'un même groupe ne doivent pas pouvoir être la seule bonne réponse ensemble
READING_LEVELS.forEach((l, i) => {
  if (!('items' in l) || l.kind !== 'sound') return;
  const groups = new Set(l.items.map((it) => it.group ?? it.text));
  if (groups.size < l.choices) err(`Lire, niveau ${i + 1} (${l.name}) : ${groups.size} sons différents pour ${l.choices} choix`);
});

// un mot d'une syllabe répété après une réussite a besoin de son article (« Le pain ! »)
READING_LEVELS.forEach((l, i) => {
  const need = (w: string) => !ARTICLES[w] && err(`Lire, niveau ${i + 1} (${l.name}) : « ${w} » (une syllabe) n'a pas d'article dans ARTICLES`);
  if ('items' in l && l.kind !== 'sound') for (const it of l.items) if (it.parts?.length === 1 && !it.example) need(it.text);
  if (l.kind === 'clap') for (const w of l.words) if (w.syl.length === 1) need(w.word);
});

// banque d'images (syllabes, rimes, premier son)
{
  const words = PIC_WORDS.map((w) => w.word);
  const dupW = words.filter((w, k) => words.indexOf(w) !== k);
  if (dupW.length) err(`Images : mots en double : ${[...new Set(dupW)].join(', ')}`);
  const pics = PIC_WORDS.map((w) => w.pic);
  const dupP = pics.filter((p, k) => pics.indexOf(p) !== k);
  if (dupP.length) err(`Images : la même image pour deux mots : ${[...new Set(dupP)].join(' ')}`);
  for (const w of PIC_WORDS) if (!w.syl.every((x) => x.trim())) err(`Images : « ${w.word} » a une syllabe vide`);
}

// Pictures are emoji drawn by the device's font: one newer than Emoji 12 (2019) shows as an empty
// box on Windows 10 and older tablets, unless src/emojiFallback.ts has a drawing for it.
{
  const EMOJI_12 = [[0x1fa70, 0x1fa73], [0x1fa78, 0x1fa7a], [0x1fa80, 0x1fa82], [0x1fa90, 0x1fa95]];
  const NEWER = new Set([0x1f6d6, 0x1f6d7, 0x1f6fb, 0x1f6fc, 0x1f90c, 0x1f972, 0x1f977, 0x1f978, 0x1f9a3, 0x1f9a4, 0x1f9ab, 0x1f9ac, 0x1f9ad, 0x1f9cb]);
  const tooNew = (c: number) => NEWER.has(c) || (c >= 0x1f6dd && c <= 0x1f6df) || (c >= 0x1fa70 && c <= 0x1faff && !EMOJI_12.some(([a, b]) => c >= a && c <= b));
  const allPics = new Set<string>();
  for (const w of PIC_WORDS) allPics.add(w.pic);
  for (const level of READING_LEVELS) {
    if ('items' in level) for (const it of level.items) if (it.pic) allPics.add(it.pic);
    if ('present' in level) for (const p of level.present ?? []) allPics.add(p.pic);
  }
  for (const pic of allPics)
    if (!DRAWN_EMOJI.includes(pic) && [...pic].some((ch) => tooNew(ch.codePointAt(0)!)))
      err(`Images : ${pic} est un emoji trop récent (après Emoji 12), vide sur Windows 10 et les vieilles tablettes : prenez-en un autre, ou dessinez-le dans src/emojiFallback.ts`);
}
if (new Set(DECOY_SYLLABLES).size !== DECOY_SYLLABLES.length) err('Syllabes pièges : en double');

// ---------------------------------------------------------------- calcul
if (NUMBER_WORDS.length < 21) err('Il manque des nombres en lettres (jusqu’à vingt)');
const pairsOf = (l: { min: number; max: number }) => ((l.max - l.min + 1) * (l.max - l.min)) / 2;
/** how many different questions a level can ask (each game asks 5; nothing should come twice) */
function itemsOf(l: (typeof COUNT_LEVELS)[number]): number {
  switch (l.mode) {
    case 'hide':
    case 'break':
      return Array.from({ length: l.max - l.min + 1 }, (_, i) => l.min + i - 1).reduce((a, b) => a + b, 0);
    case 'compare':
    case 'digits':
      return pairsOf(l);
    case 'shape':
      return SHAPES.length * 2;
    case 'length':
      return LENGTH_SETS.filter((s) => s.every((x) => x >= l.min && x <= l.max)).length * 2;
    case 'story':
      return STORY_KINDS.length * 4;
    case 'byten':
      return Math.floor(l.max / 10) - Math.ceil(l.min / 10) + 1;
    case 'line100':
      return Array.from({ length: l.max - l.min + 1 }, (_, i) => l.min + i).filter((n) => n % 10).length;
    case 'race':
    case 'problem':
      return Infinity;
    default:
      return l.max - l.min + 1;
  }
}
const UP_TO_100 = ['tens100', 'byten', 'line100', 'digits'];
COUNT_LEVELS.forEach((l, i) => {
  const where = `Compter, niveau ${i + 1} (${l.name})`;
  const top = UP_TO_100.includes(l.mode) ? 100 : 20;
  if (l.min < 1 || l.max > top || l.min >= l.max) err(`${where} : nombres de ${l.min} à ${l.max} (entre 1 et ${top}, min < max)`);
  const asks = ['count', 'numeral', 'flash', 'frame', 'hide', 'make10', 'add', 'double', 'problem', 'story', 'tens', 'stick', 'measure', 'tens100', 'byten', 'line100', 'length', 'shape'].includes(l.mode);
  if (asks && (l.choices < 2 || l.choices > 6)) err(`${where} : ${l.choices} choix (de 2 à 6)`);
  if (itemsOf(l) < 5) err(`${where} : ${itemsOf(l)} questions différentes, il en faut au moins 5 (une partie en pose 5)`);
  if (!l.learned?.trim() || !/[.!]$/.test(l.learned)) err(`${where} : il manque la phrase « learned » (ce que l'enfant sait faire), finie par « ! » ou « . »`);
  else if (LIAISON.test(l.learned)) err(`${where} : « ${l.learned} » fait une liaison avant une voyelle`);
  if (l.dots && l.max > 7) err(`${where} : des points sous les chiffres jusqu'à 9 seulement`);
  if (l.mode === 'give' && l.max > 7) err(`${where} : « Donne-moi » jusqu'à 7 (le tas en a deux de plus)`);
  if (l.mode === 'ordinal' && (l.max >= ORDINALS.length || l.max > ANIMALS.length)) err(`${where} : pas de mot pour le rang ${l.max}`);
  if (l.mode === 'double' && l.max > 10) err(`${where} : le double jusqu'à 10 (vingt)`);
  if (l.mode === 'shape' && l.choices > SHAPES.length) err(`${where} : ${l.choices} formes, il n'y en a que ${SHAPES.length}`);
  if (l.mode === 'length' && l.choices !== 3) err(`${where} : trois rubans`);
  if (l.mode === 'story' && (l.min < 3 || l.max > 10)) err(`${where} : de 3 à 10 (les phrases de fin sont enregistrées jusqu'à dix)`);
  if (l.mode === 'byten' && (l.min % 10 || l.max % 10 || l.min < 20)) err(`${where} : des dizaines, de 20 à 100`);
  if ((l.mode === 'tens100' || l.mode === 'line100') && (l.min < 21 || l.max > 99)) err(`${where} : de 21 à 99`);
  if (l.mode === 'measure' && l.max > 8) err(`${where} : un ruban de 8 blocs au plus (il tient dans un téléphone)`);
  if (l.mode === 'flash' && l.max > Math.max(...Object.keys(DICE).map(Number))) err(`${where} : pas de dé pour ${l.max}`);
  if ((l.mode === 'frame' || l.mode === 'make10') && l.max > 10) err(`${where} : le cadre de dix ne va pas au-delà de 10`);
  if (l.mode === 'make10' && l.max > 9) err(`${where} : il doit manquer au moins un bloc pour faire dix`);
  if (l.mode === 'add' && l.min < 2) err(`${where} : une addition demande au moins 2 blocs`);
  if (l.mode === 'hide' && l.min < 2) err(`${where} : il faut au moins 2 blocs pour en cacher`);
  if (l.mode === 'stick' && l.max > 9) err(`${where} : la tour et encore un ne dépasse pas dix`);
  if (l.mode === 'break' && (l.min < 2 || l.max > 8)) err(`${where} : une tour à casser a de 2 à 8 blocs`);
  if (l.mode === 'tens' && (l.min < 11 || l.max > 20)) err(`${where} : de 11 à 20`);
  if (l.mode === 'race' && (!l.die || l.die < 1 || l.die > 6 || l.die * 5 < l.max)) err(`${where} : dé de 1 à ${l.die}, impossible d'arriver en 5 tours`);
  if (!l.intro.trim()) err(`${where} : consigne vide`);
});
for (const t of THINGS) {
  if (/^[aeiouyéèêh]/i.test(t.many)) err(`Problèmes : « ${t.many} » commence par une voyelle (liaison)`);
  if (!t.gone.includes('{n}')) err(`Problèmes : « ${t.gone} » doit contenir {n}`);
}
for (const p of [...GIVE_THINGS, ...STORY_THINGS]) if (!THINGS.some((t) => t.pic === p)) err(`Compter : l'objet ${p} n'est pas dans THINGS`);
const words = Array.from({ length: 101 }, (_, n) => numberWord(n));
if (words.some((w) => !w) || new Set(words).size !== 101) err('Compter : les nombres en lettres de 0 à 100 doivent tous être différents');
if (V6_COUNT_MAP[0] !== 0 || V6_COUNT_MAP.length !== 19) err('Compter : V6_COUNT_MAP doit aller des 18 anciens niveaux aux nouveaux (index 0 = 0)');
V6_COUNT_MAP.slice(1).forEach((n, i, a) => {
  if (n < 1 || n > COUNT_LEVELS.length || (i > 0 && n <= a[i - 1])) err(`Compter : V6_COUNT_MAP[${i + 1}] = ${n} (croissant, de 1 à ${COUNT_LEVELS.length})`);
});

// ---------------------------------------------------------------- écriture
const isPath = /^M[\d\s.,MLHVCSQTAZmlhvcsqtaz-]+$/;
for (const g of GLYPHS) {
  const who = `Tracé « ${g.char} » (${g.script})`;
  const word = g.char.length > 1;
  if (!g.strokes.length) err(`${who} : aucun trait`);
  for (const d of g.strokes) {
    if (!isPath.test(d)) err(`${who} : trait invalide « ${d} »`);
    if (/[a-z]/.test(d)) err(`${who} : coordonnées relatives (minuscules) dans « ${d} », seules les absolues sont prises en charge`);
    const nums = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    if (nums.some((n) => n < 0 || n > (word ? g.w : 100))) err(`${who} : un point sort de la boîte (0 à ${word ? g.w : 100})`);
  }
  if (word) {
    // a word in cursive: one stroke for the word (then the dots and bars), its letters known, said in IPA
    if (g.script !== 'cur') err(`${who} : un mot s'écrit en attaché`);
    if (g.w < 30 || g.w > 220) err(`${who} : largeur ${g.w} (de 30 à 220 pour un mot)`);
    if (!CURSIVE_WORDS[g.char]) err(`${who} : pas de prononciation (API) dans CURSIVE_WORDS`);
    [...g.char.slice(0, -1)].forEach((c) => NO_JOIN_AFTER.includes(c) && err(`${who} : la lettre « ${c} » ne s'attache pas à la suivante ici`));
    for (const c of g.char) if (!GLYPHS.some((x) => x.script === 'cur' && x.char === c)) err(`${who} : pas de tracé pour la lettre « ${c} »`);
  } else {
    if (g.w < 30 || g.w > 100) err(`${who} : largeur ${g.w} (de 30 à 100)`);
    if (g.script !== 'dig' && !LETTER_SPEECH[g.char.toLowerCase()]) err(`${who} : pas de nom pour la voix`);
  }
}
for (const [l, s] of Object.entries(LETTER_SPEECH)) {
  // a consonant says its name, then its sound (in IPA for the recorded voice); a vowel, its name only
  if (s.sound && !s.ipa) err(`Lettre « ${l} » : son « ${s.sound} » sans API pour la voix`);
  if ('aeiou'.includes(l) !== (s.sound === undefined)) err(`Lettre « ${l} » : seules les consonnes ont un son à part (« Elle fait : … »)`);
}
WRITING_LEVELS.forEach((l, i) => {
  const where = `Écrire, niveau ${i + 1} (${l.name})`;
  if (!l.intro.trim()) err(`${where} : consigne vide`);
  // each game asks 5 questions and never asks the same thing twice while others are left
  if (l.chars.length < 5) err(`${where} : ${l.chars.length} éléments, il en faut au moins 5 (une partie a 5 questions)`);
  if (new Set(l.chars).size !== l.chars.length) err(`${where} : un élément est en double`);
  for (const c of l.chars) if (!GLYPHS.some((g) => g.script === l.script && g.char === c)) err(`${where} : pas de tracé pour « ${c} »`);
  if (!l.learned?.trim()) err(`${where} : il manque la phrase « learned » (ce que l'enfant a appris)`);
  else if (LIAISON.test(l.learned)) err(`${where} : « ${l.learned} » fait une liaison avant une voyelle`);
  if (l.kind === 'forms') {
    // three forms of each letter: capital and script come from the font, cursive from its strokes
    if (l.script !== 'cur') err(`${where} : les trois écritures se cherchent parmi les lettres cursives`);
    for (const c of l.chars) if (c.length !== 1 || !LETTER_SPEECH[c]) err(`${where} : « ${c} » n'est pas une lettre`);
    // the cursive form of a letter must have been traced before this level
    const before = new Set(WRITING_LEVELS.slice(0, i).filter((x) => x.script === 'cur' && x.kind !== 'forms').flatMap((x) => x.chars));
    for (const c of l.chars) if (!before.has(c)) err(`${where} : « ${c} » n'a pas encore été tracée en attaché`);
  }
  if (l.memory && l.fade) err(`${where} : un niveau sans modèle n'a pas d'estompage`);
});
if (V6_WRITE_MAP.length !== 13 || V6_WRITE_MAP[0] !== 0) err(`Écrire : V6_WRITE_MAP doit avoir 13 cases (0, puis les 12 anciens niveaux)`);
V6_WRITE_MAP.slice(1).forEach((n, i) => {
  if (n < 1 || n > WRITING_LEVELS.length) err(`Écrire : V6_WRITE_MAP[${i + 1}] = ${n} n'est pas un niveau`);
  if (i > 0 && n <= V6_WRITE_MAP[i]) err(`Écrire : V6_WRITE_MAP doit garder l'ordre des niveaux`);
});

// ---------------------------------------------------------------- idées pour les parents
(['sounds', 'write', 'count'] as const).forEach((a) => {
  const n = a === 'sounds' ? READING_CHAPTERS.length : a === 'write' ? WRITING_CHAPTERS.length : COUNT_CHAPTERS.length;
  if (TIPS[a].length !== n) err(`Idées parents (${a}) : ${TIPS[a].length} listes pour ${n} chapitres`);
});

// ---------------------------------------------------------------- mondes (habillage des récompenses)
const VOWEL = /^[aeiouyàâéèêëîïôûœh]/i;
for (const id of THEME_IDS) {
  const t = THEMES[id];
  const who = `Monde « ${id} »`;
  if (t.id !== id) err(`${who} : identifiant « ${t.id} » différent`);
  // « trois_ouvertures » : un mot qui commence par une voyelle ferait une liaison après le nombre
  if (VOWEL.test(t.unit.one)) err(`${who} : « ${t.unit.one} » commence par une voyelle (liaison après « trois »)`);
  const names = new Set<string>();
  for (const s of SLOTS) {
    const p = t.pieces[s];
    if (!p?.name?.trim()) {
      err(`${who} : pas de pièce pour l'emplacement « ${s} »`);
      continue;
    }
    if (names.has(p.name)) err(`${who} : deux pièces s'appellent « ${p.name} »`);
    names.add(p.name);
    if (id !== 'blocs' && !p.ipa) err(`${who} : « ${p.name} » sans prononciation (ipa), elle est dite seule`);
    // « de algues » → « d'algues »
    const after = p.none.replace(/^(de |d')/, '');
    if (!/^(de |d')/.test(p.none)) err(`${who} : « ${p.none} » doit commencer par « de » ou « d' »`);
    else if (p.none.startsWith('de ') && VOWEL.test(after) && !/^h(ibou|aricot|érisson)/i.test(after)) err(`${who} : « ${p.none} » : élision attendue (« d'${after} »)`);
    else if (p.none.startsWith("d'") && !VOWEL.test(after)) err(`${who} : « ${p.none} » : pas d'élision devant une consonne`);
  }
  for (const k of ['title', 'place', 'yourPlace', 'specials', 'gold', 'howTo', 'takeBack', 'empty', 'tidy', 'tidyNote', 'intro'] as const) if (!t[k].trim()) err(`${who} : « ${k} » est vide`);
}

// ---------------------------------------------------------------- mots repères
// « l, comme lune » : le mot repère commence par la lettre (« i, comme souris » trompe l'enfant) ;
// « on l'entend dans : cheval » (inside) ou « comme dans souris » : il la contient. Et on y entend le
// son annoncé : « que, comme : cadeau » a bien /k/.
const bare = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const soundsOf = (s: string) => s.replace(/ː/g, '').replace(/ɡ/g, 'g');
// des mots que ipa() ne lit pas comme on les dit
const SAID: Record<string, string> = { wagon: 'vagɔ̃' };
const hasSound = (word: string, sound: string) => soundsOf(SAID[word] ?? ipa(word)).includes(soundsOf(sound).replace(/ə$/, ''));
for (const [c, s] of Object.entries(LETTER_SPEECH)) {
  const who = `Écrire, lettre « ${c} »`;
  const w = bare(s.ex);
  if (s.inside && !w.includes(c)) err(`${who} : on n'entend pas la lettre dans le mot repère « ${s.ex} »`);
  if (!s.inside && !w.startsWith(c)) err(`${who} : « ${s.name}, comme ${s.ex} », mais « ${s.ex} » ne commence pas par ${c} (choisir un mot qui commence par ${c}, ou inside: true : « on l'entend dans : ${s.ex} »)`);
  if (s.ipa && !hasSound(s.ex, s.ipa)) err(`${who} : « Elle fait : ${s.sound}, comme ${s.ex} », mais on n'entend pas /${s.ipa}/ dans « ${s.ex} » (/${ipa(s.ex)}/)`);
}
const examples = new Set<string>();
const presented = new Set<string>();
for (const l of READING_LEVELS) {
  if (!('items' in l)) continue;
  for (const it of l.items) {
    // (les petits mots ont un exemple d'emploi : « le, le chat »)
    if (!it.example?.startsWith('comme ') || examples.has(it.text + it.example)) continue;
    const m = it.example.match(/^comme (dans )?(\S+)$/);
    examples.add(it.text + it.example);
    const who = `Lire, niveau « ${l.name} », « ${it.text}, ${it.example} »`;
    if (!m) err(`${who} : le mot repère s'écrit « comme mot » ou « comme dans mot »`);
    else if (m[1] ? !m[2].includes(it.text) : !m[2].startsWith(it.text)) err(`${who} : « ${m[2]} » ${m[1] ? 'ne contient pas' : 'ne commence pas par'} « ${it.text} »`);
    else if (!hasSound(m[2], soundIpa(it.text))) err(`${who} : on n'entend pas /${soundIpa(it.text)}/ dans « ${m[2]} » (/${ipa(m[2])}/)`);
  }
  for (const p of l.present ?? []) {
    if (presented.has(p.g + p.word)) continue;
    presented.add(p.g + p.word);
    const who = `Lire, niveau « ${l.name} », « Voici le son : ${p.speak}, comme : ${p.word} »`;
    if (!bare(p.word).includes(bare(p.g))) err(`${who} : « ${p.word} » ne contient pas la lettre « ${p.g} »`);
    else if (!hasSound(p.word, p.ipa)) err(`${who} : on n'entend pas /${p.ipa}/ dans « ${p.word} » (/${ipa(p.word)}/)`);
  }
}

// ---------------------------------------------------------------- nouveautés (content/news.ts)
const newsIds = new Set<string>();
NEWS.forEach((r, i) => {
  const who = `Nouveautés, version « ${r.id} »`;
  if (!/^\d+(\.\d+)*$/.test(r.id)) err(`${who} : un numéro de version s'écrit comme 2.0 ou 2.1`);
  if (newsIds.has(r.id)) err(`${who} : ce numéro existe déjà`);
  newsIds.add(r.id);
  const d = new Date(`${r.date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== r.date) err(`${who} : date « ${r.date} » invalide (AAAA-MM-JJ)`);
  if (i > 0 && r.date > NEWS[i - 1].date) err(`${who} : les versions vont de la plus récente à la plus ancienne (${r.date} est après ${NEWS[i - 1].date})`);
  if (!r.parents.length) err(`${who} : aucune ligne pour les parents`);
  for (const l of r.parents) if (!l.trim()) err(`${who} : une ligne pour les parents est vide`);
  if (r.kid) {
    const k = r.kid;
    if (!k.say.trim()) err(`${who} : la phrase de Pixel est vide`);
    // « tes amis » is the liaison to make (CLAUDE.md: not « tes héros »)
    if (LIAISON.test(k.say.replace(/\b(tes|mes|nos|les) amis\b/gi, 'amis'))) err(`${who} : « ${k.say} » fait une liaison avant une voyelle`);
    if (/\b(tes|les|des|mes|ses) héros/i.test(k.say)) err(`${who} : dire « tes amis », pas « tes héros »`);
    if (!k.picture.length) err(`${who} : l'annonce de Pixel n'a pas d'image`);
    for (const p of k.picture) if (!NEWS_PICTURES.includes(p)) err(`${who} : image « ${p} » inconnue (${NEWS_PICTURES.join(', ')})`);
    if (k.when !== undefined && k.when !== 'christmas') err(`${who} : moment « ${k.when} » inconnu (christmas)`);
  }
});
if (!NEWS.length) err('Nouveautés : la liste est vide (la plus récente donne le numéro de version)');

// ---------------------------------------------------------------- voix enregistrée
const voiceDir = new URL('../public/voice/', import.meta.url);
const clips: Record<string, string> = existsSync(new URL('../src/voice.json', import.meta.url)) ? JSON.parse(readFileSync(new URL('../src/voice.json', import.meta.url), 'utf8')) : {};
const files = new Set(existsSync(voiceDir) ? readdirSync(voiceDir) : []);
for (const [k, f] of Object.entries(clips)) if (!files.has(f)) err(`Voix : fichier manquant ${f} pour « ${k} »`);
const used = new Set(Object.values(clips));
for (const f of files) if (!used.has(f)) err(`Voix : public/voice/${f} n'est plus utilisé (relancer scripts/voice/generate.mjs)`);

if (errors.length) {
  console.error(`✗ ${errors.length} problème(s) dans le contenu :\n - ${errors.join('\n - ')}`);
  process.exit(1);
}
console.log(`✓ Contenu valide : ${HEROES.length} héros, ${READING_LEVELS.length} niveaux de lecture, ${WRITING_LEVELS.length} niveaux d'écriture, ${COUNT_LEVELS.length} niveaux de calcul, ${GLYPHS.length} tracés, ${THEME_IDS.length} mondes, ${Object.keys(clips).length} phrases enregistrées.`);
