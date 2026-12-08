// Espace parents (protégé par une multiplication), en trois onglets : Suivi (alertes, semaine,
// activités, lecture d'une minute, petit bilan), Réglages (enfants, classe, temps de jeu, confort,
// remise à zéro) et Infos (nouveautés, méthode, voix, confidentialité, version).
// Écran « Pause » quand le temps de jeu choisi est écoulé.
import { currentVoice, DEVICE_AUTO, onVoices, recordedCount, setVoiceChoice, sfx, speechAvailable, voiceChoice, voiceList } from '../audio';
import { HEROES } from '../content/heroes';
import { TIPS } from '../content/tips';
import { ACTIVITY_NAMES, applyGrade, CHAPTERS, chapterOf, currentLevel, GRADE_NAMES, LEVEL_NAMES, MAX_LEVEL, parentSetLevel, totalStars, unlockedLevel } from '../levels';
import { foxSVG } from '../pixel';
import { addExtraToday, DAY_LIMITS, dayLimitMin, EXTRA_MIN, limitKind, playedMinutes, resetPlayClock, setDayLimit, SITTING_LIMITS, todayMinutes } from '../playtime';
import { currentProfile, keepSaves, profileName, profiles, resetAll, save, state, today, totalBlocks, type ActivityId, type Grade } from '../state';
import { childrenCard } from './profiles';
import { decorChoice, setDecorChoice, type DecorChoice } from '../season';
import { bubble, h, modal, topBar } from '../ui';
import { THEME_IDS, THEMES } from '../content/themes';
import { chooseTheme, themeId } from '../theme';
import type { Ctx } from './types';
import { worldScene } from './worlds';
import { adaptationRows, alertsCard, checkInCard, fluencyCard, methodCard, more, setParentsTab, stayOnTab, tabToShow, type ParentsTab } from './parentsTools';
import { markParentsSeen } from './welcome';
import { APP_VERSION, markNewsRead, newsRead } from '../news';
import { newsCard, versionLine } from './news';

/** The voice: Pixel's recorded voice or one of the device's, and a sample to listen to. */
function voiceRow(ctx: Ctx): HTMLElement[] {
  // sentences that are recorded: the sample sounds like the game
  const sample = 'Bravo ! Touche le mot : avion !';
  const pick = h('select', { 'aria-label': 'Voix' });
  const using = h('p', { class: 'muted', role: 'status' }, '');
  const fill = () => {
    const list = voiceList();
    pick.replaceChildren(h('option', { value: '' }, 'Pixel (voix enregistrée)'), h('option', { value: DEVICE_AUTO }, 'Voix de l’appareil (la meilleure)'));
    for (const v of list) pick.append(h('option', { value: v.id }, v.online ? `${v.label} · en ligne` : v.label));
    const choice = voiceChoice();
    pick.value = choice === DEVICE_AUTO || list.some((v) => v.id === choice) ? choice : '';
    const device = currentVoice() ? `« ${currentVoice()} »` : 'aucune voix française sur cet appareil';
    using.textContent = !speechAvailable() ? 'Ce navigateur ne sait pas parler.' : pick.value === '' ? '' : `Voix utilisée : ${device}.`;
    using.hidden = !using.textContent;
  };
  fill();
  onVoices(() => {
    if (ctx.alive()) fill();
  });
  pick.onchange = () => {
    setVoiceChoice(pick.value);
    fill();
    void ctx.say(sample);
  };
  const listen = h('button', { class: 'btn small' }, 'Écouter');
  listen.onclick = () => {
    sfx.unlock();
    void ctx.say(sample);
  };
  return [h('div', { class: 'set-row' }, h('b', {}, 'Voix'), h('span', { class: 'set-ctl' }, pick, listen)), using];
}

