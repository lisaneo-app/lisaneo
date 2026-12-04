import { h, icon, fmtDate, toast, confirmBox } from '../core/ui.js';
import { t, tn } from '../core/i18n.js';
import { all, removeDocsDeep, restoreDeleted } from '../core/store.js';
import { isDue, mastery } from '../core/srs.js';
import { wordCount } from '../core/text.js';
import { getGoal, todayProgress } from '../core/goal.js';
import { getStats } from '../core/streak.js';
import { activePlans } from '../core/plans.js';
import { todayCard } from './plans.js';

// Suppression de textes avec possibilité d'annuler pendant 10 secondes (v0.9.1).
export async function deleteWithUndo(ids, after) {
  const backup = await removeDocsDeep(ids);
  const n = backup.filter(([s]) => s === 'docs').length;
  toast(n > 1 ? t('{n} textes supprimés', { n }) : t('Texte supprimé'), 'info', 10000, { label: t('Annuler'), onClick: async () => {
    await restoreDeleted(backup); toast(n > 1 ? t('{n} textes restaurés', { n }) : t('Texte restauré'), 'success');
    if (after) after(true);
  } });
  if (after) after(false);
  return n;
}
export const deleteMsg = n => n > 1
  ? t('Supprimer ces {n} textes ainsi que leurs fiches, quiz et flashcards ? Si la synchronisation est active, ils seront aussi supprimés sur vos autres appareils.', { n })
  : t('Supprimer ce texte ainsi que ses fiches, quiz et flashcards ? Si la synchronisation est active, il sera aussi supprimé sur vos autres appareils.');

