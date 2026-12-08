// Espace parents (protégé par une multiplication) : classe, semaine, progrès par compétence,
// idées à faire ensemble, méthode, voix, temps de jeu, remise à zéro.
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
import type { Ctx } from './types';
import { adaptationsCard, alertsCard, checkInCard, fluencyCard, methodCard } from './parentsTools';
import { markParentsSeen } from './welcome';
import { markNewsRead, newsRead } from '../news';
import { newsCard, versionLine } from './news';

/** The voice is the device's own: the parents can pick another one and listen to it. */
function voiceCard(ctx: Ctx): HTMLElement {
  // sentences that are recorded: the sample sounds like the game
  const sample = 'Bravo ! Touche le mot : avion !';
  const pick = h('select', { 'aria-label': 'Voix' });
  const using = h('p', { class: 'muted', role: 'status' }, '');
  const fill = () => {
    const list = voiceList();
    pick.replaceChildren(h('option', { value: '' }, 'Pixel (voix enregistrée)'), h('option', { value: DEVICE_AUTO }, 'Voix de l’appareil (la meilleure trouvée)'));
    for (const v of list) pick.append(h('option', { value: v.id }, v.online ? `${v.label} · en ligne` : v.label));
    const choice = voiceChoice();
    pick.value = choice === DEVICE_AUTO || list.some((v) => v.id === choice) ? choice : '';
    const device = currentVoice() ? `« ${currentVoice()} »` : 'aucune voix française sur cet appareil';
    using.textContent = !speechAvailable()
      ? 'Ce navigateur ne sait pas parler.'
      : pick.value === ''
        ? `Pixel parle avec sa voix enregistrée (${recordedCount()} phrases). Pour une phrase qui manque : ${device}.`
        : `Voix utilisée : ${device}.`;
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
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, 'Voix'),
    h('div', { class: 'grade-row' }, pick, listen),
    using,
    h(
      'p',
      { class: 'muted' },
      'La voix de Pixel est enregistrée : elle est la même sur tous les appareils et marche sans connexion (elle se télécharge en arrière-plan à la première visite). Elle a été créée avec ElevenLabs (voix « Adina »), à partir des seules phrases du jeu.',
    ),
    h(
      'p',
      { class: 'muted' },
      'Les voix de l’appareil changent d’un téléphone ou d’un navigateur à l’autre. Pour une voix plus naturelle : sur iPhone ou iPad, Réglages › Accessibilité › Contenu énoncé › Voix › Français, puis téléchargez une voix « améliorée » ou « premium » ; sur Android, installez les voix françaises du moteur « Services vocaux Google » ; sur ordinateur, Chrome propose « Google français » et Edge des voix « Natural ».',
    ),
    h('p', { class: 'muted' }, 'Les voix marquées « en ligne » envoient les phrases de Pixel au service du navigateur pour les prononcer. Ce sont seulement les phrases du jeu, jamais le prénom de l’enfant.'),
  );
}

/** The Christmas decoration: by itself in December (to 6 January), always, or never. Per device. */
function decorCard(): HTMLElement {
  const pick = h('select', { 'aria-label': 'Décor de Noël' });
  const options: [DecorChoice, string][] = [
    ['', 'Automatique : du 1er décembre au 6 janvier'],
    ['noel', 'Toujours'],
    ['normal', 'Jamais'],
  ];
  for (const [v, label] of options) pick.append(h('option', { value: v }, label));
  pick.value = decorChoice();
  const saved = h('span', { class: 'saved', role: 'status' }, '');
  pick.onchange = () => {
    setDecorChoice(pick.value as DecorChoice);
    saved.textContent = '✓ enregistré';
  };
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, 'Décor de Noël'),
    h('label', { class: 'field' }, 'Afficher : ', pick, ' ', saved),
    h(
      'p',
      { class: 'muted' },
      'Pixel et ses amis portent un bonnet, la neige tombe, une guirlande brille et le coffre devient un cadeau. Seul le décor change : les jeux, les textes et la voix restent les mêmes. Ce réglage vaut pour cet appareil.',
    ),
  );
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

