import { vi } from 'vitest';

/** Load the app modules on a fresh copy of state.ts, after putting `save` (any JSON) in the
 *  first child's slot. Returns the modules the tests need. */
export async function loadWith(save?: unknown, extra: Record<string, string> = {}) {
  vi.resetModules();
  localStorage.clear();
  if (save !== undefined) localStorage.setItem('schoolcraft:v1', typeof save === 'string' ? save : JSON.stringify(save));
  for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
  const state = await import('../../src/state');
  const levels = await import('../../src/levels');
  return { ...state, ...levels };
}
