// Contenu pédagogique de la lecture : sons, syllabes, mots.
// Modifiable sans toucher au code des jeux.
//
// Règle pour la voix : un son ou un mot qui commence par une voyelle ne doit JAMAIS suivre
// un mot qui fait une liaison (« dans », « les », « c'est », « des »…), sinon l'enfant entend
// « dans-z-école ». On écrit « comme école », et les consignes mettent « : » avant l'élément.

export interface Item {
  /** ce qui est écrit sur le bloc */
  text: string;
  /** ce que dit la voix (orthographié pour que la synthèse vocale dise le son, pas le nom de la lettre) */
  speak: string;
  /** pour les mots : les syllabes, lues une à une après une réussite */
  parts?: string[];
  /** un mot repère pour le son */
  example?: string;
  /** image (emoji) pour les niveaux « lis le mot » */
  pic?: string;
  /** lettres muettes (positions dans `text`) : écrites en gris, comme dans les livres de CP */
  mute?: number[];
  /** même son qu'un autre bloc du niveau (o, au, eau) : ils ne sont jamais proposés ensemble */
  group?: string;
}

const item = (text: string, speak = text, example?: string, group?: string): Item => ({ text, speak, example, group });

export const VOWELS: Item[] = [
  item('a', 'a', 'comme ananas'),
  item('i', 'i', 'comme dans souris'),
  item('o', 'o', 'comme dans moto'),
  item('u', 'u', 'comme dans tortue'),
  // « e » seul est lu « u » ou « eu » selon les voix ; « euh » donne le bon son
  item('e', 'euh', 'comme dans cheval'),
  item('é', 'é', 'comme école'),
];

/** what the voice says for a vowel (or a vowel sound) on its own, spelled for the device voice */
export const VOWEL_SPEAK: Record<string, string> = { a: 'a', i: 'i', o: 'o', u: 'u', é: 'é', ou: 'ou', e: 'euh', eu: 'eux', in: 'hein', oi: 'oua', on: 'on', an: 'an' };

/** Les premières voyelles, en petites et en grandes lettres (une grande et une petite font le même son). */
export const FIRST_VOWELS: Item[] = ['a', 'i', 'o'].flatMap((v) => [item(v, v, undefined, v), item(v.toUpperCase(), v, undefined, v)]);
/** u, é et ou, avec a, i, o pour les reconnaître parmi les autres */
export const MORE_VOWELS: Item[] = ['u', 'é', 'ou', 'a', 'i', 'o'].map((v) => item(v, VOWEL_SPEAK[v]));

/** Sons à deux lettres les plus fréquents (CP, première période). « ch » est déjà vu avec les consonnes. */
export const COMPLEX_SOUNDS: Item[] = [
  item('ou', 'ou', 'comme dans loup'),
  item('on', 'on', 'comme dans mouton'),
  item('an', 'an', 'comme dans maman'),
  item('in', 'hein', 'comme dans lapin'),
  item('oi', 'oua', 'comme dans roi'),
  // « eu » est le son de « feu », pas celui du « e » de « cheval » : « eux » le fait bien dire
  item('eu', 'eux', 'comme dans feu'),
];

const SYL_VOWELS = ['a', 'i', 'o', 'u', 'é'];
export function syllables(consonants: string[], vowels: string[] = SYL_VOWELS): Item[] {
  return consonants.flatMap((c) => vowels.map((v) => item(c + v)));
}
/** the first vowels with ou: « chou », « mou » are among the first syllables read */
const SYL_VOWELS_OU = ['a', 'i', 'o', 'u', 'é', 'ou'];

/** Syllabes avec sons complexes ; certaines sont dites via un vrai mot pour que la voix les prononce bien. */
export const COMPLEX_SYLLABLES: Item[] = [
  item('mou'),
  item('fou'),
  item('lou', 'loup'),
  item('chou'),
  item('son'),
  item('ton'),
  item('bon'),
  item('ron', 'rond'),
  item('man', 'ment'),
  item('lan', 'lent'),
  item('ran', 'rang'),
  item('pin'),
  item('lin'),
  item('vin'),
  item('moi'),
  item('toi'),
  item('roi'),
  item('feu'),
  item('jeu'),
];
const syl = (t: string) => COMPLEX_SYLLABLES.find((x) => x.text === t) ?? item(t);

/** on et an : seuls, puis dans des syllabes avec les consonnes qui se prolongent */
export const ON_AN: Item[] = [item('on', 'on', undefined, 'on'), item('an', 'an', undefined, 'an'), ...['son', 'mon', 'lon', 'ron', 'fon', 'chon', 'man', 'lan', 'ran', 'van', 'chan', 'san'].map(syl)];
/** e, eu et in */
export const E_EU_IN: Item[] = [item('e', 'euh'), item('eu', 'eux'), item('in', 'hein'), item('le'), item('je'), item('me'), syl('feu'), syl('jeu'), syl('lin'), syl('pin'), syl('vin'), item('fin')];
/** b, et oi */
export const B_OI: Item[] = [...syllables(['b'], SYL_VOWELS_OU), item('oi', 'oua'), syl('moi'), syl('toi'), syl('roi'), item('loi')];
/** d, et z */
export const D_Z: Item[] = syllables(['d', 'z'], SYL_VOWELS_OU);

/** Le son k (c, k, qu), avec t, p et d pour ne pas confondre. */
export const SOUND_K: Item[] = [
  item('ca', 'ca', undefined, 'ka'),
  item('ka', 'ka', undefined, 'ka'),
  item('co', 'co', undefined, 'ko'),
  item('ko', 'ko', undefined, 'ko'),
  item('cou', 'cou', undefined, 'kou'),
  item('ki', 'qui', undefined, 'ki'),
  item('qui', 'qui', undefined, 'ki'),
  item('ta'),
  item('to'),
  item('pa'),
];
/** Le son g (g, gu), avec le son k pour bien l'entendre. */
export const SOUND_G: Item[] = [
  item('ga'),
  item('go'),
  item('gou'),
  item('gui', 'gui', undefined, 'gi'),
  item('gué'),
  item('ca'),
  item('co'),
  item('da'),
  item('va'),
];

/** Le c et le g qui changent de son devant e et i (et le ç). */
export const SOFT_CG: Item[] = [
  item('ca'),
  item('co'),
  item('ce', 'ce', undefined, 'se'),
  item('ci', 'si', undefined, 'si'),
  item('ça', 'ça', undefined, 'sa'),
  item('ga'),
  item('go'),
  item('ge', 'je', undefined, 'je'),
  item('gi', "j'y", undefined, 'ji'),
];

/** Un son, plusieurs écritures. Les blocs d'un même groupe ne sont jamais proposés ensemble. */
export const SAME_SOUNDS: Item[] = [
  item('è', 'è', 'comme dans zèbre', 'è'),
  item('ai', 'è', 'comme dans lait', 'è'),
  item('ei', 'è', 'comme dans baleine', 'è'),
  item('au', 'o', 'comme dans jaune', 'o'),
  item('eau', 'o', 'comme dans bateau', 'o'),
  item('en', 'an', 'comme dans dent', 'an'),
  item('am', 'an', 'comme dans jambe', 'an'),
  item('ain', 'hein', 'comme dans pain', 'in'),
  item('om', 'on', 'comme dans pompier', 'on'),
  item('ou', 'ou', 'comme dans loup'),
  item('oi', 'oua', 'comme dans roi'),
  item('u', 'u', 'comme dans tortue'),
];
const same = (t: string) => SAME_SOUNDS.find((x) => x.text === t)!;
/** è, ai, ei (with é, e, a and eu to tell them apart) */
export const SOUND_E: Item[] = [same('è'), same('ai'), same('ei'), item('é'), item('e', 'euh'), item('a'), item('eu', 'eux')];
/** au, eau (the sound o) and en (the sound an) */
export const SOUND_O_EN: Item[] = [same('au'), same('eau'), item('o', 'o', undefined, 'o'), same('en'), item('an', 'an', undefined, 'an'), item('ou'), item('on')];
/** ain, ein (the sound in), oin */
export const SOUND_IN: Item[] = [same('ain'), item('ein', 'hein', 'comme dans peinture', 'in'), item('in', 'hein', undefined, 'in'), item('oin', 'ouin', 'comme dans poing'), item('oi', 'oua'), item('an'), item('on')];
/** m before b and p: am, em, om, im */
export const SOUND_M: Item[] = [same('am'), item('em', 'an', 'comme dans tempête', 'an'), same('om'), item('im', 'hein', 'comme imprimante', 'in'), item('an', 'an', undefined, 'an'), item('on', 'on', undefined, 'on'), item('in', 'hein', undefined, 'in')];

/** Sons écrits avec plusieurs lettres, plus rares. */
export const RARE_SOUNDS: Item[] = [
  item('gn', 'gne', 'comme dans montagne'),
  item('ill', 'ille', 'comme dans fille'),
  item('ph', 'fe', 'comme dans dauphin', 'f'),
  item('f', 'fe', undefined, 'f'),
  item('n', 'ne'),
  item('ch', 'che', 'comme dans chapeau'),
  item('j', 'je', 'comme dans judo'),
];

/** Deux consonnes accrochées (consonne + r ou l). */
export const CLUSTER_SYLLABLES: Item[] = ['bra', 'bri', 'cra', 'cro', 'dra', 'fra', 'fri', 'gra', 'gro', 'pra', 'pri', 'tra', 'tri', 'vra', 'bla', 'cla', 'clo', 'fla', 'flo', 'gla', 'pla', 'plu'].map((x) => item(x));

/**
 * Un mot, découpé en syllabes écrites : « mou-ton ». Les lettres muettes sont entre crochets :
 * « lou[p] », « to-ma-t[e] » (elles s'affichent en gris et ne se disent pas).
 */