/** About the voice, in the « Infos » tab. */
function voiceInfo(): HTMLElement {
  return more(
    'La voix de Pixel',
    h('p', {}, `La voix de Pixel est enregistrée (${recordedCount()} phrases) : elle est la même sur tous les appareils et marche sans connexion (elle se télécharge en arrière-plan à la première visite). Elle a été créée avec ElevenLabs (voix « Adina »), à partir des seules phrases du jeu.`),
    h(
      'p',
      {},
      'Les voix de l’appareil changent d’un téléphone ou d’un navigateur à l’autre. Pour une voix plus naturelle : sur iPhone ou iPad, Réglages › Accessibilité › Contenu énoncé › Voix › Français, puis téléchargez une voix « améliorée » ; sur Android, installez les voix françaises de « Services vocaux Google » ; sur ordinateur, Chrome propose « Google français » et Edge des voix « Natural ».',
    ),
    h('p', {}, 'Les voix marquées « en ligne » envoient les phrases de Pixel au service du navigateur pour les prononcer. Ce sont seulement les phrases du jeu, jamais le prénom de l’enfant.'),
  );
}

/** The Christmas decoration: by itself in December (to 6 January), always, or never. Per device. */
function decorRow(): HTMLElement[] {
  const pick = h('select', { 'aria-label': 'Décor de Noël' });
  const options: [DecorChoice, string][] = [
    ['', 'Du 1er décembre au 6 janvier'],
    ['noel', 'Toujours'],
    ['normal', 'Jamais'],
  ];
  for (const [v, label] of options) pick.append(h('option', { value: v }, label));
  pick.value = decorChoice();
  const saved = h('span', { class: 'saved', role: 'status' }, '');
  pick.onchange = () => {
    setDecorChoice(pick.value as DecorChoice);
    saved.textContent = '✓';
  };
  return [
    h('div', { class: 'set-row' }, h('b', {}, 'Décor de Noël'), h('span', { class: 'set-ctl' }, pick, saved)),
    h('p', { class: 'muted' }, 'Neige et bonnets : seul le décor change. Pour cet appareil.'),
  ];
}

/** Simple gate so a young child does not wander in: a multiplication from the times tables. */
export function parentGate(onOk: () => void): void {
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 6 + Math.floor(Math.random() * 4);
  const input = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', 'aria-label': `Résultat de ${a} fois ${b}`, class: 'gate-input', maxlength: '3' });
  const msg = h('p', { class: 'gate-msg', role: 'alert' }, '');
  const check = () => {
    if (Number(input.value.trim()) === a * b) {
      dlg.close();
      keepSaves(); // an adult is there to answer, if the browser asks
      onOk();
      return true;
    }
    msg.textContent = input.value.trim() ? 'Ce n’est pas la bonne réponse.' : 'Tapez le résultat.';
    input.select();
    return false;
  };
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    // the Enter key must not go on to press the button that gets the focus on the next screen
    e.preventDefault();
    check();
  });
  const dlg = modal({
    title: 'Espace parents',
    cls: 'gate-panel',
    body: [h('p', { class: 'gate-q' }, `Combien font ${a}\u00a0×\u00a0${b}\u00a0?`), input, msg],
    actions: [
      { label: 'Annuler' },
      {
        label: 'Entrer',
        cls: 'green',
        onClick: () => {
          check(); // closes the dialog itself when the answer is right
          return false;
        },
      },
    ],
  });
  setTimeout(() => input.focus(), 50);
}

