// Questions-réponses bibliques (v1.2) : un chat léger avec l'IA choisie par l'utilisateur (sa propre clé).
// Les conversations sont rangées dans « kv » sous « chat:<id> » : sauvegardées et synchronisées comme le reste.
// Les règles de l'IA restent celles de Lisaneo (ai.js : consigne générale, cadre et niveau biblique).
import { t } from './i18n.js';
import { all, get, put, remove } from './store.js';
import { ask } from './ai.js';
import { parseRef, refLabel } from './bible.js';
import { uid } from './ui.js';

export const MAX_CONVS = 20;   // conversations gardées (les plus anciennes sont effacées)
const MEMORY = 6;              // échanges précédents rappelés à l'IA
const CTX_CHARS = 6000;        // extrait du passage ouvert envoyé comme contexte

export async function listConvs() {
  return (await all('kv')).filter(r => String(r.id).startsWith('chat:') && r.value && Array.isArray(r.value.msgs))
    .map(r => ({ id: r.id, ...r.value })).sort((a, b) => (b.at || 0) - (a.at || 0));
}
export async function getConv(id) {
  const r = await get('kv', id);
  return r && r.value && Array.isArray(r.value.msgs) ? { id, ...r.value } : null;
}
export async function saveConv(c) {
  const { id, ...value } = c;
  await put('kv', { id, value: { ...value, at: Date.now() } });
  const convs = await listConvs();
  for (const old of convs.slice(MAX_CONVS)) await remove('kv', old.id);
}
export async function deleteConv(id) { await remove('kv', id); }
export function newConv(doc) {
  return { id: 'chat:' + uid(), title: '', docId: doc ? doc.id : null, docTitle: doc ? doc.title : null, msgs: [] };
}

// Références : la dernière ligne « Références : Jean 3:3-8 ; Tite 3:5 » est retirée du texte et devient des pastilles.
export function splitAnswer(raw) {
  const lines = String(raw || '').trim().split('\n');
  let refs = [];
  const i = lines.map(l => /^\s*\**\s*(Références|References)\s*\**\s*:/i.test(l)).lastIndexOf(true);
  if (i >= 0) {
    refs = lines[i].replace(/^[^:]*:\s*/, '').split(/\s*[;•]\s*/).map(s => s.replace(/[*.\s]+$/, '').trim()).filter(Boolean);
    lines.splice(i, 1);
  }
  const seen = new Set();
  refs = refs.map(s => parseRef(s)).filter(Boolean).filter(r => { const k = refLabel(r); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8)
    .map(r => ({ label: refLabel(r), book: r.book, chapter: r.chapter }));
  return { text: lines.join('\n').replace(/\*\*/g, '').trim(), refs };
}

function prompt(conv, doc, question) {
  const parts = [t(`Tu réponds dans le chat de questions-réponses bibliques de Lisaneo.
Consignes de réponse :
- 120 à 250 mots, en paragraphes courts, sans titres ni listes longues, sans Markdown.
- Appuie-toi sur le texte biblique ; si la Bible ne répond pas clairement, ou si tu n'es pas sûr, dis-le simplement.
- Pour une question débattue entre chrétiens, présente brièvement les lectures les plus courantes sans trancher abusivement.
- Si la question n'a aucun rapport avec la Bible ou le texte étudié, réponds en une phrase que ce chat est consacré à l'étude de la Bible et des textes.
- Termine par une dernière ligne qui commence exactement par « Références : », suivie des références bibliques réelles utilisées (de 1 à 6), séparées par des points-virgules, au format « Jean 3:16 » ou « Romains 8:28-30 », sans autre texte. S'il n'y en a aucune, n'écris pas cette ligne.`)];
  if (doc) parts.push(t('Texte ouvert par l’utilisateur (contexte de la question) : {title}', { title: doc.title }) + '\n<texte>\n' + String(doc.content || '').slice(0, CTX_CHARS) + '\n</texte>');
  const prev = conv.msgs.slice(-MEMORY * 2);
  if (prev.length) parts.push(t('Échanges précédents :') + '\n' + prev.map(m => (m.r === 'u' ? t('Question : ') : t('Réponse : ')) + m.t).join('\n'));
  parts.push(t('Nouvelle question : ') + question);
  return parts.join('\n\n');
}

// Pose la question, enregistre l'échange et renvoie la réponse découpée (texte + références).
export async function askChat(conv, doc, question) {
  const raw = await ask(prompt(conv, doc, question), { maxTokens: 2000 });
  const a = splitAnswer(raw);
  if (!a.text) throw new Error(t('L’IA n’a pas renvoyé de réponse. Réessaie.'));
  conv.msgs.push({ r: 'u', t: question }, { r: 'a', t: a.text, refs: a.refs });
  if (!conv.title) conv.title = question.length > 80 ? question.slice(0, 77) + '…' : question;
  await saveConv(conv);
  return a;
}