function word(spec: string, pic?: string): Item {
  const mute: number[] = [];
  let text = '';
  let quiet = false;
  for (const ch of spec) {
    if (ch === '[') quiet = true;
    else if (ch === ']') quiet = false;
    else if (ch !== '-') {
      if (quiet) mute.push(text.length);
      text += ch;
    }
  }
  // a last e after a consonant is not shown as a silent letter: it ends the written syllable
  // (« va-che », « ba-na-ne »), as CP methods write it; phones() and segments() still say it silent
  const last = text.length - 1;
  if (mute.includes(last) && text[last] === 'e' && !'aeiouyéèêëàâîïôû'.includes(text[last - 1] ?? 'a')) mute.splice(mute.indexOf(last), 1);
  const parts = spec.replace(/[[\]]/g, '').split('-');
  return { text, speak: text, parts, pic, ...(mute.length ? { mute } : {}) };
}

// Chaque liste n'a que des mots déchiffrables avec les sons déjà appris à ce niveau
// (vérifié par `npm run check`, voir `decode()` plus bas).

/**
 * Premiers mots : seulement des voyelles et des consonnes qui se prolongent (f, ch, v, j, s, l, r, m, n),
 * avec ou, on, an ; les consonnes qui claquent (p, t, b, d) viennent après.
 */
export const SIMPLE_WORDS: Item[] = [
  'la-ma', 'so-fa', 'vé-lo', 'sa-von', 'li-on', 'vi-o-lon', 'a-vi-on', 'four-mi', 'ma-man', 'sa-la-mi',
  'a-mi', 'jo-li', 'sa-lon', 'mi-nou', 'a-ni-mal', 'ma-ri', 'ra-vi',
].map((w) => word(w));

/** Premiers mots avec image, pour lire seul. */
export const SIMPLE_PICTURE_WORDS: Item[] = [
  word('la-ma', '🦙'),
  word('so-fa', '🛋️'),
  word('vé-lo', '🚲'),
  word('sa-von', '🧼'),
  word('li-on', '🦁'),
  word('vi-o-lon', '🎻'),
  word('a-vi-on', '✈️'),
  word('four-mi', '🐜'),
  word('mur', '🧱'),
  word('fil', '🧵'),
];

/** Lire des syllabes (écrit → oral) : f, ch, v avec les premières voyelles. */
export const DECODE_SYLLABLES: Item[] = syllables(['f', 'ch', 'v'], SYL_VOWELS_OU);
/** Lire des syllabes et des petits mots avec j, s, l, r, m, n, on, an. */
export const DECODE_WORDS: Item[] = [
  ...['ja', 'so', 'lu', 'ri', 'mé', 'nou', 'son', 'lan', 'ron', 'man'].map(syl),
  ...['la-ma', 'sa-von', 'ma-man', 'sa-lon', 'mi-nou', 'vi-o-lon', 'jo-li', 'a-ni-mal'].map((w) => word(w)),
];
/** Lire des mots avec p, t, b, e, eu, in, oi. */
export const DECODE_WORDS_2: Item[] = ['mo-to', 'pu-ma', 'tu-tu', 'bé-bé', 'pa-pa', 'lo-to', 'la-pin', 'sa-pin', 'ma-tin', 'mou-lin', 'bon-bon', 'ru-ban', 'mou-ton', 'pa-pi', 'pi-a-no'].map((w) => word(w));

/** Mots avec des lettres muettes (en gris). */
export const MUTE_WORDS: Item[] = [
  word('sou-ri[s]', '🐭'),
  word('lou[p]', '🐺'),
  word('re-nar[d]', '🦊'),
  word('ne[z]', '👃'),
  word('ro-bo[t]', '🤖'),
  word('li[t]', '🛏️'),
  word('ri[z]', '🍚'),
  word('cha[t]', '🐱'),
  word('ra[t]', '🐀'),
  word('ni[d]', '🪺'),
  word('ju[s]', '🧃'),
];

/** Mots avec ou, on, an, in, oi, eu. */
export const SOUND_WORDS: Item[] = [
  word('mou-ton', '🐑'),
  word('la-pin', '🐰'),
  word('lou[p]', '🐺'),
  word('bon-bon', '🍬'),
  word('four-mi', '🐜'),
  word('pou-l[e]', '🐔'),
  word('roi', '🤴'),
  word('é-toi-l[e]', '⭐'),
  word('sa-pin', '🎄'),
  word('pan-da', '🐼'),
  word('li-on', '🦁'),
  word('ru-ban', '🎀'),
  word('sou-ri[s]', '🐭'),
  word('vi-o-lon', '🎻'),
  word('nou-nour[s]', '🧸'),
  word('[h]i-bou', '🦉'),
  word('dou-ch[e]', '🚿'),
  word('bou-ch[e]', '👄'),
  word('mou-ch[e]', '🪰'),
  word('feu', '🔥'),
  word('lou-p[e]', '🔍'),
];

/** Mots avec c, g, s qui changent, et les autres écritures d'un son. */
export const COMPLEX_WORDS: Item[] = [
  word('ca-deau', '🎁'),
  word('ba-teau', '⛵'),
  word('gâ-teau', '🎂'),
  word('cha-peau', '🎩'),
  word('cha-meau', '🐪'),
  word('mai-son', '🏠'),
  word('ca-mion', '🚚'),
  word('co-chon', '🐷'),
  word('oi-seau', '🐦'),
  word('dau-phin', '🐬'),
  word('so-leil', '☀️'),
  word('a-beil-l[e]', '🐝'),
  word('go-ril-l[e]', '🦍'),
  word('gi-ra-f[e]', '🦒'),
  word('ce-ri-s[e]', '🍒'),
  word('va-li-s[e]', '🧳'),
  word('fu-sé[e]', '🚀'),
  word('pom-m[e]', '🍎'),
  word('bal-lon', '🎈'),
  word('pois-son', '🐟'),
  word('pous-sin', '🐤'),
  word('ca-rot-t[e]', '🥕'),
  word('gui-ta-r[e]', '🎸'),
  word('ca-fé', '☕'),
  word('pin-gouin', '🐧'),
  word('mon-ta-gn[e]', '🏔️'),
  word('rai-sin', '🍇'),
  word('ba-lei-n[e]', '🐋'),
  word('che-val', '🐴'),
  word('ser-pen[t]', '🐍'),
  word('den[t]', '🦷'),
  word('gan[t]', '🧤'),
  word('pain', '🍞'),
  word('lai[t]', '🥛'),
  word('quil-l[e]', '🎳'),
  word('voi-tu-r[e]', '🚗'),
];

/** Mots avec deux consonnes accrochées. */
export const CLUSTER_WORDS: Item[] = [
  word('ci-tron', '🍋'),
  word('cra-b[e]', '🦀'),
  word('cro-co-di-l[e]', '🐊'),
  word('dra-peau', '🚩'),
  word('fleur', '🌸'),
  word('fro-ma-g[e]', '🧀'),
  word('gla-c[e]', '🍦'),
  word('pla-g[e]', '🏖️'),
  word('clé', '🔑'),
  word('bra[s]', '💪'),
  word('trac-teur', '🚜'),
  word('train', '🚂'),
  word('gre-nouil-l[e]', '🐸'),
  word('pri-s[e]', '🔌'),
  word('ar-br[e]', '🌳'),
  word('li-vr[e]', '📖'),
  word('bro-co-li', '🥦'),
  word('frai-s[e]', '🍓'),
  word('pla-nè-t[e]', '🪐'),
  word('dra-gon', '🐉'),
  word('gru[e]', '🏗️'),
  word('prin-ces-s[e]', '👸'),
];

/** Les petits mots qu'on lit partout (mots-outils), redits dans un bout de phrase après une réussite. */
const TOOL_EXAMPLES: Record<string, string> = {
  le: 'le chat',
  la: 'la lune',
  les: 'les chats',
  un: 'un chat',
  une: 'une pomme',
  il: 'il joue',
  elle: 'elle chante',
  on: 'on joue',
  dans: 'dans la boîte',
  sur: 'sur la table',
  avec: 'avec papa',
  mon: 'mon vélo',
  ma: 'ma maison',
  des: 'des bonbons',
  du: 'du pain',
  pour: 'pour toi',
};
const TOOL_SPELLING: Record<string, string> = { les: 'le[s]', des: 'de[s]', dans: 'dan[s]' };
export const TOOL_WORDS: Item[] = Object.entries(TOOL_EXAMPLES).map(([w, example]) => ({ ...word(TOOL_SPELLING[w] ?? w), example }));

/**
 * Ce qu'il faut savoir pour lire un mot : la suite de ses « codes » (graphèmes, avec le c, le g et le
 * s qui changent selon la lettre d'après). Sert à vérifier qu'un niveau ne donne à lire que des mots
 * déchiffrables avec ce qui a été appris avant (`npm run check`).
 */
export function decode(text: string, mute: number[] = []): string[] {
  return segments(text, mute).flatMap((g) => (g.cluster ? [g.code, 'consonnes accrochées'] : [g.code]));
}

/** a grapheme of a word: its code (see `decode()`), where it starts and how many letters it takes */
export interface Segment {
  code: string;
  at: number;
  len: number;
  /** a consonant hooked to the one before (« br », « cl ») */
  cluster?: boolean;
}

