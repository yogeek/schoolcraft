// The French sounds of a text, to compare a sentence with what speech-to-text heard: « lo » and
// « l'eau », « J » and « ji » sound the same. ipa() of content/reading.ts reads the words of the game;
// the small words of sentences are given here. Its mistakes mostly cancel out, since the sentence and
// the transcript go through the same function. IPA between slashes (the text sent to the voice) is
// taken as it is.
import { ipa } from '../../src/content/reading.ts';

const SMALL = {
  le: 'lə', la: 'la', les: 'le', l: 'l', un: 'ɛ̃', une: 'yn', des: 'de', de: 'də', du: 'dy', d: 'd', et: 'e', est: 'ɛ', es: 'ɛ',
  c: 's', ce: 'sə', ces: 'se', ça: 'sa', qu: 'k', que: 'kə', qui: 'ki', quoi: 'kwa', j: 'ʒ', je: 'ʒə', tu: 'ty', il: 'il', ils: 'il',
  elle: 'ɛl', on: 'ɔ̃', nous: 'nu', vous: 'vu', moi: 'mwa', toi: 'twa', à: 'a', a: 'a', au: 'o', aux: 'o', en: 'ɑ̃', dans: 'dɑ̃',
  sur: 'syʁ', pas: 'pa', plus: 'ply', oui: 'wi', non: 'nɔ̃', ou: 'u', où: 'u', mon: 'mɔ̃', ma: 'ma', mes: 'me', ton: 'tɔ̃',
  ta: 'ta', tes: 'te', son: 'sɔ̃', sa: 'sa', ses: 'se', n: 'n', ne: 'nə', s: 's', se: 'sə', m: 'm', me: 'mə', t: 't', te: 'tə',
  fait: 'fɛ', y: 'i', eux: 'ø', bien: 'bjɛ̃', chien: 'ʃjɛ̃', deux: 'dø', six: 'sis', dix: 'dis', cinq: 'sɛ̃k', huit: 'ɥit',
  vingt: 'vɛ̃', cent: 'sɑ̃', sept: 'sɛt', neuf: 'nœf', trois: 'tʁwa', quatre: 'katʁ', avec: 'avɛk', pour: 'puʁ', comme: 'kɔm',
};
// a capital letter alone in a transcript is the letter's name (« Le son J »)
const LETTERS = { b: 'be', c: 'se', d: 'de', f: 'ɛf', g: 'ʒe', h: 'aʃ', j: 'ʒi', k: 'ka', m: 'ɛm', n: 'ɛn', p: 'pe', q: 'ky', r: 'ɛʁ', t: 'te', v: 've', w: 'dubləve', x: 'iks', y: 'igʁɛk', z: 'zɛd' };
const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
function numberWord(n) {
  if (n < 20) return UNITS[n];
  if (n === 100) return 'cent';
  if (n >= 80) return n === 80 ? 'quatre-vingts' : `quatre-vingt-${UNITS[n - 80]}`;
  const t = n < 70 ? Math.floor(n / 10) : 6;
  const u = n - t * 10;
  return u === 0 ? TENS[t] : u === 1 || u === 11 ? `${TENS[t]} et ${UNITS[u]}` : `${TENS[t]}-${UNITS[u]}`;
}
function wordSounds(w) {
  const low = w.toLowerCase();
  if (w.length === 1 && w !== low && LETTERS[low]) return LETTERS[low];
  if (SMALL[low] != null) return SMALL[low];
  if (/ier$/.test(low)) return ipa(`${low.slice(0, -2)}é`); // premier, pompier: « é », not « èr »
  try {
    return ipa(low);
  } catch {
    return low;
  }
}
const WORD = /[a-zàâäçéèêëîïôöûùüœæ]+/gi;

/** The sounds of a text, one phoneme per entry: close vowels merged (é/è, o/ɔ, eu/e), lengths dropped. */
export function sounds(text) {
  const s = text
    .replace(/\[[a-z ]+\]/gi, ' ')
    .split(/\/([^/]*)\//)
    .map((part, i) =>
      i % 2
        ? part
        : (part.replace(/\b(\d+)\b/g, (d) => (Number(d) <= 100 ? numberWord(Number(d)) : d)).match(WORD) ?? []).map(wordSounds).join(''),
    )
    .join('')
    .normalize('NFC')
    .replace(/ː/g, '')
    .replace(/ɡ/g, 'g')
    .replace(/ɛ(?!̃)/g, 'e')
    .replace(/ɔ(?!̃)/g, 'o')
    .replace(/[øœ](?!̃)/g, 'ə')
    .replace(/[^a-zɑɛɔœəøʁʃʒɲŋɥjwỹ]/g, '');
  return s.match(/.̃?/gu) ?? [];
}

/** 1 when the two lists of sounds are the same, 0 when nothing matches (edit distance). */
export function similarity(a, b) {
  if (!a.length && !b.length) return 1;
  if (!a.length || !b.length) return 0;
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return 1 - d[b.length] / Math.max(a.length, b.length);
}
