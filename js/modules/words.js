// Onglet « Mots » (v0.9) : le passage biblique mot à mot dans sa langue d'origine (hébreu, araméen, grec).
// Toucher un mot ouvre sa fiche : étymologie, première occurrence, évolution dans l'Écriture, perspective eschatologique.
import { t, LANG } from '../core/i18n.js';
import { h, icon, toast } from '../core/ui.js';
import { splitVerses } from '../core/bible.js';
import { docRef, docTranslation } from '../core/xref.js';
import { chapterLinks } from '../core/links.js';
import { wordColors } from '../core/wordnotes.js';
import { bookWords, bookFr, entry, isContentWord, strongLabel, addVocab, verseWords, verseFr, loadShowEn, showEn, setShowEn, translit, FR_SOURCE, frGloss, frGlosses, wordIndex, langLabel, kindLabel } from '../core/words.js';

// Bulle d'un mot (v0.9.3) : aperçu sans quitter le passage, puis « Ouvrir la fiche » ou « Flashcard ».
let bubbleEl = null;
function closeBubble() { if (bubbleEl) { bubbleEl.remove(); bubbleEl = null; document.removeEventListener('keydown', escClose); document.removeEventListener('pointerdown', outClose, true); } }
const escClose = ev => { if (ev.key === 'Escape') closeBubble(); };
const outClose = ev => { if (bubbleEl && !bubbleEl.contains(ev.target) && !ev.target.closest('.word')) closeBubble(); };
export async function openBubble(w, frHere, he) {
  closeBubble();
  const box = h('div', { class: 'word-bubble', role: 'dialog', 'aria-label': t('Aperçu du mot') },
    h('button', { class: 'icon-btn bubble-close', 'aria-label': t('Fermer'), onclick: closeBubble }, '×'),
    h('div', { class: 'bubble-orig', lang: he ? 'he' : 'grc', dir: he ? 'rtl' : 'ltr' }, w[0]),
    h('div', { class: 'bubble-x' }, translit(w[1], w[3]), ' · ', strongLabel(w[3])),
    h('div', { class: 'bubble-body' }, h('span', { class: 'muted small' }, t('Chargement…'))));
  bubbleEl = box; document.body.append(box);
  document.addEventListener('keydown', escClose); document.addEventListener('pointerdown', outClose, true);
  let e = null;
  try { e = await entry(w[3]); } catch {}
  if (bubbleEl !== box) return;
  const fg = LANG === 'fr' ? await frGloss(e ? e.key : w[3]) : '';
  const body = box.querySelector('.bubble-body');
  body.replaceChildren(...[
    LANG === 'fr' && frHere ? h('p', {}, h('span', { class: 'muted small' }, t('Dans ce verset (Segond) : ')), h('b', { class: 'w-fr' }, frHere)) : null,
    fg ? h('p', {}, h('span', { class: 'muted small' }, t('Traductions courantes : ')), fg) : null,
    showEn() ? h('p', { lang: 'en' }, h('span', { class: 'muted small' }, t('Anglais : ')), w[2] + (e && e.g && e.g !== w[2] ? ' · ' + e.g : '')) : null,
    e ? h('p', { class: 'muted small' }, (e.l !== w[0] ? [t('Forme de base : '), h('span', { lang: he ? 'he' : 'grc' }, e.l), ' · '] : null), langLabel(e), ' · ', kindLabel(e), ' · ', t('{n} occurrence(s)', { n: e.n })) : null,
    h('div', { class: 'row' },
      h('a', { class: 'btn primary small', href: '#/mot/' + (e ? e.key : w[3]), onclick: closeBubble }, icon('search', 16), t('Ouvrir la fiche')),
      e ? h('button', { class: 'btn small', onclick: async ev => {
        const b = ev.currentTarget; b.disabled = true; const n = await addVocab([e]); b.disabled = false;
        toast(n ? t('Ajouté aux flashcards « Vocabulaire biblique »') : t('Ce mot est déjà dans tes flashcards'), n ? 'success' : 'info');
      } }, icon('cards', 16), t('Flashcard')) : null)].filter(Boolean));
}
// Première traduction lisible (on saute « m », « l » : élisions de la Segond).
const firstGloss = s => { const a = String(s).split(', '); return a.find(x => x.length > 1) || a[0]; };
// La bulle se ferme quand on change d'écran (v1.6.1).
window.addEventListener('hashchange', () => closeBubble());

