// Rubrique « Bible » (v1.0) : lire un chapitre, plans de lecture, mots hébreux et grecs, requêtes d'étude, mystères (v1.1).
import { h, icon } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { all } from '../core/store.js';
import { activePlans } from '../core/plans.js';
import { todayCard } from './plans.js';
import { tileIc } from './today.js';
import { liveParcours, parcoursCard } from './parcours.js';
import { nextStep } from '../core/parcours.js';

function wordSearch() {
  const q = h('input', { type: 'search', placeholder: t('Ex. : amour, grâce, H7225, agapē…'), 'aria-label': t('Chercher un mot de la Bible') });
  const go = () => { const v = q.value.trim(); location.hash = v ? '#/mot/q/' + encodeURIComponent(v) : '#/mot'; };
  q.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  return h('section', { class: 'card words-home' },
    h('div', { class: 'row', style: { flexWrap: 'nowrap', alignItems: 'flex-start' } }, tileIc('type', 'bib'),
      h('div', { style: { flex: 1, minWidth: 0 } },
        h('h2', { style: { margin: '0 0 4px' } }, t('Étudier un mot de la Bible')),
        h('p', { class: 'muted small', style: { margin: 0 } }, t('Hébreu et grec : racine, première occurrence, évolution de l’Ancienne à la Nouvelle Alliance, perspective eschatologique.')))),
    h('div', { class: 'row', style: { flexWrap: 'nowrap', marginTop: '12px' } }, q, h('button', { class: 'btn primary', onclick: go }, icon('search', 18), t('Chercher'))),
    h('div', { class: 'row small', style: { marginTop: '10px' } }, h('span', { class: 'muted' }, t('Exemples :')),
      [['H7225', 'רֵאשִׁית', t('commencement')], ['G26', 'ἀγάπη', t('amour')], ['H2617', 'חֶסֶד', t('bonté, grâce')]].map(([k, w, g]) =>
        h('a', { class: 'chip', href: '#/mot/' + k }, h('span', { lang: k[0] === 'H' ? 'he' : 'grc' }, w), ' · ' + g))));
}

export async function bibleView(el) {
  const [docs, plans, paths] = await Promise.all([all('docs'), activePlans(), liveParcours()]);
  const bible = docs.filter(d => d.kind === 'bible').sort((a, b) => (b.lastOpened || b.updatedAt) - (a.lastOpened || a.updatedAt));
  const last = bible[0];
  const reading = plans.filter(a => !a.finished);

  el.append(h('section', { class: 'hero' },
    h('span', { class: 'kicker' }, icon('book', 16), last ? t('Continuer la lecture') : t('Lire la Bible')),
    h('h1', {}, last ? last.title : t('Ouvre un chapitre')),
    h('p', {}, last ? (last.version || t('Bible')) : t('Segond 1910, Darby, Martin, King James… choisis un livre et un chapitre.')),
    h('div', { class: 'row' },
      last ? h('a', { class: 'btn', href: '#/doc/' + last.id + '/lire' }, icon('book'), t('Lire')) : null,
      h('a', { class: 'btn' + (last ? ' glass' : ''), href: '#/ajouter/bible' }, icon('plus'), t('Ouvrir un chapitre')))));

  const grid = h('div', { class: 'today-grid' });
  const left = h('div', { class: 'stack-col' }), right = h('div', { class: 'stack-col' });
  grid.append(left, right);
  el.append(grid);

  left.append(wordSearch(),
    h('div', { class: 'tiles' },
      h('a', { class: 'card tile', href: '#/question' }, tileIc('chat', null, true, 'violet'), h('b', {}, t('Poser une question')), h('span', { class: 'muted small' }, t('L’IA répond avec ses références'))),
      h('a', { class: 'card tile', href: '#/mysteres' }, tileIc('key', null, true, 'ambre'), h('b', {}, t('Trésor du jour')), h('span', { class: 'muted small' }, t('Révélations, prophéties, versets difficiles…'))),
      h('a', { class: 'card tile', href: '#/plans' }, tileIc('calendar', null, true, 'sarcelle'), h('b', {}, t('Plans de lecture')), h('span', { class: 'muted small' }, t('Un peu chaque jour, avec une méditation guidée'))),
      h('a', { class: 'card tile', href: '#/requetes' }, tileIc('spark', null, true, 'lavande'), h('b', {}, t('Requêtes d’étude')), h('span', { class: 'muted small' }, t('Des questions prêtes pour l’IA'))),
      h('a', { class: 'card tile', href: '#/mot' }, tileIc('type', null, true, 'indigo'), h('b', {}, t('Mots hébreux et grecs')), h('span', { class: 'muted small' }, t('Recherche, fiches et mes mots'))),
      h('a', { class: 'card tile', href: '#/recherche' }, tileIc('search', null, true, 'ciel'), h('b', {}, t('Rechercher')), h('span', { class: 'muted small' }, t('Un mot dans tous tes textes')))),
    // v1.4 : parcours guidés d'étude.
    h('a', { class: 'card row link-card', href: '#/parcours' }, tileIc('route', null, true, 'framboise'),
      h('div', { style: { flex: 1, minWidth: 0 } }, h('b', {}, t('Parcours guidés')), h('div', { class: 'muted small' }, t('Étudie un passage pas à pas : lire, observer, comprendre, mémoriser, appliquer.'))), icon('next')));

  const pathsOn = paths.filter(p => nextStep(p) && p.kind === 'bible').slice(0, 2);
  if (pathsOn.length) right.append(h('h2', { class: 'sec-h' }, t('Mes parcours en cours')), ...pathsOn.map(p => parcoursCard(p)));
  if (reading.length) right.append(h('h2', { class: 'sec-h' }, t('Ma lecture du jour')), ...reading.map(a => todayCard(a, () => { el.replaceChildren(); bibleView(el); }, { home: true })));
  right.append(h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Mes passages')),
    bible.length > 5 ? h('a', { class: 'small strong', href: '#/etudier' }, t('Tout voir')) : null),
    bible.length ? h('div', { class: 'card list-card' }, bible.slice(0, 5).map(d => h('a', { class: 'list-row', href: '#/doc/' + d.id },
      tileIc('book', null, false), h('div', { class: 'lr-text' }, h('b', {}, d.title), h('span', { class: 'muted small' }, d.version || t('Bible'))), icon('next'))))
      : h('div', { class: 'card empty' }, icon('book', 40), h('p', {}, t('Les chapitres que tu ouvres apparaîtront ici.'))));
}
