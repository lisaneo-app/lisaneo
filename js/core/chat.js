// Discuter avec ton compagnon (v1.2, refait en v1.6) : un chat léger avec l'IA choisie par l'utilisateur (sa propre clé).
// Les conversations sont rangées dans « kv » sous « chat:<id> » : sauvegardées et synchronisées comme le reste.
// Les règles de l'IA restent celles de Lisaneo (ai.js : consigne générale, cadre et niveau biblique).
// v1.6 : le texte sur lequel on travaille (chapitre de la Bible ou texte de la bibliothèque) sert de contexte ;
// l'IA peut proposer des actions (ligne « Actions : … ») que l'appli transforme en boutons, choisies dans une liste fermée.
// Sans IA, Lisaneo répond lui-même avec des passages et des outils (themes.js).
import { t } from './i18n.js';
import { all, get, put, remove } from './store.js';
import { ask } from './ai.js';
import { parseRef } from './bible.js';
import { localAnswer } from './themes.js';
import { uid } from './ui.js';

export const MAX_CONVS = 20;   // conversations gardées (les plus anciennes sont effacées)
const MEMORY = 6;              // échanges précédents rappelés à l'IA
const CTX_CHARS = 6000;        // extrait du texte en cours envoyé comme contexte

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

// v1.6.3 : résumé d'une conversation pour « Mes conversations » : nombre d'échanges et dernière question posée
// (le titre ne reprend que la première question : une question posée ensuite restait invisible).
export function convInfo(c) {
  const qs = (c && Array.isArray(c.msgs) ? c.msgs : []).filter(m => m && m.r === 'u' && m.t);
  const lastQ = qs.length > 1 ? String(qs[qs.length - 1].t).trim() : '';
  return { n: qs.length, lastQ: lastQ.length > 90 ? lastQ.slice(0, 87) + '…' : lastQ };
}
export function convMeta(c) {
  const { n } = convInfo(c);
  return n > 1 ? t('{n} échanges', { n }) : '';
}

// ctx : { type: 'bible', b, c, tr } ou { type: 'doc', id } ; title = libellé affiché (« Jean 8 »).
export function newConv(ctx, title) {
  return { id: 'chat:' + uid(), title: '', ctx: ctx || null, docId: ctx && ctx.type === 'doc' ? ctx.id : null, docTitle: title || null, msgs: [] };
}

// ---------- Actions proposées sous une réponse ----------
// Liste fermée : tout mot inconnu est ignoré (rien ne casse si l'IA se trompe).
// k : lire (réf.), mot (terme), observer, mots, surligner, fiche, carte, quiz, cartes, comparer, parcours (réf. facultative), plans, recherche (terme).
const ACT_WORDS = {
  lire: 'lire', read: 'lire', mot: 'mot', word: 'mot', observer: 'observer', observe: 'observer', mots: 'mots', words: 'mots', hebreu: 'mots', grec: 'mots',
  surligner: 'surligner', highlight: 'surligner', fiche: 'fiche', sheet: 'fiche', summary: 'fiche', carte: 'carte', map: 'carte', mindmap: 'carte',
  quiz: 'quiz', defi: 'quiz', challenge: 'quiz', cartes: 'cartes', flashcards: 'cartes', comparer: 'comparer', compare: 'comparer',
  parcours: 'parcours', journey: 'parcours', plans: 'plans', plan: 'plans', recherche: 'recherche', search: 'recherche'
};
const NEEDS_REF = new Set(['lire']);
const NEEDS_WORD = new Set(['mot', 'recherche']);
const foldW = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const toRef = r => [r.book, r.chapter, r.from || 0, r.to || 0].filter(Boolean);

