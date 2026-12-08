// What the parents can check by themselves, away from the game's own stars: the reading-fluency
// minute (words read correctly in one minute, from the words of the levels already passed) and a
// short check-in per activity (five items from the levels passed, marked by the parent).
// Nothing here is shown or said to the child: the results are for the parents only.
//
// The content may change between versions (levels inserted, fields added), so the levels are read
// defensively, through the few fields used here.
import { COUNT_LEVELS } from './content/counting';
import { READING_LEVELS } from './content/reading';
import { WRITING_LEVELS } from './content/writing';
import { save, state, today, type ActivityId } from './state';

// ---------------------------------------------------------------- levels passed
/** A level is passed when it has 2 stars or more (≥ 80 % first try), or when a later one is open. */
export function passed(a: ActivityId, n: number): boolean {
  return (state.stars[a][n - 1] ?? 0) >= 2 || n < state.levels[a].unlocked;
}

/** The level numbers passed, in order. */
export function passedLevels(a: ActivityId, count: number): number[] {
  return Array.from({ length: count }, (_, i) => i + 1).filter((n) => passed(a, n));
}

// ---------------------------------------------------------------- fluency minute
/** a word as shown: its letters, the silent ones in grey */
export interface ShownWord {
  text: string;
  mute: number[];
}

interface LevelLike {
  kind?: unknown;
  items?: unknown;
}
interface ItemLike {
  text?: unknown;
  parts?: unknown;
  mute?: unknown;
}

/** The written words (not lone sounds or syllables) of the given reading levels, each word once. */
export function wordsOf(levels: readonly unknown[]): ShownWord[] {
  const out = new Map<string, ShownWord>();
  for (const l of levels as LevelLike[]) {
    if (!l || !Array.isArray(l.items)) continue;
    for (const it of l.items as ItemLike[]) {
      // words carry their syllables (`parts`); lone sounds and syllables do not
      if (typeof it?.text !== 'string' || !Array.isArray(it.parts) || out.has(it.text)) continue;
      out.set(it.text, { text: it.text, mute: Array.isArray(it.mute) ? it.mute.filter((m): m is number => typeof m === 'number') : [] });
    }
  }
  return [...out.values()];
}

/** Words for the fluency minute: the words of the reading levels passed, shuffled (at most `max`). */
export function fluencyWords(max = 60, shuffle: <T>(a: T[]) => T[] = (a) => a): ShownWord[] {
  const levels = passedLevels('sounds', READING_LEVELS.length).map((n) => READING_LEVELS[n - 1]);
  return shuffle(wordsOf(levels)).slice(0, max);
}

/** Words correct per minute: the words reached, minus the errors, over the time taken. */
export function wcpm(reached: number, errors: number, seconds: number): number {
  if (seconds <= 0) return 0;
  return Math.max(0, Math.round(((reached - Math.min(errors, reached)) * 60) / seconds));
}

export interface FluencyResult {
  /** YYYY-MM-DD */
  day: string;
  /** words correct per minute */
  wcpm: number;
  /** words reached */
  read: number;
  errors: number;
  /** seconds (60, or less when every word was read) */
  secs: number;
}

type V2State = {
  fluency?: FluencyResult[];
  checkins?: CheckIn[];
  stories?: Record<string, boolean>;
  alerts?: unknown;
};
const v2 = () => state as unknown as V2State;

/** The fluency minutes done so far, oldest first. */
export function fluencyHistory(): FluencyResult[] {
  const list = v2().fluency;
  return Array.isArray(list) ? list.filter((r) => r && typeof r.wcpm === 'number' && typeof r.day === 'string') : [];
}

export function addFluency(r: Omit<FluencyResult, 'day'>, day = today()): FluencyResult {
  const result = { day, ...r };
  v2().fluency = [...fluencyHistory(), result].slice(-30);
  save();
  return result;
}

// ---------------------------------------------------------------- check-in
/** One thing to check: what the parent asks, and what is shown big (to read, to write, to count). */
export interface CheckItem {
  ask: string;
  show: string;
  /** silent letters of a word shown */
  mute?: number[];
  /** what the parents see in the result (« ch », « 3 + 2 ») */
  label: string;
}

export interface CheckIn {
  day: string;
  activity: ActivityId;
  /** each item checked, right or not yet */
  items: { label: string; ok: boolean }[];
}

