// Cards of the parents' area added in V2: the reading-fluency minute, the check-in per activity, the
// alerts of a child who is stuck, the adaptations (inclusion), and the method with the table of
// levels by class and period. Nothing here speaks to the child: the results are for the parents.
import { addCheckIn, addFluency, alerts, checkHistory, checkItems, dismissAlert, fluencyHistory, fluencyWords, periodRows, storyResults, wcpm, type CheckItem, type FluencyResult, type ShownWord } from '../assess';
import { COUNT_LEVELS } from '../content/counting';
import { HEROES } from '../content/heroes';
import { READING_LEVELS } from '../content/reading';
import { TIPS } from '../content/tips';
import { WRITING_LEVELS } from '../content/writing';
import { letters } from '../games/reading';
import { ACTIVITY_NAMES, CHAPTERS, chapterOf, GRADE_START, LEVEL_NAMES } from '../levels';
import { save, state, type ActivityId } from '../state';
import * as ui from '../ui';
import { h, shuffle } from '../ui';

const DAY_FMT = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

const shownWord = (w: ShownWord | CheckItem) => letters('text' in w ? w.text : w.show, w.mute);

// ---------------------------------------------------------------- fluency minute
const FLUENCY_SECS = 60;

/** The card: what it is, the last results, and the button that starts a minute. */
export function fluencyCard(): HTMLElement {
  const history = h('div', { class: 'flu-history' });
  const fill = () => history.replaceChildren(fluencyChart(fluencyHistory().slice(-10)));
  fill();
  const words = fluencyWords();
  const start = h('button', { class: 'btn small green' }, 'Commencer');
  start.disabled = words.length < 5;
  start.onclick = () => fluencyMinute(fill);
  return h(
    'section',
    { class: 'card', id: 'fluency' },
    h('h2', {}, 'Lecture d’une minute'),
    h(
      'p',
      {},
      'Combien de mots votre enfant lit-il correctement en une minute ? Les mots viennent des niveaux de lecture déjà réussis. Montrez l’écran à l’enfant : il lit les mots dans l’ordre, à voix haute ; vous touchez ceux qu’il lit mal. Pixel ne dit rien, et l’enfant n’entend aucun résultat.',
    ),
    words.length < 5 ? h('p', { class: 'muted' }, 'Pas encore assez de mots : cette lecture s’ouvre quand l’enfant a réussi un niveau où l’on lit des mots.') : '',
    start,
    history,
    h(
      'p',
      { class: 'muted' },
      'Repère indicatif : en fin de CP, environ 50 mots lus correctement par minute dans un texte (repères annuels de l’Éducation nationale) ; des mots isolés se lisent un peu moins vite. Ce qui compte, c’est la progression d’une fois sur l’autre, pas un chiffre isolé. Une fois par mois suffit.',
    ),
  );
}

/** The last results, as small bars (words correct per minute). */
function fluencyChart(list: FluencyResult[]): HTMLElement {
  if (!list.length) return h('p', { class: 'muted' }, 'Pas encore de lecture d’une minute.');
  const max = Math.max(20, ...list.map((r) => r.wcpm));
  const chart = h('div', { class: 'flu-chart', role: 'img', 'aria-label': list.map((r) => `${DAY_FMT(r.day)} : ${r.wcpm} mots par minute`).join(', ') });
  for (const r of list) {
    const bar = h('span', { class: 'flu-bar' });
    bar.style.height = `${Math.round((r.wcpm / max) * 100)}%`;
    chart.append(h('div', { class: 'flu-col' }, h('span', { class: 'flu-n' }, String(r.wcpm)), h('div', { class: 'flu-track' }, bar), h('span', { class: 'flu-day' }, DAY_FMT(r.day))));
  }
  return h('div', {}, chart, h('p', { class: 'muted' }, 'Mots lus correctement par minute, les 10 dernières fois.'));
}

