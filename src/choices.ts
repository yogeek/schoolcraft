// Pixel names the buttons a child can choose from, each one glowing while its sentence is said
// (« Ici, tu rejoues ce niveau. »), right after the screen's own sentence. A child who cannot read
// learns which button does what: the first TOURS times a child sees a screen, then only when Pixel
// is touched (the tour comes again after the screen's sentence). state.toured counts per screen.
import { save, state } from './state';

export const TOURS = 3;

export interface Choice {
  el: HTMLElement;
  line: string;
}

interface Speaker {
  say: (text: string) => Promise<void>;
  alive: () => boolean;
}

/** this screen (`key`) still names its buttons by itself; counts one more time */
function due(key: string): boolean {
  const seen = state.toured[key] ?? 0;
  if (seen >= TOURS) return false;
  state.toured[key] = seen + 1;
  save();
  return true;
}

/** names each choice while it glows; stops when `stale()` (a newer run, the screen left) or once a
 *  choice is touched (« Histoire » starts the story: the next name must not cut it) */
async function tour(ctx: Speaker, choices: Choice[], stale = () => false): Promise<void> {
  let picked = false;
  for (const c of choices) c.el.addEventListener('click', () => (picked = true), { once: true });
  for (const c of choices) {
    if (picked || stale() || !ctx.alive() || !c.el.isConnected) return;
    c.el.classList.add('naming');
    await ctx.say(c.line);
    c.el.classList.remove('naming');
  }
}

/**
 * Says `speech`, then names the choices (the first TOURS times on this screen, `key`). Returns what a
 * tap on Pixel does: everything again, choices included. A newer run stops the older one.
 */
export function speakChoices(ctx: Speaker, speech: string, choices: Choice[], key: string): () => void {
  let run = 0;
  const play = async (named: boolean) => {
    const my = ++run;
    for (const c of choices) c.el.classList.remove('naming');
    await ctx.say(speech);
    if (named) await tour(ctx, choices, () => my !== run);
  };
  void play(due(key));
  return () => void play(true);
}

/** names the choices once the screen has said its own sentences (the first TOURS times on `key`) */
export function nameChoices(ctx: Speaker, choices: Choice[], key: string, stale?: () => boolean): Promise<void> {
  return due(key) ? tour(ctx, choices, stale) : Promise.resolve();
}
