// Every sentence SchoolCraft can say, for the recorded voice (scripts/voice/generate.mjs).
//   node --experimental-strip-types scripts/voice/lines.ts   →  scripts/voice/lines.json
//
// Fixed sentences are read from the code (string literals given to `say()`); sentences built from
// content are listed here, template by template, like the games build them. A sentence missing
// from this list is simply spoken by the device's voice; in dev, `window.__missing` lists them.
import { fileURLToPath } from 'node:url';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COUNT_LEVELS, GIVE_THINGS, NUMBER_WORDS as W, ORDINALS, SHAPES, STORY_THINGS, THINGS, numberWord } from '../../src/content/counting.ts';
import { GAME_INTROS, HEROES, STORIES } from '../../src/content/heroes.ts';
import { NEWS } from '../../src/content/news.ts';
import {
  DECOY_SYLLABLES,
  PIC_WORDS,
  READING_LEVELS,
  blendClue,
  blendLine,
  finalFound,
  finalSoundLine,
  FINAL_ASK,
  finalSound,
  foundLine,
  ipa,
  listenLine,
  optionLine,
  phonemeIpa,
  picIpa,
  picPhonemes,
  presenceQuestion,
  presentLine,
  soundCount,
  soundIpa,
  soundsLine,
  spokenParts,
  spokenSyllables,
  wordLine,
  type Item,
  type PicWord,
  type Present,
} from '../../src/content/reading.ts';
import { CURSIVE_WORDS, LETTER_SPEECH, letterSound, wordDone, wordIntro, WRITING_LEVELS } from '../../src/content/writing.ts';
import { BLOCK_NAMES, CHEST_NAMES } from '../../src/pixel.ts';
import { buildInvite, homeInvite, noneLine, PICK_WORLD, pieceLine, SLOTS, SPECIAL_SLOTS, specialsLine, THEMES, towerAsk, towerDone, towerHas, wonLine } from '../../src/content/themes.ts';
import { pieces, sentences, voiceKey } from '../../src/voiceKey.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)); // a Windows path too (pathname gives /D:/…)
const lines = new Map<string, { text: string; tag?: string; say?: string; marks?: number[]; units?: string[]; head?: string }>();
/** add every sentence of a text */
function add(text: string, tag?: string): void {
  for (const s of sentences(text)) {
    const key = voiceKey(s);
    if (!key || !/[a-zà-ÿœ]/i.test(key)) continue;
    if (!lines.has(key)) lines.set(key, { text: s, tag });
  }
}
/** a sentence played piece by piece (« mouton… bateau… »): record each piece */
function addPieces(text: string): void {
  for (const s of sentences(text)) for (const p of pieces(s)) add(p);
}
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- fixed sentences from the code
const files = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? (f === 'content' ? [] : files(p)) : f.endsWith('.ts') ? [p] : [];
  });
