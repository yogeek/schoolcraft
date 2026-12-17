// What Pixel says of each button a child can choose from, while it glows (src/choices.ts): the
// child may not read « Rejouer » or « Encore un peu » yet. One short sentence per button, « Ici, … »,
// recorded like every other sentence (scripts/voice/lines.ts lists them).
export const CHOICE_LINES = {
  chest: 'Ici, tu ouvres le coffre.',
  continue: "Ici, tu continues l'aventure.",
  colour: 'Ici, tu colories un ami.',
  house: 'Ici, tu construis ta maison.',
  next: 'Ici, tu joues au niveau suivant.',
  again: 'Ici, tu rejoues ce niveau.',
  stop: "Ici, tu t'arrêtes pour aujourd'hui.",
  more: 'Ici, tu joues encore un peu.',
  friendAgain: 'Ici, tu rejoues avec ton ami.',
  album: 'Ici, tu retrouves tous tes amis.',
  friendGame: 'Ici, tu joues au jeu de ton ami.',
  story: 'Ici, tu écoutes son histoire.',
  close: "Ici, tu fermes et tu reviens à l'album.",
} as const;