export function segments(text: string, mute: number[] = []): Segment[] {
  // look-ahead uses the written letters (a silent e still makes the c of « glace » soft)
  const t = [...text.toLowerCase()];
  const vowel = (c: string | undefined) => !!c && 'aeiouyéèêëàâîïôûùœ'.includes(c);
  const soft = (c: string | undefined) => !!c && 'eiyéèêë'.includes(c);
  const is = (c: string | undefined, set: string) => !!c && set.includes(c);
  const ACCENT: Record<string, string> = { à: 'a', â: 'a', î: 'i', ï: 'i', ô: 'o', û: 'u', ù: 'u', ê: 'è', ë: 'è' };
  const MULTI = ['eau', 'oin', 'ain', 'ein', 'ill', 'ou', 'oi', 'eu', 'œu', 'au', 'ai', 'ei', 'ch', 'gn', 'ph', 'qu'];
  const NASAL = ['an', 'en', 'on', 'in', 'un', 'am', 'em', 'om', 'im'];
  const spoken = (i: number, n: number) => Array.from({ length: n }, (_, k) => i + k).every((k) => k < t.length && !mute.includes(k));
  const out: Segment[] = [];
  const push = (code: string, at: number, len: number, cluster = false) => out.push({ code, at, len, ...(cluster ? { cluster } : {}) });
  for (let i = 0; i < t.length; ) {
    const c = t[i];
    if (mute.includes(i)) {
      i++;
      continue;
    }
    const r = t.slice(i).join('');
    // « eil », « eille », « ail », « ouille »… : the vowel, then the sound « ill » (soleil, abeille, grenouille)
    const yod = ['euill', 'ouill', 'eill', 'aill', 'euil', 'ouil', 'eil', 'ail'].find((m) => r.startsWith(m) && (m.endsWith('ll') || r === m) && spoken(i, m.length - 2));
    if (yod) {
      const v = yod.slice(0, yod.indexOf('i'));
      push(v === 'e' ? 'è' : v, i, v.length);
      push('ill', i + v.length, yod.length - v.length);
      i += yod.length;
      continue;
    }
    // « ain », « ein », « oin » are one sound unless a vowel or another n follows (« laine », « moins »… )
    const multi = MULTI.find((m) => r.startsWith(m) && spoken(i, m.length) && !(m.length === 3 && m.endsWith('n') && (vowel(t[i + 3]) || t[i + 3] === 'n')));
    if (multi) {
      push(multi === 'œu' ? 'eu' : multi, i, multi.length);
      i += multi.length;
      continue;
    }
    // vowel + n (or m before b, p) is a nasal sound when no vowel and no second n / m follows
    const nasal = NASAL.find((m) => r.startsWith(m) && spoken(i, 2) && !vowel(t[i + 2]) && t[i + 2] !== m[1] && (m[1] === 'n' || is(t[i + 2], 'bp')));
    if (nasal) {
      push(nasal === 'un' ? 'in' : nasal, i, 2);
      i += 2;
      continue;
    }
    if (c === 'g' && t[i + 1] === 'u' && soft(t[i + 2])) {
      push('gu', i, 2);
      i += 2;
      continue;
    }
    if (is(c, 'bcdfglmnprst') && t[i + 1] === c && spoken(i, 2)) {
      push('double', i, 2);
      i += 2;
      continue;
    }
    if (c === 'c') push(soft(t[i + 1]) ? 'c doux' : 'c', i, 1);
    else if (c === 'ç') push('c doux', i, 1);
    else if (c === 'g') push(soft(t[i + 1]) ? 'g doux' : 'g', i, 1);
    else if (c === 's' && vowel(t[i - 1]) && vowel(t[i + 1])) push('s entre voyelles', i, 1);
    else push(ACCENT[c] ?? c, i, 1, is(c, 'lr') && is(t[i - 1], 'bcdfgptv') && !mute.includes(i - 1));
    i++;
  }
  return out;
}

// ---------------------------------------------------------------- prononciation (alphabet phonétique)
// La voix enregistrée (ElevenLabs, eleven_v4) lit l'alphabet phonétique écrit entre barres obliques
// (« /ʒi/. /ʁaf/. »). Les sons et les syllabes isolés lui sont donnés ainsi : écrits en lettres, elle les
// lisait comme des abréviations (« dra » : docteur), en anglais (« pin ») ou comme des interjections
// (« euh », « ouin »). Les mots, eux, restent écrits : dans une phrase, elle les dit bien.

const IPA: Record<string, string> = {
  a: 'a', i: 'i', o: 'o', u: 'y', é: 'e', è: 'ɛ', ai: 'ɛ', ei: 'ɛ', ou: 'u', oi: 'wa', eu: 'ø', au: 'o', eau: 'o',
  on: 'ɔ̃', om: 'ɔ̃', an: 'ɑ̃', en: 'ɑ̃', am: 'ɑ̃', em: 'ɑ̃', in: 'ɛ̃', ain: 'ɛ̃', ein: 'ɛ̃', im: 'ɛ̃', oin: 'wɛ̃',
  ch: 'ʃ', j: 'ʒ', gn: 'ɲ', ill: 'j', ph: 'f', qu: 'k', gu: 'g', c: 'k', 'c doux': 's', g: 'g', 'g doux': 'ʒ',
  's entre voyelles': 'z', z: 'z', k: 'k', x: 'ks', r: 'ʁ', y: 'i', w: 'w', h: '', m: 'm', n: 'n', l: 'l', p: 'p',
  t: 't', b: 'b', d: 'd', f: 'f', v: 'v', s: 's', q: 'k',
};
const VOWEL_CODES = new Set(['a', 'i', 'o', 'u', 'e', 'é', 'è', 'ai', 'ei', 'ou', 'oi', 'eu', 'au', 'eau', 'on', 'om', 'an', 'en', 'am', 'em', 'in', 'ain', 'ein', 'im', 'oin', 'y']);

/** a grapheme and how it is said */
interface Phone extends Segment {
  p: string;
  vowel: boolean;
}

/**
 * How each grapheme of a word (or of a syllable) is said, in IPA. `mute`: silent letters. `final`: the
 * letters end a word, so a last e is silent (« lise » /liz/). `guess`: no silent letter is marked, so a
 * last t, d, s, x, z or p after a vowel is taken as silent (« chat », « dent »), as in most words.
 */
function phones(text: string, mute: number[] = [], final = true, guess = false, cuts: number[] = []): Phone[] {
  const t = text.toLowerCase();
  const silent = [...mute];
  if (guess && final && t.length > 2 && 'tdsxzp'.includes(t[t.length - 1]) && /[aeiouéèênm]/.test(t[t.length - 2])) silent.push(t.length - 1);
  const segs = segments(t, silent);
  const out: Phone[] = [];
  segs.forEach((g, k) => {
    const next = segs[k + 1];
    const prev = out[k - 1];
    const after = segs.slice(k + 1);
    let vowel = VOWEL_CODES.has(g.code);
    let p = IPA[g.code] ?? g.code;
    if (g.code === 'double') p = IPA[t[g.at]] ?? t[g.at];
    // « ill » after a vowel is a glide (soleil), after a consonant it is « ij » (fille, gorille)
    if (g.code === 'ill') {
      vowel = !prev?.vowel;
      p = vowel ? 'ij' : 'j';
    }
    if (g.code === 'e' || g.code === 'eu') {
      const nextVowel = !!next && VOWEL_CODES.has(next.code);
      const closed = !!next && !nextVowel && (next.code === 'double' || after.length === 1 || !VOWEL_CODES.has(after[1].code));
      // a silent consonant at the end (« nez », « pied », « les ») makes e say « é »
      const beforeSilent = !next && silent.includes(g.at + 1) && g.at + 2 === t.length && t[g.at + 1] !== 's';
      if (g.code === 'eu') p = closed ? 'œ' : 'ø';
      // « les », « des », but « lunettes » /lynɛt/: a final silent s after another vowel keeps e silent
      else if (beforeSilent || (!next && 'sz'.includes(t[g.at + 1] ?? '') && silent.includes(g.at + 1) && !out.some((x) => x.vowel))) p = 'e';
      else if (!next && final && out.some((x) => x.vowel)) {
        p = '';
        vowel = false;
      }
      else if (closed) p = 'ɛ';
      else p = 'ə';
    }
    out.push({ ...g, p, vowel });
  });
  // i, u, ou before a vowel glide (« pluie » /plɥi/, « pingouin » /pɛ̃gwɛ̃/), but not across a cut
  // between written syllables (« pi-a-no », « li-on » are said in full)
  out.forEach((x, k) => {
    const next = out[k + 1];
    if (!next?.vowel || next.p === '' || next.p === 'ə' || cuts.includes(next.at)) return;
    if (x.code === 'i' || x.code === 'y') Object.assign(x, { p: 'j', vowel: false });
    else if (x.code === 'u' && next.code === 'i') Object.assign(x, { p: 'ɥ', vowel: false });
    else if (x.code === 'ou') Object.assign(x, { p: 'w', vowel: false });
  });
  return out;
}

/** The pronunciation of a syllable, a grapheme or a word, in IPA (see `phones()`). */
export function ipa(text: string, mute: number[] = [], final = true, guess = !mute.length): string {
  return phones(text, mute, final, guess)
    .map((x) => x.p)
    .join('');
}

/** A sound or a syllable said on its own, in IPA: a consonant alone gets a light « e » (« gne » /ɲə/). */
export function soundIpa(text: string): string {
  const FIX: Record<string, string> = { e: 'ə', in: 'ɛ̃', am: 'ɑ̃', om: 'ɔ̃', em: 'ɑ̃', im: 'ɛ̃' };
  if (FIX[text]) return FIX[text];
  const ph = phones(text, [], false);
  const p = ph.map((x) => x.p).join('');
  return ph.some((x) => x.vowel) ? p : `${p}ə`;
}

/**
 * The syllables the voice says for a written word: silent letters dropped, a part left without a vowel
 * joined to the one before (« va-li-s[e] » → va, lis), a doubled letter said once, with the next part
 * (« bal-lon » → ba, lon). Each is said as in the whole word (« mai-son » → mɛ, zɔ̃).
 * `chips`: which written parts light up with each spoken syllable.
 */
