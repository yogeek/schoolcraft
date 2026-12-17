// Game state, saved on the device only (localStorage). No account, no server.
import { V6_COUNT_MAP } from './content/counting';
import { V6_READING_MAP } from './content/reading';
import { V6_WRITE_MAP } from './content/writing';

/** Blocks won by answering. The special ones only come from chests (the daily adventure). */
export const COMMON_BLOCKS = ['grass', 'dirt', 'wood', 'stone', 'glass'] as const;
export const SPECIAL_BLOCKS = ['brick', 'leaves', 'flower', 'crystal'] as const;
export const BLOCK_TYPES = [...COMMON_BLOCKS, 'gold', ...SPECIAL_BLOCKS] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];
export type SpecialBlock = (typeof SPECIAL_BLOCKS)[number];

/** Build mode: buildable cells. The ground under them is a decoration (it cannot be picked up). */
export const WORLD_COLS = 8;
export const WORLD_ROWS = 7;

/**
 * Leitner box per item: 1 = à revoir souvent, 3 = maîtrisé (« acquis » in the parents' area).
 * Box 3 needs first-try successes on two different days: a success on the day the item reached box 2
 * does not count toward box 3. A two-answer question (true/false, compare) counts half a success.
 */
export interface ItemStat {
  box: 1 | 2 | 3;
  ok: number;
  ko: number;
  /** day (YYYY-MM-DD) the item last moved up a box */
  day?: string;
  /** part of a success already earned toward the next box (0 < part < 1; two-answer questions give 0.5) */
  part?: number;
}

export const ACTIVITIES = ['sounds', 'write', 'count'] as const;
export type ActivityId = (typeof ACTIVITIES)[number];

export type Grade = 'MS' | 'GS' | 'CP';

export interface LevelState {
  /** level played last (picked on the map, or the next one after a pass) */
  current: number;
  /** highest level reached */
  unlocked: number;
  /** the level the child is working on: home's « Niveau N » and the daily adventure open it. Passing
   *  it moves it on; replaying an older level from the map does not move it back. */
  frontier: number;
}

/** A note for the parents' area (worker D2 shows them). `stuck`: three failed games in a row on that level. */
export interface ParentAlert {
  activity: ActivityId;
  level: number;
  /** YYYY-MM-DD */
  day: string;
  kind: 'stuck';
}
/** failed games in a row on one level before the child is offered the level before (and the parents told) */
export const STUCK_GAMES = 3;
export const MAX_ALERTS = 20;

/** One day of play, for the parents' summary. */
export interface DayLog {
  ms: number;
  /** questions answered right */
  good: number;
}

export interface GameState {
  version: 6;
  levels: Record<ActivityId, LevelState>;
  /** best stars (0–3) per level, index = level − 1 */
  stars: Record<ActivityId, number[]>;
  inventory: Record<BlockType, number>;
  /** world[row][col], row 0 = top. null = air. */
  world: (BlockType | null)[][];
  stats: Record<string, ItemStat>;
  /** heroes: colour zones already filled, per hero id; `done` = completed, in order */
  heroes: { filled: Record<string, string[]>; done: string[] };
  /** daily adventure: one game of each activity; a chest when all three are done */
  mission: { day: string; done: ActivityId[]; chest: boolean };
  /** chests opened so far (one per completed adventure) */
  chests: number;
  /** Pixel's building challenges done in « Ma maison » (challenge.ts: the next one gets harder) */
  challenges: number;
  /** the heroes' little games (heroGames.ts): `open` = hero ids whose game is open, in order;
   *  `medals` = medals won per game (0–3; a game played at least once has an entry) */
  games: { open: string[]; medals: Record<string, number> };
  /** play per day (YYYY-MM-DD), last 60 days */
  history: Record<string, DayLog>;
  /** notes for the parents (last MAX_ALERTS, oldest first) */
  alerts: ParentAlert[];
  /** failed games (< 80 %) in a row, per level: key `activity:level` (a passed game removes it) */
  failStreak: Record<string, number>;
  /** a level the child is stuck on, per activity: the next game of that level is played one level
   *  lower once (« On revoit le niveau d'avant »), then the entry is removed */
  stepBack: Partial<Record<ActivityId, number>>;
  /** reading levels whose « imagier » (the pictures, named) was shown before their first game */
  imagier: number[];
  /** parents' area (src/assess.ts, src/playtime.ts): extra minutes given today past the daily limit,
   *  the reading-fluency minutes, the check-ins, and the friends' stories (answered on the first try) */
  dayExtra?: { day: string; min: number };
  fluency?: { day: string; wcpm: number; read: number; errors: number; secs: number }[];
  checkins?: { day: string; activity: ActivityId; items: { label: string; ok: boolean }[] }[];
  stories?: Record<string, boolean>;
  /** the newest release (content/news.ts) whose announcement this child has seen ('' = none yet;
   *  added without a version bump: older saves get '' and hear the newest announcement once) */
  newsSeen: string;
  /** how many times each screen of choices had its buttons named by Pixel (src/choices.ts; added
   *  without a version bump: older saves start at 0) */
  toured: Record<string, number>;
  settings: {
    /** play-time limit in minutes, 0 = no limit */
    limitMin: number;
    /** class of the child, chosen by the parents (null = not asked yet) */
    grade: Grade | null;
    /** tracing: a wider road (more tolerance) */
    wideTrace: boolean;
    /** reading text spaced out (body.spaced, applyDisplaySettings() in ui.ts) */
    letterSpacing: boolean;
    /** 4 questions per level instead of 5 or 6 */
    shortGames: boolean;
    /** daily play cap in minutes (null = none; the play clock in playtime.ts reads it) */
    dayLimitMin: number | null;
  };
  /** time played in the current sitting (resets after a long break) */
  play: { ms: number; last: number };
}

