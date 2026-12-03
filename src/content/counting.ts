// Contenu pédagogique du calcul : niveaux de « Compter ».
// Même règle pour la voix que pour la lecture : pas de mot à liaison juste avant un nombre
// qui commence par une voyelle (« un », « huit », « onze »…).

export const NUMBER_WORDS = [
  'zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix',
  'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf', 'vingt',
];

const TENS_WORDS = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];

/** A number from 0 to 100 in French words (France): « vingt et un », « soixante-douze », « quatre-vingts ». */
export function numberWord(n: number): string {
  if (n <= 20) return NUMBER_WORDS[n];
  if (n === 100) return 'cent';
  if (n === 80) return 'quatre-vingts';
  const t = Math.floor(n / 10);
  // 70-79 and 90-99 are « soixante » / « quatre-vingt » and 10 to 19
  const rest = t === 7 || t === 9 ? n - (t - 1) * 10 : n % 10;
  const tens = TENS_WORDS[t];
  if (rest === 0) return tens;
  if ((rest === 1 || rest === 11) && t < 8) return `${tens} et ${NUMBER_WORDS[rest]}`;
  return `${tens}-${NUMBER_WORDS[rest]}`;
}

export type CountMode =
  /** toucher chaque bloc pour le compter, puis choisir le nombre */
  | 'count'
  /** « Donne-moi : quatre pommes. » : l'enfant met des objets d'un tas dans le panier, puis ✔ */
  | 'give'
  /** Pixel dit un nombre, l'enfant touche le chiffre écrit (des points sous les chiffres, qui s'effacent) */
  | 'numeral'
  /** coup d'œil : des blocs rangés comme sur un dé se cachent */
  | 'flash'
  /** coup d'œil sur un cadre de dix (cinq et encore) */
  | 'frame'
  /** deux tas : lequel en a le plus (ou le moins) ? */
  | 'compare'
  /** deux nombres écrits : lequel est le plus grand ? (jusqu'à 99 : on regarde d'abord les dizaines) */
  | 'digits'
  /** jeu de plateau linéaire : on lance le dé, on touche la case d'arrivée */
  | 'race'
  /** des animaux en file : touche le troisième (le rang, compté depuis le drapeau) */
  | 'ordinal'
  /** la grotte : combien de blocs sont cachés ? (décomposer) */
  | 'hide'
  /** cadre de dix : combien en manque-t-il pour faire dix ? */
  | 'make10'
  /** deux tas à additionner */
  | 'add'
  /** le double : deux fois le même nombre (deux dés pareils, ou deux cadres de dix) */
  | 'double'
  /** petits problèmes racontés (ajouter, enlever) */
  | 'problem'
  /** problèmes de Léo et Tom : parties et tout, comparaison (schéma en barres) */
  | 'story'
  /** une tour de dix et des blocs seuls : 11 à 20 */
  | 'tens'
  /** une tour-nombre, et encore un bloc : combien ça fait ? (le « + 1 répété ») */
  | 'stick'
  /** couper une tour-nombre (le doigt glisse comme des ciseaux) pour garder un morceau donné (décomposer en manipulant) */
  | 'break'
  /** les formes : carré, rond, triangle, rectangle */
  | 'shape'
  /** trois rubans : le plus long, le plus court */
  | 'length'
  /** mesurer un ruban avec des blocs */
  | 'measure'
  /** des dizaines (tours de dix) et des unités : 21 à 99 */
  | 'tens100'
  /** compter de dix en dix : et après ? */
  | 'byten'
  /** la ligne des nombres jusqu'à cent : quel nombre montre la flèche ? */
  | 'line100';

export interface CountLevel {
  name: string;
  /** consigne dite au début du niveau */
  intro: string;
  mode: CountMode;
  /** plus petit et plus grand nombre en jeu (course : la dernière case ; rang : les positions ;
   *  double : le nombre doublé ; rubans : les longueurs en blocs ; formes : sans objet) */
  min: number;
  max: number;
  /** nombre de réponses proposées (0 : on répond autrement) */
  choices: number;
  /** chapitre de la carte */
  chapter: number;
  /** ce que l'enfant sait faire quand il réussit le niveau (dit sur l'écran de récompense) */
  learned?: string;
  /** des points (comme sur un dé) sous les chiffres des réponses : l'enfant ne sait pas encore lire les chiffres */
  dots?: boolean;
  /** course : plus grande face du dé */
  die?: number;
  /** problèmes : aussi des soustractions */
  sub?: boolean;
  /** formes : tournées, étirées, petites ou grandes (pas seulement la forme « modèle ») */
  twist?: boolean;
}