export function spokenSyllables(it: Item): { ipa: string; chips: number[] }[] {
  const parts = it.parts ?? [it.text];
  const starts: number[] = [];
  parts.reduce((at, p) => (starts.push(at), at + p.length), 0);
  const ph = phones(it.text, it.mute ?? [], true, false, starts);
  const partOf = (at: number) => starts.filter((x) => x <= at).length - 1;
  const groups: { ph: Phone[]; chips: number[] }[] = parts.map((_, k) => ({ ph: [], chips: [k] }));
  for (const x of ph) {
    let k = partOf(x.at);
    if (x.code === 'double' && partOf(x.at + 1) > k) k++;
    groups[k].ph.push(x);
  }
  const merged: typeof groups = [];
  for (const gr of groups) {
    const last = merged[merged.length - 1];
    if (last && !gr.ph.some((x) => x.vowel)) {
      last.ph.push(...gr.ph);
      last.chips.push(...gr.chips);
    } else merged.push({ ph: [...gr.ph], chips: [...gr.chips] });
  }
  return merged.map((gr) => ({ ipa: gr.ph.map((x) => x.p).join(''), chips: gr.chips }));
}

/**
 * Ce que dit Pixel quand un mot est trouvé : ses syllabes une à une, puis le mot dans une petite phrase
 * (seul et avec « ! », un mot répété prenait parfois un accent anglais : « sapine », « payne »).
 * Les syllabes et le mot s'allument à l'écran au moment où ils sont dits.
 */
export const syllableLine = (parts: string[], word: string): string => `${parts.join('… ')}… ça fait : ${word} !`;

/**
 * The syllables of a word as they are said (written letters of each spoken syllable: « va… lise… »),
 * or null when the word is said in one go (« lune »: one syllable out loud, said with its article).
 */
export function spokenParts(it: Item): string[] | null {
  if (!it.parts || it.parts.length < 2) return null;
  const sp = spokenSyllables(it);
  if (sp.length < 2) return null;
  return sp.map((x) => x.chips.map((k) => it.parts![k]).join(''));
}

/** The help « Écoute : va… lise. »: the syllables heard, or the word said in one go. */
export const listenLine = (it: Item): string => `Écoute : ${(spokenParts(it) ?? [it.speak]).join('… ')}.`;

/** What Pixel says when a word is found (see `syllableLine()` and `wordLine()`). */
export function foundLine(it: Item): string {
  const sp = spokenParts(it);
  if (sp) return syllableLine(sp, it.speak);
  return it.example ? `${it.speak}, ${it.example}.` : wordLine(it.speak);
}

/** l'article des mots d'une syllabe : « Le pain ! » sonne français, « Pain ! » seul sonnait anglais (choisi à l'oreille) */
export const ARTICLES: Record<string, string> = {
  chat: 'le', rat: 'le', loup: 'le', lit: 'le', riz: 'le', dé: 'le', nez: 'le', pied: 'le', fée: 'la', dent: 'la',
  gant: 'le', main: 'la', pain: 'le', feu: 'le', roi: 'le', bouche: 'la', douche: 'la', pomme: 'la', lune: 'la',
  vache: 'la', poule: 'la', cœur: 'le', mur: 'le', bol: 'le', fil: 'le', bus: 'le', lait: 'le', fleur: 'la',
  clé: 'la', bras: 'le', train: 'le', grue: 'la', mouche: 'la', loupe: 'la', quille: 'la', glace: 'la', plage: 'la',
  crabe: 'le', prise: 'la', arbre: "l'", livre: 'le', fraise: 'la', sel: 'le', os: "l'", sac: 'le', jus: 'le', ours: "l'", nid: 'le',
};
/** un mot répété après une réussite, sans ses syllabes : avec son article, ou « Ça fait : panda ! » */
export function wordLine(word: string): string {
  const a = ARTICLES[word];
  if (!a) return `Ça fait : ${word} !`;
  return a.endsWith("'") ? `L'${word} !` : `${a[0].toUpperCase()}${a.slice(1)} ${word} !`;
}

/** Les petits mots des phrases, appris en entier (et pas encore déchiffrables pour certains). */
export const SIGHT_WORDS = ['le', 'la', 'les', 'un', 'une', 'il', 'elle', 'on', 'dans', 'sur', 'avec', 'mon', 'ma', 'des', 'du', 'pour', 'et', 'est', 'a', 'de', 'au', 'aux'];

// ---------------------------------------------------------------- conscience phonologique
// Des images que la voix nomme : l'enfant n'a rien à lire. On travaille des grandes unités vers les
// petites : la syllabe, la rime, puis le premier son.

export interface PicWord {
  /** le mot (dit par la voix) */
  word: string;
  pic: string;
  /** syllabes orales, écrites pour que la voix les dise bien (« pa-pi-yon ») */
  syl: string[];
  /** son final (groupe de rimes) */
  rime?: string;
  /** premier son, seulement quand le mot commence par consonne + voyelle (pas « crayon ») */
  onset?: string;
  /** nombre de syllabes discutable (« pi-a-no » ou « pia-no », « ce-rise » ou « crise ») : pas pour compter les syllabes */
  noClap?: boolean;
  /** its sounds in IPA, when they cannot be read from `syl` (« bus » /bys/: its s is said) */
  pho?: string;
}

const pw = (word: string, pic: string, syl: string, rime?: string, onset?: string, noClap = false, pho?: string): PicWord => ({
  word,
  pic,
  syl: syl.split('-'),
  rime,
  onset,
  noClap,
  ...(pho ? { pho } : {}),
});

export const PIC_WORDS: PicWord[] = [
  // une syllabe
  pw('chat', '🐱', 'chat', 'a', 'ch'),
  pw('rat', '🐀', 'rat', 'a', 'r'),
  pw('loup', '🐺', 'loup', 'ou', 'l'),
  pw('lit', '🛏️', 'lit', 'i', 'l'),
  pw('riz', '🍚', 'riz', 'i', 'r'),
  pw('dé', '🎲', 'dé', 'é', 'd'),
  pw('nez', '👃', 'nez', 'é', 'n'),
  pw('pied', '🦶', 'pied', 'é', 'p'),
  pw('fée', '🧚', 'fée', 'é', 'f'),
  pw('dent', '🦷', 'dent', 'an', 'd'),
  pw('gant', '🧤', 'gant', 'an', 'g'),
  pw('main', '✋', 'main', 'in', 'm'),
  pw('pain', '🍞', 'pain', 'in', 'p'),
  pw('feu', '🔥', 'feu', 'eu', 'f'),
  // « roi » and « parapluie » end with /a/ and /i/: no rime, or they would be wrong answers that rhyme
  pw('roi', '🤴', 'roi', undefined, 'r'),
  pw('bouche', '👄', 'bouche', 'ouche', 'b'),
  pw('douche', '🚿', 'douche', 'ouche', 'd'),
  pw('pomme', '🍎', 'pomme', 'ome', 'p'),
  pw('lune', '🌙', 'lune', 'une', 'l'),
  pw('vache', '🐮', 'vache', 'ache', 'v'),
  pw('poule', '🐔', 'poule', 'oule', 'p'),
  pw('cœur', '❤️', 'cœur', 'eur', 'k'),
  // for the sounds (phonemes): words with a sound at the end that can be held (l, r, s, ch…)
  pw('bol', '🥣', 'bol', 'ol', 'b'),
  pw('fil', '🧵', 'fil', 'il', 'f'),
  pw('mur', '🧱', 'mur', 'ure', 'm'),
  pw('sel', '🧂', 'sel', 'elle', 's'),
  pw('bus', '🚌', 'bus', 'us', 'b', false, 'bys'),
  pw('os', '🦴', 'os', 'os'),
  pw('mouche', '🪰', 'mouche', 'ouche', 'm'),
  pw('sac', '🎒', 'sac', 'ac', 's'),
  pw('ours', '🐻', 'ours', 'ours', undefined, false, 'uʁs'),
  pw('nid', '🪺', 'nid', 'i', 'n'),
  // deux syllabes
  pw('panda', '🐼', 'pan-da', 'a', 'p'),
  pw('lama', '🦙', 'la-ma', 'a', 'l'),
  pw('sofa', '🛋️', 'so-fa', 'a', 's'),
  pw('hibou', '🦉', 'i-bou', 'ou'),
  pw('bisou', '😘', 'bi-zou', 'ou', 'b'),
  pw('souris', '🐭', 'sou-ri', 'i', 's'),
  pw('kiwi', '🥝', 'ki-wi', 'i', 'k'),
  pw('taxi', '🚕', 'tak-si', 'i', 't'),
  pw('fourmi', '🐜', 'four-mi', 'i', 'f'),
  pw('moto', '🏍️', 'mo-to', 'o', 'm'),
  pw('vélo', '🚲', 'vé-lo', 'o', 'v'),
  pw('robot', '🤖', 'ro-bo', 'o', 'r'),
  pw('bateau', '⛵', 'ba-teau', 'o', 'b'),
  pw('gâteau', '🎂', 'gâ-teau', 'o', 'g'),
  pw('chapeau', '🎩', 'cha-peau', 'o', 'ch'),
  pw('chameau', '🐪', 'cha-meau', 'o', 'ch'),
  pw('cadeau', '🎁', 'ca-deau', 'o', 'k'),
  pw('oiseau', '🐦', 'oi-zo', 'o'),
  pw('piano', '🎹', 'pia-no', 'o', 'p', true),
  pw('mouton', '🐑', 'mou-ton', 'on', 'm'),
  pw('ballon', '🎈', 'ba-lon', 'on', 'b'),
  pw('cochon', '🐷', 'co-chon', 'on', 'k'),
  pw('poisson', '🐟', 'poi-sson', 'on', 'p'),
  pw('citron', '🍋', 'ci-tron', 'on', 's'),
  // i before a vowel: « a-vion » or « a-vi-on », both heard at school (like « piano »), so not clapped
  pw('avion', '✈️', 'a-vion', 'on', undefined, true),
  pw('camion', '🚚', 'ca-mion', 'on', 'k', true),
  pw('bonbon', '🍬', 'bon-bon', 'on', 'b'),
  pw('maison', '🏠', 'mai-zon', 'on', 'm'),
  pw('lapin', '🐰', 'la-pin', 'in', 'l'),
  pw('poussin', '🐤', 'pou-ssin', 'in', 'p'),
  pw('dauphin', '🐬', 'dau-fin', 'in', 'd'),
  pw('sapin', '🎄', 'sa-pin', 'in', 's'),
  pw('raisin', '🍇', 'rai-zin', 'in', 'r'),
  pw('fusée', '🚀', 'fu-zée', 'é', 'f'),
  pw('bébé', '👶', 'bé-bé', 'é', 'b'),
  pw('café', '☕', 'ca-fé', 'é', 'k'),
  pw('serpent', '🐍', 'ser-pent', 'an', 's'),
  pw('canard', '🦆', 'ca-nar', 'ar', 'k'),
  pw('renard', '🦊', 're-nar', 'ar', 'r', true),
  pw('homard', '🦞', 'o-mar', 'ar'),
  pw('nuage', '☁️', 'nu-age', 'age', 'n'),
  pw('fromage', '🧀', 'fro-mage', 'age'),
  pw('chaussette', '🧦', 'chau-ssette', 'ette', 'ch'),
  pw('baguette', '🥖', 'ba-guette', 'ette', 'b'),
  pw('lunettes', '👓', 'lu-nettes', 'ette', 'l'),
  pw('cerise', '🍒', 'ce-rise', 'ise', 's', true),
  pw('valise', '🧳', 'va-lise', 'ise', 'v'),
  pw('chemise', '👔', 'che-mise', 'ise', 'ch', true),
  pw('voiture', '🚗', 'voi-ture', 'ure', 'v'),
  pw('tortue', '🐢', 'tor-tue', 'u', 't'),
  pw('tomate', '🍅', 'to-mate', 'ate', 't'),
  pw('banane', '🍌', 'ba-nane', 'ane', 'b'),
  pw('soleil', '☀️', 'so-leil', 'eil', 's'),
  pw('abeille', '🐝', 'a-beille', 'eil'),
  pw('cheval', '🐴', 'che-val', 'al', 'ch', true),
  pw('gorille', '🦍', 'go-rille', 'ille', 'g'),
  pw('girafe', '🦒', 'gi-rafe', 'afe', 'j'),
  pw('tulipe', '🌷', 'tu-lipe', 'ipe', 't'),
  pw('salade', '🥗', 'sa-lade', 'ade', 's'),
  // trois syllabes et plus
  pw('kangourou', '🦘', 'kan-gou-rou', 'ou', 'k'),
  pw('éléphant', '🐘', 'é-lé-fant', 'an'),
  pw('papillon', '🦋', 'pa-pi-yon', 'on', 'p'),
  pw('champignon', '🍄', 'chan-pi-gnon', 'on', 'ch'),
  pw('escargot', '🐌', 'ès-car-go', 'o'),
  pw('dinosaure', '🦕', 'di-no-zor', 'or', 'd'),
  pw('parapluie', '☂️', 'pa-ra-pluie', undefined, 'p'),
  pw('koala', '🐨', 'ko-a-la', 'a', 'k'),
  pw('coccinelle', '🐞', 'cok-si-nèl', 'elle', 'k'),
  pw('télévision', '📺', 'té-lé-vi-zion', 'on', 't', true),
  pw('hippopotame', '🦛', 'i-po-po-tame', 'ame'),
  pw('ordinateur', '💻', 'or-di-na-teur', 'eur'),
];