// Mots-clés d'un passage (v0.9.3) : noms, verbes et adjectifs répétés dans le passage et rares dans la Bible (score tf-idf).
async function keywords(all, he) {
  const idx = new Map();
  for (const L of ['H', 'G']) { try { for (const r of await wordIndex(L)) idx.set(r[0], r); } catch {} }
  const m = new Map();
  for (const [w, fr] of all) {
    const r = idx.get(w[3]); if (!r || !isContentWord(r[5])) continue;
    const x = m.get(w[3]) || { w, r, n: 0, fr: new Map() };
    x.n++; if (fr) x.fr.set(fr, (x.fr.get(fr) || 0) + 1); m.set(w[3], x);
  }
  const gl = LANG === 'fr' ? await frGlosses(he ? 'H' : 'G') : {};
  const list = [...m.values()].map(x => ({ ...x, s: x.n * Math.log(450000 / Math.max(1, x.r[4])) })).sort((a, b) => b.s - a.s).slice(0, 8);
  if (!list.length) return null;
  return h('div', { class: 'card keywords' }, h('h3', {}, icon('spark', 18), ' ', t('Mots-clés du passage')),
    h('p', { class: 'muted small' }, t('Les mots les plus marquants : répétés dans ce passage et plutôt rares dans la Bible. Touches-en un pour son aperçu.')),
    h('div', { class: 'row' }, list.map(x => {
      const fr = [...x.fr.entries()].sort((a, b) => b[1] - a[1])[0];
      return h('button', { class: 'chip kw-chip', onclick: () => openBubble(x.w, fr ? fr[0] : '', he) },
        h('span', { lang: he ? 'he' : 'grc', dir: he ? 'rtl' : 'ltr' }, x.r[1]), ' ',
        LANG === 'fr' && fr ? h('b', {}, fr[0]) : LANG === 'fr' && gl[x.r[0]] ? h('b', {}, firstGloss(gl[x.r[0]])) : h('span', { lang: 'en' }, x.r[3]),
        x.n > 1 ? h('span', { class: 'muted small' }, ' ×' + x.n) : null);
    })));
}

// Case « Afficher l'anglais » (seulement quand l'appli est en français) ; redessine la vue au changement.
export function enToggle(redraw) {
  if (LANG !== 'fr') return null;
  const cb = h('input', { type: 'checkbox', checked: showEn() ? true : null, onchange: async () => { await setShowEn(cb.checked); redraw(); } });
  return h('label', { class: 'en-toggle no-print' }, cb, ' ', t('Afficher l’anglais'));
}