/** The minute itself: words, a timer, the parent marks the errors and then the last word read. */
export function fluencyMinute(onDone: () => void): void {
  const words = fluencyWords(60, (a) => shuffle(a));
  let phase: 'ready' | 'run' | 'last' | 'done' = 'ready';
  let left = FLUENCY_SECS;
  let started = 0;
  let timer = 0;
  const wrong = new Set<number>();
  const clock = h('div', { class: 'flu-clock', role: 'timer', 'aria-live': 'off' }, '1:00');
  const help = h('p', { class: 'flu-help', role: 'status' }, 'Quand l’enfant est prêt, touchez « Partez ! ». Il lit les mots dans l’ordre, ligne par ligne.');
  const list = h('div', { class: 'flu-words' });
  const buttons = words.map((w, i) => {
    const b = h('button', { class: 'flu-word', 'aria-pressed': 'false' }, ...shownWord(w));
    b.onclick = () => {
      if (phase === 'run') {
        if (wrong.has(i)) wrong.delete(i);
        else wrong.add(i);
        b.classList.toggle('wrong', wrong.has(i));
        b.setAttribute('aria-pressed', String(wrong.has(i)));
      } else if (phase === 'last') finish(i + 1, FLUENCY_SECS);
    };
    return b;
  });
  list.append(...buttons);
  const go = h('button', { class: 'btn green' }, 'Partez !');
  const all = h('button', { class: 'btn' }, 'Tout lu !');
  const stop = h('button', { class: 'btn small' }, 'Fermer');
  all.hidden = true;
  const actions = h('div', { class: 'flu-actions' }, go, all, stop);
  const result = h('div', { class: 'flu-result', role: 'status' });
  const panel = h('div', { class: 'panel flu-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Lecture d’une minute' }, h('div', { class: 'flu-head' }, h('h2', {}, 'Lecture d’une minute'), clock), help, result, list, actions);
  const overlay = h('div', { class: 'overlay flu-overlay' }, panel);
  document.body.append(overlay);
  panel.focus?.();

  const close = () => {
    clearInterval(timer);
    overlay.remove();
    onDone();
  };
  stop.onclick = close;
  const show = () => {
    clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  };
  go.onclick = () => {
    phase = 'run';
    started = performance.now();
    go.hidden = true;
    all.hidden = false;
    stop.textContent = 'Arrêter';
    panel.classList.add('running');
    help.textContent = 'Touchez un mot mal lu : il devient rouge (touchez-le encore pour annuler). Un mot sauté compte comme une erreur.';
    timer = window.setInterval(() => {
      if (!overlay.isConnected) return clearInterval(timer);
      left = Math.max(0, FLUENCY_SECS - Math.floor((performance.now() - started) / 1000));
      show();
      if (left === 0) timeUp();
    }, 250);
  };
  // the child read every word before the end of the minute
  all.onclick = () => finish(words.length, Math.max(1, Math.round((performance.now() - started) / 1000)));
  function timeUp(): void {
    clearInterval(timer);
    phase = 'last';
    all.hidden = true;
    stop.textContent = 'Fermer';
    panel.classList.remove('running');
    panel.classList.add('pick-last');
    help.textContent = 'C’est fini ! Touchez maintenant le dernier mot que l’enfant a lu.';
  }
  function finish(reached: number, secs: number): void {
    clearInterval(timer);
    phase = 'done';
    panel.classList.remove('running', 'pick-last');
    buttons.forEach((b, i) => b.classList.toggle('after', i >= reached));
    const errors = [...wrong].filter((i) => i < reached);
    const r = addFluency({ wcpm: wcpm(reached, errors.length, secs), read: reached, errors: errors.length, secs });
    all.hidden = true;
    stop.textContent = 'Fermer';
    help.textContent = 'Merci ! Dites simplement à l’enfant qu’il a bien lu : le résultat est pour vous.';
    result.replaceChildren(
      h('p', { class: 'flu-score' }, `${r.wcpm} mots lus correctement par minute`),
      h('p', {}, `${reached} mot${reached > 1 ? 's' : ''} lu${reached > 1 ? 's' : ''} en ${secs} s, ${errors.length} erreur${errors.length > 1 ? 's' : ''}.`),
      errors.length ? h('p', {}, 'À relire ensemble, plus tard : ', h('b', {}, errors.map((i) => words[i].text).join(', ')), '.') : '',
    );
    panel.scrollTop = 0;
  }
}