/** Mots pour taper les syllabes : MS (1 à 3 syllabes). */
/**
 * Words to clap: not those ending in a silent e after a consonant (« bouche », « girafe »). Their count
 * depends on the region and on how carefully they are said: one syllable in standard French, two when
 * the e is said (« bou-che », as in the South and often at school). Eduscol advises to avoid them.
 */
export const CLAP_WORDS = PIC_WORDS.filter((w) => !w.noClap && w.syl.length <= 4 && !/[^aeiouyéèêë]es?$/.test(w.word));
/** Mots qui riment avec au moins un autre mot. */
export const RHYME_WORDS = PIC_WORDS.filter((w) => w.rime && PIC_WORDS.some((o) => o !== w && o.rime === w.rime));
/** Mots dont le premier son est partagé par au moins un autre mot. */
export const ONSET_WORDS = PIC_WORDS.filter((w) => w.onset && PIC_WORDS.some((o) => o !== w && o.onset === w.onset));

// ---------------------------------------------------------------- les sons des mots (phonèmes, GS)
// Plus petits que la syllabe : on entend le dernier son, on cherche un son dans un mot, on assemble
// des sons dits un à un, on compte les sons. Les sons qui se prolongent (« fff », « sss », « lll »)
// sont les plus faciles à entendre seuls : on les choisit d'abord (Eduscol, GS).

/** a picture word's oral syllables in IPA (« ca-nar », not the d of « canard ») */
export const picIpa = (w: PicWord): string[] => w.syl.map((s, i) => ipa(s, [], i === w.syl.length - 1, i === w.syl.length - 1));

/** the sounds of a picture word, one IPA phoneme each (« chat » → ʃ, a) */
export function picPhonemes(w: PicWord): string[] {
  const out: string[] = [];
  for (const ch of w.pho ?? picIpa(w).join('')) {
    // a combining mark (the tilde of « ɑ̃ ») or a length mark belongs to the sound before it
    if (/[\u0300-\u036f\u02d0]/.test(ch) && out.length) out[out.length - 1] += ch;
    else out.push(ch);
  }
  return out;
}

/** consonants that can be held (« fff… »): said alone, they do not need a vowel after them */
export const HELD = ['f', 'v', 's', 'z', 'ʃ', 'ʒ', 'l', 'ʁ', 'm', 'n'];
const IPA_VOWELS = ['a', 'i', 'o', 'u', 'y', 'e', 'ɛ', 'ø', 'œ', 'ə', 'ɑ̃', 'ɔ̃', 'ɛ̃'];
export const isVowelSound = (p: string): boolean => IPA_VOWELS.includes(p);

/** a sound said alone, in IPA for the recorded voice: held (« ʃː »), or with a light e (« pə ») */
export function phonemeIpa(p: string): string {
  // m and n held sounded like a moan (« Le son : /nː/ ! » heard as a groan): « me », « ne »
  if (HELD.includes(p) && p !== 'm' && p !== 'n') return `${p}ː`;
  return isVowelSound(p) ? p : `${p}ə`;
}

/** a sound said alone, spelled for the device voice (and the key of its recorded clip) */
export const PHONEME_TEXT: Record<string, string> = {
  a: 'a', i: 'i', o: 'o', u: 'ou', y: 'u', e: 'é', ɛ: 'è', ø: 'eu', œ: 'eu', ə: 'euh', 'ɑ̃': 'an', 'ɔ̃': 'on', 'ɛ̃': 'in',
  f: 'fe', v: 've', s: 'se', z: 'ze', ʃ: 'che', ʒ: 'je', l: 'le', ʁ: 're', m: 'me', n: 'ne',
  p: 'pe', t: 'te', k: 'que', b: 'be', d: 'de', g: 'gue', j: 'ye', w: 'ou', ɥ: 'u', ɲ: 'gne',
};
export const phonemeText = (p: string): string => PHONEME_TEXT[p] ?? p;

/** the sounds of a word said one by one, for the voice: « Écoute : che… a. » */
export const soundsLine = (w: PicWord): string => `Écoute : ${picPhonemes(w).map(phonemeText).join('… ')}.`;

/** the last sound of a picture word (IPA) */
export const finalSound = (w: PicWord): string => picPhonemes(w).slice(-1)[0];
/** Le dernier son : des mots qui finissent par une consonne (on l'entend bien, et ce n'est pas la rime). */
export const FINAL_WORDS = PIC_WORDS.filter((w) => !w.noClap && w.syl.length <= 3 && HELD.includes(finalSound(w)) && picPhonemes(w).length > 2 && w.word !== 'ours');

/** short words made only of sounds that can be held, and vowels: to put sounds together, or count them */
const easy = (w: PicWord, max: number) => {
  const ph = picPhonemes(w);
  return w.syl.length <= 2 && ph.length >= 2 && ph.length <= max && ph.every((p) => isVowelSound(p) || HELD.includes(p)) && !ph.includes('ə');
};
/** Assembler des sons : la voix dit « fff… é », l'enfant touche la fée. */
export const BLEND_WORDS = PIC_WORDS.filter((w) => easy(w, 4));
/** Compter les sons d'un mot d'une syllabe (2 ou 3 sons) : un coup de tambour par son. */
/** Compter les sons (GS) : des mots d'une syllabe faits de voyelles et de consonnes qu'on peut tenir
 *  (Eduscol : pas d'occlusives à isoler en maternelle ; « bouche », « sac » sont pour plus tard). */
export const SEGMENT_WORDS = PIC_WORDS.filter((w) => w.syl.length === 1 && easy(w, 3));

/** « Tu entends le son… dans ce mot ? » : oui ou non. */
export interface SoundCheck {
  w: PicWord;
  /** the sound asked (IPA) */
  p: string;
  /** the word has this sound */
  yes: boolean;
}
/** sounds too close to tell apart at this age (voiced and voiceless, m and n): never asked one for the other */
const PAIRS: Record<string, string> = { f: 'v', v: 'f', s: 'z', z: 's', ʃ: 'ʒ', ʒ: 'ʃ', m: 'n', n: 'm' };
export const SOUND_CHECKS: SoundCheck[] = PIC_WORDS.filter((w) => !w.noClap && easy(w, 5)).flatMap((w, k) => {
  const ph = picPhonemes(w);
  const held = ph.filter((p) => HELD.includes(p));
  // yes: a held sound of the word, the last one (the first one alone would only be the first sound)
  const yes = held[held.length - 1];
  const absent = HELD.filter((p) => !ph.includes(p) && !ph.includes(PAIRS[p] ?? ''));
  const no = absent[k % absent.length];
  return [...(yes ? [{ w, p: yes, yes: true }] : []), ...(no ? [{ w, p: no, yes: false }] : [])];
});

