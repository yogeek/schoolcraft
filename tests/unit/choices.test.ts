import { describe, expect, it } from 'vitest';
import { loadWith } from './helpers';

/** a speaker that records what is said and which button glows meanwhile */
function speaker() {
  const said: string[] = [];
  const glowing: string[] = [];
  let els: HTMLElement[] = [];
  return {
    said,
    glowing,
    use: (e: HTMLElement[]) => (els = e),
    ctx: {
      alive: () => true,
      say: async (t: string) => {
        said.push(t);
        glowing.push(els.filter((e) => e.classList.contains('naming')).map((e) => e.id).join());
      },
    },
  };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('Pixel names the buttons of a choice', () => {
  it('names each button while it glows, the first three times, then only when Pixel is touched', async () => {
    const { state } = await loadWith({ version: 6, settings: { grade: 'GS' } });
    const { speakChoices, TOURS } = await import('../../src/choices');
    const a = Object.assign(document.createElement('button'), { id: 'a' });
    const b = Object.assign(document.createElement('button'), { id: 'b' });
    document.body.append(a, b);
    for (let n = 1; n <= TOURS + 1; n++) {
      const s = speaker();
      s.use([a, b]);
      const again = speakChoices(s.ctx, 'Bravo !', [{ el: a, line: 'Ici, A.' }, { el: b, line: 'Ici, B.' }], 'test');
      await tick();
      if (n <= TOURS) {
        expect(s.said).toEqual(['Bravo !', 'Ici, A.', 'Ici, B.']);
        expect(s.glowing).toEqual(['', 'a', 'b']);
      } else {
        expect(s.said).toEqual(['Bravo !']); // learned: Pixel only names them when touched
        again();
        await tick();
        expect(s.said).toEqual(['Bravo !', 'Bravo !', 'Ici, A.', 'Ici, B.']);
      }
      expect(a.classList.contains('naming') || b.classList.contains('naming')).toBe(false);
    }
    expect(state.toured.test).toBe(TOURS);
  });

  it('keeps a sane counter from an old or broken save', async () => {
    const { state } = await loadWith({ version: 6, settings: { grade: 'GS' }, toured: { reward: 2, 'soft-end': 7.5, 'Bad Key': 1, x: 500 } });
    expect(state.toured).toEqual({ reward: 2, x: 99 });
    const old = await loadWith({ version: 6, settings: { grade: 'GS' } });
    expect(old.state.toured).toEqual({});
  });
});
