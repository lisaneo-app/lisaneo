// Rubrique « Moi » (v1.0) : rang, points, badges, statistiques, réglages et guide.
import { h, icon } from '../core/ui.js';
import { t, tn, LANGS, LANG } from '../core/i18n.js';
import { all } from '../core/store.js';
import { getScore, fmtPts, POINTS } from '../core/level.js';
import { syncEnabled } from '../core/sync.js';
import { rankCard, tileIc } from './today.js';

export async function meView(el) {
  const [sc, acts, sync] = await Promise.all([getScore(), all('activity'), syncEnabled()]);
  const r = sc.rank, c = sc.counts;
  const quizzes = acts.filter(a => a.type === 'quiz' && a.total);
  const avg = quizzes.length ? Math.round(quizzes.reduce((s, a) => s + a.score / a.total, 0) / quizzes.length * 100) : null;

  el.append(h('section', { class: 'hero' },
    h('span', { class: 'kicker' }, icon('trophy', 16), t('Mon rang')),
    h('h1', {}, t('Rang {n} · {name}', { n: r.n, name: r.name })),
    h('p', {}, r.next ? t('{p} points · encore {d} pour devenir {next}', { p: fmtPts(sc.points), d: fmtPts(r.next - sc.points), next: r.nextName })
      : t('{p} points · rang le plus haut atteint !', { p: fmtPts(sc.points) })),
    h('div', { class: 'progress light' }, h('i', { style: { width: r.pct + '%' } }))));

  const grid = h('div', { class: 'today-grid' });
  const left = h('div', { class: 'stack-col' }), right = h('div', { class: 'stack-col' });
  grid.append(left, right);
  el.append(grid);

  left.append(h('div', { class: 'tiles' },
    h('a', { class: 'card tile', href: '#/progres', 'data-rub': 'sun', 'data-tone': 'ambre' }, tileIc('flame', 'sun', true, 'ambre'), h('div', { class: 'tile-big' }, tn(sc.streak.streak, '{n} jour', '{n} jours')),
      h('span', { class: 'muted small' }, t('Série en cours · record : {b}', { b: sc.streak.best }))),
    h('a', { class: 'card tile', href: '#/progres', 'data-rub': 'rev', 'data-tone': 'corail' }, tileIc('quiz', 'rev', true, 'corail'), h('div', { class: 'tile-big' }, avg === null ? '—' : avg + ' %'),
      h('span', { class: 'muted small' }, t('Réussite moyenne aux quiz'))),
    h('a', { class: 'card tile', href: '#/progres', 'data-rub': 'bib', 'data-tone': 'sarcelle' }, tileIc('calendar', 'bib', true, 'sarcelle'), h('div', { class: 'tile-big' }, c.days),
      h('span', { class: 'muted small' }, t('Jours d’étude au total'))),
    h('a', { class: 'card tile', href: '#/progres', 'data-rub': 'stu', 'data-tone': 'rose' }, tileIc('check', 'stu', true, 'rose'), h('div', { class: 'tile-big' }, c.mastered),
      h('span', { class: 'muted small' }, t('Cartes acquises')))));

  // Badges : gagnés en couleur, les autres en gris avec leur condition.
  left.append(h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Mes badges')), h('span', { class: 'chip' }, sc.earned + ' / ' + sc.badges.length)),
    h('div', { class: 'card badges' }, sc.badges.map(b => h('div', { class: 'badge-item' + (b.on ? ' on' : ''), title: b.on ? t('Gagné : {b}', { b: b.name }) : t('À gagner : {b}', { b: b.name }) },
      h('span', { class: 'badge-ic' }, icon(b.on ? b.icon : 'lock', 22)), h('span', {}, b.name)))));

  // Comment gagner des points
  left.append(h('details', { class: 'card how-points' }, h('summary', {}, t('Comment gagner des points ?')),
    h('ul', {},
      h('li', {}, t('Chaque jour d’étude : +{n}', { n: POINTS.day })),
      h('li', {}, t('Chaque bonne réponse à un quiz : +{n}', { n: POINTS.answer })),
      h('li', {}, t('Chaque carte révisée : +{n}', { n: POINTS.card })),
      h('li', {}, t('Chaque jour d’un plan de lecture : +{n}', { n: POINTS.lecture })),
      h('li', {}, t('Chaque mot hébreu ou grec étudié : +{n}', { n: POINTS.mot })),
      h('li', {}, t('Chaque explication avec la méthode Feynman : +{n}', { n: POINTS.feynman })),
      h('li', {}, t('Chaque texte ajouté : +{n}', { n: POINTS.doc })),
      // v1.4 : parcours guidés.
      h('li', {}, t('Chaque étape d’un parcours guidé : +{n}, et +{m} quand le parcours est terminé', { n: POINTS.etape, m: POINTS.parcours }))),
    h('p', { class: 'muted small', style: { margin: 0 } }, t('Les points sont calculés à partir de ton activité : ils sont les mêmes sur tous tes appareils synchronisés.'))));

  const row = (href, ic, tone, label, sub) => h('a', { class: 'list-row', href }, tileIc(ic, null, false, tone),
    h('div', { class: 'lr-text' }, h('b', {}, label), sub ? h('span', { class: 'muted small' }, sub) : null), icon('next'));
  const langName = (LANGS.find(l => l[0] === LANG) || [])[1];
  right.append(h('h2', { class: 'sec-h' }, t('Mon espace')),
    h('div', { class: 'card list-card' },
      row('#/progres', 'chart', 'bleu', t('Mes progrès'), t('Calendrier, activité, mémorisation')),
      row('#/reglages/profil', 'user', 'indigo', t('Mon profil d’étude'), t('Niveau biblique pour l’IA')),
      row('#/reglages/objectif', 'flame', 'ambre', t('Objectif et rappel'), null),
      row('#/reglages/ia', 'spark', 'violet', t('Intelligence artificielle'), t('Facultatif, avec ta propre clé')),
      row('#/reglages/synchro', 'sync', 'sarcelle', t('Synchronisation entre appareils'), sync ? t('Activée') : t('Désactivée')),
      row('#/reglages/apparence', 'moon', 'lavande', t('Apparence, langue, taille du texte'), langName),
      row('#/reglages/sauvegarde', 'download', 'vert', t('Sauvegarde et données'), null),
      row('#/guide', 'help', 'ciel', t('Guide d’utilisation'), null)));
}
