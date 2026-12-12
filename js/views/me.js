// Rubrique « Mon chemin » (v1.0, adoucie en v1.5.1) : ton aventure, badges à découvrir, réglages et guide.
import { h, icon, photoVar } from '../core/ui.js';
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

  // v1.5.1 : bandeau chaleureux, le rang reste discret (une petite ligne).
  const started = sc.points > 0 || c.days > 0;
  el.append(h('section', { class: 'hero photo', style: photoVar('collines-fleuries') },
    h('span', { class: 'kicker' }, icon('route', 16), t('Pas à pas')),
    h('h1', {}, started ? t('Ton aventure continue') : t('Ton aventure commence')),
    h('p', { class: 'rank-soft' }, r.name + ' · ' + (r.next ? t('{p} points · encore {d} pour devenir {next}', { p: fmtPts(sc.points), d: fmtPts(r.next - sc.points), next: r.nextName })
      : t('{p} points · rang le plus haut atteint !', { p: fmtPts(sc.points) }))),
    h('div', { class: 'progress light' }, h('i', { style: { width: r.pct + '%' } }))));

  const grid = h('div', { class: 'today-grid' });
  const left = h('div', { class: 'stack-col' }), right = h('div', { class: 'stack-col' });
  grid.append(left, right);
  el.append(grid);

  left.append(h('div', { class: 'tiles' },
    h('a', { class: 'card tile', href: '#/progres', 'data-rub': 'sun', 'data-tone': 'ambre' }, tileIc('flame', 'sun', true, 'ambre'), h('div', { class: 'tile-big' }, tn(sc.streak.streak, '{n} jour', '{n} jours')),
      h('span', { class: 'muted small' }, t('Jours de suite · ton plus beau : {b}', { b: sc.streak.best }))),
    h('a', { class: 'card tile', href: '#/progres', 'data-rub': 'rev', 'data-tone': 'corail' }, tileIc('quiz', 'rev', true, 'corail'), h('div', { class: 'tile-big' }, avg === null ? '—' : avg + ' %'),
      h('span', { class: 'muted small' }, t('Mes bonnes réponses'))),
    h('a', { class: 'card tile', href: '#/progres', 'data-rub': 'bib', 'data-tone': 'sarcelle' }, tileIc('calendar', 'bib', true, 'sarcelle'), h('div', { class: 'tile-big' }, c.days),
      h('span', { class: 'muted small' }, t('Jours de découverte'))),
    h('a', { class: 'card tile', href: '#/progres', 'data-rub': 'stu', 'data-tone': 'rose' }, tileIc('check', 'stu', true, 'rose'), h('div', { class: 'tile-big' }, c.mastered),
      h('span', { class: 'muted small' }, t('Cartes retenues')))));

  // Badges : trouvés en couleur, les autres « à découvrir » (petit cadeau, sans cadenas).
  left.append(h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Mes badges')),
      h('span', { class: 'chip' }, tn(sc.earned, '{n} trouvé', '{n} trouvés') + ' · ' + t('{n} à découvrir', { n: sc.badges.length - sc.earned }))),
    h('div', { class: 'card badges' }, sc.badges.map(b => h('div', { class: 'badge-item' + (b.on ? ' on' : ''), title: b.on ? t('Trouvé : {b}', { b: b.name }) : t('À découvrir : {b}', { b: b.name }) },
      h('span', { class: 'badge-ic' }, icon(b.on ? b.icon : 'gift', 22)), h('span', {}, b.name)))));

  // Comment gagner des points
  left.append(h('details', { class: 'card how-points' }, h('summary', {}, t('Comment avancer dans l’aventure ?')),
    h('ul', {},
      h('li', {}, t('Chaque jour de découverte : +{n}', { n: POINTS.day })),
      h('li', {}, t('Chaque bonne réponse à un quiz : +{n}', { n: POINTS.answer })),
      h('li', {}, t('Chaque carte revue : +{n}', { n: POINTS.card })),
      h('li', {}, t('Chaque jour d’un plan de lecture : +{n}', { n: POINTS.lecture })),
      h('li', {}, t('Chaque mot hébreu ou grec découvert : +{n}', { n: POINTS.mot })),
      h('li', {}, t('Chaque explication avec la méthode Feynman : +{n}', { n: POINTS.feynman })),
      h('li', {}, t('Chaque texte ajouté : +{n}', { n: POINTS.doc })),
      // v1.4 : parcours guidés.
      h('li', {}, t('Chaque étape d’un parcours de découverte : +{n}, et +{m} quand le parcours est terminé', { n: POINTS.etape, m: POINTS.parcours }))),
    h('p', { class: 'muted small', style: { margin: 0 } }, t('Les points sont calculés à partir de ton activité : ils sont les mêmes sur tous tes appareils synchronisés.'))));

  const row = (href, ic, tone, label, sub) => h('a', { class: 'list-row', href }, tileIc(ic, null, false, tone),
    h('div', { class: 'lr-text' }, h('b', {}, label), sub ? h('span', { class: 'muted small' }, sub) : null), icon('next'));
  const langName = (LANGS.find(l => l[0] === LANG) || [])[1];
  right.append(h('h2', { class: 'sec-h' }, t('Mon coin à moi')),
    h('div', { class: 'card list-card' },
      row('#/progres', 'chart', 'bleu', t('Mon aventure'), t('Ton calendrier, tes découvertes, ce que tu retiens')),
      row('#/reglages/profil', 'user', 'indigo', t('Mon profil de lecteur'), t('Ton niveau, pour que l’IA te parle juste')),
      row('#/reglages/objectif', 'flame', 'ambre', t('Mon rythme'), null),
      row('#/reglages/ia', 'spark', 'violet', t('Mon compagnon IA'), t('Facultatif, avec ta propre clé')),
      row('#/reglages/synchro', 'sync', 'sarcelle', t('Synchronisation entre appareils'), sync ? t('Activée') : t('Désactivée')),
      row('#/reglages/apparence', 'moon', 'lavande', t('Apparence, langue, taille du texte'), langName),
      row('#/reglages/sauvegarde', 'download', 'vert', t('Mes trésors à l’abri'), null),
      row('#/confidentialite', 'shield', 'framboise', t('Ta vie privée'), t('Ici, tout reste chez toi')),
      row('#/guide', 'help', 'ciel', t('Bien démarrer'), null)));
}