// ---------------------------------------------------------------- check-in
/** The card: one button per activity, and the last check-in of each. */
export function checkInCard(): HTMLElement {
  const last = h('div', { class: 'check-last' });
  const fill = () => {
    const history = checkHistory();
    last.replaceChildren(
      ...(['sounds', 'write', 'count'] as ActivityId[]).map((a) => {
        const c = [...history].reverse().find((x) => x.activity === a);
        if (!c) return h('p', { class: 'muted' }, `${ACTIVITY_NAMES[a]} : pas encore fait.`);
        const ok = c.items.filter((x) => x.ok).length;
        const todo = c.items.filter((x) => !x.ok).map((x) => x.label);
        return h('p', {}, h('b', {}, `${ACTIVITY_NAMES[a]}`), ` (${DAY_FMT(c.day)}) : ${ok} sur ${c.items.length}`, todo.length ? ` · à revoir : ${todo.join(', ')}` : ' · tout est acquis');
      }),
    );
  };
  fill();
  const buttons = (['sounds', 'write', 'count'] as ActivityId[]).map((a) => {
    const b = h('button', { class: 'btn small' }, ACTIVITY_NAMES[a]);
    b.onclick = () => checkIn(a, fill);
    return b;
  });
  return h(
    'section',
    { class: 'card', id: 'checkin' },
    h('h2', {}, 'Petit bilan'),
    h('p', {}, 'Cinq questions, loin du jeu, pour voir si ce qui a été réussi dans les niveaux est vraiment acquis. Vous posez la question, vous notez. Pas de récompense, pas d’écran pour l’enfant (sauf pour lire).'),
    h('div', { class: 'grade-row' }, ...buttons),
    last,
  );
}