export const COUNT_CHAPTERS = ['Les petits nombres', "Jusqu'à dix", 'Formes et longueurs', 'Calculer', "Jusqu'à vingt", "Jusqu'à cent"];

export const COUNT_LEVELS: CountLevel[] = [
  // 1. les petits nombres (MS) : les réponses écrites portent leurs points
  { chapter: 0, name: "Compter jusqu'à 5", intro: 'Touche chaque bloc pour le compter, puis choisis le bon nombre.', mode: 'count', min: 1, max: 5, choices: 3, dots: true, learned: "Tu sais compter jusqu'à cinq !" },
  { chapter: 0, name: 'Donne-moi', intro: "Pixel a besoin d'aide ! Mets dans le panier ce qu'il demande.", mode: 'give', min: 1, max: 5, choices: 0, learned: 'Tu sais donner le bon nombre !' },
  { chapter: 0, name: 'Les chiffres', intro: "Écoute bien le nombre, et trouve comment il s'écrit !", mode: 'numeral', min: 1, max: 5, choices: 3, dots: true, learned: "Tu sais reconnaître les chiffres jusqu'à cinq !" },
  { chapter: 0, name: 'Et encore un', intro: 'On colle un bloc de plus sur la tour. Devine combien ça fait !', mode: 'stick', min: 1, max: 5, choices: 3, dots: true, learned: 'Tu sais trouver le nombre qui vient après !' },
  { chapter: 0, name: "Compter jusqu'à 6", intro: 'Encore plus de blocs ! Compte-les bien.', mode: 'count', min: 1, max: 6, choices: 3, dots: true, learned: "Tu sais compter jusqu'à six !" },
  { chapter: 0, name: 'Le plus grand tas', intro: 'Regarde bien les deux tas de blocs.', mode: 'compare', min: 1, max: 6, choices: 0, learned: 'Tu sais trouver le tas le plus grand !' },
  { chapter: 0, name: "Coup d'œil", intro: 'Regarde bien les blocs : ils vont se cacher !', mode: 'flash', min: 1, max: 6, choices: 4, dots: true, learned: "Tu sais voir les petits nombres d'un coup d'œil !" },
  // 2. jusqu'à dix (GS)
  { chapter: 1, name: "Compter jusqu'à 10", intro: "Maintenant, on compte jusqu'à dix !", mode: 'count', min: 3, max: 10, choices: 4, learned: "Tu sais compter jusqu'à dix !" },
  { chapter: 1, name: "Les chiffres jusqu'à 10", intro: 'Écoute le nombre, et trouve-le parmi les chiffres !', mode: 'numeral', min: 1, max: 10, choices: 4, learned: "Tu sais reconnaître les nombres jusqu'à dix !" },
  { chapter: 1, name: 'La course des nombres', intro: 'On fait la course ! Lance le dé, et touche la case où tu arrives.', mode: 'race', min: 1, max: 10, choices: 0, die: 3, learned: 'Tu sais avancer sur la ligne des nombres !' },
  { chapter: 1, name: 'Premier, deuxième…', intro: 'Les animaux font la queue pour passer le drapeau. Le premier est tout près du drapeau !', mode: 'ordinal', min: 1, max: 6, choices: 0, learned: 'Tu sais dire : premier, deuxième, troisième !' },
  { chapter: 1, name: "Coup d'œil jusqu'à 10", intro: 'Une rangée, c’est cinq. Regarde vite !', mode: 'frame', min: 3, max: 10, choices: 4, learned: "Tu sais voir jusqu'à dix d'un coup d'œil !" },
  { chapter: 1, name: 'La grotte', intro: 'Des blocs vont se cacher dans la grotte !', mode: 'hide', min: 3, max: 5, choices: 3, learned: 'Tu sais trouver les blocs cachés !' },
  { chapter: 1, name: 'Couper la tour', intro: 'Glisse ton doigt sur la tour, comme des ciseaux, pour la couper !', mode: 'break', min: 4, max: 6, choices: 0, learned: 'Tu sais couper un nombre en deux morceaux !' },
  { chapter: 1, name: 'Le plus grand nombre', intro: 'Maintenant, les nombres sont écrits !', mode: 'digits', min: 1, max: 10, choices: 0, learned: 'Tu sais trouver le plus grand nombre !' },
  { chapter: 1, name: "La grotte jusqu'à 10", intro: 'Encore plus de blocs dans la grotte !', mode: 'hide', min: 6, max: 10, choices: 4, learned: "Tu sais trouver ce qui manque jusqu'à dix !" },
  // 3. formes et longueurs (GS)
  { chapter: 2, name: 'Les formes', intro: 'Carré, rond, triangle, rectangle : regarde bien les formes !', mode: 'shape', min: 1, max: 4, choices: 4, learned: 'Tu connais le carré, le rond, le triangle et le rectangle !' },
  { chapter: 2, name: 'Long ou court', intro: 'Regarde bien les rubans !', mode: 'length', min: 2, max: 9, choices: 3, learned: 'Tu sais trouver le plus long et le plus court !' },
  { chapter: 2, name: 'Les formes tournées', intro: 'Les formes ont bougé : elles sont tournées, grandes ou petites !', mode: 'shape', min: 1, max: 4, choices: 4, twist: true, learned: 'Tu reconnais les formes, même tournées !' },
  { chapter: 2, name: 'Mesurer', intro: 'On mesure les rubans avec des blocs !', mode: 'measure', min: 2, max: 8, choices: 3, learned: 'Tu sais mesurer avec des blocs !' },
  // 4. calculer (GS, CP)
  { chapter: 3, name: 'Petites additions', intro: 'On met deux tas de blocs ensemble. Combien ça fait ?', mode: 'add', min: 2, max: 6, choices: 3, learned: 'Tu sais faire des petites additions !' },
  { chapter: 3, name: 'Faire dix', intro: 'Il faut dix blocs pour remplir la boîte !', mode: 'make10', min: 4, max: 9, choices: 4, learned: 'Tu sais faire dix !' },
  { chapter: 3, name: 'Les doubles', intro: "Le double, c'est deux fois le même nombre !", mode: 'double', min: 1, max: 5, choices: 3, learned: 'Tu connais les petits doubles !' },
  { chapter: 3, name: 'Grandes additions', intro: 'Des additions plus grandes, pour aller encore plus loin !', mode: 'add', min: 4, max: 10, choices: 4, learned: 'Tu sais faire des grandes additions !' },
  { chapter: 3, name: 'Petits problèmes', intro: 'Écoute bien la petite histoire.', mode: 'problem', min: 2, max: 10, choices: 4, sub: true, learned: 'Tu sais résoudre des petits problèmes !' },
  { chapter: 3, name: 'Léo et Tom', intro: "Écoute bien l'histoire de Léo et Tom. Les barres t'aident à réfléchir.", mode: 'story', min: 3, max: 10, choices: 4, learned: 'Tu sais résoudre les problèmes de Léo et Tom !' },
  // 5. jusqu'à vingt (CP)
  { chapter: 4, name: 'Dix et encore', intro: 'Les grands nombres, de onze à vingt !', mode: 'tens', min: 11, max: 20, choices: 4, learned: "Tu sais compter jusqu'à vingt !" },
  { chapter: 4, name: 'Les grands doubles', intro: "Des doubles plus grands, jusqu'à vingt !", mode: 'double', min: 6, max: 10, choices: 4, learned: "Tu connais les doubles jusqu'à vingt !" },
  { chapter: 4, name: 'La grande course', intro: "La course jusqu'à vingt ! Lance le dé, et touche la case où tu arrives.", mode: 'race', min: 1, max: 20, choices: 0, die: 6, learned: "Tu sais avancer jusqu'à vingt !" },
  // 6. jusqu'à cent (CP)
  { chapter: 5, name: 'Dizaines et unités', intro: 'Les tours de dix, ce sont des dizaines. Les blocs seuls, ce sont des unités.', mode: 'tens100', min: 21, max: 99, choices: 4, learned: 'Tu sais compter avec les dizaines !' },
  { chapter: 5, name: 'De dix en dix', intro: 'On compte de dix en dix : dix, vingt, trente…', mode: 'byten', min: 20, max: 100, choices: 3, learned: 'Tu sais compter par dizaines : dix, vingt, trente !' },
  { chapter: 5, name: 'La ligne des nombres', intro: 'Regarde la ligne des nombres : à chaque trait, on ajoute un.', mode: 'line100', min: 21, max: 99, choices: 3, learned: "Tu sais lire la ligne des nombres jusqu'à cent !" },
  { chapter: 5, name: 'Les grands nombres', intro: "Pour comparer, regarde d'abord les dizaines !", mode: 'digits', min: 10, max: 99, choices: 0, learned: "Tu sais comparer les nombres jusqu'à cent !" },
];