export async function libraryView(el) {
  const docs = (await all('docs')).sort((a, b) => (b.lastOpened || b.updatedAt) - (a.lastOpened || a.updatedAt));
  const cards = await all('cards');
  const due = cards.filter(c => isDue(c)).length;
  const hour = new Date().getHours();
  const hello = hour < 12 ? t('Bonjour') : hour < 18 ? t('Bon après-midi') : t('Bonsoir');

  const [goal, prog, st, plans] = await Promise.all([getGoal(), todayProgress(), getStats(), activePlans()]);
  const reading = plans.filter(a => !a.finished);
  // Série de jours d'étude (v0.9.5)
  const streakBox = st.streak ? h('a', { class: 'hero-streak', href: '#/progres', title: t('Ma série de jours d’étude') }, icon('flame', 18),
    h('b', {}, tn(st.streak, '{n} jour d’affilée', '{n} jours d’affilée')), st.today ? '' : h('span', {}, ' · ' + t('étudiez aujourd’hui pour la garder'))) : null;
  const goalBox = goal && docs.length ? h('a', { class: 'goal', href: due ? '#/reviser' : '#/progres', title: t('Objectif du jour : cartes révisées et questions de quiz') },
    h('div', { class: 'row between small', style: { flexWrap: 'nowrap' } }, h('span', {}, prog.total >= goal ? t('🎉 Objectif du jour atteint !') : t('Objectif du jour')),
      h('b', {}, Math.min(prog.total, 999) + ' / ' + goal)),
    h('div', { class: 'progress light' }, h('i', { style: { width: Math.min(100, prog.total / goal * 100) + '%' } }))) : null;
  el.append(h('section', { class: 'hero' },
    h('h1', {}, docs.length ? t('{h} !', { h: hello }) : t('Bienvenue sur Lisaneo !')),
    h('p', {}, due ? t(due > 1 ? '{n} cartes à réviser aujourd’hui.' : '{n} carte à réviser aujourd’hui.', { n: due }) : docs.length ? t('Aucune révision en attente. Choisissez un texte à approfondir.') : t('Commencez par ajouter un texte : un passage biblique, un cours, un article…')),
    h('div', { class: 'row' },
      due ? h('a', { class: 'btn', href: '#/reviser' }, icon('cards'), t('Réviser maintenant')) : null,
      h('a', { class: 'btn', href: '#/ajouter' }, icon('plus'), t('Ajouter un texte')),
      reading.length ? null : h('a', { class: 'btn', href: '#/plans' }, icon('calendar'), t('Plan de lecture')),
      h('a', { class: 'btn', href: '#/requetes' }, icon('spark'), t('Requêtes d’étude'))), goalBox, streakBox));
  // Lecture du jour des plans en cours (v0.9.5)
  el.append(...reading.map(a => todayCard(a, () => libraryView(clearEl(el)), { home: true })));

  if (window.__ETUDE_PREVIEW) el.append(h('div', { class: 'card ai-note' }, h('p', { style: { margin: 0 } },
    t('Aperçu de démonstration : ici, la Bible en ligne, l\u2019IA, la synchronisation, l\u2019impression et l\u2019installation sont bloquées par la page d\u2019aperçu. Essayez le texte d\u2019exemple ou collez un texte : tout le reste fonctionne. Toutes les fonctions marchent une fois l\u2019application hébergée (voir le Guide).'))));
  const wordsCard = () => {
    const q = h('input', { type: 'search', placeholder: t('Ex. : amour, grâce, H7225, agapē…'), 'aria-label': t('Chercher un mot de la Bible') });
    const go = () => { const v = q.value.trim(); location.hash = v ? '#/mot/q/' + encodeURIComponent(v) : '#/mot'; };
    q.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    return h('section', { class: 'card words-home' },
      h('div', { class: 'row', style: { flexWrap: 'nowrap', alignItems: 'flex-start' } }, h('div', { class: 'ic' }, icon('type')),
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('h2', { style: { margin: '0 0 4px' } }, t('Étudier un mot de la Bible')),
          h('p', { class: 'muted small', style: { margin: 0 } }, t('Hébreu et grec : racine, première occurrence, évolution de l’Ancienne à la Nouvelle Alliance, perspective eschatologique.')))),
      h('div', { class: 'row', style: { flexWrap: 'nowrap', marginTop: '12px' } }, q, h('button', { class: 'btn primary', onclick: go }, icon('search', 18), t('Chercher'))),
      h('div', { class: 'row small', style: { marginTop: '10px' } }, h('span', { class: 'muted' }, t('Exemples :')),
        [['H7225', 'רֵאשִׁית', t('commencement')], ['G26', 'ἀγάπη', t('amour')], ['H2617', 'חֶסֶד', t('bonté, grâce')]].map(([k, w, g]) =>
          h('a', { class: 'chip', href: '#/mot/' + k }, h('span', { lang: k[0] === 'H' ? 'he' : 'grc' }, w), ' · ' + g))));
  };

  if (!docs.length) {
    el.append(wordsCard());
    el.append(h('div', { class: 'card empty' }, icon('book', 44),
      h('h2', {}, t('Votre bibliothèque est vide')),
      h('p', {}, t('Ajoutez un passage de la Bible (Segond 1910, Darby, Martin) ou collez n’importe quel texte.')),
      h('a', { class: 'btn primary', href: '#/ajouter/demo' }, t('Essayer avec un texte d’exemple'))));
    return;
  }

  const search = h('input', { type: 'search', placeholder: t('Rechercher un texte…'), 'aria-label': t('Rechercher') });
  const list = h('div', { class: 'grid' });
  let selecting = false;
  const chosen = new Set();
  const bar = h('div', { class: 'card select-bar no-print', hidden: true });
  const refresh = () => libraryView(clearEl(el));
  const shown = () => { const q = search.value.trim().toLowerCase(); return docs.filter(d => !q || (d.title + ' ' + (d.tags || []).join(' ')).toLowerCase().includes(q)); };
  const drawBar = () => {
    bar.hidden = !selecting;
    if (!selecting) return;
    const vis = shown(), allOn = vis.length && vis.every(d => chosen.has(d.id));
    bar.replaceChildren(
      h('label', { class: 'row', style: { gap: '8px', cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: allOn, onchange: e => { vis.forEach(d => e.target.checked ? chosen.add(d.id) : chosen.delete(d.id)); draw(); } }), t('Tout cocher')),
      h('span', { class: 'muted small' }, t('{n} sélectionné(s)', { n: chosen.size })),
      h('div', { style: { flex: 1 } }),
      h('button', { class: 'btn danger small', disabled: !chosen.size, onclick: async () => {
        if (!await confirmBox(deleteMsg(chosen.size), t('Supprimer'), true)) return;
        await deleteWithUndo([...chosen], refresh);
      } }, icon('trash', 16), t('Supprimer la sélection ({n})', { n: chosen.size })),
      h('button', { class: 'btn ghost small', onclick: emptyAll }, t('Vider la bibliothèque')),
      h('button', { class: 'btn ghost small', onclick: () => { selecting = false; chosen.clear(); selBtn.classList.remove('on'); draw(); } }, t('Terminer')));
  };
  const emptyAll = async () => {
    if (!await confirmBox(t('Vider toute la bibliothèque ({n} textes) ? Les fiches, quiz et flashcards liés seront aussi supprimés, y compris sur vos appareils synchronisés. Vos réglages sont conservés.', { n: docs.length }), t('Vider la bibliothèque'), true)) return;
    await deleteWithUndo(docs.map(d => d.id), refresh);
  };
  const draw = () => {
    list.classList.toggle('selecting', selecting);
    list.replaceChildren(...shown().map(d => {
      const dc = cards.filter(c => c.docId === d.id);
      const learned = dc.filter(c => mastery(c) === 2).length;
      const pct = dc.length ? Math.round(learned / dc.length * 100) : 0;
      const open = () => { if (selecting) { chosen.has(d.id) ? chosen.delete(d.id) : chosen.add(d.id); draw(); } else location.hash = '#/doc/' + d.id; };
      return h('div', { class: 'card doc-item' + (chosen.has(d.id) ? ' chosen' : ''), tabindex: '0', role: selecting ? 'checkbox' : 'link', 'aria-checked': selecting ? String(chosen.has(d.id)) : null,
        onclick: open, onkeydown: e => { if (e.key === 'Enter' || (selecting && e.key === ' ')) { e.preventDefault(); open(); } } },
        selecting ? h('span', { class: 'doc-check' + (chosen.has(d.id) ? ' on' : ''), 'aria-hidden': 'true' }, chosen.has(d.id) ? icon('check', 16) : null) : null,
        h('div', { class: 'ic' + (d.kind === 'bible' ? ' bible' : '') }, icon(d.kind === 'bible' ? 'book' : 'doc')),
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('h3', {}, d.title),
          h('div', { class: 'muted small' }, (d.kind === 'bible' ? (d.version || t('Bible')) + ' · ' : '') + wordCount(d.content) + t(' mots · ') + fmtDate(d.createdAt)),
          dc.length ? h('div', { style: { marginTop: '8px' } }, h('div', { class: 'progress', title: pct + t(' % acquis') }, h('i', { style: { width: pct + '%' } })),
            h('div', { class: 'muted small' }, t('{n} cartes · {p} % acquises', { n: dc.length, p: pct }))) : null),
        selecting ? null : h('button', { class: 'btn icon ghost doc-del', title: t('Supprimer ce texte'), 'aria-label': t('Supprimer ce texte') + ' : ' + d.title,
          onclick: async e => { e.stopPropagation(); if (await confirmBox(deleteMsg(1), t('Supprimer'), true)) await deleteWithUndo([d.id], refresh); } }, icon('trash', 18)));
    }));
    drawBar();
  };
  search.addEventListener('input', draw);
  const selBtn = h('button', { class: 'btn small', onclick: () => { selecting = !selecting; if (!selecting) chosen.clear(); selBtn.classList.toggle('on', selecting); draw(); } }, icon('check', 16), t('Sélectionner'));
  el.append(wordsCard(), h('div', { class: 'row between', style: { margin: '20px 0 12px' } }, h('h2', { style: { margin: 0 } }, t('Ma bibliothèque')),
      h('div', { class: 'row' }, h('span', { class: 'muted small' }, docs.length + t(' texte(s)')),
        h('a', { class: 'btn small', href: '#/recherche' }, icon('search', 16), t('Rechercher dans mes textes')), selBtn)),
    docs.length > 4 ? h('div', { style: { marginBottom: '12px' } }, search) : '', bar, list);
  draw();
}
function clearEl(el) { el.replaceChildren(); return el; }