/** Skills shown to the parents, grouped by the stats key prefixes the games use. */
const SKILLS: Record<ActivityId, { label: string; prefixes: string[]; chips?: boolean }[]> = {
  sounds: [
    { label: 'Syllabes à l’oral', prefixes: ['clap:'] },
    { label: 'Rimes', prefixes: ['rime:'] },
    { label: 'Premier son des mots', prefixes: ['onset:'] },
    { label: 'Les sons des mots (dernier son, entendre un son, fusionner, compter les sons)', prefixes: ['fin:', 'pho:', 'fus:', 'seg:'] },
    { label: 'Lettres, sons, syllabes et mots', prefixes: ['snd:'], chips: true },
    { label: 'Lire à voix haute (décodage)', prefixes: ['dec:'] },
    { label: 'Écrire avec des lettres (encodage)', prefixes: ['spell:'], chips: true },
    { label: 'Comprendre des phrases', prefixes: ['phrase:', 'devinette:'] },
  ],
  write: [
    { label: 'Capitales', prefixes: ['write:cap:'], chips: true },
    { label: 'Chiffres', prefixes: ['write:dig:'], chips: true },
    { label: 'Cursive', prefixes: ['write:cur:'], chips: true },
    { label: 'Reconnaître une lettre sous ses trois formes', prefixes: ['write:forms:'], chips: true },
  ],
  count: [
    { label: 'Dénombrer', prefixes: ['count:count:', 'count:give:'], chips: true },
    { label: 'Lire les chiffres', prefixes: ['count:numeral:'], chips: true },
    { label: 'Le rang (premier, deuxième…)', prefixes: ['count:ordinal:'] },
    { label: 'Reconnaître d’un coup d’œil', prefixes: ['count:flash:', 'count:frame:'], chips: true },
    { label: 'Comparer', prefixes: ['count:compare:', 'count:digits:'] },
    { label: 'La course des nombres (ligne numérique)', prefixes: ['count:race:'] },
    { label: 'Et encore un (tours-nombres)', prefixes: ['count:stick:'], chips: true },
    { label: 'Décomposer (la grotte, couper la tour, faire dix)', prefixes: ['count:hide:', 'count:break:', 'count:make10:'] },
    { label: 'Additions et problèmes', prefixes: ['count:add:', 'count:problem:', 'count:story:', 'count:double:'] },
    { label: 'Formes et longueurs', prefixes: ['count:shape:', 'count:length:', 'count:measure:'] },
    { label: 'Les nombres jusqu’à cent', prefixes: ['count:tens100:', 'count:byten:', 'count:line:'] },
    { label: 'Les nombres de 11 à 20', prefixes: ['count:tens:'], chips: true },
  ],
};

/** the stats of an activity's skills (or of one skill) */
const statsOf = (prefixes: string[]) => Object.entries(state.stats).filter(([k]) => prefixes.some((p) => k.startsWith(p)));

/** acquis / en cours / à revoir, as one bar */
function skillBar(entries: [string, { box: number }][]): HTMLElement {
  const byBox = [0, 0, 0, 0];
  for (const [, st] of entries) byBox[st.box]++;
  const bar = h('div', { class: 'skill-bar', role: 'img', 'aria-label': `${byBox[3]} acquis, ${byBox[2]} en cours, ${byBox[1]} à revoir` });
  for (const b of [3, 2, 1]) if (byBox[b]) {
    const seg = h('span', { class: `box${b}` });
    seg.style.flexGrow = String(byBox[b]);
    bar.append(seg);
  }
  return bar;
}

function skillRows(activity: ActivityId): HTMLElement {
  const list = h('div', { class: 'skills' });
  let any = false;
  for (const sk of SKILLS[activity]) {
    const entries = statsOf(sk.prefixes);
    if (!entries.length) continue;
    any = true;
    const acquired = entries.filter(([, st]) => st.box === 3).length;
    const row = h('div', { class: 'skill' }, h('div', { class: 'skill-head' }, h('span', {}, sk.label), h('span', { class: 'muted' }, `${acquired}/${entries.length} acquis`)), skillBar(entries));
    if (sk.chips) {
      const chips = h('div', { class: 'chips' });
      entries
        .sort(([ka, a], [kb, b]) => a.box - b.box || ka.localeCompare(kb, 'fr', { numeric: true }))
        .forEach(([k, st]) => {
          const label = k.split(':').pop() ?? k;
          chips.append(h('span', { class: `chip box${st.box}`, title: `${st.ok} réussi(s), ${st.ko} raté(s)` }, label));
        });
      row.append(chips);
    }
    list.append(row);
  }
  if (!any) list.append(h('p', { class: 'muted' }, 'Pas encore joué.'));
  return list;
}