// ---------------------------------------------------------------- children (profiles)
// Each child has a separate save. The first child keeps the original key, so saves made before
// profiles existed are the first child's. Switching child reloads the app on the other save.
export interface Profile {
  id: string;
  /** typed by the parents (stays on the device) */
  name: string;
  /** index of the hero used as avatar */
  avatar: number;
}

const PROFILES_KEY = 'schoolcraft:profiles';
export const MAX_PROFILES = 4;

function loadProfiles(): { current: string; list: Profile[] } {
  const first: Profile = { id: 'p1', name: '', avatar: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(PROFILES_KEY) ?? 'null') as { current?: unknown; list?: unknown } | null;
    const list = Array.isArray(raw?.list)
      ? (raw.list as Partial<Profile>[])
          .filter((p) => typeof p?.id === 'string' && /^p\d+$/.test(p.id))
          .slice(0, MAX_PROFILES)
          .map((p) => ({ id: p.id!, name: typeof p.name === 'string' ? p.name.slice(0, 20) : '', avatar: typeof p.avatar === 'number' ? Math.max(0, Math.floor(p.avatar)) : 0 }))
      : [];
    // no list yet (saves made before profiles existed are the first child's); the first child can
    // be removed later like any other
    if (!list.length) list.push(first);
    const current = list.find((p) => p.id === raw?.current)?.id ?? list[0].id;
    return { current, list };
  } catch {
    return { current: 'p1', list: [first] };
  }
}

export const profiles = loadProfiles();

const keyOf = (id: string) => (id === 'p1' ? 'schoolcraft:v1' : `schoolcraft:v1:${id}`);

/**
 * Parent mode: the parents explore the app on a save of their own (every level open, no time
 * limit), hidden from the children's list, so a child's progress is never touched. Device-wide
 * flag; the long press on the home logo (then the parents' question) turns it on and off.
 */
const EXPLORE_KEY = 'schoolcraft:explore';
export const exploring: boolean = (() => {
  try {
    return localStorage.getItem(EXPLORE_KEY) === '1';
  } catch {
    return false;
  }
})();
export function setExploring(on: boolean): void {
  save();
  try {
    if (on) localStorage.setItem(EXPLORE_KEY, '1');
    else localStorage.removeItem(EXPLORE_KEY);
  } catch {
    return;
  }
  location.reload();
}

/** storage key of the child playing (or of the parent mode); kept across versions, `version` inside drives migrations */
const KEY = exploring ? 'schoolcraft:v1:explore' : keyOf(profiles.current);

/**
 * Save the list of children. `current` (the child the app opens on next time) only changes when a
 * child is picked: another tab may have picked one since this tab started, and must not be undone.
 */
export function saveProfiles(pick?: string): void {
  try {
    const stored = loadProfiles();
    const current = pick ?? (profiles.list.some((p) => p.id === stored.current) ? stored.current : profiles.current);
    localStorage.setItem(PROFILES_KEY, JSON.stringify({ current, list: profiles.list }));
  } catch {
    /* storage full */
  }
}