// a praise list, or both lists of `praise: cond ? [...] : [...]` (the second one was missed)
const PRAISE_LIST = /(?:PRAISE|COUNTED|praise)\s*[:=]([^\n]*)/g;
const STRING = /(['"])((?:\\.|(?!\1).)*)\1/g;
/** a complete utterance, not a piece of a template (« le plus grand ») */
const complete = (s: string) => /^[A-ZÀ-ÖØ-Þ]/.test(s) && /[.!?:]$/.test(s);
function templates(code: string): void {
  for (const t of code.matchAll(/`([^`]*)`/g)) for (const s of sentences(t[1].replace(/\$\{[^}]*\}/g, '\u0000'))) if (!/[\u0000${}`]/.test(s) && complete(s)) add(s);
}
for (const f of files(join(ROOT, 'src'))) {
  const src = readFileSync(f, 'utf8');
  const spoken = new Set<string>();
  // say('…'), say(cond ? '…' : '…'), and variables given to say()
  for (const m of src.matchAll(/say\(([^;]{0,400})/g)) {
    const call = m[1].split(/\)\s*(?:;|\.then|,\s*bub)/)[0];
    for (const s of call.replace(/`[^`]*`/g, '').matchAll(STRING)) spoken.add(s[2]);
    const v = call.match(/^\s*([A-Za-z]\w*)\s*(?:[,)]|$)/)?.[1];
    if (v) for (const d of src.matchAll(new RegExp(`(?:const|let) ${v}\\b[^=]*=([^;]{0,700})`, 'g'))) for (const s of d[1].replace(/`[^`]*`/g, '').matchAll(STRING)) spoken.add(s[2]);
  }
  // template literals: their fixed sentences (« À moi ! » in `À moi ! Le dé dit : ${…}.`)
  for (const m of src.matchAll(/say\(([^;]{0,400})/g)) templates(m[1].split(/\)\s*(?:;|\.then|,\s*bub)/)[0]);
  // variables that are spoken, and those they interpolate (`${invite}` in the reward speech):
  // their literals and the fixed sentences of their templates
  const names = new Set(['speech', 'story', 's1', 's2', 'q']);
  for (const m of src.matchAll(/say\(([^;]{0,400})/g)) for (const v of m[1].matchAll(/\$\{\s*([A-Za-z]\w*)\s*\}/g)) names.add(v[1]);
  // declarations and assignments (`let speech: string;` then `speech = \`…\``)
  const decl = (n: string) => [...src.matchAll(new RegExp(`(?<![.\\w])${n}(?:\\s*:[^=;\\n]*)?\\s*=(?![=>])([^;]{0,700})`, 'g'))].map((m) => m[1]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const n of [...names]) for (const d of decl(n)) for (const v of d.matchAll(/\$\{\s*([A-Za-z]\w*)\s*\}/g)) if (!names.has(v[1])) names.add(v[1]), (grew = true);
  }
  for (const n of names)
    for (const d of decl(n)) {
      templates(d);
      for (const s of d.replace(/`[^`]*`/g, '').matchAll(STRING)) spoken.add(s[2]);
    }
  for (const m of src.matchAll(PRAISE_LIST)) for (const list of m[1].matchAll(/\[([^\]]*)\]/g)) for (const s of list[1].matchAll(STRING)) add(s[2].replace(/\\'/g, "'"), 'praise');
  for (const s of spoken) if (complete(s)) add(s.replace(/\\'/g, "'"));
}
// praise is said with joy
for (const s of ['Tu as réessayé, et tu as trouvé !', "Bravo, tu n'as rien lâché !", 'Oui ! En cherchant bien, tu as trouvé.', 'Bien joué, tu as continué !']) add(s, 'praise');

// « Super ! » said with joy took an English accent: in IPA, plainly
lines.set(voiceKey('Super !'), { text: 'Super !', tag: 'praise', say: '/sypɛʁ/ !' });

// ---------------------------------------------------------------- sessions
const maxLevel = Math.max(READING_LEVELS.length, WRITING_LEVELS.length, COUNT_LEVELS.length);
for (const n of range(1, maxLevel)) add(`Niveau ${n}.`);
for (const l of [...READING_LEVELS, ...WRITING_LEVELS, ...COUNT_LEVELS]) add(l.intro);
add('Petite révision !');
// V2 engine (game.ts, screens/activity.ts, screens/reward.ts): sentences held in constants
add("Écoute bien d'abord…");
add("On revoit le niveau d'avant, pour s'entraîner !");
add('Regarde les images, et écoute leurs noms !');
add('Va lire ce mot à un grand !');
// what a passed level taught (`learned` of the content, said on the reward screen)
for (const l of [...READING_LEVELS, ...WRITING_LEVELS, ...COUNT_LEVELS]) {
  const learned = (l as { learned?: unknown }).learned;
  if (typeof learned === 'string') add(learned);
}

// ---------------------------------------------------------------- reward screen
for (const n of range(2, maxLevel)) {
  add(`Et tu passes au niveau ${n} !`);
  add(`On passe au niveau ${n}.`);
}
for (const v of ['lire', 'écrire', 'compter']) add(`Maintenant, on va ${v} !`);
add('Bien joué !');
add('Tu as réussi le dernier niveau !');
add("Encore un peu d'entraînement et tu passeras au niveau suivant !");
add("Encore un peu d'entraînement et tu réussiras ce niveau !");

// ---------------------------------------------------------------- chest, build, heroes
const specials = ['brick', 'leaves', 'flower', 'crystal'] as const;
// the chest gives one special type and the next one (screens/chest.ts)
specials.forEach((a, i) => {
  add(`Des blocs spéciaux pour ta maison : ${CHEST_NAMES[a]} !`);
  add(`Des blocs spéciaux pour ta maison : ${CHEST_NAMES[a]} et ${CHEST_NAMES[specials[(i + 1) % specials.length]]} !`);
});
add("Et de l'or !");
for (const name of Object.values(BLOCK_NAMES)) {
  add(cap(name));
  add(`Tu n'as pas encore de blocs ${/^[aeiouéh]/.test(name) ? `d'${name}` : `de ${name}`}.`);
}
const NUMBERS = W.slice(0, 10);
for (const hero of HEROES) {
  add(`Tu as réveillé ${hero.name}, ${hero.title} !`);
  add(`${hero.name}, ${hero.title} !`);
  add(hero.line);
  for (const z of Object.values(hero.palette)) add(/^[aeiouyéèêh]/i.test(z.name) ? `L'${z.name}.` : `Le ${z.name}.`);
}
// the colouring instructions (a const the scan does not follow); season 2 heroes are coloured with
// additions, whose sums reuse the Compter clips (screens/heroes.ts)
add('Qui est-ce ? Colorie pour le découvrir ! Choisis une couleur, puis touche les cases avec le même chiffre.');
add('Qui est-ce ? Colorie pour le découvrir ! Chaque couleur a un calcul. Touche les cases avec la réponse !');
// ---------------------------------------------------------------- the friends' little games
// (heroGames.ts, games/heroGames.ts, screens/heroGame.ts: templates the scan does not expand)
const GAME_HEROES = Object.keys(GAME_INTROS);
for (const id of GAME_HEROES) {
  const name = HEROES.find((x) => x.id === id)!.name;
  for (const t of GAME_INTROS[id]) add(t);
  add(`${name} t'a préparé un jeu ! Touche son image pour jouer.`);
  add(`Et une clé ! ${name} t'a préparé un jeu. Va voir tes amis pour jouer !`);
  add(`Bravo ! Tu as gagné toutes les médailles ${/^[aeiouyéè]/i.test(name) ? "d'" : 'de '}${name} !`);
}
add('Bravo ! Tu as gagné une médaille ! La prochaine fois, ce sera un peu plus dur.');
add('Bravo, quelle belle partie !');
add("Encore un peu d'entraînement, et tu gagneras une médaille !");
add('Regarde celui qui brille !');
// Kaze: the letters (w left out), named as in Écrire (some in IPA)
const GAME_LETTER_IPA: Record<string, string> = { euh: 'ə', j: 'ʒi', k: 'ka', q: 'ky', z: 'zɛd' }; // written « j », the voice said « gé »
for (const [l, { name }] of Object.entries(LETTER_SPEECH)) {
  if (l === 'w') continue;
  const x = GAME_LETTER_IPA[name];
  for (const t of [`Attrape la lettre : NAME !`, `Ça, c'est la lettre : NAME.`]) {
    if (x) addSay(t.replace('NAME', name), t.replace('NAME', `/${x}/`));
    else add(t.replace('NAME', name));
  }
}
// Flammèche: the candles
for (const n of range(1, 10)) {
  add(n === 1 ? 'Allume une bougie !' : `Allume ${W[n]} bougies !`);
  add(n === 1 ? 'Il en faut une.' : `Il en faut ${W[n]}.`);
  add(n === 1 ? 'Une bougie allumée !' : `${cap(W[n])} bougies allumées !`);
}
for (const c of range(0, 10)) add(c === 0 ? "Tu n'as allumé aucune bougie." : c === 1 ? 'Tu as allumé une bougie.' : `Tu as allumé ${W[c]} bougies.`);
add('Allume autant de bougies que ce nombre !');
add('Allume les bougies qui brillent !');
add('Puis touche le bouton vert !');
// Corail: the directions, one or two at a time (never straight back)
const DIR_WORDS: Record<string, string> = { left: 'à gauche', right: 'à droite', up: 'en haut', down: 'en bas' };
const BACK: Record<string, string> = { left: 'right', right: 'left', up: 'down', down: 'up' };
for (const a of Object.keys(DIR_WORDS)) {
  add(`Va ${DIR_WORDS[a]} !`);
  for (const b of Object.keys(DIR_WORDS)) if (b !== BACK[a]) add(`Va ${DIR_WORDS[a]}, puis ${DIR_WORDS[b]} !`);
}
// the nine other games (games/heroGames2.ts); pictures, syllables, rhymes and numbers reuse Lire and Compter clips
for (const p of ['sur la table', 'sous la table', 'à côté de la table', 'devant la table', 'derrière la table']) {
  add(`Cache Brume ${p} !`);
  add(`Ça, c'est ${p}.`);
}
for (const s of [
  'Ça finit pareil !',
  'Casse une planche pour chaque syllabe !',
  'Casse les planches qui brillent !',
  'Quelle fleur vient après ?',
  'Et après ?',
  'Regarde bien !',
  'Abracadabra !',
  "Qu'est-ce qui a disparu ?",
  'Celui-là est encore là. Regarde bien !',
  "Celui-là n'était pas là. Regarde bien !",
  'Compte les coups de tonnerre !',
  'Combien de coups de tonnerre ?',
  'Une pièce est différente. Laquelle ?',
  "Elle n'a pas la même couleur !",
  "Elle n'a pas la même forme !",
  'Regarde bien les couleurs !',
  'Regarde bien les formes !',
  'Regarde les glaçons !',
  'Combien de glaçons restent ?',
  'Combien de glaçons sous la neige ?',
  'Quel nombre manque ?',
  'Décollage !',
  'On compte ensemble !',
])
  add(s);
for (const s of ["Ça, c'est la gauche.", "Ça, c'est la droite.", "Ça, c'est en haut.", "Ça, c'est en bas.", 'Trouve le chemin du trésor !', "Oh non, ce n'est pas le trésor. On recommence !", 'Suis les pointillés !']) add(s);

// Pixel's building challenges (challenge.ts, screens/build.ts)
for (const n of ['trois', 'quatre', 'cinq', 'six', 'sept']) add(`Il en faut ${n}.`);
for (const s of ['Pas tout à fait. Écoute bien le motif !', 'Regarde bien le motif en entier !']) add(s);
for (const s of ['Recopie ce motif !', 'Recopie ce motif, puis trouve la suite !', "Et après, qu'est-ce qui vient ?", 'À toi de trouver la suite !', 'Bravo, tu as réussi le défi !', "Touche l'étoile pour un nouveau défi !"]) add(s);
// the next hero wakes up with stars (screens/heroes.ts: starsLine)
add('Encore une étoile, et un ami se réveille !');
for (const n of ['deux', 'trois', 'quatre', 'cinq']) add(`Encore ${n} étoiles, et un ami se réveille !`);
add('Gagne des étoiles pour les réveiller.');
// after a zone, « Bravo ! » or the sum (a variable the scan does not follow), then what is left
add('Encore une couleur !');
for (const n of range(1, 9)) {
  add(`Touche les cases avec le chiffre : ${NUMBERS[n]} !`);
  add(`Ici, c'est le chiffre ${NUMBERS[n]}.`);
  add(`Cherche le chiffre ${NUMBERS[n]} !`);
  if (n > 1) add(`Encore ${NUMBERS[n]} couleurs.`);
}

// ---------------------------------------------------------------- Lire
// Sounds, syllables and words said alone are sent in IPA between slashes (`say`): written out, the
// voice read « no » as « numéro », « xi » as « onze », « che » as « tché », and many syllables as
// English. The app's text stays the key; `marks` are the characters where each syllable and the word
// start, so the screen lights them as they are said (games/reading.ts: sayWord(), the clap).
const LEAD = '[calmly] ';
/** one sentence, with what the voice is sent */
function addSay(text: string, say: string, marks?: number[], tag?: string, units?: { units: string[]; head: string }): void {
  // a text that starts with a slash made the voice say « slash »: a tone tag before it does not
  if (say.startsWith('/')) {
    say = `${LEAD}${say}`;
    marks = marks?.map((m) => m + LEAD.length);
  }
  const key = voiceKey(text);
  if (!lines.has(key)) lines.set(key, { text, tag, say, ...(marks ? { marks } : {}), ...(units ?? {}) });
}
/**
 * An oral vowel said alone, spelled: between slashes the voice whispered or sighed it (« Écoute : /mː/.
 * /y/. /ʁː/. », « /ʃː/. /o/. /ʃo/ ! »). Nasal vowels stay in IPA, for the nasal check of generate.mjs.
 */
// (eu stays in IPA: spelled « euh », the voice drew it out as a hesitation)
const VOWEL_ALONE: Record<string, string> = { a: 'a', i: 'i', o: 'o', ɔ: 'o', y: 'u', u: 'ou', e: 'é', ɛ: 'è' };
/**
 * « /va/. /liz/. » then the rest: the marks at each syllable, and at `word` in the rest. `spelled`: the
 * sounds of a blend or of a word said one by one (« /ʃː/. o. /ʃo/. », « Écoute : /mə/. u. /ʁː/. »).
 * Those, and syllables with a vowel alone, get [articulating], the tone the owner chose by ear
 * (variants of 2026-12-08): [happily] with « ! » between the sounds was too excited for children,
 * [calmly] said the vowel near a whisper, [clearly] cleared its throat first (5 tries in 6).
 */
function sylSay(ipas: string[], head: string, tail: string, word?: string, spelled = false): { say: string; marks: number[]; units?: { units: string[]; head: string } } {
  let say = head;
  let marks: number[] = [];
  const units: string[] = [];
  ipas.forEach((x) => {
    // a consonant alone, in a blend or a word said sound by sound: short, the phoneme itself (« /m/ »,
    // « /p/ »), not held nor with an e (« me », « pe »: the owner heard a syllable, not the sound)
    if (spelled && !/[aeiouyɛøœəɔɑ̃]/.test(x.replace(/[ːə]$/, ''))) x = x.replace(/[ːə]$/, '');
    const alone = VOWEL_ALONE[x];
    if (alone) {
      marks.push(say.length);
      say += `${alone}. `;
      units.push(alone);
      return;
    }
    marks.push(say.length + 1); // the first sound, after the slash
    say += `/${x}/. `;
    units.push(`/${x}/`);
  });
  say = (say + tail).trim();
  if (word) marks.push(say.lastIndexOf(word));
  if (spelled || (say.startsWith('/') && ipas.some((x) => VOWEL_ALONE[x]))) {
    const tone = '[articulating] ';
    say = `${tone}${say}`;
    marks = marks.map((m) => m + tone.length);
  }
  // the sounds of a blend or of a word are assembled from pieces recorded once each (generate.mjs):
  // said in one go, the voice doubled the first sound (« f… f… ou… fou »), hesitated or changed a vowel
  return { say, marks, ...(spelled && !tail ? { units: { units, head: head.trim() } } : {}) };
}
const sound = (it: Item) => `/${soundIpa(it.text)}/`;
const wordIpa = (it: Item) => `/${ipa(it.text, it.mute ?? [])}/`;
const sylIpa = (p: string) => `/${soundIpa(p)}/`;
/** a word found: its syllables heard, then « Ça fait : sapin ! »; or the word with its article */
function found(it: Item): void {
  const sp = spokenParts(it);
  if (sp) {
    const { say, marks } = sylSay(spokenSyllables(it).map((x) => x.ipa), '', `Ça fait : ${it.speak} !`, it.speak);
    addSay(foundLine(it), say, marks);
  } else add(foundLine(it));
}
/** the help « Écoute : va… lise. » */
function listen(it: Item): void {
  if (spokenParts(it)) {
    const { say, marks } = sylSay(spokenSyllables(it).map((x) => x.ipa), 'Écoute : ', '');
    addSay(listenLine(it), say, marks);
  }
  else addSay(listenLine(it), `Écoute : ${wordIpa(it)}.`);
}
/** a grapheme's sound alone: held when it can be, « ij » for ill, two sounds as they are (« wa ») */
const presentIpa = (p: Present) => (p.g === 'ill' ? 'ij' : [...p.ipa].filter((c) => !/[\u0300-\u036f]/.test(c)).length > 1 ? p.ipa : phonemeIpa(p.ipa));
function present(p: Present, it: Item): void {
  addSay(presentLine(p), `Voici le son : /${presentIpa(p)}/, comme : ${p.word} !`);
  if (p.vowel) {
    const { say, marks, units } = sylSay([presentIpa(p), soundIpa(p.vowel), soundIpa(it.text)], '', '', undefined, true);
    addSay(blendLine(p, it.speak), say, marks, undefined, units);
  }
}
for (const level of READING_LEVELS) {
  if ('items' in level) {
    for (const it of level.items) {
      const s = it.speak;
      switch (level.kind) {
        case 'sound':
          // a sound or a syllable: the voice says « le son : /…/ » (alone, it read « no » as « numéro »)
          addSay(`Touche le bloc qui fait le son : ${s} !`, `Touche le bloc qui fait le son : ${sound(it)} !`);
          addSay(`Celui-là, c'est : ${s}.`, `Celui-là, c'est le son : ${sound(it)}.`);
          addSay(`Cherche : ${s}.`, `Cherche le son : ${sound(it)}.`);
          if (it.example) addSay(`${s}, ${it.example}.`, `${sound(it)}, ${it.example}.`);
          else addSay(`${s} !`, `Le son : ${sound(it)} !`);
          {
            // the 2nd clue of a syllable: « fe… i… fi ! », said like the presentation's blend
            const p = level.present?.find((x) => blendClue([x], it));
            if (p) {
              const v = it.text.slice(p.g.length);
              const { say, marks, units } = sylSay([presentIpa(p), soundIpa(v), soundIpa(it.text)], '', '', undefined, true);
              addSay(blendClue([p], it)!, say, marks, undefined, units);
            }
          }
          break;
        case 'decode':
          // three readings said in turn (« Un : fa. »), any item at any place
          for (const i of [0, 1, 2]) addSay(optionLine(i, it), `${optionLine(i, it).split(':')[0]}: ${it.parts && it.parts.length > 1 ? wordIpa(it) : sound(it)}.`);
          addSay(`Ça, c'est : ${s}.`, `Ça, c'est : ${it.parts && it.parts.length > 1 ? wordIpa(it) : sound(it)}.`);
          if (it.parts && it.parts.length > 1) {
            found(it);
            listen(it);
          } else addSay(`${s} !`, `Le son : ${sound(it)} !`);
          break;
        case 'word':
          found(it);
          listen(it);
          addSay(`Touche le mot : ${s} !`, `Touche le mot : ${wordIpa(it)} !`);
          addSay(`Celui-là, c'est : ${s}.`, `Celui-là, c'est : ${wordIpa(it)}.`);
          addSay(`Cherche : ${s}.`, `Cherche : ${wordIpa(it)}.`);
          if (it.example) add(`${s}, ${it.example}.`);
          break;
        case 'read':
          found(it);
          listen(it);
          addSay(`Ça, c'est : ${s}.`, `Ça, c'est : ${wordIpa(it)}.`);
          break;
        case 'build':
          found(it);
          listen(it);
          add(`Construis le mot : ${s} !`);
          for (const p of it.parts!) {
            addSay(`Celui-là, c'est : ${p}.`, `Celui-là, c'est : ${sylIpa(p)}.`);
            addSay(`Cherche : ${p}.`, `Cherche : ${sylIpa(p)}.`);
          }
          break;
        case 'spell':
          if (it.parts && it.parts.length > 1) {
            found(it);
            listen(it); // the clue after a 2nd mistake
            add(`Écris le mot : ${s} !`);
            addSay(`Écoute bien : ${s}.`, `Écoute bien : ${wordIpa(it)}.`);
          } else {
            addSay(`Écris la syllabe : ${s} !`, `Écris la syllabe : ${sound(it)} !`);
            // « Écoute bien : /mo/. » made the voice say « slash » (four tries in four)
            addSay(`Écoute bien : ${s}.`, `Écoute bien le son : ${sound(it)}.`);
            addSay(`${s} !`, `Le son : ${sound(it)} !`);
          }
          break;
      }
    }
  }
  // a new grapheme presented: its sound held and a key word, then put together with a vowel
  if ('items' in level) for (const p of level.present ?? []) present(p, level.items.find((it) => it.text === p.target)!);
  if (level.kind === 'build') for (const d of DECOY_SYLLABLES) addSay(`Celui-là, c'est : ${d}.`, `Celui-là, c'est : ${sylIpa(d)}.`);
  if (level.kind === 'sentence') for (const s of level.sentences) add(s.text);
  if (level.kind === 'riddle') for (const x of level.riddles) add(x.text);
}
for (const n of ['Une syllabe !', 'Deux syllabes !', 'Trois syllabes !', 'Quatre syllabes !']) add(n);
// the imagier before a level's first game (game.ts): the pictures of a read level, each named alone
// (the phonology pictures are named below)
for (const level of READING_LEVELS) if ('items' in level && level.kind === 'read') for (const it of level.items) if (it.pic) addSay(it.speak, `${wordIpa(it)}.`);
// pictures: named one by one, compared piece by piece (« mouton… bateau… »), in IPA from their oral
// syllables (« ca-nard », not the d of « canard »); the clap says the syllables after « Écoute : »
const picSay = (w: PicWord) => `/${w.pho ?? picIpa(w).join('')}/`;
for (const w of PIC_WORDS) {
  addSay(w.word, `${picSay(w)}.`);
  addSay(`${w.word}…`, `${picSay(w)}.`);
  addSay(`Écoute : ${w.word}.`, `Écoute : ${picSay(w)}.`);
}
// the sounds of words (GS): each sound said alone and held when it can be (« /ʃː/. /a/. »)
function sounds(w: PicWord): void {
  const { say, marks, units } = sylSay(picPhonemes(w).map(phonemeIpa), 'Écoute : ', '', undefined, true);
  addSay(soundsLine(w), say, marks, undefined, units);
}
const phonemeSay = (p: string) => `/${phonemeIpa(p)}/`;
for (const level of READING_LEVELS) {
  if (level.kind === 'final')
    for (const w of level.words) {
      addSay(finalSoundLine(finalSound(w)), `Le son : ${phonemeSay(finalSound(w))} !`);
      add(FINAL_ASK);
      addSay(finalFound(finalSound(w)), finalFound(finalSound(w)).replace(/: [^:]*!$/, `: ${phonemeSay(finalSound(w))} !`));
    }
  if (level.kind === 'presence')
    for (const c of level.checks) addSay(presenceQuestion(c.p), presenceQuestion(c.p).replace(/: [^:]*\?$/, `: ${phonemeSay(c.p)} ?`));
  if (level.kind === 'blend')
    for (const w of level.words) {
      sounds(w);
      add(wordLine(w.word));
    }
  if (level.kind === 'segment')
    for (const w of level.words) {
      sounds(w);
      add(`Un jeton pour chaque son du mot : ${w.word} !`);
      add(wordLine(w.word));
      add(soundCount(picPhonemes(w).length));
    }
}
for (const level of READING_LEVELS) {
  if (level.kind !== 'clap' && level.kind !== 'rhyme' && level.kind !== 'initial') continue;
  for (const w of level.words) {
    if (level.kind === 'clap') {
      add(`Tape les syllabes du mot : ${w.word} !`);
      add(wordLine(w.word));
      if (w.syl.length > 1) {
        const { say, marks } = sylSay(picIpa(w), 'Écoute : ', '');
        addSay(`Écoute : ${w.syl.join('… ')}.`, say, marks);
      }
    } else {
      const q = level.kind === 'rhyme' ? 'Quelle image finit comme' : 'Quelle image commence comme';
      addSay(`${q} : ${w.word} ?`, `${q} : ${picSay(w)} ?`);
    }
  }
}

// ---------------------------------------------------------------- Écrire
// letter names the voice got wrong when written (« euh » hesitant, « k » English): in IPA
const LETTER_IPA: Record<string, string> = { euh: 'ə', j: 'ʒi', k: 'ka', q: 'ky', z: 'zɛd' }; // « j » written: the voice said « gé »
for (const [c, l] of Object.entries(LETTER_SPEECH)) {
  const x = LETTER_IPA[l.name];
  const named = (t: string) => (x ? addSay(t.replace('NAME', l.name), t.replace('NAME', `/${x}/`)) : add(t.replace('NAME', l.name)));
  // a vowel: its name with its word; a consonant: its name, then its sound with its word (letterIntro())
  // (say() looks each sentence up on its own: two sentences are two clips)
  if (l.sound === undefined && l.inside) {
    named('Voici la lettre : NAME.');
    add(`On l'entend dans : ${l.ex}.`);
  } else if (l.sound === undefined) named(`Voici la lettre : NAME, comme ${l.ex}.`);
  else {
    named('Voici la lettre : NAME.');
    // the sound alone, in IPA (written out, « lll » or « beu » would be spelled or read as a word)
    if (l.sound) addSay(letterSound(c), `Elle fait : /${l.ipa}/, comme ${l.ex}.`);
    else add(letterSound(c));
  }
  named(l.inside ? `NAME, on l'entend dans : ${l.ex} !` : `NAME, comme ${l.ex} !`);
  // « Trois façons d'écrire »: the clue after a 2nd mistake (« Ça, c'est la lettre : … » is Kaze's)
  if (WRITING_LEVELS.some((v) => v.kind === 'forms' && v.chars.includes(c))) named('Cherche la lettre : NAME.');
}
for (const n of range(0, 9)) add(`Voici le chiffre : ${W[n]}.`);
// words in cursive, said in IPA (a short word alone could sound English)
for (const [w, x] of Object.entries(CURSIVE_WORDS)) {
  addSay(wordIntro(w), `Voici le mot : /${x}/.`);
  addSay(wordDone(w), `Tu as écrit : /${x}/ !`);
}
// « Trois façons d'écrire » (games/forms.ts: a record the scan does not follow)
for (const f of ['en capitale', 'en script', 'en attaché']) add(`Trouve la même lettre, ${f} !`);
// what each level taught, on the reward screen
for (const l of WRITING_LEVELS) if (l.learned) add(l.learned);

// ---------------------------------------------------------------- Compter
// each template only with the numbers the games can use
const each = (a: number, b: number, f: (n: number) => string) => range(a, b).forEach((n) => add(f(n)));
addSay(W[7], '/sɛt/.'); // alone, « sept » was read « septembre »
each(1, 20, (n) => W[n]); // counting one by one, the race, 11 to 20
each(0, 9, (n) => `${W[n]} !`); // a die roll, a traced digit
each(1, 10, (n) => `Ça, c'est le nombre ${W[n]}.`);
each(1, 10, (n) => `Ça, c'est ${W[n]}.`);
each(1, 6, (n) => (n === 1 ? "Ce tas a un bloc." : `Ce tas a ${W[n]} blocs.`));
each(1, 10, (n) => `Il y a ${W[n]} bloc${n > 1 ? 's' : ''} !`);
each(3, 10, (n) => `Il y a ${W[n]} blocs.`);
each(3, 10, (n) => `Il y avait ${W[n]} blocs.`);
each(1, 9, (n) => `Il en reste ${W[n]} dehors.`);
each(1, 9, (n) => (n === 1 ? 'Un caché !' : `${cap(W[n])} cachés !`));
each(1, 19, (n) => `Tu es sur le ${W[n]}.`);
each(1, 6, (n) => (n === 1 ? "Tu avances d'une case." : `Tu avances de ${W[n]} cases.`));
each(1, 6, (n) => `Le dé dit : ${W[n]}.`);
add('Tu es sur le départ.');
add('Dix…');
for (const x of ['le plus grand', 'le plus petit']) {
  add(`Cherche ${x} !`);
  add(`Touche le nombre ${x} !`);
}
for (const x of ['le plus', 'le moins']) {
  add(`Cherche le tas qui en a ${x} !`);
  add(`Touche le tas qui a ${x} de blocs !`);
}
for (const big of range(1, 10))
  for (const small of range(1, big - 1)) {
    add(`${W[big]}, c'est plus ${small === 1 ? "qu'un" : `que ${W[small]}`} !`);
    add(`${W[small]}, c'est moins que ${W[big]} !`);
  }
for (const t of range(6, 10)) add(`Cinq… et ${W[t - 5]}… ${W[t]} !`);
for (const n of range(3, 10)) for (const k of range(1, n - 1)) add(`${W[n - k]} et ${W[k]}, ça fait ${W[n]}.`);
for (const n of range(1, 9)) add(`${W[n]} et ${W[10 - n]}, ça fait dix !`);
for (const t of range(2, 10))
  for (const a of range(1, t - 1)) {
    add(`${W[a]}… plus… ${W[t - a]}… ça fait : ${W[t]} !`);
    add(`Combien font : ${W[a]}… plus… ${W[t - a]} ?`);
  }
for (const n of range(11, 19)) add(`Dix et ${W[n - 10]} : ${W[n]} !`);
// number towers (the question is built in a closure the scan does not see)
add('Un bloc, et encore un. Ça fait combien ?');
each(1, 9, (n) => `${cap(W[n])}, et encore un : ${W[n + 1]} !`);
each(2, 9, (n) => `Une tour de ${W[n]}, et encore un bloc.`);
each(2, 9, (n) => `La tour a ${W[n]} blocs.`);
each(2, 8, (n) => `Voici une tour de ${W[n]}.`);
each(1, 7, (n) => (n === 1 ? 'Ce morceau a un bloc.' : `Ce morceau a ${W[n]} blocs.`));
each(1, 7, (n) => (n === 1 ? 'Il en faut un seul.' : `Il en faut ${W[n]}.`));
each(1, 7, (n) => (n === 1 ? 'Coupe la tour pour garder un seul bloc en bas !' : `Coupe la tour pour garder ${W[n]} blocs en bas !`));
// story problems
const one = (n: number, fem: boolean) => (n === 1 ? (fem ? 'une' : 'un') : W[n]);
for (const th of THINGS) {
  for (const a of range(1, 10)) add(`Pixel a ${a === 1 ? th.one : `${W[a]} ${th.many}`}.`);
  for (const b of range(1, 4)) {
    add(th.gone.replace('{n}', one(b, th.fem)));
    add(`Il en trouve ${one(b, th.fem)} de plus.`);
  }
  add(`Compte les ${th.many} qui restent !`);
  add(`Compte ${th.fem ? 'toutes' : 'tous'} les ${th.many} !`);
}
for (const a of range(1, 10))
  for (const b of range(1, 4)) {
    if (a + b <= 10) add(`${W[a]} plus ${W[b]}, ça fait ${W[a + b]} !`);
    if (a - b >= 1) add(`${W[a]} moins ${W[b]}, ça fait ${W[a - b]} !`);
  }

// ---------------------------------------------------------------- the child's world (content/themes.ts)
// everything said about the pieces, the place built with them and the chest, in every world
// (templates the scan cannot expand: the sentences come from the world's data)
const TOWER_WORDS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit']; // challenge.ts NUMBER_WORDS
add(PICK_WORLD);
// Pixel's introduction on home (a template since the last sentence depends on the world)
add('Coucou ! Je suis Pixel. Chaque jour, on part à l’aventure : on lit, on écrit et on compte ! Avec tes étoiles, tu réveilles tes amis.');
for (const t of Object.values(THEMES)) {
  add(t.title);
  add(t.intro);
  add(buildInvite(t));
  add(homeInvite(t));
  // a game brings 1 to 3 pieces (ui.ts gameBlocks); the block world had 0 to 12 recorded before
  for (const n of t.id === 'blocs' ? range(0, 12) : range(1, 3)) add(wonLine(t, n));
  // the chest gives one special kind and the next one (screens/chest.ts)
  SPECIAL_SLOTS.forEach((a, i) => {
    add(specialsLine(t, [a]));
    add(specialsLine(t, [a, SPECIAL_SLOTS[(i + 1) % SPECIAL_SLOTS.length]]));
  });
  add(t.gold);
  for (const sl of SLOTS) {
    const ipaName = t.pieces[sl].ipa;
    if (ipaName) addSay(pieceLine(t, sl), `/${ipaName}/.`);
    else add(pieceLine(t, sl));
    add(noneLine(t, sl));
  }
  add(`${t.howTo} ${t.takeBack}`);
  add(t.empty);
  add(t.tidy);
  // Pixel's building challenges (challenge.ts, screens/build.ts)
  for (const n of [3, 4, 5, 6, 7]) {
    add(towerAsk(t, n, TOWER_WORDS));
    add(towerDone(t, n, TOWER_WORDS));
  }
  for (const n of [1, 2, 3, 4, 5, 6, 7]) add(towerHas(t, n, TOWER_WORDS));
}
// ---------------------------------------------------------------- Compter V2 (games/counting2.ts)
// what the child can do once a level is passed (reward screen)
for (const l of COUNT_LEVELS) if (l.learned) add(l.learned);
// numbers up to a hundred: alone (counting together), and found (« quarante-deux ! »); « Ça, c'est… »
// and the comparisons are played piece by piece with these clips
each(21, 100, (n) => numberWord(n));
each(10, 100, (n) => `${numberWord(n)} !`);
each(11, 20, (n) => `Ça, c'est le nombre ${W[n]}.`);
for (const p of ["Ça, c'est…", "C'est plus grand que…", "C'est plus petit que…"]) add(p);
add("Regarde d'abord les dizaines.");
for (const t of range(2, 9)) add(`${cap(W[t])} dizaines…`);
add('et une unité…');
for (const u of range(2, 9)) add(`et ${W[u]} unités…`);
add('Compte les tours de dix, puis les blocs seuls.');
add('Touche la case où tu arrives.');
// Donne-moi
const oneOf = (n: number, fem: boolean) => (n === 1 ? (fem ? 'une' : 'un') : W[n]);
for (const th of THINGS.filter((t) => GIVE_THINGS.includes(t.pic))) {
  for (const n of range(1, 7)) add(`Donne-moi : ${n === 1 ? th.one : `${W[n]} ${th.many}`}.`);
  add(`Touche les ${th.many} pour les mettre dans le panier !`);
}
for (const c of range(1, 9)) for (const fem of [false, true]) add(`Il y en a ${oneOf(c, fem)} dans le panier.`);
add('Mets-les dans le panier, puis touche le bouton vert !');
add('Il en faut une.');
add('Il en faut un seul.');
each(2, 10, (n) => `Il en faut ${W[n]}.`);
// the written digits
each(1, 10, (n) => `Trouve le nombre : ${W[n]} !`);
// premier, deuxième… (the rank alone in IPA: written « premier » could be read as English)
const ORD_IPA = ['', 'pʁəmje', 'døzjɛm', 'tʁwazjɛm', 'katʁijɛm', 'sɛ̃kjɛm', 'sizjɛm'];
for (const i of range(1, ORDINALS.length - 1)) {
  add(`Touche le ${ORDINALS[i]} !`);
  add(`Celui-là, c'est le ${ORDINALS[i]}.`);
  addSay(`${cap(ORDINALS[i])}…`, `/${ORD_IPA[i]}/…`);
  addSay(`${cap(ORDINALS[i])} !`, `/${ORD_IPA[i]}/ !`);
}
// shapes
for (const s of SHAPES) {
  add(`Touche ${s.the} !`);
  add(`Ça, c'est ${s.one}.`);
  add(s.clue);
  add(`${cap(s.one)} !`);
}
for (const [id, vs] of Object.entries({ carre: ['tourné', 'petit'], rond: ['petit'], triangle: ['tourné', 'étiré'], rectangle: ['tourné', 'étiré'] } as const))
  for (const v of vs) add(`${cap(SHAPES.find((s) => s.id === id)!.one)}, même ${v === 'étiré' ? (id === 'triangle' ? 'tout plat' : 'tout fin') : v} !`);
// lengths, measuring
for (const d of ['long', 'court']) {
  add(`Touche le ruban le plus ${d} !`);
  add(`Le plus ${d} !`);
  add(`Celui-là est plus ${d}.`);
}
add('Regarde où finit chaque ruban !');
add('Combien de blocs pour mesurer le ruban ?');
add('Touche les blocs pour les compter !');
add('Compte les blocs sous le ruban !');
each(2, 8, (n) => `Le ruban mesure ${W[n]} blocs !`);
// doubles
each(1, 10, (n) => `Le double de ${W[n]} : ${W[n]}, et encore ${W[n]}.`);
each(1, 10, (n) => `${W[n]} et ${W[n]}, ça fait ${W[2 * n]}.`);
each(6, 10, (n) => `${cap(W[n])}…`);
add('Combien ça fait ?');
// Léo et Tom
for (const th of THINGS.filter((t) => STORY_THINGS.includes(t.pic))) {
  for (const n of range(3, 10)) add(`Léo et Tom ont des ${th.many} : ${W[n]} en tout.`);
  for (const n of range(1, 10)) {
    add(`Léo a ${n === 1 ? th.one : `${W[n]} ${th.many}`}.`);
    add(`Léo en a ${oneOf(n, th.fem)}.`);
    add(`Tom en a ${oneOf(n, th.fem)}.`);
  }
  for (const d of range(1, 4)) {
    add(`Tom en a ${oneOf(d, th.fem)} de plus.`);
    add(`Tom en a ${oneOf(d, th.fem)} de moins.`);
  }
}
add('Combien Tom en a-t-il ?');
add('Combien Léo en a-t-il de plus que Tom ?');
// the number line
add('Quel nombre montre la flèche ?');
for (const t of range(2, 9)) add(`Compte les traits à partir de ${numberWord(10 * t)}.`);
add('Et après ?');

// ---------------------------------------------------------------- the friends' stories (screens/heroes.ts)
// told when a friend wakes up, and from the album; the three pictures reuse the « mouton… » clips
for (const hero of HEROES) {
  const story = STORIES[hero.id];
  if (!story) continue;
  add(`Écoute l'histoire ${/^[aeiouyéèh]/i.test(hero.name) ? `d'${hero.name}` : `de ${hero.name}`} !`);
  for (const l of story.lines) add(l);
  add(story.question);
}

// ---------------------------------------------------------------- what's new (screens/news.ts)
// Pixel's line on home for each release that has one
for (const r of NEWS) if (r.kid) add(r.kid.say);

const out = [...lines].map(([key, v]) => ({ key, text: v.text, ...(v.tag ? { tag: v.tag } : {}), ...(v.say ? { say: v.say } : {}), ...(v.marks ? { marks: v.marks } : {}), ...(v.units ? { units: v.units, head: v.head } : {}) }));
writeFileSync(join(ROOT, 'scripts/voice/lines.json'), JSON.stringify(out, null, 1) + '\n');
const chars = out.reduce((a, b) => a + b.text.length, 0);
console.log(`${out.length} phrases, ${chars} caractères → scripts/voice/lines.json`);
