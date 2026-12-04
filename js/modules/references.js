// Références croisées : pour chaque verset du passage, les passages liés les plus pertinents.
import { t } from '../core/i18n.js';
import { h, icon, toast, uid } from '../core/ui.js';
import { put } from '../core/store.js';
import { TRANSLATIONS, splitVerses } from '../core/bible.js';
import { docRef, docTranslation, loadBookRefs, refsFor, refText, label } from '../core/xref.js';

export default {
  id: 'references', label: t('Références'), icon: 'link', only: doc => doc.kind === 'bible',
  desc: t('Références croisées : pour chaque verset, les passages bibliques liés, classés par pertinence. Touche une référence pour lire le verset.'),
  async render(el, { doc }) {
    const r = docRef(doc);
    if (!r) {
      el.append(h('div', { class: 'card empty' }, icon('link', 40), h('p', {}, t('Référence du passage introuvable. Donne au texte un titre comme « Jean 3:16-18 » (bouton Modifier sous le texte, famille Lire).'))));
      return;
    }
    const tr = docTranslation(doc);
    const trName = (TRANSLATIONS.find(x => x.id === tr) || TRANSLATIONS[0]).name;
    const box = h('div', {}, h('div', { class: 'spinner-wrap' }, h('div', { class: 'spinner' }), h('span', {}, t('Chargement des références…'))));
    el.append(box, h('p', { class: 'muted small' }, t('Références croisées : OpenBible.info (licence CC-BY). Textes affichés : ') + trName + '.'));
    try { await loadBookRefs(r.book); }
    catch (e) { box.replaceChildren(h('div', { class: 'card empty' }, h('p', {}, e.message + t(' Vérifie ta connexion : les références de ce livre se chargent une fois, puis restent disponibles hors ligne.')))); return; }
    const lines = splitVerses(doc.content).filter(l => l.v && (!r.from || (l.v >= r.from && l.v <= r.to)));
    const verses = lines.length ? lines : Array.from({ length: r.from ? r.to - r.from + 1 : 0 }, (_, i) => ({ v: r.from + i, t: '' }));
    box.replaceChildren();
    if (!verses.length) { box.append(h('div', { class: 'card empty' }, h('p', {}, t('Aucun verset numéroté dans ce texte.')))); return; }
    let first = true;
    for (const l of verses) {
      const refs = await refsFor(r.book, r.chapter, l.v);
      const list = h('div', { class: 'xref-list' });
      const det = h('details', { class: 'card xref', open: first && refs.length ? true : null },
        h('summary', {}, h('b', { class: 'verse-ref' }, r.bookName + ' ' + r.chapter + ':' + l.v), ' ',
          h('span', { class: 'xref-preview' }, l.t.length > 90 ? l.t.slice(0, 90).trimEnd() + '…' : l.t), ' ',
          h('span', { class: 'chip' }, refs.length + t(' réf.'))), list);
      if (refs.length) first = false;
      list.append(...(refs.length ? refs.map(ref => {
        const out = h('div', { class: 'xref-text', hidden: true });
        const btn = h('button', { class: 'btn small xref-btn', 'aria-expanded': 'false', onclick: async () => {
          const open = out.hidden;
          out.hidden = !open; btn.setAttribute('aria-expanded', String(open));
          if (!open || out.dataset.loaded) return;
          out.replaceChildren(h('span', { class: 'muted small' }, t('Chargement…')));
          try {
            const txt = await refText(tr, ref);
            out.dataset.loaded = '1';
            out.replaceChildren(h('p', { class: 'reading small-reading' }, txt),
              h('button', { class: 'btn small ghost', onclick: async e => {
                e.currentTarget.disabled = true;
                await put('docs', { id: uid(), createdAt: Date.now(), tags: [], title: label(ref), kind: 'bible', version: trName, ref: label(ref), content: txt });
                toast(t('« {r} » ajouté à la bibliothèque', { r: label(ref) }), 'success');
              } }, icon('plus', 16), t('Ajouter à ma bibliothèque')));
          } catch (e) { out.replaceChildren(h('span', { class: 'muted small' }, e.message)); }
        } }, label(ref));
        return h('div', { class: 'xref-item' }, btn, out);
      }) : [h('p', { class: 'muted small' }, t('Pas de référence croisée pour ce verset.'))]));
      box.append(det);
    }
  }
};