export function currentProfile(): Profile {
  return profiles.list.find((p) => p.id === profiles.current) ?? profiles.list[0];
}

export function profileName(p: Profile): string {
  return p.name.trim() || `Enfant ${profiles.list.indexOf(p) + 1}`;
}

/** Play as another child: the app restarts on that child's save. */
export function switchProfile(id: string): void {
  if ((id === profiles.current && !exploring) || !profiles.list.some((p) => p.id === id)) return;
  save();
  saveProfiles(id);
  try {
    localStorage.removeItem(EXPLORE_KEY); // picking a child leaves the parent mode
    // the child was just picked (« Qui joue ? », the parents' « Jouer »): home does not ask again
    sessionStorage.setItem('schoolcraft:who', '1');
  } catch {
    /* ignore */
  }
  location.reload();
}

export function addProfile(): Profile | null {
  if (profiles.list.length >= MAX_PROFILES) return null;
  let n = 2;
  while (profiles.list.some((p) => p.id === `p${n}`)) n++;
  const used = new Set(profiles.list.map((p) => p.avatar));
  let avatar = 0;
  while (used.has(avatar)) avatar++;
  const p: Profile = { id: `p${n}`, name: '', avatar };
  profiles.list.push(p);
  saveProfiles();
  return p;
}

/** Remove a child and their save (never the child playing now). */
export function removeProfile(id: string): void {
  if (id === profiles.current) return;
  profiles.list = profiles.list.filter((p) => p.id !== id);
  try {
    localStorage.removeItem(keyOf(id));
  } catch {
    /* ignore */
  }
  saveProfiles();
}

/** Local date as YYYY-MM-DD. */
export function today(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function emptyWorld(): (BlockType | null)[][] {
  return Array.from({ length: WORLD_ROWS }, () => Array.from({ length: WORLD_COLS }, () => null));
}

function emptyInventory(): Record<BlockType, number> {
  return Object.fromEntries(BLOCK_TYPES.map((t) => [t, 0])) as Record<BlockType, number>;
}

function fresh(): GameState {
  const inventory = emptyInventory();
  // a few blocks to start, so the child can try colouring and building right away
  inventory.grass = 2;
  inventory.wood = 2;
  return {
    version: 6,
    levels: { sounds: { current: 1, unlocked: 1, frontier: 1 }, write: { current: 1, unlocked: 1, frontier: 1 }, count: { current: 1, unlocked: 1, frontier: 1 } },
    stars: { sounds: [], write: [], count: [] },
    inventory,
    world: emptyWorld(),
    stats: {},
    heroes: { filled: {}, done: [] },
    mission: { day: '', done: [], chest: false },
    chests: 0,
    challenges: 0,
    games: { open: [], medals: {} },
    history: {},
    alerts: [],
    failStreak: {},
    stepBack: {},
    imagier: [],
    newsSeen: '',
    toured: {},
    settings: { limitMin: 0, grade: null, wideTrace: false, letterSpacing: false, shortGames: false, dayLimitMin: null },
    play: { ms: 0, last: 0 },
  };
}

const isBlock = (v: unknown): v is BlockType => typeof v === 'string' && (BLOCK_TYPES as readonly string[]).includes(v);
const isActivity = (v: unknown): v is ActivityId => typeof v === 'string' && (ACTIVITIES as readonly string[]).includes(v);
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/**
 * v2 → v3: new levels were inserted (phonology before the letters, new counting games), so a level
 * number now means another level. Index = old level number, value = the same level in v3.
 */
const V3_LEVELS: Partial<Record<ActivityId, number[]>> = {
  sounds: [0, 4, 5, 6, 7, 8, 10, 11, 14, 15, 16, 12, 17],
  count: [0, 1, 2, 5, 4, 11, 13],
};

/**
 * v3 → v4: reading went from 19 to 31 levels (silent letters, c and g, other spellings of a sound,
 * consonant clusters, little words). Index = v3 level number, value = the same level in v4.
 */
const V4_READING = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 30, 31];

/**
 * v4 → v5: counting got two number-tower games (« Et encore un » after level 1, « Casser la tour »
 * after « La grotte »). Index = v4 level number, value = the same level in v5.
 */
const V5_COUNT = [0, 1, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18];

