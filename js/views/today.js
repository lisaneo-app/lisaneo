// Rubrique « Aujourd'hui » (v1.0) : ce qu'il y a à faire aujourd'hui, la série, le rang et la reprise.
import { h, icon } from '../core/ui.js';
import { t, tn } from '../core/i18n.js';
import { all } from '../core/store.js';
import { isDue } from '../core/srs.js';
import { getGoal, todayProgress } from '../core/goal.js';
import { activePlans } from '../core/plans.js';
import { getScore, fmtPts } from '../core/level.js';
import { todayCard } from './plans.js';
import { todayMystery } from './mysteries.js';
import { liveParcours, parcoursCard } from './parcours.js';
import { nextStep } from '../core/parcours.js';

// Pastille d'icône colorée (couleur de la rubrique indiquée, ou de la rubrique courante).
// v1.3.1 : tone = teinte propre à la fonction (voir TONES dans app.css) ; sans tone, la pastille prend la couleur de la rubrique.
export const tileIc = (name, rub, solid = true, tone = null) => h('span', { class: 'tile-ic' + (solid ? ' solid' : ''), 'data-rub': rub || null, 'data-tone': tone }, icon(name, 22));

// Carte « Mon rang » : points, rang, prochain palier et prochain badge (visible sur Aujourd'hui et dans Moi).
export function rankCard(sc, { compact = false } = {}) {
  const r = sc.rank;
  const nextBadge = sc.badges.find(b => !b.on);
  return h('a', { class: 'card rank-card' + (compact ? ' compact' : ''), href: '#/moi', 'data-rub': 'me' },
    h('div', { class: 'rank-top' },
      h('span', { class: 'rank-medal' }, icon('trophy', 24), h('b', {}, r.n)),
      h('div', { style: { flex: 1, minWidth: 0 } },
        h('div', { class: 'rank-name' }, t('Rang {n} · {name}', { n: r.n, name: r.name })),
        h('div', { class: 'muted small' }, r.next ? t('{p} points · encore {d} pour devenir {next}', { p: fmtPts(sc.points), d: fmtPts(r.next - sc.points), next: r.nextName })
          : t('{p} points · rang le plus haut atteint !', { p: fmtPts(sc.points) }))),
      h('span', { class: 'rank-badges', title: t('Badges gagnés') }, icon('star', 16), sc.earned + ' / ' + sc.badges.length)),
    h('div', { class: 'progress' }, h('i', { style: { width: r.pct + '%' } })),
    !compact && nextBadge ? h('div', { class: 'muted small', style: { marginTop: '8px' } }, t('Prochain badge : {b}', { b: nextBadge.name })) : null);
}

function goalRing(done, goal) {
  const pct = goal ? Math.min(100, Math.round(done / goal * 100)) : 0;
  return h('div', { class: 'ring', style: { '--p': pct }, role: 'img', 'aria-label': t('{p} % de l’objectif du jour', { p: pct }) }, h('span', {}, pct + ' %'));
}