// ---------------------------------------------------------------- encodage
// « Écrire » avec des lettres : on entend, on compose. Les graphèmes à plusieurs lettres sont une
// seule tuile (ch, ou, on…), comme on les apprend.
export const GRAPHEMES = ['eau', 'ch', 'ou', 'on', 'an', 'in', 'oi', 'eu', 'au', 'ai', 'gn', 'ph'];

/**
 * Découpe « chapeau » en ch-a-p-eau, syllabe par syllabe (`parts`) : « do-mi-no » donne d-o-m-i-n-o,
 * pas un « in » à cheval sur deux syllabes. Une voyelle suivie de n ou m n'est un son nasal que si
 * aucune voyelle ne suit (« a-mi », « ca-na-pé »).
 */
export function graphemes(text: string, parts: string[] = [text]): string[] {
  const out: string[] = [];
  for (const part of parts) {
    let i = 0;
    while (i < part.length) {
      const g = GRAPHEMES.find((x) => part.startsWith(x, i) && !(/[nm]$/.test(x) && /[aeiouyéèêàâîôûh]/.test(part[i + x.length] ?? '')));
      out.push(g ?? part[i]);
      i += g ? g.length : 1;
    }
  }
  return out;
}

/** Mots simples, sans lettre muette, pour les premiers mots écrits. */
export const SPELL_WORDS: Item[] = [
  'mo-to', 'la-ma', 'vé-lo', 'so-fa', 'ju-do', 'pa-pa', 'do-do', 'bé-bé', 'ra-di-o', 'do-mi-no',
  'tu-tu', 'lo-to', 'su-mo', 'vi-dé-o', 'pu-ma', 'a-mi', 'jo-li',
].map((w) => word(w));

/** Mots à écrire avec des sons à plusieurs lettres (une tuile par son : ch, ou, eau…), sans lettre muette. */
export const SPELL_WORDS_2: Item[] = ['ca-deau', 'ba-teau', 'cha-peau', 'cha-meau', 'co-chon', 'ca-fé', 'dau-phin', 'ca-mion', 'mou-ton', 'la-pin', 'bon-bon', 'cou-teau'].map((w) => word(w));

// ---------------------------------------------------------------- phrases et devinettes
export interface Sentence {
  text: string;
  /** vrai ou faux dans la vraie vie */
  truth: boolean;
}

const yes = (text: string): Sentence => ({ text, truth: true });
const no = (text: string): Sentence => ({ text, truth: false });

export const SENTENCES: Sentence[] = [
  yes('Le chat fait miaou.'),
  yes('La banane est jaune.'),
  yes('La tomate est rouge.'),
  yes('Le poisson nage dans la mer.'),
  yes('La lune brille la nuit.'),
  yes('Un vélo a deux roues.'),
  yes('Le roi a une couronne.'),
  yes('On dort dans le lit.'),
  yes('Le lapin mange une carotte.'),
  yes('La neige est froide.'),
  yes('Le canard fait coin coin.'),
  yes('La souris est petite.'),
  yes('Le soleil est chaud.'),
  no('La vache vole dans le ciel.'),
  no('Le feu est froid.'),
  no('Une moto a des plumes.'),
  no('Le poisson marche sur la route.'),
  no('La banane est bleue.'),
  no('Le chat fait coin coin.'),
  no('La lune est carrée.'),
  no('Le lapin a six pattes.'),
  no('Le bébé conduit le camion.'),
  no('La pomme chante.'),
  no('La neige est chaude.'),
];

export interface Riddle {
  text: string;
  pic: string;
  /** deux images fausses, choisies pour ne pas prêter à confusion */
  wrong: [string, string];
}

export const RIDDLES: Riddle[] = [
  { text: 'Il est jaune et il brille dans le ciel.', pic: '☀️', wrong: ['🌳', '🐟'] },
  { text: 'Il a de grandes oreilles et il mange des carottes.', pic: '🐰', wrong: ['🐟', '🚗'] },
  { text: 'Il vit dans la mer et il fait des bulles.', pic: '🐟', wrong: ['🐮', '🚲'] },
  { text: 'On le met sur la tête.', pic: '🎩', wrong: ['🧦', '🍌'] },
  { text: 'Elle a deux roues et on pédale.', pic: '🚲', wrong: ['🚂', '🍎'] },
  { text: 'Il vole et il fait cui-cui.', pic: '🐦', wrong: ['🐱', '🚗'] },
  { text: 'On le mange pour son anniversaire.', pic: '🎂', wrong: ['🧦', '🚀'] },
  { text: 'Il a une trompe et de grandes oreilles.', pic: '🐘', wrong: ['🐟', '🐔'] },
  { text: 'On le prend pour écrire et dessiner.', pic: '✏️', wrong: ['🍎', '🧦'] },
  { text: 'Il roule sur les rails et il fait tchou-tchou.', pic: '🚂', wrong: ['🚲', '🐮'] },
  { text: 'On dort dedans.', pic: '🛏️', wrong: ['🍌', '🚀'] },
  { text: 'Elle fait meuh et elle donne du lait.', pic: '🐮', wrong: ['🐦', '🐟'] },
  { text: 'Elle part très haut dans le ciel, vers la lune.', pic: '🚀', wrong: ['🐢', '🛏️'] },
  { text: 'Il est très chaud et il fait des flammes.', pic: '🔥', wrong: ['🧊', '🐟'] },
  { text: 'On la met aux pieds avant les chaussures.', pic: '🧦', wrong: ['🎩', '🍞'] },
];

// ---------------------------------------------------------------- niveaux
interface LevelBase {
  name: string;
  /** consigne courte, dite au début */
  intro: string;
  /** chapitre de la carte */
  chapter: number;
  /** ce que l'enfant sait faire quand il réussit ce niveau, dit sur l'écran de récompense */
  learned?: string;
}

/**
 * A new grapheme shown before a question (explicit teaching): the letters big, their sound held,
 * a key word with its picture, and the sound put together with a vowel (« fff… a… fa ! »).
 */
export interface Present {
  /** the letters (« ch ») */
  g: string;
  /** its sound, in IPA */
  ipa: string;
  /** its sound spelled for the device voice (« che ») */
  speak: string;
  /** a key word with this sound, and its picture */
  word: string;
  pic: string;
  /** a vowel put after it (« a » → « fa »), for a consonant */
  vowel?: string;
  /** the item asked right after the presentation (the syllable « fa », or the letters themselves) */
  target: string;
}
const present = (g: string, ipa: string, speak: string, word: string, pic: string, vowel?: string): Present => ({ g, ipa, speak, word, pic, vowel, target: vowel ? g + vowel : g });

export type ItemKind = 'sound' | 'word' | 'build' | 'read' | 'spell' | 'decode';
export type PicKind = 'clap' | 'rhyme' | 'initial' | 'final' | 'blend' | 'segment';

export type ReadingLevel = (
  | (LevelBase & {
      kind: ItemKind;
      items: Item[];
      choices: number;
      /** distracteurs qui se ressemblent */
      similar?: boolean;
      /** quelques lettres en majuscules */
      mixedCase?: boolean;
      /** the new graphemes, shown one before each of the first questions (sound levels) */
      present?: Present[];
    })
  | (LevelBase & { kind: PicKind; words: PicWord[]; choices: number })
  | (LevelBase & { kind: 'presence'; checks: SoundCheck[] })
  | (LevelBase & { kind: 'sentence'; sentences: Sentence[] })
  | (LevelBase & { kind: 'riddle'; riddles: Riddle[] })
) & {
  /** ce que ce niveau apprend à lire (codes de `decode()`), pour vérifier les mots des niveaux suivants */
  teaches?: string[];
};

export type LevelKind = ReadingLevel['kind'];

/** Chapitres de la carte « Lire ». */
export const READING_CHAPTERS = ['La prairie des syllabes', 'Le jardin des petits sons', 'La forêt des lettres', 'La mine des mots', 'La montagne des sons', 'La rivière des lettres', 'Le pont des sons accrochés', 'Le château des phrases'];

