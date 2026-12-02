// Références croisées : données libres d'OpenBible.info (CC-BY), un petit fichier par livre,
// chargé seulement quand on en a besoin puis gardé hors ligne par le service worker.
import { t } from './i18n.js';
import { textLang } from './speech.js';
import { bookName, TRANSLATIONS, fetchChapter, parseRef } from './bible.js';

const cache = new Map();
export async function loadBookRefs(book) {
  if (!cache.has(book)) cache.set(book, fetch(`data/xref/${book}.json`).then(r => {
    if (!r.ok) throw new Error(t('Références croisées indisponibles (') + r.status + ').');
    return r.json();
  }).catch(e => { cache.delete(book); throw e.message ? e : new Error(t('Références croisées indisponibles hors connexion.')); }));
  return cache.get(book);
}

// « 43.3.16 », « 20.8.22-30 », « 43.3.16-4.2 » → objet référence
export function decode(s) {
  const [a, z] = s.split('-');
  const [b, c, v] = a.split('.').map(Number);
  let c2 = c, v2 = v;
  if (z) { const p = z.split('.').map(Number); if (p.length === 2) [c2, v2] = p; else v2 = p[0]; }
  return { book: b, bookName: bookName(b - 1), chapter: c, from: v, toChapter: c2, to: v2 };
}

export function label(r) {
  const base = r.bookName + ' ' + r.chapter + ':' + r.from;
  if (r.toChapter !== r.chapter) return base + '-' + r.toChapter + ':' + r.to;
  return r.to !== r.from ? base + '-' + r.to : base;
}

export async function refsFor(book, chapter, verse) {
  const all = await loadBookRefs(book);
  return (all[chapter + '.' + verse] || []).map(decode);
}

// Texte d'une référence dans une traduction (limité à 6 versets pour rester lisible).
export async function refText(tr, r) {
  const out = [];
  for (let c = r.chapter; c <= r.toChapter && out.length < 6; c++) {
    const vs = await fetchChapter(tr, r.book, c);
    for (const v of vs) {
      if (c === r.chapter && v.v < r.from) continue;
      if (c === r.toChapter && v.v > r.to) continue;
      out.push((r.toChapter !== r.chapter ? c + ':' : '') + v.v + ' ' + v.t);
      if (out.length >= 6) break;
    }
  }
  return out.join('\n');
}

// Référence d'un document biblique : champ « ref », sinon le titre.
export function docRef(doc) { return parseRef(doc.ref || '') || parseRef(doc.title || ''); }

// Traduction libre correspondant à la version du document (Segond 1910 par défaut).
export function docTranslation(doc) {
  const v = String(doc.version || '').toLowerCase();
  const tr = TRANSLATIONS.find(tr => v && (tr.name.toLowerCase() === v || v.includes(tr.id) || (tr.id === 'darby' && v.includes('darby')) || (tr.id === 'martin' && v.includes('martin')) || (tr.id === 'kjv' && /king james|kjv/.test(v))));
  return tr ? tr.id : textLang(doc.content) === 'en' ? 'kjv' : 'ls1910';
}