function skillRows(activity: ActivityId): HTMLElement {
  const list = h('div', { class: 'skills' });
  let any = false;
  for (const sk of SKILLS[activity]) {
    const entries = Object.entries(state.stats).filter(([k]) => sk.prefixes.some((p) => k.startsWith(p)));
    if (!entries.length) continue;
    any = true;
    const byBox = [0, 0, 0, 0];
    for (const [, st] of entries) byBox[st.box]++;
    const total = entries.length;
    const bar = h('div', { class: 'skill-bar', role: 'img', 'aria-label': `${byBox[3]} acquis, ${byBox[2]} en cours, ${byBox[1]} à revoir` });
    for (const b of [3, 2, 1]) if (byBox[b]) {
      const seg = h('span', { class: `box${b}` });
      seg.style.flexGrow = String(byBox[b]);
      bar.append(seg);
    }
    const row = h('div', { class: 'skill' }, h('div', { class: 'skill-head' }, h('span', {}, sk.label), h('span', { class: 'muted' }, `${byBox[3]}/${total} acquis`)), bar);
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
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, `Cette semaine${whose()}`),
    h('p', {}, `${played} jour${played > 1 ? 's' : ''} de jeu, ${minutes} min, ${good} bonne${good > 1 ? 's' : ''} réponse${good > 1 ? 's' : ''}. Coffres ouverts en tout : ${state.chests}.`),
    chart,
    h('p', { class: 'muted' }, 'Le plus efficace : un peu chaque jour (10 à 15 minutes), plutôt qu’une longue séance.'),
  );
}

/** The class just chosen, said once the parents area is drawn again. */
let gradeNote = '';

