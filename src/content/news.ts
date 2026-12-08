// What's new, release by release, newest first. Each release has lines for the parents (« Quoi de
// neuf » in their area) and, only when the child sees something new, one line for Pixel to say on
// home (a card with a picture and « Super ! »). The newest id is the app version the parents see.
// Each release: add an entry at the top, then record the kid line's voice (scripts/voice/lines.ts).
// `npm run check` checks the ids, the dates and the lines.

/** what the kid card draws: Pixel, the child's last friend woken up (the first friend if none), the chest */
export type NewsPicture = 'pixel' | 'friend' | 'chest';

export interface KidNews {
  /** Pixel's line (spoken, and written under the picture) */
  say: string;
  /** drawn left to right; the Christmas hats come by themselves while the decoration is on */
  picture: NewsPicture[];
  /** `christmas`: only while the Christmas decoration is shown (never announce snow without it) */
  when?: 'christmas';
}

export interface Release {
  /** version, e.g. '2.0' (unique) */
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** short plain lines for the parents */
  parents: string[];
  kid?: KidNews;
}

export const NEWS_PICTURES: NewsPicture[] = ['pixel', 'friend', 'chest'];

export const NEWS: Release[] = [
  {
    id: '2.0',
    date: '2026-12-08',
    parents: [
      'Lire : les sons arrivent dans l’ordre conseillé pour le CP, avec de nouveaux jeux sur les sons des mots, puis des syllabes, des mots et de petites phrases à lire. Avant un jeu, Pixel nomme ses images.',
      'Écrire : Pixel dit le son de chaque lettre, un jeu montre la même lettre en capitale, en script et en attaché, et l’enfant trace des mots attachés.',
      'Compter : jusqu’à 100, avec les formes, les longueurs, les doubles et de petits problèmes racontés.',
      'Les douze premiers amis racontent chacun une petite histoire en se réveillant, suivie d’une question.',
      'Quand l’enfant bloque sur un niveau, Pixel lui fait revoir celui d’avant, et vous êtes prévenus ici. Une réponse donnée trop vite fait réécouter la question.',
      'Pour vous : la minute de lecture, un petit bilan, des adaptations (tracé plus large, lettres espacées, parties courtes) et une limite de temps par jour.',
      'Noël : neige, guirlande et bonnets jusqu’au 6 janvier. Le réglage « Décor de Noël », dans cet espace, l’allume ou l’éteint.',
    ],
    kid: { say: 'Regarde ! Il neige, et tes amis ont un bonnet, comme moi !', picture: ['pixel', 'friend'], when: 'christmas' },
  },
];

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** '2026-12-08' → '8 décembre 2026' */
export function frenchDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${d === 1 ? '1er' : d} ${MONTHS[m - 1]} ${y}`;
}
