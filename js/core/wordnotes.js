// Notes, surlignage et versets clés d'un mot biblique (v0.9.4).
// Rangés dans « outputs » (id « motnote:H2617A ») : sauvegardés, exportés et synchronisés comme le reste.
import { get, put, all } from './store.js';
import { VOCAB_ID } from './words.js';

const id = key => 'motnote:' + key;
const EMPTY = { note: '', color: '', verses: [] };

export async function getWordNote(key) {
  const o = await get('outputs', id(key));
  return { ...EMPTY, ...(o && o.data) };
}

export async function saveWordNote(key, patch) {
  const data = { ...(await getWordNote(key)), ...patch, at: Date.now() };
  data.verses = [...new Set(data.verses || [])].sort((a, b) => a - b);
  await put('outputs', { id: id(key), docId: 'motnote', module: key, data });
  return data;
}

// Tous les mots annotés ou surlignés, du plus récent au plus ancien.
export async function allWordNotes() {
  return (await all('outputs')).filter(o => o.docId === 'motnote' && o.data && (o.data.note || o.data.color || (o.data.verses || []).length))
    .map(o => ({ key: o.module, ...EMPTY, ...o.data })).sort((a, b) => (b.at || 0) - (a.at || 0));
}

// Couleur de surlignage de chaque mot (pour l'onglet Mots des passages).
export async function wordColors() {
  return Object.fromEntries((await allWordNotes()).filter(n => n.color).map(n => [n.key, n.color]));
}

// Flashcards de vocabulaire : carte d'un mot et état de la révision.
export async function vocabCards() {
  return (await all('cards')).filter(c => c.docId === VOCAB_ID && c.vocab);
}