export function parentsScreen(ctx: Ctx): void {
  // release notes not read yet on this device: « Quoi de neuf » comes first, then counts as read
  const unread = !newsRead();
  markParentsSeen();
  markNewsRead();
  const section = (activity: ActivityId) => {
    const title = ACTIVITY_NAMES[activity];
    const select = h('select', { 'aria-label': `Niveau ${title}` });
    LEVEL_NAMES[activity].forEach((name, i) => {
      const opt = h('option', { value: String(i + 1) }, `${i + 1}. ${name}`);
      if (i + 1 === currentLevel(activity)) opt.selected = true;
      select.append(opt);
    });
    const info = () => `Niveau le plus haut atteint : ${unlockedLevel(activity)} sur ${MAX_LEVEL[activity]} · chapitre « ${CHAPTERS[activity][chapterOf(activity, currentLevel(activity))]} »`;
    const infoEl = h('p', { class: 'muted' }, info());
    const saved = h('span', { class: 'saved', role: 'status' }, '');
    select.onchange = () => {
      parentSetLevel(activity, Number(select.value));
      infoEl.textContent = info();
      saved.textContent = '✓ enregistré';
      tipsEl.replaceWith((tipsEl = tipsOf(activity)));
    };
    let tipsEl = tipsOf(activity);
    return h(
      'section',
      { class: 'card' },
      h('h2', {}, title),
      h('label', { class: 'field' }, 'Niveau en cours ', select, ' ', saved),
      infoEl,
      h('h3', {}, 'Ce qui a été travaillé'),
      skillRows(activity),
      tipsEl,
    );
  };

  const tipsOf = (activity: ActivityId) => {
    const tips = TIPS[activity][chapterOf(activity, currentLevel(activity))] ?? [];
    return h('div', { class: 'tips' }, h('h3', {}, 'À faire ensemble, sans écran'), h('ul', {}, ...tips.map((t) => h('li', {}, t))));
  };

  // class of the child
  const gradeInfo = h('span', { class: 'saved', role: 'status' }, gradeNote);
  gradeNote = '';
  const gradeButtons = (['MS', 'GS', 'CP'] as Grade[]).map((g) => {
    const b = h('button', { class: `btn small${state.settings.grade === g ? ' green' : ''}` }, GRADE_NAMES[g]);
    b.onclick = () => {
      // shown once the area is drawn again
      gradeNote = applyGrade(g) ? '✓ Niveaux avancés au début de cette classe.' : '✓ Classe enregistrée. Votre enfant est déjà plus loin : ses niveaux ne changent pas.';
      ctx.go('parents');
    };
    return b;
  });

  // play-time limit
  const limit = h('select', { 'aria-label': 'Temps de jeu' });
  for (const m of SITTING_LIMITS) {
    const opt = h('option', { value: String(m) }, m === 0 ? 'Pas de limite' : `${m} minutes`);
    if (m === state.settings.limitMin) opt.selected = true;
    limit.append(opt);
  }
  const playInfo = h('p', { class: 'muted' }, `Temps joué dans cette séance : ${playedMinutes()} min.`);
  const limitSaved = h('span', { class: 'saved', role: 'status' }, '');
  limit.onchange = () => {
    state.settings.limitMin = Number(limit.value);
    save();
    limitSaved.textContent = '✓ enregistré';
  };
  // daily limit, on top of the sitting
  const dayLimit = h('select', { 'aria-label': 'Temps de jeu par jour' });
  for (const m of DAY_LIMITS) {
    const opt = h('option', { value: String(m) }, m === 0 ? 'Pas de limite' : `${m} minutes`);
    if (m === dayLimitMin()) opt.selected = true;
    dayLimit.append(opt);
  }
  const daySaved = h('span', { class: 'saved', role: 'status' }, '');
  dayLimit.onchange = () => {
    setDayLimit(Number(dayLimit.value));
    daySaved.textContent = '✓ enregistré';
  };
  const restart = h('button', { class: 'btn small' }, 'Remettre le compteur à zéro');
  restart.onclick = () => {
    resetPlayClock();
    playInfo.textContent = 'Temps joué dans cette séance : 0 min.';
  };

  const reset = h('button', { class: 'btn danger' }, 'Tout effacer');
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

  const done = state.heroes.done.length;
  ctx.root.append(
    h(
      'main',
      { class: 'screen parents-screen' },
      topBar(() => ctx.go('home'), 'Parents'),
      h(
        'div',
        { class: 'cards' },
        unread ? newsCard(ctx) : '',
        childrenCard(ctx),
        alertsCard() ?? '',
        h(
          'section',
          { class: 'card' },
          h('h2', {}, profiles.list.length > 1 ? `Classe : ${profileName(currentProfile())}` : 'Classe de l’enfant'),
          h('div', { class: 'grade-row' }, ...gradeButtons, gradeInfo),
          h('p', { class: 'muted' }, 'Fait démarrer chaque activité au bon endroit, sans jamais revenir en arrière. Les niveaux d’avant restent ouverts pour réviser.'),
        ),
        weekCard(),
        h(
          'section',
          { class: 'card' },
          h('h2', {}, 'En bref'),
          h('p', {}, `Étoiles : ${totalStars()} · Héros réveillés : ${done} sur ${HEROES.length} · Blocs en réserve : ${totalBlocks()}`),
          h(
            'p',
            { class: 'muted' },
            'Les étoiles gagnées dans les niveaux réveillent les héros (un nouveau toutes les 5 étoiles), que l’enfant colorie ensuite. Chaque partie finie rapporte 1 à 3 blocs selon les étoiles (1 seul quand la partie ne fait pas mieux que le record d’étoiles du niveau) ; les blocs servent à construire la maison. Un niveau se débloque quand l’enfant réussit 80 % des réponses du premier coup. Pastilles : ',
            h('span', { class: 'chip box3' }, 'acquis'),
            ' ',
            h('span', { class: 'chip box2' }, 'en cours'),
            ' ',
            h('span', { class: 'chip box1' }, 'à revoir'),
          ),
        ),
        fluencyCard(),
        checkInCard(),
        section('sounds'),
        section('write'),
        section('count'),
        methodCard(),
        adaptationsCard(),
        voiceCard(ctx),
        decorCard(),
        h(
          'section',
          { class: 'card' },
          h('h2', {}, `Temps de jeu${whose()}`),
          h('label', { class: 'field' }, 'Pause au bout de ', limit, ' ', limitSaved),
          h(
            'p',
            { class: 'muted' },
            `Quand le temps est écoulé, le jeu s’arrête sur un écran de pause : seul un adulte peut le relancer. Le compteur repart tout seul à zéro après 30 minutes sans jouer.${profiles.list.length > 1 ? ' Chaque enfant a son propre réglage.' : ''}`,
          ),
          playInfo,
          restart,
          h('label', { class: 'field' }, 'Par jour, au plus ', dayLimit, ' ', daySaved),
          h('p', {}, `Aujourd’hui : ${todayMinutes()} min de jeu.`),
          h(
            'p',
            { class: 'muted' },
            'L’Organisation mondiale de la santé (2019) conseille au plus une heure d’écran par jour avant 5 ans, et l’Académie américaine de pédiatrie environ une heure de programmes de qualité entre 2 et 5 ans, si possible avec un adulte. Quand la limite du jour est atteinte, le jeu dit « À demain » jusqu’au lendemain. Deux minutes avant une limite, Pixel n’invite plus à commencer un nouveau jeu.',
          ),
        ),
        unread ? '' : newsCard(ctx),
        h(
          'section',
          { class: 'card' },
          h('h2', {}, 'Réinitialiser'),
          h('p', { class: 'muted' }, `Efface les blocs, la maison, les héros, les niveaux et l’historique${profiles.list.length > 1 ? ` de ${profileName(currentProfile())}` : ''}.`),
          reset,
        ),
        h('p', { class: 'muted center' }, 'Aucune donnée de l’enfant ne quitte cet appareil : pas de compte, pas de publicité, pas de micro.'),
        versionLine(),
      ),
    ),
  );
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
