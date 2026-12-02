// Comparateur de versions : le passage verset par verset dans les traductions libres, à côté du texte du document.
import { h, icon } from '../core/ui.js';
import { TRANSLATIONS, fetchChapter, splitVerses } from '../core/bible.js';
import { docRef, docTranslation } from '../core/xref.js';
import { fold } from '../core/marks.js';

const SHORT = { ls1910: 'Segond 1910', darby: 'Darby', martin: 'Martin 1744' };
const wordsOf = s => (fold(s).match(/[a-z0-9œæ]+/g) || []);

export default {
  id: 'comparer', label: 'Comparer', icon: 'columns', only: doc => doc.kind === 'bible',
  desc: 'Le même passage dans les versions libres de droits (Segond 1910, Darby, Martin), verset par verset, à côté de votre texte.',
  async render(el, { doc }) {
    const r = docRef(doc);
    if (!r) {
      el.append(h('div', { class: 'card empty' }, icon('columns', 40), h('p', {}, 'Référence du passage introuvable. Donnez au texte un titre comme « Jean 3:16-18 » (bouton Modifier dans l’onglet Lire).')));
      return;
    }
    const own = splitVerses(doc.content).filter(l => l.v);
    const ownTr = docTranslation(doc);
    const ownIsFree = TRANSLATIONS.some(t => t.name === doc.version);
    const sources = [];
    if (own.length && !ownIsFree) sources.push({ id: 'own', name: doc.version || 'Votre texte' });
    for (const t of TRANSLATIONS) sources.push({ id: t.id, name: SHORT[t.id] || t.name });
    const on = new Set(sources.map(s => s.id));
    const diff = h('input', { type: 'checkbox', checked: true });
    const picks = h('div', { class: 'row no-print', style: { marginBottom: '6px' } }, sources.map(s => {
      const cb = h('input', { type: 'checkbox', checked: true });
      cb.addEventListener('change', () => { cb.checked ? on.add(s.id) : on.delete(s.id); draw(); });
      return h('label', { class: 'chip pick' }, cb, s.name);
    }));
    const box = h('div');
    el.append(h('p', { class: 'muted small' }, 'Passage : ' + r.bookName + ' ' + r.chapter + (r.from ? ':' + r.from + (r.to !== r.from ? '-' + r.to : '') : '')),
      picks, h('label', { class: 'check-line small no-print' }, diff, h('span', {}, 'Souligner les mots qui diffèrent de la première version affichée')),
      box);
    diff.addEventListener('change', () => draw());

    const texts = { own: Object.fromEntries(own.map(l => [l.v, l.t])) };
    const errors = {};
    box.append(h('div', { class: 'spinner-wrap' }, h('div', { class: 'spinner' }), h('span', {}, 'Chargement des versions…')));
    await Promise.all(TRANSLATIONS.map(async t => {
      try { texts[t.id] = Object.fromEntries((await fetchChapter(t.id, r.book, r.chapter)).map(v => [v.v, v.t])); }
      catch (e) { errors[t.id] = e.message; }
    }));
    const nums = [...new Set([...Object.keys(texts[ownTr] || {}), ...Object.keys(texts.own)].map(Number))].sort((a, b) => a - b)
      .filter(v => !r.from || (v >= r.from && v <= r.to));

    function draw() {
      const shown = sources.filter(s => on.has(s.id));
      box.replaceChildren(...shown.filter(s => errors[s.id]).map(s => h('p', { class: 'muted small' }, s.name + ' : ' + errors[s.id])));
      if (!nums.length) { box.append(h('div', { class: 'card empty' }, h('p', {}, 'Aucun verset à comparer pour cette référence.'))); return; }
      for (const v of nums) {
        const rows = shown.filter(s => texts[s.id] && texts[s.id][v]);
        if (!rows.length) continue;
        const base = new Set(wordsOf(texts[rows[0].id][v]));
        box.append(h('div', { class: 'card cmp-verse' },
          h('h3', {}, r.bookName + ' ' + r.chapter + ':' + v),
          rows.map((s, k) => h('div', { class: 'cmp-row' }, h('span', { class: 'cmp-label' }, s.name),
            h('p', { class: 'cmp-text' }, diff.checked && k > 0 ? texts[s.id][v].split(/(\s+)/).map(w => {
              const f = wordsOf(w);
              return f.length && f.some(x => !base.has(x)) ? h('span', { class: 'diff' }, w) : w;
            }) : texts[s.id][v])))));
      }
    }
    draw();
  }
};