/** « de Jade » when there are several children: each one has their own log and settings */
const whose = () => (profiles.list.length > 1 ? ` de ${profileName(currentProfile())}` : '');

function weekCard(): HTMLElement {
  const days: { label: string; min: number; good: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const log = state.history[today(d)];
    days.push({ label: ['D', 'L', 'M', 'M', 'J', 'V', 'S'][d.getDay()], min: Math.round((log?.ms ?? 0) / 60_000), good: log?.good ?? 0 });
  }
  const max = Math.max(10, ...days.map((d) => d.min));
  const chart = h('div', { class: 'week', role: 'img', 'aria-label': days.map((d) => `${d.min} min`).join(', ') });
  for (const d of days) {
    const bar = h('span', { class: 'week-bar' });
    bar.style.height = `${Math.round((d.min / max) * 100)}%`;
    chart.append(h('div', { class: 'week-day' }, h('span', { class: 'week-min' }, d.min ? String(d.min) : ''), h('div', { class: 'week-col' }, bar), h('span', {}, d.label)));
  }
  const played = days.filter((d) => d.min > 0 || d.good > 0).length;
  const minutes = days.reduce((n, d) => n + d.min, 0);
  const good = days.reduce((n, d) => n + d.good, 0);
  const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;
  return h(
    'section',
    { class: 'card week-card' },
    h('h2', {}, `Cette semaine${whose()}`),
    h('p', { class: 'week-sum' }, h('b', {}, `${plural(played, 'jour')} · ${minutes} min · ${plural(good, 'bonne')} réponse${good > 1 ? 's' : ''}`)),
    chart,
    h('p', { class: 'muted' }, `En tout : ${plural(totalStars(), 'étoile')} · ${state.heroes.done.length} ami${state.heroes.done.length > 1 ? 's' : ''} sur ${HEROES.length} · ${plural(totalBlocks(), 'bloc')} · ${plural(state.chests, 'coffre')}`),
  );
}

/** The class just chosen, said once the parents area is drawn again. */
let gradeNote = '';

