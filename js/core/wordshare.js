// Partage de l'étude d'un mot (v0.9.5) : notes, versets clés et synthèse IA voyagent dans un lien (#/partage-mot/…).
// Rien n'est ajouté sans l'accord de la personne qui reçoit ; ses propres notes ne sont jamais écrasées.
import { t } from './i18n.js';
import { get, put } from './store.js';
import { getWordNote, saveWordNote } from './wordnotes.js';
import { encodeData, decodeData } from './pack.js';
import { COLORS } from './marks.js';

export const KEY_RE = /^[HG]\d{4,5}[A-Z]?$/;
const MAX = { note: 5000, verses: 50, ai: 20000 };
const validVid = v => Number.isInteger(v) && v >= 1001001 && v <= 66999999 && Math.floor(v / 1e6) <= 66;

export async function buildWordShare(key, { note = true, verses = true, ai = true } = {}) {
  const wn = await getWordNote(key);
  const p = { lisaneo: 'mot', v: 1, key };
  if (note && wn.note.trim()) p.note = wn.note.slice(0, MAX.note);
  if (note && wn.color) p.color = wn.color;
  if (verses && wn.verses.length) p.verses = wn.verses.slice(0, MAX.verses);
  const s = ai && await get('outputs', 'mot:' + key);
  if (s && s.data && s.data.text) p.ai = { text: String(s.data.text).slice(0, MAX.ai), at: +s.data.at || Date.now() };
  return p;
}

// Ce qu'on peut partager pour ce mot (pour griser les cases vides).
export async function shareable(key) {
  const wn = await getWordNote(key), s = await get('outputs', 'mot:' + key);
  return { note: !!(wn.note.trim() || wn.color), verses: wn.verses.length > 0, ai: !!(s && s.data && s.data.text) };
}

export function checkWordShare(p) {
  if (!p || typeof p !== 'object' || p.lisaneo !== 'mot' || typeof p.key !== 'string' || !KEY_RE.test(p.key))
    throw new Error(t('Ce lien ne contient pas la découverte d’un mot.'));
  const out = { key: p.key };
  if (typeof p.note === 'string' && p.note.trim()) out.note = p.note.slice(0, MAX.note);
  if (COLORS.some(([c]) => c === p.color)) out.color = p.color;
  if (Array.isArray(p.verses)) out.verses = [...new Set(p.verses.filter(validVid))].slice(0, MAX.verses).sort((a, b) => a - b);
  if (p.ai && typeof p.ai.text === 'string' && p.ai.text.trim()) out.ai = { text: p.ai.text.slice(0, MAX.ai), at: Number.isFinite(+p.ai.at) ? +p.ai.at : Date.now() };
  return out;
}

export const encodeWordShare = p => encodeData(p);
export async function decodeWordShare(code) {
  let data;
  try { data = await decodeData(code); }
  catch { throw new Error(t('Ce lien est incomplet ou abîmé (certaines messageries coupent les liens trop longs). Demande à la personne de te le renvoyer.')); }
  return checkWordShare(data);
}
export const wordShareLink = code => location.origin + location.pathname + '#/partage-mot/' + code;

// Ajout aux notes de la personne qui reçoit : la note reçue s'ajoute à la suite, les versets se cumulent,
// la couleur et la synthèse ne sont reprises que si elle n'en a pas déjà.
export async function mergeWordShare(s) {
  const cur = await getWordNote(s.key);
  const patch = {};
  if (s.note && !cur.note.includes(s.note)) patch.note = cur.note.trim() ? cur.note.trimEnd() + '\n\n' + t('— Note reçue —') + '\n' + s.note : s.note;
  if (s.color && !cur.color) patch.color = s.color;
  if (s.verses) patch.verses = [...cur.verses, ...s.verses];
  if (Object.keys(patch).length) await saveWordNote(s.key, patch);
  let ai = false;
  if (s.ai && !(await get('outputs', 'mot:' + s.key))) {
    await put('outputs', { id: 'mot:' + s.key, docId: 'mot', module: s.key, data: { text: s.ai.text, at: s.ai.at, source: 'partage' } });
    ai = true;
  }
  return { note: !!patch.note, verses: s.verses ? s.verses.length : 0, ai };
}