// ===== v5 → v6 level renumbering =====
// The content files export V6_READING_MAP, V6_COUNT_MAP and V6_WRITE_MAP (index = v5 level number,
// value = the same level in v6, index 0 = 0);
// they are imported at the top of this file (content files are import-free, so no import cycle).
// Levels, unlocked levels and stars of v5 saves go through it (sanitize()); the v6 fields (frontier,
// failStreak, stepBack, imagier, alerts) are new, so nothing else needs mapping.
const V6_MAPS: Partial<Record<ActivityId, number[]>> = { sounds: V6_READING_MAP, count: V6_COUNT_MAP, write: V6_WRITE_MAP };

/** A v5 level number in v6 numbering. */
export function migrateV6Levels(a: ActivityId, n: number): number {
  const map = V6_MAPS[a];
  return map && map.length > 1 ? map[Math.min(n, map.length - 1)] : n;
}

/** A level number of an older save, in today's numbering. */
function migrateLevel(a: ActivityId, n: number, version: number): number {
  const v3 = V3_LEVELS[a];
  if (version < 3 && v3) n = v3[Math.min(n, v3.length - 1)];
  if (version < 4 && a === 'sounds') n = V4_READING[Math.min(n, V4_READING.length - 1)];
  if (version < 5 && a === 'count') n = V5_COUNT[Math.min(n, V5_COUNT.length - 1)];
  if (version < 6) n = migrateV6Levels(a, n);
  return n;
}

/** Stars of an older save (index = level − 1), moved to today's numbering. */
function moveStars(stars: number[], map: number[]): number[] {
  const moved: number[] = [];
  // several old levels can become one: it keeps the best star count
  stars.forEach((v, i) => {
    const j = map[Math.min(i + 1, map.length - 1)] - 1;
    moved[j] = Math.max(moved[j] ?? 0, v);
  });
  return Array.from(moved, (v) => v ?? 0);
}