export function parentsScreen(ctx: Ctx): void {
  // release notes not read yet on this device: a short note on « Suivi » leads to them, then they count as read
  const unread = !newsRead();
  markParentsSeen();
  markNewsRead();
  const plural = profiles.list.length > 1;

  // ------------------------------------------------ Suivi: what the child does, on one screen
  const activityRow = (activity: ActivityId) => {
    const title = ACTIVITY_NAMES[activity];
    const select = h('select', { 'aria-label': `Niveau ${title}` });
    LEVEL_NAMES[activity].forEach((name, i) => {
      const opt = h('option', { value: String(i + 1) }, `${i + 1}. ${name}`);
      if (i + 1 === currentLevel(activity)) opt.selected = true;
      select.append(opt);
    });
    const where = () => `niveau ${currentLevel(activity)} sur ${MAX_LEVEL[activity]}`;
    const info = () => `Chapitre « ${CHAPTERS[activity][chapterOf(activity, currentLevel(activity))]} » · le plus haut atteint : ${unlockedLevel(activity)}`;
    const whereEl = h('span', { class: 'act-level' }, where());
    const infoEl = h('p', { class: 'muted' }, info());
    const saved = h('span', { class: 'saved', role: 'status' }, '');
    let tipsEl = tipsOf(activity);
    select.onchange = () => {
      parentSetLevel(activity, Number(select.value));
      whereEl.textContent = where();
      infoEl.textContent = info();
      saved.textContent = '✓';
      tipsEl.replaceWith((tipsEl = tipsOf(activity)));
    };
    const entries = statsOf(SKILLS[activity].flatMap((sk) => sk.prefixes));
    const acquired = entries.filter(([, st]) => st.box === 3).length;
    return h(
      'details',
      { class: 'act' },
      h(
        'summary',
        {},
        h('span', { class: 'act-head' }, h('b', {}, title), whereEl, h('span', { class: 'muted act-acq' }, entries.length ? `${acquired}/${entries.length} acquis` : 'pas encore joué')),
        entries.length ? skillBar(entries) : '',
      ),
      h('div', { class: 'act-body' }, h('label', { class: 'field' }, 'Niveau en cours ', select, ' ', saved), infoEl, skillRows(activity), tipsEl),
    );
  };
  const tipsOf = (activity: ActivityId) => {
    const tips = TIPS[activity][chapterOf(activity, currentLevel(activity))] ?? [];
    return h('div', { class: 'tips' }, h('h3', {}, 'À faire ensemble, sans écran'), h('ul', {}, ...tips.map((t) => h('li', {}, t))));
  };
  const newsNote = () => {
    const read = h('button', { class: 'btn small' }, 'Lire');
    read.onclick = () => show('infos');
    return h('section', { class: 'card news-note' }, h('h2', {}, `Nouveau : version ${APP_VERSION}`), h('p', { class: 'muted' }, 'Ce qui a changé, dans l’onglet Infos.'), read);
  };
  const follow = () => [
    unread ? newsNote() : '',
    alertsCard() ?? '',
    weekCard(),
    h(
      'section',
      { class: 'card acts', 'aria-label': 'Les activités' },
      activityRow('sounds'),
      activityRow('write'),
      activityRow('count'),
      h('p', { class: 'muted legend' }, h('span', { class: 'chip box3' }, 'acquis'), ' ', h('span', { class: 'chip box2' }, 'en cours'), ' ', h('span', { class: 'chip box1' }, 'à revoir')),
    ),
    h('div', { class: 'tools' }, fluencyCard(), checkInCard()),
  ];

  // ------------------------------------------------ Réglages: one line per setting
  const gradeInfo = h('span', { class: 'saved', role: 'status' }, gradeNote);
  gradeNote = '';
  const gradeButtons = (['MS', 'GS', 'CP'] as Grade[]).map((g) => {
    const b = h('button', { class: `btn small${state.settings.grade === g ? ' green' : ''}`, 'aria-pressed': String(state.settings.grade === g) }, g);
    b.setAttribute('aria-label', GRADE_NAMES[g]);
    b.onclick = () => {
      // shown once the area is drawn again
      gradeNote = applyGrade(g) ? '✓ Niveaux avancés au début de cette classe.' : '✓ Classe enregistrée. Votre enfant est déjà plus loin : ses niveaux ne changent pas.';
      stayOnTab();
      ctx.go('parents');
    };
    return b;
  });

  // the child's world (the rewards' look: pieces, house, chest, Pixel's accessory)
  const worldButtons = THEME_IDS.map((id) => {
    const name = THEMES[id].title.replace(/ !$/, '');
    const b = h('button', { class: `world-card small${themeId() === id ? ' picked' : ''}`, 'data-monde': id, 'aria-label': name }, worldScene(id, 40), h('span', { class: 'world-name' }, name));
    b.onclick = () => {
      chooseTheme(id);
      stayOnTab();
      ctx.go('parents');
    };
    return b;
  });

  const limit = h('select', { 'aria-label': 'Temps de jeu' });
  for (const m of SITTING_LIMITS) {
    const opt = h('option', { value: String(m) }, m === 0 ? 'Pas de limite' : `${m} min`);
    if (m === state.settings.limitMin) opt.selected = true;
    limit.append(opt);
  }
  const limitSaved = h('span', { class: 'saved', role: 'status' }, '');
  limit.onchange = () => {
    state.settings.limitMin = Number(limit.value);
    save();
    limitSaved.textContent = '✓';
  };
  // daily limit, on top of the sitting
  const dayLimit = h('select', { 'aria-label': 'Temps de jeu par jour' });
  for (const m of DAY_LIMITS) {
    const opt = h('option', { value: String(m) }, m === 0 ? 'Pas de limite' : `${m} min`);
    if (m === dayLimitMin()) opt.selected = true;
    dayLimit.append(opt);
  }
  const daySaved = h('span', { class: 'saved', role: 'status' }, '');
  dayLimit.onchange = () => {
    setDayLimit(Number(dayLimit.value));
    daySaved.textContent = '✓';
  };
  const playInfo = h('span', {}, `Séance en cours : ${playedMinutes()} min`);
  const restart = h('button', { class: 'btn small' }, 'Remettre à zéro');
  restart.onclick = () => {
    resetPlayClock();
    playInfo.textContent = 'Séance en cours : 0 min';
  };

  const reset = h('button', { class: 'btn small danger' }, 'Tout effacer');
  reset.onclick = () =>
    modal({
      title: 'Tout effacer ?',
      body: [h('p', {}, `Les blocs, la maison, les héros coloriés, les niveaux et l’historique${whose()} seront effacés. Les réglages sont gardés.`)],
      actions: [
        { label: 'Annuler' },
        {
          label: 'Effacer',
          cls: 'danger',
          onClick: () => {
            resetAll();
            // the class is kept: start again at its first levels, not at level 1
            if (state.settings.grade) applyGrade(state.settings.grade);
            ctx.go('home');
          },
        },
      ],
    });

  const settings = () => [
    childrenCard(ctx),
    h(
      'section',
      { class: 'card' },
      h('div', { class: 'set-row' }, h('b', {}, plural ? `Classe de ${profileName(currentProfile())}` : 'Classe'), h('span', { class: 'set-ctl seg' }, ...gradeButtons)),
      gradeInfo,
      h('p', { class: 'muted' }, 'Fait démarrer chaque activité au bon endroit, sans jamais revenir en arrière.'),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, plural ? `Monde de ${profileName(currentProfile())}` : 'Le monde de l’enfant'),
      h('div', { class: 'world-list' }, ...worldButtons),
      more('Comment ça marche ?', h('p', {}, 'Change seulement l’habillage des récompenses : les pièces gagnées, la construction, le coffre et le costume de Pixel. Les exercices restent les mêmes. La construction déjà faite garde sa forme et prend l’apparence du nouveau monde.')),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, `Temps de jeu${whose()}`),
      h('div', { class: 'set-row' }, h('span', {}, 'Pause au bout de'), h('span', { class: 'set-ctl' }, limit, limitSaved)),
      h('div', { class: 'set-row' }, h('span', {}, 'Par jour, au plus'), h('span', { class: 'set-ctl' }, dayLimit, daySaved)),
      h('div', { class: 'set-row' }, playInfo, restart),
      h('div', { class: 'set-row' }, h('span', {}, `Aujourd’hui : ${todayMinutes()} min`)),
      more(
        'Comment ça marche ?',
        h('p', {}, `Quand le temps est écoulé, le jeu s’arrête sur un écran de pause : seul un adulte peut le relancer. La séance repart à zéro après 30 minutes sans jouer. Quand la limite du jour est atteinte, le jeu dit « À demain ». Deux minutes avant une limite, Pixel n’invite plus à commencer un nouveau jeu.${plural ? ' Chaque enfant a son propre réglage.' : ''}`),
        h('p', {}, 'Avant 6 ans, les autorités françaises conseillent un usage des écrans exceptionnel, avec des contenus éducatifs et un adulte à côté (commission « Enfants et écrans », 2024 ; ministère de la Santé, 2026). L’Organisation mondiale de la santé (2019) fixe au plus une heure d’écran par jour avant 5 ans, et moins, c’est mieux. Après 6 ans, on garde des règles claires, un temps limité et des pauses. Pour progresser ici, 10 à 15 minutes par jour suffisent.'),
      ),
    ),
    h('section', { class: 'card', id: 'adapt' }, h('h2', {}, 'Confort'), ...adaptationRows(), ...voiceRow(ctx), ...decorRow()),
    h(
      'section',
      { class: 'card' },
      h('div', { class: 'set-row' }, h('b', {}, plural ? `Recommencer à zéro pour ${profileName(currentProfile())}` : 'Recommencer à zéro'), reset),
      h('p', { class: 'muted' }, 'Blocs, maison, héros, niveaux et historique. Les réglages restent.'),
    ),
  ];

  // ------------------------------------------------ Infos: what one reads once
  const infos = () => [
    newsCard(ctx, unread),
    methodCard(),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, 'À propos'),
      voiceInfo(),
      h('p', {}, 'Aucune donnée de l’enfant ne quitte cet appareil : pas de compte, pas de publicité, pas de micro.'),
    ),
    versionLine(),
  ];

  // ------------------------------------------------ the tabs
  const TABS: [ParentsTab, string, () => (Node | string)[]][] = [
    ['follow', 'Suivi', follow],
    ['settings', 'Réglages', settings],
    ['infos', 'Infos', infos],
  ];
  const panel = h('div', { class: 'cards', role: 'tabpanel', id: 'parents-panel' });
  const tabs = TABS.map(([id, label]) => {
    const b = h('button', { class: 'ptab', role: 'tab', 'aria-controls': 'parents-panel', id: `tab-${id}` }, label);
    b.onclick = () => show(id);
    return b;
  });
  function show(id: ParentsTab): void {
    setParentsTab(id);
    TABS.forEach(([t], i) => tabs[i].setAttribute('aria-selected', String(t === id)));
    panel.setAttribute('aria-labelledby', `tab-${id}`);
    panel.replaceChildren(...TABS.find(([t]) => t === id)![2]());
    window.scrollTo(0, 0);
  }
  ctx.root.append(h('main', { class: 'screen parents-screen' }, topBar(() => ctx.go('home'), 'Parents'), h('nav', { class: 'ptabs', role: 'tablist', 'aria-label': 'Espace parents' }, ...tabs), panel));
  show(tabToShow());
}

