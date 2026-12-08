// The worlds the child can choose (« Choisis ton monde ! »). A world dresses the rewards only: the
// pieces won at the end of a game, the place built with them, the daily chest, the colours of the
// sky and the ground, and an accessory for Pixel. The exercises never change: the counting cubes,
// the reading plaques and every instruction stay the same in every world.
//
// The save keeps the same ten piece ids in every world (`grass`, `wood`, `gold`…: the block names
// of the first world). They are slots: `wood` is wood in the block world and coral in the ocean, so
// a house built in one world is the same construction, drawn differently, in another.
// Import-free and erasable TypeScript only: scripts/check-content.ts and scripts/voice/lines.ts
// run this file under Node type stripping. The drawings are in src/themeArt.ts.

export const THEME_IDS = ['blocs', 'ocean', 'espace', 'foret', 'gateau'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** the piece slots, in the order of state.ts (BLOCK_TYPES): 5 common, gold, 4 from the chest */
export const SLOTS = ['grass', 'dirt', 'wood', 'stone', 'glass', 'gold', 'brick', 'leaves', 'flower', 'crystal'] as const;
export type Slot = (typeof SLOTS)[number];
export const SPECIAL_SLOTS = ['brick', 'leaves', 'flower', 'crystal'] as const;

export interface Piece {
  /** said when the child picks it in the house, and when Pixel names a pattern (« algue ») */
  name: string;
  /** the name said alone is sent in IPA (a French word said alone can come out English); the
   *  block world's names were recorded before, without it */
  ipa?: string;
  /** after « Tu n'as pas encore » (« d'algues », « de blocs de bois ») */
  none: string;
  /** a special piece with its article, as the chest names it (« des briques »); a world without it
   *  names the piece alone (« coquillage, et étoile de mer ! », recorded before) */
  some?: string;
}

export interface Theme {
  id: ThemeId;
  /** said and shown on the world picker: « L'océan ! » */
  title: string;
  /** what is won: « bloc » / « blocs », feminine or not (always a word that starts with a consonant) */
  unit: { one: string; many: string; fem: boolean };
  /** the place built with the pieces: « Ma maison » (screen title, home tile), « ta maison » (speech) */
  place: string;
  yourPlace: string;
  pieces: Record<Slot, Piece>;
  /** the chest's speech: « Des blocs spéciaux pour ta maison » + the two kinds, then the gold */
  specials: string;
  gold: string;
  /** how to build (house screen), how to take a piece back, when nothing is left, and the « Tout ranger » question */
  howTo: string;
  takeBack: string;
  empty: string;
  tidy: string;
  /** the « Tout ranger » dialog, in writing */
  tidyNote: string;
  /** the sentence of Pixel's introduction about building (home) */
  intro: string;
}

export const THEMES: Record<ThemeId, Theme> = {
  blocs: {
    id: 'blocs',
    title: 'Le monde en blocs !',
    unit: { one: 'bloc', many: 'blocs', fem: false },
    place: 'Ma maison',
    yourPlace: 'ta maison',
    pieces: {
      grass: { name: 'herbe', none: "de blocs d'herbe" },
      dirt: { name: 'terre', none: 'de blocs de terre' },
      wood: { name: 'bois', none: 'de blocs de bois' },
      stone: { name: 'pierre', none: 'de blocs de pierre' },
      glass: { name: 'verre', none: 'de blocs de verre' },
      gold: { name: 'or', none: "de blocs d'or" },
      brick: { name: 'brique', none: 'de blocs de brique', some: 'des briques' },
      leaves: { name: 'feuilles', none: 'de blocs de feuilles', some: 'des feuilles' },
      flower: { name: 'fleurs', none: 'de blocs de fleurs', some: 'des fleurs' },
      crystal: { name: 'cristal', none: 'de blocs de cristal', some: 'du cristal' },
    },
    specials: 'Des blocs spéciaux pour ta maison',
    gold: "Et de l'or !",
    howTo: 'Choisis un bloc, puis touche le ciel pour le poser !',
    takeBack: 'Touche un bloc posé pour le reprendre.',
    empty: "Tu n'as plus de blocs. Joue à lire ou à compter pour en gagner !",
    tidy: 'Tu veux ranger tous les blocs ? Ta maison va disparaître.',
    tidyNote: 'Les blocs reviennent dans ta réserve.',
    intro: 'Avec les blocs, tu construis ta maison.',
  },
  ocean: {
    id: 'ocean',
    title: "L'océan !",
    unit: { one: 'trésor', many: 'trésors', fem: false },
    place: 'Mon récif',
    yourPlace: 'ton récif',
    pieces: {
      grass: { name: 'algue', ipa: 'alɡ', none: "d'algues" },
      dirt: { name: 'sable', ipa: 'sabl', none: 'de sable' },
      wood: { name: 'corail', ipa: 'kɔʁaj', none: 'de corail' },
      stone: { name: 'rocher', ipa: 'ʁɔʃe', none: 'de rochers' },
      glass: { name: 'bulle', ipa: 'byl', none: 'de bulles' },
      gold: { name: 'perle', ipa: 'pɛʁl', none: 'de perles' },
      brick: { name: 'coquillage', ipa: 'kɔkijaʒ', none: 'de coquillages' },
      leaves: { name: 'étoile de mer', ipa: 'etwal də mɛʁ', none: "d'étoiles de mer" },
      flower: { name: 'anémone', ipa: 'anemɔn', none: "d'anémones" },
      crystal: { name: 'cristal de mer', ipa: 'kʁistal də mɛʁ', none: 'de cristal de mer' },
    },
    specials: 'Des trésors rares pour ton récif',
    gold: 'Et des perles !',
    howTo: "Choisis un trésor, puis touche l'eau pour le poser !",
    takeBack: "Touche un trésor posé pour le reprendre.",
    empty: "Tu n'as plus de trésors. Joue à lire ou à compter pour en gagner !",
    tidy: 'Tu veux ranger tous les trésors ? Ton récif va disparaître.',
    tidyNote: 'Les trésors reviennent dans ta réserve.',
    intro: 'Avec les trésors, tu construis ton récif.',
  },
  espace: {
    id: 'espace',
    title: "L'espace !",
    unit: { one: 'module', many: 'modules', fem: false },
    place: 'Ma base',
    yourPlace: 'ta base spatiale',
    pieces: {
      grass: { name: 'roche de lune', ipa: 'ʁɔʃ də lyn', none: 'de roches de lune' },
      dirt: { name: 'métal', ipa: 'metal', none: 'de métal' },
      wood: { name: 'hublot', ipa: 'yblo', none: "d'hublots" },
      stone: { name: 'panneau solaire', ipa: 'pano sɔlɛʁ', none: 'de panneaux solaires' },
      glass: { name: 'tuyau', ipa: 'tɥijo', none: 'de tuyaux' },
      gold: { name: "pépite d'or", ipa: 'pepit dɔʁ', none: "de pépites d'or" },
      brick: { name: 'fusée', ipa: 'fyze', none: 'de fusées' },
      leaves: { name: 'planète', ipa: 'planɛt', none: 'de planètes' },
      flower: { name: 'comète', ipa: 'kɔmɛt', none: 'de comètes' },
      crystal: { name: 'cristal de lune', ipa: 'kʁistal də lyn', none: 'de cristal de lune' },
    },
    specials: 'Des modules spéciaux pour ta base spatiale',
    gold: "Et des pépites d'or !",
    howTo: "Choisis un module, puis touche l'espace pour le poser !",
    takeBack: "Touche un module posé pour le reprendre.",
    empty: "Tu n'as plus de modules. Joue à lire ou à compter pour en gagner !",
    tidy: 'Tu veux ranger tous les modules ? Ta base spatiale va disparaître.',
    tidyNote: 'Les modules reviennent dans ta réserve.',
    intro: 'Avec les modules, tu construis ta base spatiale.',
  },
  foret: {
    id: 'foret',
    title: 'La forêt enchantée !',
    unit: { one: 'trouvaille', many: 'trouvailles', fem: true },
    place: 'Ma cabane',
    yourPlace: 'ta cabane',
    pieces: {
      grass: { name: 'mousse', ipa: 'mus', none: 'de mousse' },
      dirt: { name: 'écorce', ipa: 'ekɔʁs', none: "d'écorce" },
      wood: { name: 'planche', ipa: 'plɑ̃ʃ', none: 'de planches' },
      stone: { name: 'feuillage', ipa: 'fœjaʒ', none: 'de feuillage' },
      glass: { name: 'liane', ipa: 'ljan', none: 'de lianes' },
      gold: { name: "gland d'or", ipa: 'ɡlɑ̃ dɔʁ', none: "de glands d'or" },
      brick: { name: 'champignon', ipa: 'ʃɑ̃piɲɔ̃', none: 'de champignons' },
      leaves: { name: 'nid', ipa: 'ni', none: 'de nids' },
      flower: { name: 'lanterne', ipa: 'lɑ̃tɛʁn', none: 'de lanternes' },
      crystal: { name: 'luciole', ipa: 'lysjɔl', none: 'de lucioles' },
    },
    specials: 'Des trouvailles rares pour ta cabane',
    gold: "Et des glands d'or !",
    howTo: 'Choisis une trouvaille, puis touche le ciel pour la poser !',
    takeBack: 'Touche une trouvaille posée pour la reprendre.',
    empty: "Tu n'as plus de trouvailles. Joue à lire ou à compter pour en gagner !",
    tidy: 'Tu veux ranger toutes les trouvailles ? Ta cabane va disparaître.',
    tidyNote: 'Les trouvailles reviennent dans ta réserve.',
    intro: 'Avec les trouvailles, tu construis ta cabane.',
  },
  gateau: {
    id: 'gateau',
    title: 'La pâtisserie !',
    unit: { one: 'douceur', many: 'douceurs', fem: true },
    place: 'Mon gâteau',
    yourPlace: 'ton gâteau géant',
    pieces: {
      grass: { name: 'génoise', ipa: 'ʒenwaz', none: 'de génoise' },
      dirt: { name: 'chocolat', ipa: 'ʃɔkɔla', none: 'de chocolat' },
      wood: { name: 'biscuit', ipa: 'biskɥi', none: 'de biscuits' },
      stone: { name: 'crème', ipa: 'kʁɛm', none: 'de crème' },
      glass: { name: 'gelée', ipa: 'ʒəle', none: 'de gelée' },
      gold: { name: "paillettes d'or", ipa: 'pajɛt dɔʁ', none: "de paillettes d'or" },
      brick: { name: 'fraise', ipa: 'fʁɛz', none: 'de fraises' },
      leaves: { name: 'cerise', ipa: 'səʁiz', none: 'de cerises' },
      flower: { name: 'bonbon', ipa: 'bɔ̃bɔ̃', none: 'de bonbons' },
      crystal: { name: 'meringue', ipa: 'məʁɛ̃ɡ', none: 'de meringues' },
    },
    specials: 'Des douceurs spéciales pour ton gâteau géant',
    gold: "Et des paillettes d'or !",
    howTo: 'Choisis une douceur, puis touche une case vide pour la poser !',
    takeBack: 'Touche une douceur posée pour la reprendre.',
    empty: "Tu n'as plus de douceurs. Joue à lire ou à compter pour en gagner !",
    tidy: 'Tu veux ranger toutes les douceurs ? Ton gâteau géant va disparaître.',
    tidyNote: 'Les douceurs reviennent dans ta réserve.',
    intro: 'Avec les douceurs, tu construis ton gâteau géant.',
  },
};

// ---------------------------------------------------------------- sentences built from a world
// (the app and scripts/voice/lines.ts both use them, so every one has its clip)

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** « un bloc », « une douceur », « trois blocs » */
const some = (t: Theme, n: number, words: readonly string[]) => (n === 1 ? `${t.unit.fem ? 'une' : 'un'} ${t.unit.one}` : `${words[n]} ${t.unit.many}`);

/** reward screen: « Tu as gagné trois blocs ! » (digits: the existing clips say « 3 ») */
export function wonLine(t: Theme, n: number): string {
  return `Tu as gagné ${n} ${n > 1 ? t.unit.many : t.unit.one} !`;
}
/** Pixel's challenge: « Construis une tour de trois blocs ! » */
export function towerAsk(t: Theme, n: number, words: readonly string[]): string {
  return `Construis une tour de ${words[n]} ${t.unit.many} !`;
}
/** the challenge's praise: « Une tour de trois blocs ! » (after « Bravo ! ») */
export function towerDone(t: Theme, n: number, words: readonly string[]): string {
  return `Une tour de ${words[n]} ${t.unit.many} !`;
}
/** the challenge's caption, in writing */
export function towerCaption(t: Theme, n: number): string {
  return `Une tour de ${n} ${t.unit.many}`;
}
/** « Ta tour a un bloc. », « Ta tour a six blocs. » */
export function towerHas(t: Theme, n: number, words: readonly string[]): string {
  return `Ta tour a ${some(t, n, words)}.`;
}
/** the chest: « Des blocs spéciaux pour ta maison : des briques et des feuilles ! »,
 *  « Des trésors rares pour ton récif : coquillage, et étoile de mer ! » */
export function specialsLine(t: Theme, kinds: readonly Slot[]): string {
  if (kinds.every((k) => t.pieces[k].some)) return `${t.specials} : ${kinds.map((k) => t.pieces[k].some).join(' et ')} !`;
  return `${t.specials} : ${kinds.map((k) => t.pieces[k].name).join(', et ')} !`;
}
/** a piece named alone (picked in the house, or a pattern named piece by piece) */
export function pieceLine(t: Theme, s: Slot): string {
  return cap(t.pieces[s].name);
}
/** a piece the child has none of yet */
export function noneLine(t: Theme, s: Slot): string {
  return `Tu n'as pas encore ${t.pieces[s].none}.`;
}
/** after a game, when no friend or adventure step comes next */
export function buildInvite(t: Theme): string {
  return `Tu peux construire ${t.yourPlace} !`;
}
/** home, when the adventure is done */
export function homeInvite(t: Theme): string {
  return `Tu peux colorier tes amis, ou construire ${t.yourPlace} !`;
}

/** the world picker */
export const PICK_WORLD = 'Choisis ton monde ! Touche une image pour écouter.';
export const PICK_DONE = "C'est parti !";