/** Five items, one at a time: the parent asks, then marks ✔ or ✘. */
export function checkIn(a: ActivityId, onDone: () => void): void {
  const items = checkItems(a);
  const marks: { label: string; ok: boolean }[] = [];
  const step = h('div', { class: 'check-step', role: 'status' });
  const ask = h('p', { class: 'check-ask' });
  const show = h('div', { class: `check-show check-${a}` });
  const yes = h('button', { class: 'btn green' }, '✔ Réussi');
  const no = h('button', { class: 'btn' }, '✘ Pas encore');
  const close = h('button', { class: 'btn small' }, 'Fermer');
  const answer = h('div', { class: 'flu-actions' }, yes, no);
  const panel = h('div', { class: 'panel check-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Petit bilan : ${ACTIVITY_NAMES[a]}` }, h('h2', {}, `Petit bilan : ${ACTIVITY_NAMES[a]}`), step, ask, show, answer, h('div', { class: 'flu-actions' }, close));
  const overlay = h('div', { class: 'overlay flu-overlay' }, panel);
  document.body.append(overlay);
  close.onclick = () => {
    overlay.remove();
    onDone();
  };
  const next = () => {
    const it = items[marks.length];
    if (!it) return end();
    step.textContent = `${marks.length + 1} sur ${items.length}`;
    ask.textContent = it.ask;
    show.replaceChildren(...shownWord(it));
  };
  const mark = (ok: boolean) => {
    const it = items[marks.length];
    if (!it) return;
    marks.push({ label: it.label, ok });
    next();
  };
  yes.onclick = () => mark(true);
  no.onclick = () => mark(false);
  function end(): void {
    addCheckIn(a, marks);
    answer.hidden = true;
    const ok = marks.filter((x) => x.ok).length;
    const todo = marks.filter((x) => !x.ok).map((x) => x.label);
    step.textContent = 'Terminé';
    ask.textContent = `${ok} sur ${marks.length}.`;
    show.replaceChildren(
      h(
        'p',
        { class: 'check-sum' },
        todo.length
          ? `À revoir sans pression, dans la vie de tous les jours ou en rejouant un niveau d’avant : ${todo.join(', ')}.`
          : 'Tout est acquis : bravo à l’enfant pour son travail !',
      ),
    );
  }
  if (!items.length) {
    step.textContent = '';
    ask.textContent = 'Rien à vérifier pour l’instant : l’enfant n’a pas encore joué à cette activité.';
    answer.hidden = true;
    return;
  }
  next();
}

// ---------------------------------------------------------------- stuck child
const LEVELS_OF: Record<ActivityId, readonly unknown[]> = { sounds: READING_LEVELS, write: WRITING_LEVELS, count: COUNT_LEVELS };

/** The alerts of a child who keeps failing a level, with ideas for that chapter. Null when none. */
export function alertsCard(): HTMLElement | null {
  const list = alerts();
  if (!list.length) return null;
  const card = h('section', { class: 'card alert-card', id: 'alerts', role: 'region', 'aria-label': 'Votre enfant bloque' }, h('h2', {}, 'Un niveau qui résiste'));
  for (const a of list) {
    const name = LEVEL_NAMES[a.activity][a.level - 1] ?? '';
    const tips = TIPS[a.activity][chapterOf(a.activity, a.level)] ?? [];
    const seen = h('button', { class: 'btn small' }, 'Vu');
    const box = h(
      'div',
      { class: 'alert' },
      h('p', {}, h('b', {}, `${ACTIVITY_NAMES[a.activity]}, niveau ${a.level}${name ? ` « ${name} »` : ''}`), ` : plusieurs parties sans le réussir (depuis le ${DAY_FMT(a.day)}).`),
      h('p', { class: 'muted' }, `C’est normal : chaque enfant a son rythme. ${a.level > 1 ? 'Le jeu propose déjà de revenir un peu en arrière. Vous pouvez aussi faire' : 'C’est le tout premier niveau : le mieux est de s’entraîner'} ensemble, sans écran :`),
      h('ul', {}, ...tips.map((t) => h('li', {}, t))),
      seen,
    );
    seen.onclick = () => {
      dismissAlert(a);
      box.remove();
      if (!card.querySelector('.alert')) card.remove();
    };
    card.append(box);
  }
  return card;
}

// ---------------------------------------------------------------- adaptations
type Toggle = 'wideTrace' | 'letterSpacing' | 'shortGames';
const TOGGLES: { key: Toggle; label: string; note: string }[] = [
  { key: 'wideTrace', label: 'Tracé plus tolérant', note: 'Écrire : le doigt peut s’écarter davantage du chemin (motricité fine en cours, dyspraxie).' },
  { key: 'letterSpacing', label: 'Lettres plus espacées', note: 'Lire : plus d’espace entre les lettres et les mots (aide reconnue pour les enfants qui confondent les lettres, dyslexie).' },
  { key: 'shortGames', label: 'Parties plus courtes', note: 'Quatre questions par partie au lieu de cinq ou six (attention, fatigue).' },
];

export function adaptationsCard(): HTMLElement {
  const settings = state.settings as unknown as Partial<Record<Toggle, boolean>>;
  const saved = h('span', { class: 'saved', role: 'status' }, '');
  const rows = TOGGLES.map((t) => {
    const box = h('input', { type: 'checkbox' });
    box.checked = settings[t.key] === true;
    box.onchange = () => {
      settings[t.key] = box.checked;
      save();
      // ui.ts applies the display settings (letter spacing…) to the page; this V2 export may not exist yet
      (Reflect.get(ui, 'applyDisplaySettings') as (() => void) | undefined)?.();
      saved.textContent = '✓ enregistré';
    };
    return h('label', { class: 'toggle' }, box, h('span', {}, h('b', {}, t.label), h('br', {}), h('span', { class: 'muted' }, t.note)));
  });
  return h('section', { class: 'card', id: 'adapt' }, h('h2', {}, 'Adaptations'), ...rows, saved);
}

// ---------------------------------------------------------------- the method
function periodTable(a: ActivityId): HTMLElement {
  const levels = LEVELS_OF[a] as { chapter: number }[];
  const rows = periodRows(levels, CHAPTERS[a], GRADE_START.GS[a], GRADE_START.CP[a]);
  return h(
    'table',
    { class: 'period-table' },
    h('caption', {}, ACTIVITY_NAMES[a]),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Niveaux'), h('th', { scope: 'col' }, 'Chapitre'), h('th', { scope: 'col' }, 'Classe'))),
    h('tbody', {}, ...rows.map((r) => h('tr', {}, h('td', {}, r.from === r.to ? String(r.from) : `${r.from} à ${r.to}`), h('td', {}, r.chapter), h('td', {}, r.when)))),
  );
}

export function methodCard(): HTMLElement {
  const stories = storyResults();
  const heard = Object.keys(stories).filter((id) => HEROES.some((x) => x.id === id));
  return h(
    'section',
    { class: 'card', id: 'method' },
    h('h2', {}, 'La méthode'),
    h(
      'ul',
      { class: 'method' },
      h(
        'li',
        {},
        h('b', {}, 'Lire, une méthode syllabique et explicite : '),
        'd’abord les sons de la langue à l’oral (syllabes, rimes, premier son), puis chaque lettre ou groupe de lettres avec son son, dans l’ordre conseillé par le Conseil scientifique de l’Éducation nationale (les sons fréquents et qui se prolongent d’abord). L’enfant fusionne les sons en syllabes, puis lit des mots entièrement déchiffrables avec ce qu’il a appris (le jeu le vérifie mot par mot), puis des phrases. La voix ne lit jamais à sa place, sauf pour aider après une erreur.',
      ),
      h('li', {}, h('b', {}, 'Écrire : '), 'voir, entendre et tracer la lettre en même temps aide à la reconnaître et à la lire (Bara, Gentaz et Colé ; Longcamp). Capitales, chiffres, puis cursive par familles de gestes. Le tracé au doigt complète le crayon, il ne le remplace pas.'),
      h('li', {}, h('b', {}, 'Compter : '), 'une piste où l’on dit les nombres en avançant (Siegler et Ramani), le coup d’œil sur les dés et le cadre de dix, la décomposition (« combien sont cachés ? »), puis le calcul et les petits problèmes.'),
      h(
        'li',
        {},
        h('b', {}, 'Une aide qui grandit : '),
        'après une erreur, Pixel redit la consigne ; après la deuxième, il donne un indice (le son, les syllabes, on compte ensemble) ; à la troisième, la bonne réponse brille. L’enfant n’est jamais laissé devant le même échec.',
      ),
      h(
        'li',
        {},
        h('b', {}, 'Pas de série à tenir, pas de surprise : '),
        'un jour sans jeu ne fait rien perdre. Les récompenses sont prévisibles (les étoiles réveillent les amis, le coffre du jour contient toujours la même quantité de blocs) : on joue pour apprendre, pas pour ne pas « casser sa série » ni pour tenter sa chance. Les félicitations portent sur l’effort et la stratégie, jamais sur l’enfant lui-même.',
      ),
      h('li', {}, h('b', {}, 'Révisions espacées : '), 'les notions ratées reviennent plus souvent, celles qui sont sues plus rarement.'),
      h('li', {}, h('b', {}, 'Comprendre à l’oral : '), `quand un ami se réveille, Pixel raconte sa petite histoire et pose une question (${heard.length} histoire${heard.length > 1 ? 's' : ''} écoutée${heard.length > 1 ? 's' : ''}, ${heard.filter((id) => stories[id]).length} comprise${heard.filter((id) => stories[id]).length > 1 ? 's' : ''} du premier coup).`),
    ),
    h('h3', {}, 'Où en est-on dans l’année ?'),
    h('p', { class: 'muted' }, 'À titre indicatif, d’après les programmes : chaque enfant avance à son rythme.'),
    h('div', { class: 'period-tables' }, periodTable('sounds'), periodTable('write'), periodTable('count')),
  );
}