// L'ordre suit les recommandations du Conseil scientifique de l'Éducation nationale (CSEN, note 14,
// 2025) et des méthodes syllabiques de CP : d'abord entendre (syllabes, rimes, puis les sons, en GS),
// puis les correspondances les plus fréquentes et les plus régulières : les voyelles (é et ou tôt), on
// et an, les consonnes qui se prolongent (f, ch, v, j, s, l, r, m, n) avant celles qui claquent (p, t,
// b, d) ; deux ou trois lettres nouvelles par niveau au plus, b et d jamais ensemble ni côte à côte.
// Chaque lettre nouvelle est présentée (son, mot repère, assemblage), puis lue (écrit → oral).
export const READING_LEVELS: ReadingLevel[] = [
  // 1. la prairie des syllabes : conscience phonologique (MS)
  { chapter: 0, name: 'Taper les syllabes', intro: 'Écoute le mot, et tape sur le tambour une fois pour chaque syllabe.', words: CLAP_WORDS, choices: 0, kind: 'clap', learned: 'Tu sais compter les syllabes !' },
  { chapter: 0, name: 'Les rimes', intro: 'Écoute bien la fin des mots.', words: RHYME_WORDS, choices: 3, kind: 'rhyme', learned: 'Tu sais trouver les rimes !' },
  // 2. le jardin des petits sons : les sons des mots (GS)
  { chapter: 1, name: 'Le premier son', intro: 'Écoute bien le début des mots.', words: ONSET_WORDS, choices: 3, kind: 'initial', learned: 'Tu sais entendre le premier son !' },
  { chapter: 1, name: 'Le dernier son', intro: 'Écoute bien le dernier son des mots.', words: FINAL_WORDS, choices: 3, kind: 'final', learned: 'Tu sais entendre le dernier son !' },
  { chapter: 1, name: 'Chercher un son', intro: 'Écoute le mot. Est-ce que tu entends le son ? Oui, ou non ?', checks: SOUND_CHECKS, kind: 'presence', learned: 'Tu sais chercher un son dans les mots !' },
  { chapter: 1, name: 'Assembler les sons', intro: 'Pixel dit les sons un par un. Assemble-les pour trouver le mot !', words: BLEND_WORDS, choices: 3, kind: 'blend', learned: 'Tu sais assembler les sons !' },
  { chapter: 1, name: 'Compter les sons', intro: 'Écoute le mot, et pose un jeton pour chaque son que tu entends.', words: SEGMENT_WORDS, choices: 0, kind: 'segment', learned: 'Tu sais compter les sons !' },
  // 3. la forêt des lettres : les lettres et leur son (GS, CP)
  {
    chapter: 2, name: 'a, i, o', intro: 'Les lettres ont un son. Écoute, et touche le bon bloc.', items: FIRST_VOWELS, choices: 3, kind: 'sound', teaches: ['a', 'i', 'o'],
    present: [present('a', 'a', 'a', 'ananas', '🍍'), present('i', 'i', 'i', 'lit', '🛏️'), present('o', 'o', 'o', 'moto', '🏍️')],
    learned: 'Tu sais lire : a, i, et o !',
  },
  {
    chapter: 2, name: 'u, é, ou', intro: 'De nouveaux sons ! Écoute, et touche le bon bloc.', items: MORE_VOWELS, choices: 3, kind: 'sound', teaches: ['u', 'é', 'ou'],
    present: [present('u', 'y', 'u', 'tortue', '🐢'), present('é', 'e', 'é', 'école', '🏫'), present('ou', 'u', 'ou', 'loup', '🐺')],
    learned: 'Tu sais lire : u, é, et ou !',
  },
  {
    chapter: 2, name: 'f, ch, v', intro: 'Des lettres qui chantent longtemps ! Écoute bien la syllabe.', items: syllables(['f', 'ch', 'v'], SYL_VOWELS_OU), choices: 4, similar: true, kind: 'sound', teaches: ['f', 'ch', 'v'],
    present: [present('f', 'f', 'fe', 'fusée', '🚀', 'u'), present('ch', 'ʃ', 'che', 'chat', '🐱', 'a'), present('v', 'v', 've', 'vélo', '🚲', 'é')],
    learned: 'Tu sais lire : f, ch, et v !',
  },
  { chapter: 2, name: 'Lire des syllabes', intro: 'Lis la syllabe. Pixel dit trois choses : touche celle qui est écrite !', items: DECODE_SYLLABLES, choices: 3, similar: true, kind: 'decode', learned: 'Tu sais lire des syllabes !' },
  {
    chapter: 2, name: 'j, s, l', intro: 'De nouvelles lettres ! Écoute bien la syllabe.', items: syllables(['j', 's', 'l'], SYL_VOWELS_OU), choices: 4, similar: true, kind: 'sound', teaches: ['j', 's', 'l'],
    present: [present('j', 'ʒ', 'je', 'judo', '🥋', 'u'), present('s', 's', 'se', 'sapin', '🎄', 'a'), present('l', 'l', 'le', 'lune', '🌙', 'u')],
    learned: 'Tu sais lire : j, s, et l !',
  },
  {
    chapter: 2, name: 'r, m, n', intro: 'Encore des lettres qui chantent ! Écoute bien la syllabe.', items: syllables(['r', 'm', 'n'], SYL_VOWELS_OU), choices: 4, similar: true, kind: 'sound', teaches: ['r', 'm', 'n'],
    present: [present('r', 'ʁ', 're', 'robot', '🤖', 'o'), present('m', 'm', 'me', 'mouton', '🐑', 'ou'), present('n', 'n', 'ne', 'nez', '👃', 'é')],
    learned: 'Tu sais lire : r, m, et n !',
  },
  {
    chapter: 2, name: 'on, an', intro: 'Parfois, deux lettres font un seul son.', items: ON_AN, choices: 4, kind: 'sound', teaches: ['on', 'an'],
    present: [present('on', 'ɔ̃', 'on', 'mouton', '🐑'), present('an', 'ɑ̃', 'an', 'panda', '🐼')],
    learned: 'Tu sais lire : on, et an !',
  },
  { chapter: 2, name: 'Lire des petits mots', intro: 'Lis ce qui est écrit. Pixel dit trois choses : touche celle qui est écrite !', items: DECODE_WORDS, choices: 3, similar: true, kind: 'decode', learned: 'Tu sais lire des petits mots !' },
  // 4. la mine des mots : encodage et premiers mots (CP)
  { chapter: 3, name: 'Écrire des syllabes', intro: 'Écoute la syllabe, et écris-la avec les lettres.', items: syllables(['m', 'l', 'r', 's', 'f', 'v', 'ch', 'n']), choices: 0, kind: 'spell', learned: 'Tu sais écrire des syllabes !' },
  { chapter: 3, name: 'Écouter des mots', intro: 'Écoute le mot, et trouve-le.', items: SIMPLE_WORDS, choices: 4, similar: true, kind: 'word', learned: 'Tu sais reconnaître des mots !' },
  { chapter: 3, name: 'Construire des mots', intro: 'Mets les syllabes dans le bon ordre pour construire le mot.', items: SIMPLE_WORDS.filter((w) => w.parts!.length <= 4), choices: 0, kind: 'build', learned: 'Tu sais construire des mots !' },
  { chapter: 3, name: 'Lire sans aide', intro: "Maintenant, c'est toi qui lis ! Lis le mot, et touche la bonne image.", items: SIMPLE_PICTURE_WORDS, choices: 3, kind: 'read', learned: 'Tu sais lire des mots sans aide !' },
  // 5. la montagne des sons : les lettres qui claquent, et d'autres voyelles (CP)
  {
    chapter: 4, name: 'p, t', intro: 'Des lettres qui claquent ! Écoute bien la syllabe.', items: syllables(['p', 't'], SYL_VOWELS_OU), choices: 4, similar: true, kind: 'sound', teaches: ['p', 't'],
    present: [present('p', 'p', 'pe', 'pomme', '🍎', 'o'), present('t', 't', 'te', 'tomate', '🍅', 'o')],
    learned: 'Tu sais lire : p, et t !',
  },
  {
    chapter: 4, name: 'e, eu, in', intro: 'De nouveaux sons ! Écoute, et touche le bon bloc.', items: E_EU_IN, choices: 4, kind: 'sound', teaches: ['e', 'eu', 'in'],
    present: [present('e', 'ə', 'euh', 'cheval', '🐴'), present('eu', 'ø', 'eux', 'feu', '🔥'), present('in', 'ɛ̃', 'hein', 'lapin', '🐰')],
    learned: 'Tu sais lire : e, eu, et in !',
  },
  {
    chapter: 4, name: 'b, oi', intro: 'Une nouvelle lettre, et deux lettres qui font un son !', items: B_OI, choices: 4, similar: true, kind: 'sound', teaches: ['b', 'oi'],
    present: [present('b', 'b', 'be', 'bateau', '⛵', 'a'), present('oi', 'wa', 'oua', 'roi', '🤴')],
    learned: 'Tu sais lire : b, et oi !',
  },
  { chapter: 4, name: 'Lire des mots', intro: 'Lis le mot. Pixel dit trois mots : touche celui qui est écrit !', items: DECODE_WORDS_2, choices: 3, similar: true, kind: 'decode', learned: 'Tu sais lire des mots avec p, t, et b !' },
  {
    chapter: 4, name: 'd, z', intro: 'Deux nouvelles lettres ! Écoute bien la syllabe.', items: D_Z, choices: 4, similar: true, kind: 'sound', teaches: ['d', 'z'],
    present: [present('d', 'd', 'de', 'dé', '🎲', 'é'), present('z', 'z', 'ze', 'zéro', '0️⃣', 'é')],
    learned: 'Tu sais lire : d, et z !',
  },
  { chapter: 4, name: 'Écrire des mots', intro: 'Écoute le mot, et écris-le avec les lettres.', items: SPELL_WORDS, choices: 0, kind: 'spell', learned: 'Tu sais écrire des mots !' },
  { chapter: 4, name: 'Les lettres muettes', intro: 'Les lettres en gris ne se disent pas. Lis le mot, et touche la bonne image.', items: MUTE_WORDS, choices: 3, kind: 'read', teaches: ['muette'], learned: 'Tu sais lire les mots avec des lettres muettes !' },
  { chapter: 4, name: 'Écouter des mots avec ou, on, an', intro: 'Écoute le mot, et trouve-le.', items: SOUND_WORDS, choices: 4, similar: true, kind: 'word', learned: 'Tu sais reconnaître des mots avec ou, on, et an !' },
  { chapter: 4, name: 'Lire des mots avec ou, on, an', intro: 'Lis le mot en entier, et touche la bonne image.', items: SOUND_WORDS, choices: 4, similar: true, kind: 'read', learned: 'Tu sais lire des mots avec ou, on, et an !' },
  { chapter: 4, name: 'Syllabes jumelles', intro: 'Attention, elles se ressemblent !', items: syllables(['b', 'd', 'p', 'm', 'n', 't']), choices: 5, similar: true, kind: 'sound', learned: 'Tu ne confonds plus : b, d, et p !' },
  // 6. la rivière des lettres : lettres qui changent de son, autres écritures d'un son (CP)
  {
    chapter: 5, name: 'Le son k', intro: 'Le c, le k et le q font le même son. Écoute bien !', items: SOUND_K, choices: 4, similar: true, kind: 'sound', teaches: ['c', 'k', 'qu'],
    present: [present('c', 'k', 'que', 'cadeau', '🎁', 'a'), present('k', 'k', 'que', 'koala', '🐨', 'o'), present('qu', 'k', 'que', 'quille', '🎳', 'i')],
    learned: 'Tu sais lire : c, k, et q !',
  },
  {
    chapter: 5, name: 'Le son g', intro: 'Le g, et le g avec un u. Écoute bien !', items: SOUND_G, choices: 4, similar: true, kind: 'sound', teaches: ['g', 'gu'],
    present: [present('g', 'g', 'gue', 'gâteau', '🎂', 'a'), present('gu', 'g', 'gue', 'guitare', '🎸', 'i')],
    learned: 'Tu sais lire : g, et gu !',
  },
  { chapter: 5, name: 'Le c et le g qui changent', intro: 'Devant le e et le i, le c et le g changent de son !', items: SOFT_CG, choices: 4, similar: true, kind: 'sound', teaches: ['c doux', 'g doux', 's entre voyelles'], learned: 'Tu sais quand le c et le g changent de son !' },
  {
    chapter: 5, name: 'è, ai, ei', intro: 'Un même son peut s’écrire de plusieurs façons.', items: SOUND_E, choices: 3, kind: 'sound', teaches: ['è', 'ai', 'ei'],
    present: [present('è', 'ɛ', 'è', 'zèbre', '🦓'), present('ai', 'ɛ', 'è', 'lait', '🥛'), present('ei', 'ɛ', 'è', 'baleine', '🐋')],
    learned: 'Tu sais lire : è, ai, et ei !',
  },
  {
    chapter: 5, name: 'au, eau, en', intro: 'Encore des sons qui s’écrivent de plusieurs façons !', items: SOUND_O_EN, choices: 3, kind: 'sound', teaches: ['au', 'eau', 'en'],
    present: [present('au', 'o', 'o', 'jaune', '🟡'), present('eau', 'o', 'o', 'bateau', '⛵'), present('en', 'ɑ̃', 'an', 'dent', '🦷')],
    learned: 'Tu sais lire : au, eau, et en !',
  },
  {
    chapter: 5, name: 'ain, ein, oin', intro: 'Des sons écrits avec trois lettres !', items: SOUND_IN, choices: 3, kind: 'sound', teaches: ['ain', 'ein', 'oin'],
    present: [present('ain', 'ɛ̃', 'hein', 'pain', '🍞'), present('ein', 'ɛ̃', 'hein', 'peinture', '🎨'), present('oin', 'wɛ̃', 'ouin', 'poing', '✊')],
    learned: 'Tu sais lire : ain, ein, et oin !',
  },
  {
    chapter: 5, name: 'am, em, om, im', intro: 'Devant le b et le p, le n devient un m !', items: SOUND_M, choices: 3, kind: 'sound', teaches: ['am', 'em', 'om', 'im'],
    present: [present('am', 'ɑ̃', 'an', 'jambe', '🦵'), present('om', 'ɔ̃', 'on', 'pompier', '🧑‍🚒'), present('im', 'ɛ̃', 'hein', 'imprimante', '🖨️')],
    learned: 'Tu sais lire : am, em, om, et im !',
  },
  {
    chapter: 5, name: 'gn, ill, ph', intro: 'Encore des sons écrits avec plusieurs lettres !', items: RARE_SOUNDS, choices: 4, kind: 'sound', teaches: ['gn', 'ill', 'ph', 'double'],
    present: [present('gn', 'ɲ', 'gne', 'montagne', '🏔️'), present('ill', 'j', 'ille', 'fille', '👧'), present('ph', 'f', 'fe', 'dauphin', '🐬')],
    learned: 'Tu sais lire : gn, ill, et ph !',
  },
  { chapter: 5, name: 'Écouter des mots difficiles', intro: 'Écoute le mot, et trouve-le.', items: COMPLEX_WORDS, choices: 4, similar: true, kind: 'word', learned: 'Tu sais reconnaître des mots difficiles !' },
  { chapter: 5, name: 'Lire des mots difficiles', intro: 'Lis le mot en entier, et touche la bonne image.', items: COMPLEX_WORDS, choices: 4, similar: true, kind: 'read', learned: 'Tu sais lire des mots difficiles !' },
  { chapter: 5, name: 'Écrire des mots difficiles', intro: 'Écoute le mot, et écris-le avec les lettres.', items: SPELL_WORDS_2, choices: 0, kind: 'spell', learned: 'Tu sais écrire des mots difficiles !' },
  // 7. le pont des sons accrochés : consonne + r ou l (CP)
  { chapter: 6, name: 'Les sons accrochés', intro: 'Deux consonnes peuvent s’accrocher : écoute bien !', items: CLUSTER_SYLLABLES, choices: 4, similar: true, kind: 'sound', teaches: ['consonnes accrochées'], learned: 'Tu sais lire les sons accrochés !' },
  { chapter: 6, name: 'Construire des mots accrochés', intro: 'Mets les syllabes dans le bon ordre pour construire le mot.', items: CLUSTER_WORDS.filter((w) => w.parts!.length > 1), choices: 0, kind: 'build', learned: 'Tu sais construire des mots accrochés !' },
  { chapter: 6, name: 'Lire des mots accrochés', intro: 'Lis le mot en entier, et touche la bonne image.', items: CLUSTER_WORDS, choices: 4, similar: true, kind: 'read', learned: 'Tu sais lire des mots accrochés !' },
  // 8. le château des phrases : comprendre ce qu'on lit (CP)
  { chapter: 7, name: 'Les petits mots', intro: 'Des petits mots qu’on lit partout. Écoute, et trouve-le !', items: TOOL_WORDS, choices: 4, kind: 'word', learned: 'Tu sais lire les petits mots !' },
  { chapter: 7, name: 'Vrai ou faux ?', intro: 'Le château des phrases ! Ici, c’est toi qui lis.', sentences: SENTENCES, kind: 'sentence', learned: 'Tu sais lire des phrases !' },
  { chapter: 7, name: 'Devinettes', intro: 'Des devinettes ! C’est toi qui lis.', riddles: RIDDLES, kind: 'riddle', learned: 'Tu sais lire des devinettes !' },
];