/** Repair anything missing or malformed, and upgrade old saves. Never throws. */
function sanitize(raw: unknown): GameState {
  const base = fresh();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<GameState> & { version?: number; world?: unknown };
  const version = s.version ?? 1;

  for (const t of BLOCK_TYPES) base.inventory[t] = count((s.inventory as Record<string, unknown> | undefined)?.[t]);

  // world
  let world = Array.isArray(s.world) ? (s.world as unknown[][]) : null;
  if (version < 2 && world && world.length === WORLD_ROWS) {
    // v1: the bottom row was a free grass floor that could be picked up (free blocks!). The floor is now a
    // decoration: drop that grass, give back any other block placed there, and move the house down one row
    // so it still stands on the ground.
    const floor = Array.isArray(world[WORLD_ROWS - 1]) ? world[WORLD_ROWS - 1] : [];
    for (const b of floor) if (isBlock(b) && b !== 'grass') base.inventory[b]++;
    world = [Array.from({ length: WORLD_COLS }, () => null), ...world.slice(0, WORLD_ROWS - 1)];
  }
  if (world && world.length === WORLD_ROWS && world.every((r) => Array.isArray(r) && r.length === WORLD_COLS)) {
    base.world = world.map((r) => r.map((b) => (isBlock(b) ? b : null)));
  }

  // levels (clamped to the levels that exist by levels.ts, which knows the content)
  for (const a of ACTIVITIES) {
    const l = (s.levels as Record<string, Partial<LevelState>> | undefined)?.[a];
    // levels.ts clamps to the real count later; a bound here keeps a corrupt number from freezing the load
    let unlocked = Math.min(999, Math.max(1, count(l?.unlocked)));
    let current = Math.min(Math.max(1, count(l?.current)), unlocked);
    if (version < 6 && l) {
      // every old level up to `unlocked` stays open in its new place
      const opened = Array.from({ length: unlocked }, (_, i) => migrateLevel(a, i + 1, version));
      current = migrateLevel(a, current, version);
      unlocked = Math.max(...opened);
    }
    // frontier: set below, once the stars are known
    base.levels[a] = { unlocked: Math.max(unlocked, current), current, frontier: version >= 6 ? count(l?.frontier) : 0 };
  }

  // stars
  for (const a of ACTIVITIES) {
    const st = (s.stars as Record<string, unknown> | undefined)?.[a];
    if (!Array.isArray(st)) continue;
    let stars = st.map((v) => Math.min(3, count(v)));
    // stars came with v3: only the later renumberings apply
    if (version < 4 && a === 'sounds') stars = moveStars(stars, V4_READING);
    if (version < 5 && a === 'count') stars = moveStars(stars, V5_COUNT);
    const v6 = V6_MAPS[a];
    if (version < 6 && v6 && v6.length > 1) stars = moveStars(stars, v6);
    base.stars[a] = stars;
  }

  // frontier (v6): saves made before it get the level after the highest one passed (2 stars or
  // more), or the level being played if it is higher; never above the levels reached
  for (const a of ACTIVITIES) {
    const l = base.levels[a];
    const afterPassed = base.stars[a].reduce((m, v, i) => (v >= 2 ? i + 2 : m), 1);
    l.frontier = Math.min(l.unlocked, Math.max(1, l.frontier || Math.max(l.current, afterPassed)));
  }

  // stats: keep only well-formed, prefixed keys (v1 also stored unused keys like "3" or "a")
  if (s.stats && typeof s.stats === 'object') {
    for (const [k, v] of Object.entries(s.stats as Record<string, Partial<ItemStat>>)) {
      if (!k.includes(':') || !v || typeof v !== 'object') continue;
      const box = v.box === 2 || v.box === 3 ? v.box : 1;
      const st: ItemStat = { box, ok: count(v.ok), ko: count(v.ko) };
      if (isDay(v.day)) st.day = v.day;
      if (typeof v.part === 'number' && v.part > 0 && v.part < 1) st.part = v.part;
      base.stats[k] = st;
    }
  }

  // heroes
  const h = s.heroes as { filled?: Record<string, unknown>; done?: unknown } | undefined;
  if (h?.filled && typeof h.filled === 'object') {
    for (const [id, zones] of Object.entries(h.filled)) {
      if (Array.isArray(zones)) base.heroes.filled[id] = [...new Set(zones.filter((z): z is string => typeof z === 'string'))];
    }
  }
  if (Array.isArray(h?.done)) base.heroes.done = [...new Set(h.done.filter((d): d is string => typeof d === 'string'))];

  // daily adventure, chests, history
  const m = s.mission as Partial<GameState['mission']> | undefined;
  if (m && isDay(m.day)) {
    base.mission = { day: m.day, done: Array.isArray(m.done) ? [...new Set(m.done.filter(isActivity))] : [], chest: m.chest === true };
  }
  base.chests = count(s.chests);
  base.challenges = count(s.challenges); // added without a version bump: older saves simply have 0
  const gm = s.games as { open?: unknown; medals?: Record<string, unknown> } | undefined; // same
  if (Array.isArray(gm?.open)) base.games.open = [...new Set(gm.open.filter((d): d is string => typeof d === 'string'))];
  if (gm?.medals && typeof gm.medals === 'object') for (const [id, n] of Object.entries(gm.medals)) base.games.medals[id] = Math.min(3, count(n));
  if (s.history && typeof s.history === 'object') {
    const days = Object.keys(s.history).filter(isDay).sort().slice(-60);
    for (const d of days) {
      const v = (s.history as Record<string, Partial<DayLog>>)[d];
      base.history[d] = { ms: count(v?.ms), good: count(v?.good) };
    }
  }

  // v6: notes for the parents, the levels a child is stuck on, the imagiers already shown
  if (Array.isArray(s.alerts)) {
    base.alerts = (s.alerts as Partial<ParentAlert>[])
      .filter((x) => !!x && isActivity(x.activity) && count(x.level) > 0 && isDay(x.day) && x.kind === 'stuck')
      .map((x) => ({ activity: x.activity!, level: Math.min(999, count(x.level)), day: x.day!, kind: 'stuck' as const }))
      .slice(-MAX_ALERTS);
  }
  if (s.failStreak && typeof s.failStreak === 'object') {
    for (const [k, v] of Object.entries(s.failStreak as Record<string, unknown>)) {
      if (/^(sounds|write|count):[1-9]\d{0,2}$/.test(k) && count(v) > 0) base.failStreak[k] = Math.min(STUCK_GAMES, count(v));
    }
  }
  for (const a of ACTIVITIES) {
    const n = count((s.stepBack as Record<string, unknown> | undefined)?.[a]);
    if (n > 1) base.stepBack[a] = Math.min(999, n);
  }
  if (Array.isArray(s.imagier)) base.imagier = [...new Set(s.imagier.map(count).filter((n) => n > 0 && n < 1000))];
  // the parents' tools (no version bump: they are new and optional)
  if (s.dayExtra && isDay(s.dayExtra.day) && count(s.dayExtra.min) > 0) base.dayExtra = { day: s.dayExtra.day, min: Math.min(600, count(s.dayExtra.min)) };
  if (Array.isArray(s.fluency)) {
    base.fluency = s.fluency
      .filter((r) => !!r && isDay(r.day) && typeof r.wcpm === 'number')
      .map((r) => ({ day: r.day, wcpm: Math.min(999, count(r.wcpm)), read: count(r.read), errors: count(r.errors), secs: Math.min(600, count(r.secs)) }))
      .slice(-30);
  }
  if (Array.isArray(s.checkins)) {
    base.checkins = s.checkins
      .filter((c) => !!c && isDay(c.day) && isActivity(c.activity) && Array.isArray(c.items))
      .map((c) => ({ day: c.day, activity: c.activity, items: c.items.filter((i) => !!i && typeof i.label === 'string').map((i) => ({ label: i.label.slice(0, 80), ok: i.ok === true })).slice(0, 20) }))
      .slice(-30);
  }
  if (s.stories && typeof s.stories === 'object') {
    base.stories = {};
    for (const [k, v] of Object.entries(s.stories as Record<string, unknown>)) if (/^[\w-]{1,40}$/.test(k) && typeof v === 'boolean') base.stories[k] = v;
  }

  // what's new (no version bump): the id of a release, like '2.0'
  if (typeof s.newsSeen === 'string' && /^[\w.-]{1,20}$/.test(s.newsSeen)) base.newsSeen = s.newsSeen;
  if (s.toured && typeof s.toured === 'object' && !Array.isArray(s.toured))
    for (const [k, v] of Object.entries(s.toured as Record<string, unknown>)) if (/^[a-z-]{1,20}$/.test(k) && Number.isInteger(v)) base.toured[k] = Math.max(0, Math.min(99, v as number));

  base.settings.limitMin = [0, 10, 15, 20, 30, 45].includes(count(s.settings?.limitMin)) ? count(s.settings?.limitMin) : 0;
  const g = s.settings?.grade;
  base.settings.grade = g === 'MS' || g === 'GS' || g === 'CP' ? g : null;
  base.settings.wideTrace = s.settings?.wideTrace === true;
  base.settings.letterSpacing = s.settings?.letterSpacing === true;
  base.settings.shortGames = s.settings?.shortGames === true;
  const daily = s.settings?.dayLimitMin;
  base.settings.dayLimitMin = typeof daily === 'number' && Number.isFinite(daily) && daily >= 5 && daily <= 600 ? Math.round(daily) : null;
  base.play = { ms: count(s.play?.ms), last: count(s.play?.last) };
  return base;
}