/** Pick `n` different elements at random. */
function pick<T extends { label: string }>(list: T[], n: number, random: () => number): T[] {
  // two levels can draw the same item (« compter 4 »): each label once
  const a = list.filter((x, i) => list.findIndex((y) => y.label === x.label) === i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

const CASE: Record<string, string> = { cap: 'en capitale (majuscule d’imprimerie)', dig: 'le chiffre', cur: 'en écriture attachée' };

/** Five items from the levels passed (the current level when none is passed yet). */
export function checkItems(a: ActivityId, random: () => number = Math.random, n = 5): CheckItem[] {
  const levels: readonly unknown[] = a === 'sounds' ? READING_LEVELS : a === 'write' ? WRITING_LEVELS : COUNT_LEVELS;
  let nums = passedLevels(a, levels.length);
  if (!nums.length) nums = [Math.min(levels.length, Math.max(1, state.levels[a].current))];
  const from = nums.map((k) => levels[k - 1]);
  if (a === 'sounds') return pick(readingChecks(from), n, random);
  if (a === 'write') return pick(writingChecks(from), n, random);
  return pick(countingChecks(from, random), n, random);
}

/** Sounds, syllables and words to read aloud. Phonology levels (pictures only) ask for a word's syllables. */
export function readingChecks(levels: readonly unknown[]): CheckItem[] {
  const out = new Map<string, CheckItem>();
  for (const l of levels as (LevelLike & { words?: unknown })[]) {
    if (Array.isArray(l?.items))
      for (const it of l.items as ItemLike[]) {
        if (typeof it?.text !== 'string' || out.has(it.text)) continue;
        const word = Array.isArray(it.parts);
        out.set(it.text, {
          ask: word ? 'Demandez à l’enfant de lire ce mot à voix haute.' : 'Demandez : « Comment ça se lit ? » (le son, pas le nom de la lettre)',
          show: it.text,
          mute: Array.isArray(it.mute) ? (it.mute as number[]) : [],
          label: it.text,
        });
      }
    else if (Array.isArray(l?.words))
      for (const w of l.words as { word?: unknown }[]) {
        if (typeof w?.word !== 'string' || out.has(w.word)) continue;
        out.set(w.word, { ask: 'Dites ce mot, sans le montrer : l’enfant tape une fois dans les mains par syllabe.', show: w.word, label: w.word });
      }
  }
  return [...out.values()];
}

/** Letters and digits to write on paper, dictated by the parent. */
export function writingChecks(levels: readonly unknown[]): CheckItem[] {
  const out = new Map<string, CheckItem>();
  for (const l of levels as { script?: unknown; chars?: unknown }[]) {
    if (typeof l?.script !== 'string' || !Array.isArray(l.chars)) continue;
    for (const c of l.chars as string[]) {
      const key = `${l.script}:${c}`;
      if (out.has(key)) continue;
      const what = l.script === 'dig' ? `${CASE.dig} ${c}` : `la lettre ${c.toLowerCase()} ${CASE[l.script] ?? ''}`.trim();
      out.set(key, { ask: `Sur une feuille, sans regarder l’écran, demandez d’écrire ${what}. Puis comparez : la forme et le sens du tracé sont-ils justes ?`, show: c, label: c });
    }
  }
  return [...out.values()];
}

/** Small number tasks, by game type, in the range of the levels passed. */
export function countingChecks(levels: readonly unknown[], random: () => number = Math.random): CheckItem[] {
  const out: CheckItem[] = [];
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  for (const l of levels as { mode?: unknown; min?: unknown; max?: unknown }[]) {
    if (typeof l?.mode !== 'string') continue;
    const lo = typeof l.min === 'number' ? l.min : 1;
    const hi = typeof l.max === 'number' ? Math.max(lo, l.max) : 10;
    const k = int(Math.max(2, lo), Math.max(2, hi));
    switch (l.mode) {
      case 'count':
        out.push({ ask: `Posez ${k} objets (pâtes, jetons) en vrac : l’enfant les compte en les touchant. Trouve-t-il ${k} ?`, show: String(k), label: `compter ${k}` });
        break;
      case 'flash':
      case 'frame':
        out.push({ ask: `Montrez ${Math.min(k, 10)} doigts pendant une seconde : l’enfant dit combien sans compter un à un.`, show: String(Math.min(k, 10)), label: `coup d’œil ${Math.min(k, 10)}` });
        break;
      case 'compare':
      case 'digits': {
        const b = int(1, hi);
        const c = b === k ? (k > 1 ? k - 1 : k + 1) : b;
        out.push({ ask: 'Lequel est le plus grand ?', show: `${k}   ${c}`, label: `${k} ou ${c}` });
        break;
      }
      case 'race':
        out.push({ ask: `Demandez de compter à voix haute jusqu’à ${hi}, sans se tromper.`, show: String(hi), label: `compter jusqu’à ${hi}` });
        break;
      case 'hide':
      case 'break':
      case 'make10': {
        const total = l.mode === 'make10' ? 10 : Math.max(3, k);
        const seen = int(1, total - 1);
        out.push({ ask: `Montrez ${total} objets, puis cachez-en sous votre main : il en reste ${seen}. Combien sont cachés ?`, show: `${total} = ${seen} + ?`, label: `${total} = ${seen} + ${total - seen}` });
        break;
      }
      case 'add':
      case 'problem':
      case 'stick': {
        const a = int(1, Math.max(1, hi - 1));
        const b = Math.max(1, Math.min(int(1, 4), hi - a));
        out.push({ ask: 'Combien font… ? L’enfant peut s’aider de ses doigts ou d’objets.', show: `${a} + ${b}`, label: `${a} + ${b}` });
        break;
      }
      case 'tens': {
        const t = int(11, Math.max(11, hi));
        out.push({ ask: 'Demandez de lire ce nombre à voix haute.', show: String(t), label: `lire ${t}` });
        break;
      }
      default:
        out.push({ ask: 'Demandez de lire ce nombre à voix haute.', show: String(k), label: `lire ${k}` });
    }
  }
  // enough different items even when one level only is passed
  for (let guard = 0; out.length < 5 && guard < 20; guard++) {
    const hi = Math.max(5, ...(levels as { max?: number }[]).map((l) => (typeof l?.max === 'number' ? l.max : 5)));
    const k = int(1, Math.min(hi, 20));
    if (!out.some((x) => x.label === `lire ${k}`)) out.push({ ask: 'Demandez de lire ce nombre à voix haute.', show: String(k), label: `lire ${k}` });
  }
  return out;
}

/** The check-ins done so far, oldest first. */
export function checkHistory(): CheckIn[] {
  const list = v2().checkins;
  return Array.isArray(list) ? list.filter((c) => c && typeof c.day === 'string' && Array.isArray(c.items)) : [];
}

export function addCheckIn(activity: ActivityId, items: { label: string; ok: boolean }[], day = today()): CheckIn {
  const c: CheckIn = { day, activity, items };
  v2().checkins = [...checkHistory(), c].slice(-30);
  save();
  return c;
}

// ---------------------------------------------------------------- listening comprehension
/** The heroes' stories: whether the last question was answered on the first try, per hero id. */
export function storyResults(): Record<string, boolean> {
  const s = v2().stories;
  return s && typeof s === 'object' ? s : {};
}

export function recordStory(heroId: string, firstTry: boolean): void {
  v2().stories = { ...storyResults(), [heroId]: firstTry };
  save();
}

// ---------------------------------------------------------------- stuck child (written by the engine)
export interface StuckAlert {
  activity: ActivityId;
  level: number;
  day: string;
  kind: 'stuck';
}

/** The alerts the game left for the parents (a child who keeps failing the same level). */
export function alerts(): StuckAlert[] {
  const list = v2().alerts;
  return Array.isArray(list)
    ? (list as StuckAlert[]).filter((x) => x && (x.activity === 'sounds' || x.activity === 'write' || x.activity === 'count') && typeof x.level === 'number')
    : [];
}

/** The parents saw this alert. */
export function dismissAlert(a: StuckAlert): void {
  v2().alerts = alerts().filter((x) => !(x.activity === a.activity && x.level === a.level && x.day === a.day));
  save();
}

// ---------------------------------------------------------------- levels by class and period
const CP_PERIODS = ['CP, septembre–octobre', 'CP, novembre–décembre', 'CP, janvier–février', 'CP, mars–avril', 'CP, mai–juin'];

export interface PeriodRow {
  chapter: string;
  from: number;
  to: number;
  when: string;
}

/**
 * Levels by chapter, with the class (and the period of CP) they fit: derived from the chapters of the
 * content and the classes' starting levels (`GRADE_START`), so it follows the content when levels
 * are added. CP chapters are spread over the five periods of the year by their place among the CP levels.
 */
export function periodRows(levels: readonly { chapter: number }[], chapters: readonly string[], gs: number, cp: number): PeriodRow[] {
  const rows: PeriodRow[] = [];
  const total = levels.length;
  const cpCount = Math.max(1, total - cp + 1);
  const grade = (n: number) => (n < gs ? 'Moyenne section' : n < cp ? 'Grande section' : 'CP');
  chapters.forEach((name, c) => {
    const nums = levels.map((l, i) => (l.chapter === c ? i + 1 : 0)).filter(Boolean);
    if (!nums.length) return;
    const from = Math.min(...nums);
    const to = Math.max(...nums);
    let when: string;
    if (from >= cp) {
      const first = Math.min(4, Math.floor(((from - cp) / cpCount) * 5));
      const last = Math.min(4, Math.floor(((to - cp) / cpCount) * 5));
      when = first === last ? CP_PERIODS[first] : `${CP_PERIODS[first]} à ${CP_PERIODS[last].replace('CP, ', '')}`;
    } else {
      const a = grade(from);
      const b = grade(to);
      when = a === b ? a : `${a} à ${b === 'CP' ? 'début de CP' : b.toLowerCase()}`;
    }
    rows.push({ chapter: name, from, to, when });
  });
  return rows;
}