/**
 * Version 6 of the save: where each level of the old order (31 levels) is now. Index = old level
 * number (1–31), value = new level number (index 0 = 0). A child keeps roughly their place: the
 * levels they had passed stay open, their stars go to the level that teaches the same thing.
 */
export const V6_READING_MAP: number[] = [0, 1, 2, 3, 8, 9, 10, 12, 15, 16, 17, 18, 19, 25, 26, 27, 27, 27, 28, 30, 32, 33, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46];

// ---------------------------------------------------------------- what Pixel says in the new games
// (shared with scripts/voice/lines.ts, which lists them for the recorded voice)

/** a grapheme presented: « Voici le son : fe, comme : fusée ! » */
export const presentLine = (p: Present): string => `Voici le son : ${p.speak}, comme : ${p.word} !`;
/** the grapheme put together with a vowel: « fe… a… fa ! » (`said`: how the voice says the syllable) */
export const blendLine = (p: Present, said: string): string => `${p.speak}… ${VOWEL_SPEAK[p.vowel!] ?? p.vowel}… ${said} !`;
/** the 2nd clue for a syllable without a key word: its consonant presented in the level, then its
 * vowel (« fe… i… fi ! »); null when it is not a consonant + vowel of that level */
export function blendClue(present: Present[] | undefined, it: Item): string | null {
  const p = present?.find((x) => !VOWEL_SPEAK[x.g] && it.text.startsWith(x.g) && VOWEL_SPEAK[it.text.slice(x.g.length)]);
  return p ? blendLine({ ...p, vowel: it.text.slice(p.g.length) }, it.speak) : null;
}
/** the three answers of a written → oral question, said in turn: « Un : fa. » */
export const OPTION_NAMES = ['Un', 'Deux', 'Trois'];
export const optionLine = (i: number, it: Item): string => `${OPTION_NAMES[i]} : ${it.speak}.`;
/** the last sound: « Le son : le ! Quelle image finit par ce son ? » */
/** « Le son : lll ! Quelle image finit par ce son ? »: the sound alone in a sentence that ends with « ! », as in
 *  finalFound (at the end of a question the voice let a held consonant fade, l and r most) */
export const finalSoundLine = (p: string): string => `Le son : ${phonemeText(p)} !`;
export const FINAL_ASK = 'Quelle image finit par ce son ?';
export const finalQuestion = (p: string): string => `${finalSoundLine(p)} ${FINAL_ASK}`;
export const finalFound = (p: string): string => `Ça finit par le son : ${phonemeText(p)} !`;
/** « Tu entends le son : che ? » */
export const presenceQuestion = (p: string): string => `Tu entends le son : ${phonemeText(p)} ?`;
/** how many sounds: « Trois sons ! » */
export const soundCount = (n: number): string => `${['', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq'][n]} son${n > 1 ? 's' : ''} !`;

/** Where a child of each class could start in Lire (GS: the sounds of words; CP: the letters). */
export const READING_GRADE_START = { MS: 1, GS: 3, CP: 8 } as const;

/** Syllabes « pièges » pour le niveau Construire des mots. */
export const DECOY_SYLLABLES = syllables(['m', 'l', 'r', 's', 'p', 't', 'n', 'v', 'b', 'd']).map((i) => i.text);

/** Lettres qui se confondent, pour les pièges de l'encodage. */
export const LOOKALIKE: Record<string, string> = { b: 'dp', d: 'bq', p: 'bq', q: 'pd', m: 'n', n: 'mu', u: 'n', a: 'o', o: 'a', i: 'l', l: 'i', t: 'f', f: 't', é: 'e', e: 'é', s: 'z', v: 'f', r: 'l' };