/** The save was written by a newer version of the app (an old build still cached by the browser):
 *  this page plays with it but never writes it back, or the newer data would be lost. */
let newerSave = false;

function load(): GameState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const data = JSON.parse(raw) as { version?: unknown } | null;
    newerSave = typeof data?.version === 'number' && data.version > fresh().version;
    return sanitize(data);
  } catch {
    // unreadable: start afresh, but keep the old save aside, since the next save() overwrites it
    try {
      if (raw) localStorage.setItem(`${KEY}:broken`, raw);
    } catch {
      /* storage full */
    }
    return fresh();
  }
}

export const state: GameState = load();

// the app open in two tabs (or the installed app and a browser tab): take the other tab's save,
// so neither tab overwrites the other with old data
try {
  window.addEventListener('storage', (e) => {
    if (e.key === PROFILES_KEY) {
      // children added, renamed or removed in another tab: take its list (this tab keeps its child)
      const other = loadProfiles();
      if (!other.list.some((p) => p.id === profiles.current)) return location.reload();
      profiles.list = other.list;
      return;
    }
    if (e.key !== KEY || !e.newValue) return;
    try {
      Object.assign(state, sanitize(JSON.parse(e.newValue)));
    } catch {
      /* unreadable: keep ours */
    }
  });
} catch {
  /* no window (content checks under Node) */
}

/**
 * Ask the browser to keep the saves when the phone runs short of space (otherwise it may clear
 * them). Chrome decides silently (an installed app is usually granted); Firefox asks with a
 * prompt, so this is only called at launch in the installed app and when an adult has just
 * answered the parents' question.
 */
export function keepSaves(): void {
  try {
    void navigator.storage?.persisted?.().then((done) => (done ? undefined : navigator.storage.persist())).catch(() => {});
  } catch {
    /* no Storage API */
  }
}