/**
 * Level numbers of version 5 of the save (18 levels) → numbers since version 6 (33 levels):
 * index = old number, value = new number (index 0 = 0). New levels are inserted (Donne-moi, the
 * digits, the row of animals, shapes and lengths, doubles, Léo et Tom, up to a hundred); none is removed.
 */
export const V6_COUNT_MAP: number[] = [0, 1, 4, 5, 6, 7, 8, 10, 12, 13, 14, 15, 16, 21, 22, 24, 25, 27, 29];

/** Dés : position des points sur une grille 3 × 3 (7 à 9 comme sur un domino). */
export const DICE: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
  7: [0, 2, 3, 4, 5, 6, 8],
  8: [0, 1, 2, 3, 5, 6, 7, 8],
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8],
};

/** Objets des petits problèmes (noms qui commencent par une consonne : aucune liaison). */
export interface Thing {
  pic: string;
  /** singulier, avec l'article : « une pomme » */
  one: string;
  /** pluriel sans article : « pommes » */
  many: string;
  fem: boolean;
  /** ce qui en fait partir, {n} = le nombre : « Il en mange {n}. » */
  gone: string;
}

export const THINGS: Thing[] = [
  { pic: '🍎', one: 'une pomme', many: 'pommes', fem: true, gone: 'Il en mange {n}.' },
  { pic: '🍓', one: 'une fraise', many: 'fraises', fem: true, gone: 'Il en mange {n}.' },
  { pic: '🍬', one: 'un bonbon', many: 'bonbons', fem: false, gone: 'Il en donne {n}.' },
  { pic: '🎈', one: 'un ballon', many: 'ballons', fem: false, gone: 'Il en perd {n}.' },
  { pic: '🐟', one: 'un poisson', many: 'poissons', fem: false, gone: "Il en remet {n} dans l'eau." },
  { pic: '🌸', one: 'une fleur', many: 'fleurs', fem: true, gone: 'Il en donne {n}.' },
  { pic: '🥕', one: 'une carotte', many: 'carottes', fem: true, gone: 'Il en mange {n}.' },
];