export function parseActions(line) {
  const out = [], seen = new Set();
  for (let part of String(line).split(/\s*[;•|]\s*/)) {
    part = part.replace(/[*«»"“”]/g, '').replace(/[.\s]+$/, '').trim();
    const m = part.match(/^([A-Za-zÀ-ÿ-]+)\s*(.*)$/);
    if (!m) continue;
    const k = ACT_WORDS[foldW(m[1])];
    if (!k) continue;
    const rest = m[2].trim();
    const a = { k };
    if (NEEDS_WORD.has(k)) { if (!rest || rest.length > 40) continue; a.w = rest; }
    else if (rest) { const r = parseRef(rest); if (r) a.ref = toRef(r); else if (NEEDS_REF.has(k)) continue; }
    else if (NEEDS_REF.has(k)) continue;
    const key = k + (a.ref || '') + (a.w || '');
    if (seen.has(key)) continue;
    seen.add(key); out.push(a);
  }
  return out.slice(0, 6);
}

// Lignes finales « Références : … » et « Actions : … » : retirées du texte, transformées en liens et en boutons.
export function splitAnswer(raw) {
  const lines = String(raw || '').trim().split('\n');
  let refs = [], acts = [], rawRefs = [];
  const find = re => lines.map(l => re.test(l)).lastIndexOf(true);
  const ia = find(/^\s*\**\s*Actions\s*\**\s*:/i);
  if (ia >= 0) { acts = parseActions(lines[ia].replace(/^[^:]*:\s*/, '')); lines.splice(ia, 1); }
  const ir = find(/^\s*\**\s*(Références|References)\s*\**\s*:/i);
  if (ir >= 0) {
    rawRefs = lines[ir].replace(/^[^:]*:\s*/, '').split(/\s*[;•]\s*/).map(s => s.replace(/[*.\s]+$/, '').trim()).filter(Boolean);
    lines.splice(ir, 1);
  }
  const seen = new Set();
  refs = rawRefs.map(s => ({ s, r: parseRef(s) })).filter(x => x.r).filter(x => { const k = toRef(x.r).join('.'); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8)
    .map(x => toRef(x.r));
  return { text: lines.join('\n').replace(/\*\*/g, '').trim(), refs, acts };
}

// Pendant l'affichage progressif : le texte déjà lisible, sans les lignes finales « Références » et « Actions »
// (ni le début d'une de ces lignes en train d'arriver), qui deviendront des liens et des boutons à la fin.
const TAIL = /^\s*\**\s*(Références|References|Actions)\s*\**\s*:/i;
export function liveText(raw) {
  const lines = String(raw || '').split('\n');
  const cut = lines.findIndex(l => TAIL.test(l));
  if (cut >= 0) lines.length = cut;
  else {
    const last = lines[lines.length - 1].replace(/[*\s]/g, '').toLowerCase();
    if (last && ['références:', 'references:', 'actions:'].some(w => w.startsWith(last) || last.startsWith(w.slice(0, -1)))) lines.pop();
  }
  return lines.join('\n').replace(/\*\*/g, '').trim();
}

function prompt(conv, ctxDoc, question) {
  const parts = [t(`Tu es « Ton compagnon Lisaneo » : tu réponds dans le chat de Lisaneo, une application pour savourer la Bible et tout texte.
Consignes de réponse :
- 120 à 250 mots, en paragraphes courts, sur un ton chaleureux et simple (tutoiement), sans titres ni listes longues, sans Markdown.
- Appuie-toi sur le texte biblique ; si la Bible ne répond pas clairement, ou si tu n'es pas sûr, dis-le simplement.
- Pour une question débattue entre chrétiens, présente brièvement les lectures les plus courantes sans trancher abusivement.
- Si la question n'a aucun rapport avec la Bible ou le texte étudié, réponds en une phrase que ce chat est consacré à la Bible et aux textes étudiés.
- Avant-dernière ligne : elle commence exactement par « Références : », suivie des références bibliques réelles utilisées (de 1 à 6), séparées par des points-virgules, au format « Jean 3:16 » ou « Romains 8:28-30 », sans autre texte. S'il n'y en a aucune, n'écris pas cette ligne.
- Dernière ligne : elle commence exactement par « Actions : », suivie de 2 à 5 suggestions pour continuer dans Lisaneo, séparées par des points-virgules, choisies UNIQUEMENT parmi : « lire <référence> », « mot <un mot important, en français> », « observer », « mots », « surligner <référence> », « fiche », « carte », « quiz », « parcours ». Sans référence, observer, mots, fiche, carte, quiz et parcours portent sur le texte en cours ; tu peux aussi ajouter un chapitre (« observer Jean 8 »). Exemple : « Actions : lire Jean 8:12 ; mot lumière ; observer ; fiche ».`)];
  if (ctxDoc) parts.push(t('L’utilisateur discute du texte qu’il lit en ce moment : {title}', { title: ctxDoc.title }) + '\n<texte>\n' + String(ctxDoc.content || '').slice(0, CTX_CHARS) + '\n</texte>');
  const prev = conv.msgs.filter(m => !m.local).slice(-MEMORY * 2);
  if (prev.length) parts.push(t('Échanges précédents :') + '\n' + prev.map(m => (m.r === 'u' ? t('Question : ') : t('Réponse : ')) + m.t).join('\n'));
  parts.push(t('Nouvelle question : ') + question);
  return parts.join('\n\n');
}

function remember(conv, question, a) {
  const at = Date.now();
  conv.msgs.push({ r: 'u', t: question, at }, { r: 'a', t: a.text, refs: a.refs, acts: a.acts, local: a.local || undefined, at: Date.now() });
  if (!conv.title) conv.title = question.length > 80 ? question.slice(0, 77) + '…' : question;
}

// Pose la question à l'IA, enregistre l'échange et renvoie la réponse découpée (texte, références, actions).
// v1.6.2 : onText reçoit le texte au fil de l'eau (affichage progressif), fast réduit la réflexion de l'IA.
export async function askChat(conv, ctxDoc, question, { onText = null, onStatus = null } = {}) {
  const raw = await ask(prompt(conv, ctxDoc, question), { maxTokens: 2000, fast: true, onText, onStatus });
  const a = splitAnswer(raw);
  if (!a.text) throw new Error(t('L’IA n’a pas renvoyé de réponse. Réessaie.'));
  remember(conv, question, a);
  await saveConv(conv);
  return a;
}

// Sans IA : Lisaneo propose des passages et des outils (aucun appel extérieur).
export async function askLocal(conv, ctxDoc, question) {
  const l = localAnswer(question, ctxDoc);
  const a = { text: l.t, refs: l.refs, acts: l.acts, local: true };
  remember(conv, question, a);
  await saveConv(conv);
  return a;
}

// Anciennes conversations (v1.2) : références { label, book, chapter } → [livre, chapitre].
export function refOf(r) {
  if (Array.isArray(r)) return r;
  if (r && r.book && r.chapter) return [r.book, r.chapter];
  return null;
}
