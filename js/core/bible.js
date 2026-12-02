// Bible : livres (canon protestant, 66 livres), lecture des références, téléchargement de textes libres de droits.
// Source en ligne : API publique gratuite getBible (api.getbible.net). Les chapitres lus sont gardés en cache local.
// Segond 21 et autres versions sous licence : jamais embarquées, uniquement par import/collage personnel.
import { get, put } from './store.js';

export const TRANSLATIONS = [
  { id: 'ls1910', name: 'Louis Segond 1910', note: 'Libre de droits' },
  { id: 'darby', name: 'Darby (J.N.D.)', note: 'Libre de droits' },
  { id: 'martin', name: 'David Martin 1744', note: 'Libre de droits' }
];

// [nom, abréviations, nombre de chapitres]
export const BOOKS = [
  ['Genèse', 'gn gen', 50], ['Exode', 'ex exo', 40], ['Lévitique', 'lv lev', 27], ['Nombres', 'nb nomb', 36],
  ['Deutéronome', 'dt deut', 34], ['Josué', 'jos', 24], ['Juges', 'jg jug', 21], ['Ruth', 'rt ru', 4],
  ['1 Samuel', '1s 1sam', 31], ['2 Samuel', '2s 2sam', 24], ['1 Rois', '1r 1rois', 22], ['2 Rois', '2r 2rois', 25],
  ['1 Chroniques', '1ch 1chr', 29], ['2 Chroniques', '2ch 2chr', 36], ['Esdras', 'esd', 10], ['Néhémie', 'ne neh', 13],
  ['Esther', 'est', 10], ['Job', 'jb', 42], ['Psaumes', 'ps psa psaume', 150], ['Proverbes', 'pr prov', 31],
  ['Ecclésiaste', 'ec ecc eccl', 12], ['Cantique des cantiques', 'ct cant cantique', 8], ['Ésaïe', 'es esa isaie', 66],
  ['Jérémie', 'jr jer', 52], ['Lamentations', 'lm lam', 5], ['Ézéchiel', 'ez eze', 48], ['Daniel', 'dn dan', 12],
  ['Osée', 'os', 14], ['Joël', 'jl joe', 3], ['Amos', 'am', 9], ['Abdias', 'ab abd', 1], ['Jonas', 'jon', 4],
  ['Michée', 'mi mic', 7], ['Nahum', 'na nah', 3], ['Habakuk', 'ha hab', 3], ['Sophonie', 'so soph', 3],
  ['Aggée', 'ag agg', 2], ['Zacharie', 'za zac', 14], ['Malachie', 'ml mal', 4],
  ['Matthieu', 'mt mat', 28], ['Marc', 'mc mr', 16], ['Luc', 'lc lu', 24], ['Jean', 'jn jea', 21],
  ['Actes', 'ac act', 28], ['Romains', 'rm rom', 16], ['1 Corinthiens', '1co 1cor', 16], ['2 Corinthiens', '2co 2cor', 13],
  ['Galates', 'ga gal', 6], ['Éphésiens', 'ep eph', 6], ['Philippiens', 'ph phil', 4], ['Colossiens', 'col', 4],
  ['1 Thessaloniciens', '1th 1thes', 5], ['2 Thessaloniciens', '2th 2thes', 3], ['1 Timothée', '1tm 1tim', 6],
  ['2 Timothée', '2tm 2tim', 4], ['Tite', 'tt tit', 3], ['Philémon', 'phm phlm', 1], ['Hébreux', 'he heb', 13],
  ['Jacques', 'jc jac', 5], ['1 Pierre', '1p 1pi', 5], ['2 Pierre', '2p 2pi', 3], ['1 Jean', '1jn 1jean', 5],
  ['2 Jean', '2jn 2jean', 1], ['3 Jean', '3jn 3jean', 1], ['Jude', 'jd jud', 1], ['Apocalypse', 'ap apo', 22]
];

const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

export function findBook(name) {
  const f = fold(name);
  if (!f) return -1;
  let i = BOOKS.findIndex(([n, ab]) => fold(n) === f || ab.split(' ').some(a => fold(a) === f));
  if (i >= 0) return i;
  i = BOOKS.findIndex(([n]) => fold(n).startsWith(f));
  return i;
}

// « Jean 3:16-18 », « Ps 23 », « 1 Co 13 », « Romains 8:28 ».
export function parseRef(ref) {
  const m = String(ref).trim().match(/^((?:[1-3]\s*)?[A-Za-zÀ-ÿ. ]+?)\s*(\d+)(?:\s*[:.,]\s*(\d+)(?:\s*-\s*(\d+))?)?$/);
  if (!m) return null;
  const b = findBook(m[1].replace(/\./g, ''));
  if (b < 0) return null;
  const ch = +m[2];
  if (ch < 1 || ch > BOOKS[b][2]) return null;
  const v1 = m[3] ? +m[3] : null;
  const v2 = m[4] ? +m[4] : v1;
  if (v1 && v2 < v1) return null;
  return { book: b + 1, bookName: BOOKS[b][0], chapter: ch, from: v1, to: v2 };
}

export function refLabel(r) {
  return r.bookName + ' ' + r.chapter + (r.from ? ':' + r.from + (r.to && r.to !== r.from ? '-' + r.to : '') : '');
}

const clean = t => String(t || '').replace(/<[^>]*>/g, '').replace(/\s+[HG]\d{1,5}\b/g, '').replace(/\s+/g, ' ').trim();

export async function fetchChapter(tr, book, chapter) {
  const key = `local:bible:${tr}:${book}:${chapter}`;
  const cached = await get('kv', key);
  if (cached) return cached.value;
  const url = `https://api.getbible.net/v2/${tr}/${book}/${chapter}.json`;
  let res;
  try { res = await fetch(url); }
  catch { throw new Error('Pas de connexion au service biblique en ligne. Vérifiez Internet, ou collez le texte vous-même.'); }
  if (!res.ok) throw new Error('Passage introuvable pour cette version (' + res.status + ').');
  const j = await res.json();
  const verses = (j.verses || []).map(v => ({ v: v.verse, t: clean(v.text) }));
  if (!verses.length) throw new Error('Chapitre vide dans cette version.');
  await put('kv', { id: key, value: verses }, { silent: true });
  return verses;
}

export async function fetchPassage(tr, ref) {
  const r = typeof ref === 'string' ? parseRef(ref) : ref;
  if (!r) throw new Error('Référence non reconnue. Exemple : « Jean 3:16-21 » ou « Psaume 23 ».');
  const verses = await fetchChapter(tr, r.book, r.chapter);
  const sel = r.from ? verses.filter(v => v.v >= r.from && v.v <= r.to) : verses;
  if (!sel.length) throw new Error('Ces versets n’existent pas dans ce chapitre.');
  return { ref: r, verses: sel, text: sel.map(v => v.v + ' ' + v.t).join('\n') };
}

// Repère « 16 Car Dieu… » ligne par ligne : utile pour les flashcards de versets.
export function splitVerses(text) {
  return String(text).split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^(\d{1,3})\s+(.*)$/);
    return m ? { v: +m[1], t: m[2] } : { v: null, t: l };
  });
}