/** « Donne-moi » : les objets que Pixel demande (des THINGS, pour réutiliser leurs mots). */
export const GIVE_THINGS = ['🍎', '🍓', '🎈', '🌸', '🥕'];
/** Léo et Tom : les objets de leurs histoires (peu d'objets : moins de phrases à enregistrer). */
export const STORY_THINGS = ['🍬', '🎈', '🌸'];

/** Le rang, dit par Pixel : « le premier », « le deuxième »… (index = la position). */
export const ORDINALS = ['', 'premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième'];
/** Les animaux de la file (aucun n'est Pixel, le renard). */
export const ANIMALS = ['🐶', '🐱', '🐰', '🐻', '🐷', '🐸', '🐔', '🐮', '🐭', '🐼'];

/** Long ou court : trois rubans, leurs longueurs en blocs (bien différentes : on voit sans mesurer). */
export const LENGTH_SETS = [
  [2, 5, 8],
  [3, 5, 7],
  [4, 6, 9],
  [2, 4, 7],
  [3, 6, 9],
];

export type ShapeId ='carre' | 'rond' | 'triangle' | 'rectangle';
export interface Shape {
  id: ShapeId;
  /** « le carré » (la consigne : « Touche le carré ! ») */
  the: string;
  /** « un carré » (« Ça, c'est un rond. ») */
  one: string;
  /** l'aide après la deuxième erreur */
  clue: string;
}
export const SHAPES: Shape[] = [
  { id: 'carre', the: 'le carré', one: 'un carré', clue: 'Un carré a quatre côtés pareils, et quatre coins.' },
  { id: 'rond', the: 'le rond', one: 'un rond', clue: "Un rond est tout rond : il n'a pas de coin." },
  { id: 'triangle', the: 'le triangle', one: 'un triangle', clue: 'Un triangle a trois côtés, et trois coins.' },
  { id: 'rectangle', the: 'le rectangle', one: 'un rectangle', clue: 'Un rectangle a deux côtés longs, et deux côtés courts.' },
];

// ---------------------------------------------------------------- Léo et Tom (problèmes)
/**
 * - `part`: Léo and Tom have `a + d` things together, Léo has `a`: how many has Tom? (part-whole)
 * - `more` / `less`: Léo has `a`, Tom has `d` more / fewer: how many has Tom? (comparison)
 * - `diff`: Léo has `a`, Tom has `a - d`: how many more has Léo? (comparison, the difference)
 * `d` stays from 1 to 4: the closing sentence (« cinq plus deux, ça fait sept ! ») is recorded for those.
 */