export function save(): void {
  if (newerSave) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode / storage full: the game still works for this session */
  }
}

export function totalBlocks(): number {
  return BLOCK_TYPES.reduce((n, t) => n + state.inventory[t], 0);
}

/** Leitner box of an item, without creating an entry. */
export function boxOf(id: string): ItemStat['box'] {
  return state.stats[id]?.box ?? 1;
}

/**
 * A first-try success moves the item up a box (`weight` 0.5, a two-answer question: half a box), a
 * mistake sends it back to box 1. Box 3 (« acquis ») needs a success on another day than the one
 * the item reached box 2: successes earned that same day do not count toward it.
 */
export function record(id: string, success: boolean, weight = 1): void {
  const s = (state.stats[id] ??= { box: 1, ok: 0, ko: 0 });
  const d = today();
  if (success) {
    s.ok++;
    if (s.box < 3 && !(s.box === 2 && s.day === d)) {
      const part = (s.part ?? 0) + Math.min(1, Math.max(0, weight));
      if (part >= 1 - 1e-9) {
        s.box = (s.box + 1) as ItemStat['box'];
        s.day = d;
        delete s.part;
      } else s.part = part;
    }
  } else {
    s.ko++;
    s.box = 1;
    delete s.part;
  }
  save();
}

/**
 * Pick an item, favouring the ones in low boxes (missed or rarely seen): spaced repetition.
 * `key` gives the stats id of an item; `avoid` is not picked (no same question twice in a row).
 */
/** How often each item was asked in the current game (by `same` key): a game does not ask the same
 *  letter, sound or number twice while others are left. Cleared by `newGame()`. */
const asked = new Map<string, number>();
export function newGame(): void {
  asked.clear();
}

/**
 * Spaced repetition: items in box 1 come up most. Among the items asked the fewest times in this
 * game (so no repeat before every item came once), never `avoid` (the previous question) when
 * there is a choice. `same` tells which items count as the same question (default: the stats key;
 * e.g. « au » and « eau » are the same sound).
 */
export function pickWeighted<T>(items: readonly T[], key: (item: T) => string, avoid?: T, same: (item: T) => string = key): T {
  // with two items, never asking the previous one again would be a strict alternation (sur, sous,
  // sur, sous…) that a child can follow without listening
  const pool = items.length > 2 && avoid !== undefined ? items.filter((i) => i !== avoid) : items.slice();
  const least = Math.min(...pool.map((i) => asked.get(same(i)) ?? 0));
  const fresh = pool.filter((i) => (asked.get(same(i)) ?? 0) === least);
  const weights = fresh.map((i) => [0, 6, 3, 1][boxOf(key(i))] || 1);
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  let pick = fresh[fresh.length - 1] ?? items[0];
  for (let k = 0; k < fresh.length; k++) {
    r -= weights[k];
    if (r < 0) {
      pick = fresh[k];
      break;
    }
  }
  asked.set(same(pick), (asked.get(same(pick)) ?? 0) + 1);
  return pick;
}

/** Today's adventure (reset when the day changed). */
export function mission(): GameState['mission'] {
  const d = today();
  if (state.mission.day !== d) {
    state.mission = { day: d, done: [], chest: false };
    save();
  }
  return state.mission;
}

/** Note a finished game: daily adventure and the parents' history. */
/** A right answer, in today's log for the parents' week (counted at once: a game left before its end counts too). */
export function logGood(): void {
  const day = (state.history[today()] ??= { ms: 0, good: 0 });
  day.good++;
}

/** A finished game: today's adventure moves on; old days are dropped from the log. */
/** A finished game, for the daily adventure; true when it is today's first one of this activity. */
export function logGame(a: ActivityId): boolean {
  const m = mission();
  const first = !m.done.includes(a);
  if (first) m.done.push(a);
  const days = Object.keys(state.history).sort();
  for (const old of days.slice(0, Math.max(0, days.length - 60))) delete state.history[old];
  save();
  return first;
}

/** Add play time to today's log (called by the play clock). */
export function logTime(ms: number): void {
  if (ms <= 0) return;
  const day = (state.history[today()] ??= { ms: 0, good: 0 });
  day.ms += ms;
}

/** Erase everything except the parents' settings. */
export function resetAll(): void {
  const keep = state.settings;
  Object.assign(state, fresh(), { settings: keep });
  save();
}