export default {
  id: 'mots', label: t('Mots'), icon: 'type', only: doc => doc.kind === 'bible',
  desc: t('Le passage mot à mot en hébreu, araméen ou grec. Touche un mot pour ouvrir sa fiche : racine, première occurrence, évolution de l’Ancienne à la Nouvelle Alliance et perspective eschatologique.'),
  async render(el, ctx) {
    const { doc } = ctx;
    const r = docRef(doc);
    if (!r) {
      el.append(h('div', { class: 'card empty' }, icon('type', 40), h('p', {}, t('Référence du passage introuvable. Donne au texte un titre comme « Jean 3:16-18 » (bouton Modifier sous le texte, famille Lire).'))));
      return;
    }
    const box = h('div', {}, h('div', { class: 'spinner-wrap' }, h('div', { class: 'spinner' }), h('span', {}, t('Chargement du texte original…'))));
    el.append(box);
    let words, fr, gl;
    try { [words, fr, gl] = await Promise.all([bookWords(r.book), bookFr(r.book), r.book <= 39 ? frGlosses('H') : frGlosses('G'), loadShowEn()]); }
    catch (e) { box.replaceChildren(h('div', { class: 'card empty' }, h('p', {}, e.message))); return; }
    const lines = splitVerses(doc.content).filter(l => l.v && (!r.from || (l.v >= r.from && l.v <= r.to)));
    const tr = docTranslation(doc);
    const nums = lines.length ? lines.map(l => l.v) : Object.keys(words).filter(k => +k.split('.')[0] === r.chapter).map(k => +k.split('.')[1])
      .filter(v => !r.from || (v >= r.from && v <= r.to));
    const textOf = v => (lines.find(l => l.v === v) || {}).t || '';
    const he = r.book <= 39;
    const keys = new Set(), allWords = [];
    const colors = await wordColors().catch(() => ({}));
    const cards = [];
    for (const v of nums.slice(0, 60)) {
      const ws = verseWords(words, r.chapter, v, tr, r.book), fs = verseFr(fr, words, r.chapter, v, tr, r.book);
      ws.forEach((w, i) => { if (w[3]) { keys.add(w[3]); allWords.push([w, fs[i] || '']); } });
      cards.push(h('div', { class: 'card words-verse' },
        h('div', { class: 'words-head' }, h('b', { class: 'verse-ref' }, r.bookName + ' ' + r.chapter + ':' + v), ' ', h('span', { class: 'muted small' }, textOf(v))),
        ws.length ? h('div', { class: 'words-grid', dir: he ? 'rtl' : 'ltr' }, ws.map((w, i) => h(w[3] ? 'a' : 'span', {
          class: 'word' + (w[3] && colors[w[3]] ? ' hl-' + colors[w[3]] : ''), href: w[3] ? '#/mot/' + w[3] : null, title: w[3] ? t('Voir l’aperçu de ce mot') : null,
          onclick: w[3] ? ev => { ev.preventDefault(); openBubble(w, fs[i] || '', he); } : null },
          h('span', { class: 'w-orig', lang: he ? 'he' : 'grc', dir: he ? 'rtl' : 'ltr' }, w[0]),
          h('span', { class: 'w-x', dir: 'ltr' }, translit(w[1], w[3])),
          // Mot que la Segond ne traduit pas ici (article, pronom collé…) : son sens habituel, en italique.
          LANG === 'fr' ? (fs[i] ? h('span', { class: 'w-fr', dir: 'ltr' }, fs[i])
            : h('span', { class: 'w-fr soft', dir: 'ltr', title: t('Sens habituel : ce mot n’a pas d’équivalent propre dans la Segond à cet endroit') }, w[3] && gl[w[3]] ? firstGloss(gl[w[3]]) : '·')) : null,
          showEn() ? h('span', { class: 'w-g', dir: 'ltr', lang: 'en' }, w[2]) : null,
          w[3] ? h('span', { class: 'w-s', dir: 'ltr' }, strongLabel(w[3])) : null)))
          : h('p', { class: 'muted small' }, t('Pas de texte original pour ce verset.'))));
    }
    const redraw = () => { closeBubble(); el.replaceChildren(); this.render(el, ctx); };
    const kw = await keywords(allWords, he).catch(() => null);
    box.replaceChildren(...[
      h('div', { class: 'row no-print', style: { marginBottom: '14px' } },
        h('button', { class: 'btn primary', onclick: async e => {
          const b = e.currentTarget; b.disabled = true;
          try {
            const list = [];
            for (const k of keys) { const en = await entry(k); if (en && isContentWord(en.m)) list.push(en); }
            const n = await addVocab(list);
            toast(n ? t('{n} mot(s) ajouté(s) aux flashcards « Vocabulaire biblique »', { n }) : t('Ces mots sont déjà dans tes flashcards'), n ? 'success' : 'info', 4500);
          } catch (err) { toast(err.message, 'error'); }
          b.disabled = false;
        } }, icon('cards', 18), t('Flashcards du vocabulaire de ce passage')),
        h('a', { class: 'btn', href: '#/mot' }, icon('search', 18), t('Chercher un mot ou un numéro Strong')), enToggle(redraw)),
      h('p', { class: 'muted small' }, LANG !== 'fr' ? (he ? t('Hébreu de droite à gauche. Sous chaque mot : translittération, sens en contexte (en anglais) et numéro Strong.') : t('Sous chaque mot : translittération, sens en contexte (en anglais) et numéro Strong.'))
        : (he ? t('Hébreu de droite à gauche. Sous chaque mot : translittération, mot de la Segond 1910 dans ce verset et numéro Strong.') : t('Sous chaque mot : translittération, mot de la Segond 1910 dans ce verset et numéro Strong.'))),
      kw,
      ...cards,
      nums.length > 60 ? h('p', { class: 'muted small' }, t('Seuls les 60 premiers versets sont affichés.')) : null,
      chapterLinks(r.book, r.chapter),
      h('p', { class: 'muted small' }, t('Texte original et analyse : STEPBible.org (Tyndale House, licence CC BY 4.0).'), LANG === 'fr' ? [' ', t(FR_SOURCE)] : null)].filter(Boolean));
  }
};
