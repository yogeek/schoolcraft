import { describe, expect, it } from 'vitest';
import { frenchDate, NEWS } from '../../src/content/news';
import { loadWith } from './helpers';

const NEWEST = NEWS[0].id;

/** the app modules on a fresh save, with the news logic bound to that save */
async function load(save?: unknown, extra: Record<string, string> = {}) {
  const app = await loadWith(save, extra);
  const news = await import('../../src/news');
  return { ...app, ...news };
}

describe('what is new, for the child', () => {
  it('an old save hears the newest Christmas announcement, only while the decoration is shown', async () => {
    const { state, pendingKid } = await load({ version: 6, settings: { grade: 'GS' }, stars: { sounds: [3], write: [], count: [] } });
    expect(state.newsSeen).toBe(''); // older saves have no newsSeen: repaired to ''
    expect(NEWS[0].kid?.when).toBe('christmas');
    expect(pendingKid(state.newsSeen, true)?.id).toBe(NEWEST);
    expect(pendingKid(state.newsSeen, false)).toBeNull(); // never announce snow without it
  });

  it('nothing is shown again once seen, nor for a save written by a newer build', async () => {
    const { pendingKid, unseen } = await load();
    expect(pendingKid(NEWEST, true)).toBeNull();
    expect(unseen(NEWEST)).toEqual([]);
    expect(unseen('99.0')).toEqual([]);
    expect(unseen('')).toEqual(NEWS);
  });

  it('closing the card marks every release as seen, in the save', async () => {
    const { state, markNewsSeen } = await load({ version: 6, settings: { grade: 'GS' } });
    markNewsSeen();
    expect(state.newsSeen).toBe(NEWEST);
    expect(JSON.parse(localStorage.getItem('schoolcraft:v1')!).newsSeen).toBe(NEWEST);
  });

  it('a brand-new child never hears old news; a child who played does', async () => {
    const fresh = await load();
    fresh.settleNews(true);
    expect(fresh.state.newsSeen).toBe(NEWEST);
    expect(fresh.pendingKid(fresh.state.newsSeen, true)).toBeNull();
    const old = await load({ version: 6, settings: { grade: 'CP' }, stats: { 'snd:a': { box: 2, ok: 2, ko: 0 } } });
    old.settleNews(false);
    expect(old.state.newsSeen).toBe('');
    expect(old.pendingKid(old.state.newsSeen, true)?.id).toBe(NEWEST);
  });

  it('a malformed newsSeen is repaired, a release id is kept', async () => {
    expect((await load({ version: 6, newsSeen: 42 })).state.newsSeen).toBe('');
    expect((await load({ version: 6, newsSeen: '<b>x</b>' })).state.newsSeen).toBe('');
    expect((await load({ version: 6, newsSeen: '2.0' })).state.newsSeen).toBe('2.0');
  });

  it('a reset child starts with nothing seen (home settles it, since the child is brand new again)', async () => {
    const { state, resetAll } = await load({ version: 6, newsSeen: NEWEST, settings: { grade: 'GS' } });
    resetAll();
    expect(state.newsSeen).toBe('');
  });
});

describe('what is new, for the parents', () => {
  it('the dot on « Parents » shows until the parents open their area, on this device', async () => {
    await load({ version: 6, settings: { grade: 'GS' } });
    const welcome = await import('../../src/screens/welcome');
    const news = await import('../../src/news');
    expect(welcome.parentsDot()).toBe(true); // never opened
    welcome.markParentsSeen();
    expect(welcome.parentsDot()).toBe(true); // opened before this release: the notes are new
    news.markNewsRead();
    expect(welcome.parentsDot()).toBe(false);
    expect(localStorage.getItem('schoolcraft:news-read')).toBe(NEWEST);
  });

  it('a device that read an older release sees the dot again', async () => {
    await load({ version: 6 }, { 'schoolcraft:parents-seen': '1', 'schoolcraft:news-read': '1.0' });
    const welcome = await import('../../src/screens/welcome');
    expect(welcome.parentsDot()).toBe(true);
  });

  it('the version and the dates read well in French', async () => {
    const { APP_VERSION } = await load();
    expect(APP_VERSION).toBe(NEWEST);
    expect(frenchDate('2026-12-08')).toBe('8 décembre 2026');
    expect(frenchDate('2027-01-01')).toBe('1er janvier 2027');
  });
});
