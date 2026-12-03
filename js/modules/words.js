// Onglet « Mots » (v0.9) : le passage biblique mot à mot dans sa langue d'origine (hébreu, araméen, grec).
// Toucher un mot ouvre sa fiche : étymologie, première occurrence, évolution dans l'Écriture, perspective eschatologique.
import { t, LANG } from '../core/i18n.js';
import { h, icon, toast } from '../core/ui.js';
import { splitVerses } from '../core/bible.js';
import { docRef, docTranslation } from '../core/xref.js';
import { bookWords, bookFr, entry, isContentWord, strongLabel, addVocab, verseWords, verseFr, loadShowEn, showEn, setShowEn, translit, FR_SOURCE } from '../core/words.js';

// Case « Afficher l'anglais » (seulement quand l'appli est en français) ; redessine la vue au changement.
export function enToggle(redraw) {
  if (LANG !== 'fr') return null;
  const cb = h('input', { type: 'checkbox', checked: showEn() ? true : null, onchange: async () => { await setShowEn(cb.checked); redraw(); } });
  return h('label', { class: 'en-toggle no-print' }, cb, ' ', t('Afficher l’anglais'));
}

export default {
  id: 'mots', label: t('Mots'), icon: 'type', only: doc => doc.kind === 'bible',
  desc: t('Le passage mot à mot en hébreu, araméen ou grec. Touchez un mot pour ouvrir sa fiche : racine, première occurrence, évolution de l’Ancienne à la Nouvelle Alliance et perspective eschatologique.'),
  async render(el, ctx) {
    const { doc } = ctx;
    const r = docRef(doc);
    if (!r) {
      el.append(h('div', { class: 'card empty' }, icon('type', 40), h('p', {}, t('Référence du passage introuvable. Donnez au texte un titre comme « Jean 3:16-18 » (bouton Modifier dans l’onglet Lire).'))));
      return;
    }
    const box = h('div', {}, h('div', { class: 'spinner-wrap' }, h('div', { class: 'spinner' }), h('span', {}, t('Chargement du texte original…'))));
    el.append(box);
    let words, fr;
    try { [words, fr] = await Promise.all([bookWords(r.book), bookFr(r.book), loadShowEn()]); }
    catch (e) { box.replaceChildren(h('div', { class: 'card empty' }, h('p', {}, e.message))); return; }
    const lines = splitVerses(doc.content).filter(l => l.v && (!r.from || (l.v >= r.from && l.v <= r.to)));
    const tr = docTranslation(doc);
    const nums = lines.length ? lines.map(l => l.v) : Object.keys(words).filter(k => +k.split('.')[0] === r.chapter).map(k => +k.split('.')[1])
      .filter(v => !r.from || (v >= r.from && v <= r.to));
    const textOf = v => (lines.find(l => l.v === v) || {}).t || '';
    const he = r.book <= 39;
    const keys = new Set();
    const cards = [];
    for (const v of nums.slice(0, 60)) {
      const ws = verseWords(words, r.chapter, v, tr, r.book), fs = verseFr(fr, words, r.chapter, v, tr, r.book);
      ws.forEach(w => w[3] && keys.add(w[3]));
      cards.push(h('div', { class: 'card words-verse' },
        h('div', { class: 'words-head' }, h('b', { class: 'verse-ref' }, r.bookName + ' ' + r.chapter + ':' + v), ' ', h('span', { class: 'muted small' }, textOf(v))),
        ws.length ? h('div', { class: 'words-grid', dir: he ? 'rtl' : 'ltr' }, ws.map((w, i) => h(w[3] ? 'a' : 'span', {
          class: 'word', href: w[3] ? '#/mot/' + w[3] : null, title: w[3] ? t('Ouvrir la fiche de ce mot') : null },
          h('span', { class: 'w-orig', lang: he ? 'he' : 'grc', dir: he ? 'rtl' : 'ltr' }, w[0]),
          h('span', { class: 'w-x', dir: 'ltr' }, translit(w[1], w[3])),
          LANG === 'fr' ? h('span', { class: 'w-fr', dir: 'ltr' }, fs[i] || '·') : null,
          showEn() ? h('span', { class: 'w-g', dir: 'ltr', lang: 'en' }, w[2]) : null,
          w[3] ? h('span', { class: 'w-s', dir: 'ltr' }, strongLabel(w[3])) : null)))
          : h('p', { class: 'muted small' }, t('Pas de texte original pour ce verset.'))));
    }
    const redraw = () => { el.replaceChildren(); this.render(el, ctx); };
    box.replaceChildren(
      h('div', { class: 'row no-print', style: { marginBottom: '14px' } },
        h('button', { class: 'btn primary', onclick: async e => {
          const b = e.currentTarget; b.disabled = true;
          try {
            const list = [];
            for (const k of keys) { const en = await entry(k); if (en && isContentWord(en.m)) list.push(en); }
            const n = await addVocab(list);
            toast(n ? t('{n} mot(s) ajouté(s) aux flashcards « Vocabulaire biblique »', { n }) : t('Ces mots sont déjà dans vos flashcards'), n ? 'success' : 'info', 4500);
          } catch (err) { toast(err.message, 'error'); }
          b.disabled = false;
        } }, icon('cards', 18), t('Flashcards du vocabulaire de ce passage')),
        h('a', { class: 'btn', href: '#/mot' }, icon('search', 18), t('Chercher un mot ou un numéro Strong')), enToggle(redraw)),
      h('p', { class: 'muted small' }, LANG !== 'fr' ? (he ? t('Hébreu de droite à gauche. Sous chaque mot : translittération, sens en contexte (en anglais) et numéro Strong.') : t('Sous chaque mot : translittération, sens en contexte (en anglais) et numéro Strong.'))
        : (he ? t('Hébreu de droite à gauche. Sous chaque mot : translittération, mot de la Segond 1910 dans ce verset et numéro Strong.') : t('Sous chaque mot : translittération, mot de la Segond 1910 dans ce verset et numéro Strong.'))),
      ...cards,
      nums.length > 60 ? h('p', { class: 'muted small' }, t('Seuls les 60 premiers versets sont affichés.')) : null,
      h('p', { class: 'muted small' }, t('Texte original et analyse : STEPBible.org (Tyndale House, licence CC BY 4.0).'), LANG === 'fr' ? [' ', t(FR_SOURCE)] : null));
  }
};
