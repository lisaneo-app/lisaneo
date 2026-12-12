import { h, icon, fmtDate, toast, confirmBox } from '../core/ui.js';
import { t, tn } from '../core/i18n.js';
import { all, removeDocsDeep, restoreDeleted } from '../core/store.js';
import { isDue, mastery } from '../core/srs.js';
import { wordCount } from '../core/text.js';
import { tileIc } from './today.js';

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
  ? t('Supprimer ces {n} textes ainsi que leurs fiches, quiz et flashcards ? Si la synchronisation est active, ils seront aussi supprimés sur tes autres appareils.', { n })
  : t('Supprimer ce texte ainsi que ses fiches, quiz et flashcards ? Si la synchronisation est active, il sera aussi supprimé sur tes autres appareils.');

// Rubrique « Étudier » (v1.0) : tous mes textes, avec filtre, recherche et sélection multiple.
export async function libraryView(el) {
  const allDocs = (await all('docs')).sort((a, b) => (b.lastOpened || b.updatedAt) - (a.lastOpened || a.updatedAt));
  const cards = await all('cards');

  if (window.__ETUDE_PREVIEW && !allDocs.length) el.append(h('div', { class: 'card ai-note' }, h('p', { style: { margin: 0 } },
    t('Aperçu de démonstration : ici, la Bible en ligne, l’IA, la synchronisation, l’impression et l’installation sont bloquées par la page d’aperçu. Essaie le texte d’exemple ou colle un texte : tout le reste fonctionne. Toutes les fonctions marchent une fois l’application hébergée (voir le Guide).'))));

  if (!allDocs.length) {
    el.append(h('div', { class: 'card empty' }, h('img', { class: 'empty-photo', src: 'img/table-fenetre.webp', alt: '', loading: 'lazy' }),
      h('h2', {}, t('Ta bibliothèque est vide')),
      h('p', {}, t('Ajoute un passage de la Bible (Segond 1910, Darby, Martin) ou colle n’importe quel texte : un cours, un article, des notes…')),
      h('div', { class: 'row', style: { justifyContent: 'center' } },
        h('a', { class: 'btn primary', href: '#/ajouter' }, icon('plus', 18), t('Ajouter un texte')),
        h('a', { class: 'btn', href: '#/ajouter/demo' }, t('Essayer avec un texte d’exemple')))));
    return;
  }
  el.append(h('div', { class: 'photo-band slim' }, h('img', { src: 'img/amies-lecture.webp', alt: '', loading: 'lazy', style: { objectPosition: '50% 28%' } })));
  let kind = 'all';
  const kinds = [['all', t('Tout')], ['bible', t('Bible')], ['text', t('Autres textes')]];
  const filters = h('div', { class: 'row filters', role: 'radiogroup', 'aria-label': t('Filtrer') });
  const drawFilters = () => filters.replaceChildren(...kinds.map(([k, l]) => h('button', { type: 'button', class: 'chip-btn' + (k === kind ? ' on' : ''), role: 'radio', 'aria-checked': String(k === kind),
    onclick: () => { kind = k; drawFilters(); draw(); } }, l)));
  const docs = allDocs;
  const search = h('input', { type: 'search', placeholder: t('Rechercher un texte…'), 'aria-label': t('Rechercher') });
  const list = h('div', { class: 'grid' });
  let selecting = false;
  const chosen = new Set();
  const bar = h('div', { class: 'card select-bar no-print', hidden: true });
  const refresh = () => libraryView(clearEl(el));
  const shown = () => { const q = search.value.trim().toLowerCase(); return docs.filter(d => (kind === 'all' || (kind === 'bible') === (d.kind === 'bible')) && (!q || (d.title + ' ' + (d.tags || []).join(' ')).toLowerCase().includes(q))); };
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
    if (!await confirmBox(t('Vider toute la bibliothèque ({n} textes) ? Les fiches, quiz et flashcards liés seront aussi supprimés, y compris sur tes appareils synchronisés. Tes réglages sont conservés.', { n: docs.length }), t('Vider la bibliothèque'), true)) return;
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
          dc.length ? h('div', { style: { marginTop: '8px' } }, h('div', { class: 'progress', title: pct + t(' % retenu') }, h('i', { style: { width: pct + '%' } })),
            h('div', { class: 'muted small' }, t('{n} cartes · {p} % retenues', { n: dc.length, p: pct }))) : null),
        selecting ? null : h('button', { class: 'btn icon ghost doc-del', title: t('Supprimer ce texte'), 'aria-label': t('Supprimer ce texte') + ' : ' + d.title,
          onclick: async e => { e.stopPropagation(); if (await confirmBox(deleteMsg(1), t('Supprimer'), true)) await deleteWithUndo([d.id], refresh); } }, icon('trash', 18)));
    }));
    drawBar();
  };
  search.addEventListener('input', draw);
  const selBtn = h('button', { class: 'btn small', onclick: () => { selecting = !selecting; if (!selecting) chosen.clear(); selBtn.classList.toggle('on', selecting); draw(); } }, icon('check', 16), t('Sélectionner'));
  el.append(h('div', { class: 'row between', style: { margin: '0 0 12px' } }, h('h1', { style: { margin: 0 } }, t('Ma bibliothèque')),
      h('div', { class: 'row' }, h('span', { class: 'muted small' }, tn(docs.length, '{n} texte', '{n} textes')),
        h('a', { class: 'btn small', href: '#/recherche' }, icon('search', 16), t('Rechercher dans mes textes')), selBtn)),
    // v1.4 : parcours guidés.
    h('a', { class: 'card row link-card', href: '#/parcours', style: { marginBottom: '14px' } }, tileIc('route', 'stu', true, 'framboise'),
      h('div', { style: { flex: 1, minWidth: 0 } }, h('b', {}, t('Parcours de découverte')), h('div', { class: 'muted small' }, t('Explore un texte pas à pas : lire, observer, comprendre, mémoriser, appliquer.'))), icon('next')),
    h('div', { class: 'row between', style: { marginBottom: '12px', gap: '10px' } }, filters, docs.length > 4 ? h('div', { style: { flex: '1 1 220px', maxWidth: '360px' } }, search) : ''), bar, list);
  drawFilters();
  draw();
}
function clearEl(el) { el.replaceChildren(); return el; }