/** Time is up: a calm screen. Only a parent can start again. The daily limit lasts until tomorrow. */
export function pauseScreen(ctx: Ctx): void {
  const day = limitKind() === 'day';
  const speech = day ? "C'est fini pour aujourd'hui ! Pixel va dormir. On rejoue demain !" : "C'est l'heure de faire une pause ! Pixel va faire une sieste. Reviens jouer plus tard !";
  const fox = h('button', { class: 'fox-btn sleeping', 'aria-label': 'Pixel dort', html: foxSVG(160, true) });
  fox.onclick = () => {
    sfx.unlock();
    void ctx.say(speech);
  };
  const parents = h('button', { class: 'btn' }, 'Parents');
  // the adult chooses: more time now, or the parents' area (the clock is not reset behind their back)
  parents.onclick = () =>
    parentGate(() =>
      modal({
        title: day ? 'Temps de jeu du jour terminé' : 'Temps de jeu terminé',
        body: [h('p', {}, day ? `${todayMinutes()} min de jeu aujourd’hui.` : `${playedMinutes()} min de jeu dans cette séance.`)],
        actions: [
          {
            label: day ? `Encore ${EXTRA_MIN} minutes` : 'Laisser rejouer',
            cls: 'green',
            onClick: () => {
              if (day) addExtraToday();
              resetPlayClock();
              ctx.go('home');
            },
          },
          { label: 'Espace parents', onClick: () => ctx.go('parents') },
        ],
      }),
    );
  ctx.root.append(
    h(
      'main',
      { class: `screen pause${day ? ' day-over' : ''}` },
      h('div', { class: 'topbar' }),
      h('div', { class: 'zzz', 'aria-hidden': 'true' }, 'Z z z'),
      h('div', { class: 'hero' }, fox, bubble(day ? 'À demain !' : "C'est l'heure de la pause !")),
      h('p', { class: 'pause-note' }, day ? 'Le temps de jeu de la journée est terminé.' : 'Le temps de jeu choisi est terminé.'),
      parents,
      h('div', { class: 'ground' }),
    ),
  );
  void ctx.say(speech);
}
