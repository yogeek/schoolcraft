// What's new: which announcement the child has not heard yet (per child, in the save), and whether
// the parents have read the newest release notes (per device, like the parents' first-time dot).
import { NEWS, type Release } from './content/news';
import { save, state } from './state';

/** the app version shown to the parents: the newest release */
export const APP_VERSION = NEWS[0].id;

/** releases newer than the one last seen ('' = none seen; an id this build does not know, written
 *  by a newer build, counts as everything seen) */
export function unseen(seen: string): Release[] {
  if (!seen) return NEWS;
  const i = NEWS.findIndex((r) => r.id === seen);
  return i < 0 ? [] : NEWS.slice(0, i);
}

/** the newest kid announcement not seen yet whose moment holds (the Christmas one only while the
 *  Christmas decoration is shown), or null */
export function pendingKid(seen: string, christmas: boolean): Release | null {
  return unseen(seen).find((r) => r.kid && (!r.kid.when || christmas)) ?? null;
}

/** the newest kid announcement that holds now, for the parents' « Revoir l'annonce de Pixel » */
export function latestKid(christmas: boolean): Release | null {
  return NEWS.find((r) => r.kid && (!r.kid.when || christmas)) ?? null;
}

/** every release counts as seen by the child playing */
export function markNewsSeen(): void {
  if (state.newsSeen === APP_VERSION) return;
  state.newsSeen = APP_VERSION;
  save();
}

/** A child who has not finished a game yet never hears old news: everything counts as seen. */
export function settleNews(brandNew: boolean): void {
  if (brandNew) markNewsSeen();
}

const READ = 'schoolcraft:news-read';

/** the parents have read the newest release notes on this device */
export function newsRead(): boolean {
  try {
    return localStorage.getItem(READ) === APP_VERSION;
  } catch {
    return true; // no storage: never nag
  }
}

export function markNewsRead(): void {
  try {
    localStorage.setItem(READ, APP_VERSION);
  } catch {
    /* private mode: the dot simply comes back */
  }
}