export type StoryKind = 'part' | 'more' | 'less' | 'diff';
export const STORY_KINDS: StoryKind[] = ['part', 'more', 'less', 'diff'];

export interface Story {
  kind: StoryKind;
  /** Léo's number (`part`: Léo's part) */
  a: number;
  /** Tom's number (`part`: the whole) */
  b: number;
  /** the small number (the unknown part, the « de plus / de moins », the difference) */
  d: number;
  answer: number;
  /** the story, then the question */
  lines: [string, string, string];
  /** what the bubble shows once found: « 5 + 2 = 7 » */
  sum: string;
  /** what Pixel says once found (recorded for the problems too) */
  win: string;
}

const W = NUMBER_WORDS;
/** « un » / « une » */
const oneOf = (n: number, fem: boolean) => (n === 1 ? (fem ? 'une' : 'un') : W[n]);
const qtyOf = (n: number, t: Thing) => (n === 1 ? t.one : `${W[n]} ${t.many}`);
const between = (lo: number, hi: number, rnd: () => number) => lo + Math.floor(rnd() * (hi - lo + 1));

/** A story of `kind` whose small number is `d` (1 to 4), with totals up to `max` (≤ 10). */
export function storyProblem(kind: StoryKind, d: number, t: Thing, max = 10, rnd: () => number = Math.random): Story {
  const ask = 'Combien Tom en a-t-il ?';
  switch (kind) {
    case 'part': {
      const whole = between(d + 2, max, rnd);
      const a = whole - d;
      return { kind, a, b: whole, d, answer: d, lines: [`Léo et Tom ont des ${t.many} : ${W[whole]} en tout.`, `Léo en a ${oneOf(a, t.fem)}.`, ask], sum: `${a} + ${d} = ${whole}`, win: `${W[a]} plus ${W[d]}, ça fait ${W[whole]} !` };
    }
    case 'more': {
      const a = between(2, max - d, rnd);
      return { kind, a, b: a + d, d, answer: a + d, lines: [`Léo a ${qtyOf(a, t)}.`, `Tom en a ${oneOf(d, t.fem)} de plus.`, ask], sum: `${a} + ${d} = ${a + d}`, win: `${W[a]} plus ${W[d]}, ça fait ${W[a + d]} !` };
    }
    case 'less': {
      const a = between(d + 1, max, rnd);
      return { kind, a, b: a - d, d, answer: a - d, lines: [`Léo a ${qtyOf(a, t)}.`, `Tom en a ${oneOf(d, t.fem)} de moins.`, ask], sum: `${a} − ${d} = ${a - d}`, win: `${W[a]} moins ${W[d]}, ça fait ${W[a - d]} !` };
    }
    case 'diff': {
      const a = between(d + 1, max, rnd);
      const b = a - d;
      return { kind, a, b, d, answer: d, lines: [`Léo a ${qtyOf(a, t)}.`, `Tom en a ${oneOf(b, t.fem)}.`, 'Combien Léo en a-t-il de plus que Tom ?'], sum: `${b} + ${d} = ${a}`, win: `${W[b]} plus ${W[d]}, ça fait ${W[a]} !` };
    }
  }
}

/**
 * Four number answers for a number from 21 to 99: the number, its digits swapped (« 34 » / « 43 »,
 * the classic confusion), ten more or less, one more or less; all different, inside [lo, hi].
 */
export function twoDigitChoices(n: number, count: number, lo: number, hi: number, rnd: () => number = Math.random): number[] {
  const out = [n];
  const swap = (n % 10) * 10 + Math.floor(n / 10);
  // the swapped digits first, then the neighbours in a random order (no answer always in the middle)
  const others = [n + 10, n - 10, n + 1, n - 1, n + 2, n - 2]
    .map((k) => ({ k, r: rnd() }))
    .sort((x, y) => x.r - y.r)
    .map((x) => x.k);
  for (const k of [swap, ...others]) {
    if (out.length >= count) break;
    if (k >= lo && k <= hi && !out.includes(k)) out.push(k);
  }
  for (let guard = 0; out.length < count && guard < 200; guard++) {
    const k = between(lo, hi, rnd);
    if (!out.includes(k)) out.push(k);
  }
  return out;
}