export async function todayView(el) {
  const [docs, cards, goal, prog, plans, sc, paths] = await Promise.all([all('docs'), all('cards'), getGoal(), todayProgress(), activePlans(), getScore(), liveParcours()]);
  const titles = new Set(docs.map(d => d.id));
  const due = cards.filter(c => titles.has(c.docId) && isDue(c)).length;
  const reading = plans.filter(a => !a.finished);
  const st = sc.streak;
  const hour = new Date().getHours();
  const hello = hour < 12 ? t('Bonjour') : hour < 18 ? t('Bon après-midi') : t('Bonsoir');

  if (window.__ETUDE_PREVIEW) el.append(h('div', { class: 'card ai-note' }, h('p', { style: { margin: 0 } },
    t('Aperçu de démonstration : ici, la Bible en ligne, l’IA, la synchronisation, l’impression et l’installation sont bloquées par la page d’aperçu. Essaie le texte d’exemple ou colle un texte : tout le reste fonctionne. Toutes les fonctions marchent une fois l’application hébergée (voir le Guide).'))));

  // Carte principale du jour.
  const msg = !docs.length ? t('Commence par ajouter un texte : un passage de la Bible, un cours, un article…')
    : due ? tn(due, 'Tu as {n} carte à revoir aujourd’hui.', 'Tu as {n} cartes à revoir aujourd’hui.')
    : reading.length ? t('Ta lecture du jour t’attend.') : t('Aucune révision en attente : choisis un texte à approfondir.');
  const streakLine = h('div', { class: 'hero-streak' }, icon('flame', 18), h('span', {}, st.streak
    ? [h('b', {}, tn(st.streak, '{n} jour d’affilée', '{n} jours d’affilée')), ' · ', st.today ? t('bravo, ta série continue !') : t('étudie aujourd’hui pour la garder')]
    : t('Étudie aujourd’hui pour lancer ta série !').replace(' !', '\u00a0!')));
  el.append(h('section', { class: 'hero' },
    h('span', { class: 'kicker' }, icon('sun', 16), new Date().toLocaleDateString(document.documentElement.lang === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })),
    h('h1', {}, docs.length ? t('{h} !', { h: hello }) : t('Bienvenue sur Lisaneo !')),
    h('p', {}, msg),
    h('div', { class: 'row' },
      due ? h('a', { class: 'btn', href: '#/reviser' }, icon('cards'), t('Réviser maintenant')) : null,
      !docs.length ? h('a', { class: 'btn', href: '#/ajouter/demo' }, icon('play'), t('Essayer avec un texte d’exemple')) : null,
      h('a', { class: 'btn' + (due || !docs.length ? ' glass' : ''), href: '#/ajouter' }, icon('plus'), t('Ajouter un texte'))),
    streakLine));

  // Rang et points : bien visibles (choix de Berti, v1.0).
  const grid = h('div', { class: 'today-grid' });
  el.append(grid);
  const left = h('div', { class: 'stack-col' }), right = h('div', { class: 'stack-col' });
  grid.append(left, right);

  // À faire aujourd'hui
  const todo = [];
  if (goal) todo.push(h('a', { class: 'card goal-card', href: due ? '#/reviser' : '#/progres', 'data-rub': 'me' }, goalRing(prog.total, goal),
    h('div', { style: { flex: 1, minWidth: 0 } }, h('b', {}, prog.total >= goal ? t('🎉 Objectif du jour atteint !') : t('Objectif du jour')),
      h('div', { class: 'muted small' }, t('{n} / {g} cartes et questions', { n: Math.min(prog.total, 999), g: goal })))));
  if (due) todo.push(h('a', { class: 'card tile', href: '#/reviser', 'data-rub': 'rev', 'data-tone': 'rose' }, tileIc('cards', 'rev', true, 'rose'),
    h('div', { class: 'tile-big' }, due), h('b', {}, tn(due, 'carte à revoir', 'cartes à revoir')), h('span', { class: 'muted small' }, t('≈ {m} min', { m: Math.max(1, Math.round(due * 0.3)) }))));
  left.append(h('h2', { class: 'sec-h' }, t('À faire aujourd’hui')), ...todo);
  left.append(...reading.map(a => { const c = todayCard(a, () => { el.replaceChildren(); todayView(el); }, { home: true }); c.dataset.rub = 'bib'; return c; }));
  if (!reading.length) left.append(h('a', { class: 'card row link-card', href: '#/plans', 'data-rub': 'bib' }, tileIc('calendar', 'bib', true, 'sarcelle'),
    h('div', { style: { flex: 1, minWidth: 0 } }, h('b', {}, t('Lire la Bible chaque jour')), h('div', { class: 'muted small' }, t('Choisis un plan de lecture : Jean en 21 jours, les Psaumes en 30 jours…'))), icon('next')));

  // Parcours guidés en cours (v1.4) : les deux plus récents.
  left.append(...paths.filter(p => nextStep(p)).slice(0, 2).map(p => parcoursCard(p, { home: true })));

  // Trésor du jour (v1.1, quatre séries depuis v1.3).
  left.append(...await todayMystery());

  right.append(h('h2', { class: 'sec-h' }, t('Ma progression')), rankCard(sc));

  // Reprendre : les derniers textes ouverts.
  const recent = docs.slice().sort((a, b) => (b.lastOpened || b.updatedAt) - (a.lastOpened || a.updatedAt)).slice(0, 3);
  if (recent.length) right.append(h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Reprendre')), h('a', { class: 'small strong', href: '#/etudier', 'data-rub': 'stu' }, t('Tout voir'))),
    h('div', { class: 'card list-card', 'data-rub': 'stu' }, recent.map(d => {
      const dc = cards.filter(c => c.docId === d.id);
      const pct = dc.length ? Math.round(dc.filter(c => c.reps && c.interval >= 21).length / dc.length * 100) : null;
      return h('a', { class: 'list-row', href: '#/doc/' + d.id }, tileIc(d.kind === 'bible' ? 'book' : 'doc', d.kind === 'bible' ? 'bib' : 'stu', false),
        h('div', { class: 'lr-text' }, h('b', {}, d.title), h('span', { class: 'muted small' }, d.kind === 'bible' ? (d.version || t('Bible')) : t('Texte'))),
        pct !== null ? h('span', { class: 'chip' }, t('{p} % acquis', { p: pct })) : icon('next'));
    })));
}
