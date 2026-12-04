// Comparateur de versions : le passage verset par verset dans les traductions libres, à côté du texte du document.
import { t } from '../core/i18n.js';
import { h, icon } from '../core/ui.js';
import { TRANSLATIONS, fetchChapter, splitVerses } from '../core/bible.js';
import { docRef, docTranslation } from '../core/xref.js';
import { fold } from '../core/marks.js';
import { textLang } from '../core/speech.js';

const SHORT = { ls1910: t('Segond 1910'), darby: t('Darby'), martin: t('Martin 1744'), kjv: 'KJV' };
const wordsOf = s => (fold(s).match(/[a-z0-9œæ]+/g) || []);

export default {
  id: 'comparer', label: t('Comparer'), icon: 'columns', only: doc => doc.kind === 'bible',
  desc: t('Le même passage dans les versions libres de droits (Segond 1910, Darby, Martin, King James), verset par verset, à côté de ton texte.'),
  async render(el, { doc }) {
    const r = docRef(doc);
    if (!r) {
      el.append(h('div', { class: 'card empty' }, icon('columns', 40), h('p', {}, t('Référence du passage introuvable. Donne au texte un titre comme « Jean 3:16-18 » (bouton Modifier sous le texte, famille Lire).'))));
      return;
    }
    const own = splitVerses(doc.content).filter(l => l.v);
    const ownTr = docTranslation(doc);
    const ownIsFree = TRANSLATIONS.some(tr => tr.name === doc.version);
    const sources = [];
    const ownLang = (TRANSLATIONS.find(x => x.id === ownTr) || {}).lang || textLang(doc.content);
    if (own.length && !ownIsFree) sources.push({ id: 'own', name: doc.version || t('Ton texte'), lang: textLang(doc.content) });
    // Versions dans la langue du texte d'abord ; les mots différents ne sont marqués qu'entre versions de même langue.
    for (const tr of [...TRANSLATIONS].sort((a, b) => (b.lang === ownLang) - (a.lang === ownLang))) sources.push({ id: tr.id, name: SHORT[tr.id] || tr.name, lang: tr.lang });
    const on = new Set(sources.map(s => s.id));
    const diff = h('input', { type: 'checkbox', checked: true });
    const picks = h('div', { class: 'row no-print', style: { marginBottom: '6px' } }, sources.map(s => {
      const cb = h('input', { type: 'checkbox', checked: true });
      cb.addEventListener('change', () => { cb.checked ? on.add(s.id) : on.delete(s.id); draw(); });
      return h('label', { class: 'chip pick' }, cb, s.name);
    }));
    const box = h('div');
    el.append(h('p', { class: 'muted small' }, t('Passage : ') + r.bookName + ' ' + r.chapter + (r.from ? ':' + r.from + (r.to !== r.from ? '-' + r.to : '') : '')),
      picks, h('label', { class: 'check-line small no-print' }, diff, h('span', {}, t('Souligner les mots qui diffèrent de la première version affichée'))),
      box);
    diff.addEventListener('change', () => draw());

    const texts = { own: Object.fromEntries(own.map(l => [l.v, l.t])) };
    const errors = {};
    box.append(h('div', { class: 'spinner-wrap' }, h('div', { class: 'spinner' }), h('span', {}, t('Chargement des versions…'))));
    await Promise.all(TRANSLATIONS.map(async tr => {
      try { texts[tr.id] = Object.fromEntries((await fetchChapter(tr.id, r.book, r.chapter)).map(v => [v.v, v.t])); }
      catch (e) { errors[tr.id] = e.message; }
    }));
    const nums = [...new Set([...Object.keys(texts[ownTr] || {}), ...Object.keys(texts.own)].map(Number))].sort((a, b) => a - b)
      .filter(v => !r.from || (v >= r.from && v <= r.to));

    function draw() {
      const shown = sources.filter(s => on.has(s.id));
      box.replaceChildren(...shown.filter(s => errors[s.id]).map(s => h('p', { class: 'muted small' }, t('{a} : {b}', { a: s.name, b: errors[s.id] }))));
      if (!nums.length) { box.append(h('div', { class: 'card empty' }, h('p', {}, t('Aucun verset à comparer pour cette référence.')))); return; }
      for (const v of nums) {
        const rows = shown.filter(s => texts[s.id] && texts[s.id][v]);
        if (!rows.length) continue;
        const base = new Set(wordsOf(texts[rows[0].id][v]));
        box.append(h('div', { class: 'card cmp-verse' },
          h('h3', {}, r.bookName + ' ' + r.chapter + ':' + v),
          rows.map((s, k) => h('div', { class: 'cmp-row' }, h('span', { class: 'cmp-label' }, s.name),
            h('p', { class: 'cmp-text' }, diff.checked && k > 0 && s.lang === rows[0].lang ? texts[s.id][v].split(/(\s+)/).map(w => {
              const f = wordsOf(w);
              return f.length && f.some(x => !base.has(x)) ? h('span', { class: 'diff' }, w) : w;
            }) : texts[s.id][v])))));
      }
    }
    draw();
  }
};
