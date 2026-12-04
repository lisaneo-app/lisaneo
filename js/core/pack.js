// Paquets d'étude partageables (v0.7) : un texte avec ses fiches, sa carte mentale, son quiz et ses flashcards.
// - Lien : tout le paquet est compressé dans l'adresse, après « # ». Cette partie n'est jamais envoyée au serveur :
//   le contenu passe seulement par la messagerie choisie par l'utilisateur. Aucun compte, aucun stockage en ligne.
// - Fichier « .lisaneo » : le même paquet en JSON lisible, pour les gros textes.
import { t } from './i18n.js';
import { all, put } from './store.js';
import { newCard } from './srs.js';
import { uid } from './ui.js';
import { sanitize as sanitizeTree } from '../modules/mindmap.js';

export const PACK_FORMAT = 1;
export const LINK_MAX = 16000;
export const QR_MAX = 2900; // capacité d'un QR code (version 40, correction L) pour une adresse // au-delà, certaines messageries coupent les liens : on propose le fichier
const MAX_CONTENT = 2_000_000;
const SHEETS = ['fiche', 'predication', 'animation'];
const FREE_BIBLES = /segond\s*1910|louis segond 1910|darby|martin|ostervald|crampon|king james|kjv|lsg/i;

// Texte biblique sous droits (Segond 21, NEG, Colombe…) : à ne partager qu'avec prudence.
export function isProtectedBible(doc) {
  return doc.kind === 'bible' && !FREE_BIBLES.test(doc.version || '');
}

// include : contenus à joindre au texte (fiche, predication, animation, carte, quiz, flashcards, notes). Par défaut tout sauf les notes.
export async function buildPack(doc, { include = new Set([...SHEETS, 'carte', 'quiz', 'flashcards']) } = {}) {
  const outs = (await all('outputs')).filter(o => o.docId === doc.id);
  const pick = m => { const o = outs.find(x => x.module === m); return o ? o.data : null; };
  const outputs = {};
  for (const m of SHEETS) { if (!include.has(m)) continue; const d = pick(m); if (d && d.text) outputs[m] = { text: d.text, source: d.source, at: d.at, opts: d.opts }; }
  const map = include.has('carte') && pick('carte'); if (map && map.tree) outputs.carte = { tree: map.tree, source: map.source, at: map.at };
  const quiz = include.has('quiz') && pick('quiz'); if (quiz && Array.isArray(quiz.questions) && quiz.questions.length) outputs.quiz = { questions: quiz.questions, source: quiz.source, at: quiz.at };
  const n = include.has('notes') && pick('notes'); if (n && Array.isArray(n.items) && n.items.length) outputs.notes = { items: n.items };
  const cards = !include.has('flashcards') ? [] : (await all('cards')).filter(c => c.docId === doc.id).map(c => [c.front, c.back]);
  return {
    lisaneo: PACK_FORMAT,
    doc: { title: doc.title, kind: doc.kind, version: doc.version, ref: doc.ref, content: doc.content, tags: doc.tags || [] },
    outputs, cards
  };
}

// Ce que contient un paquet, en clair (aperçu avant ajout).
export function packSummary(p) {
  const o = p.outputs || {};
  const items = [];
  if (o.fiche) items.push(t('fiche de synthèse'));
  if (o.predication) items.push(t('plan de message'));
  if (o.animation) items.push(t('animation de groupe'));
  if (o.carte) items.push(t('carte mentale'));
  if (o.quiz) items.push(t(o.quiz.questions.length > 1 ? 'quiz de {n} questions' : 'quiz de {n} question', { n: o.quiz.questions.length }));
  if (p.cards.length) items.push(t(p.cards.length > 1 ? '{n} flashcards' : '{n} flashcard', { n: p.cards.length }));
  if (o.notes) items.push(t('surlignages et notes ({n})', { n: o.notes.items.length }));
  return items;
}

// ---------- Encodage du lien ----------
const b64url = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = str => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
};
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

// « z » = compressé (navigateurs récents), « j » = non compressé (repli pour les anciens navigateurs).
// Données quelconques ↔ code compact pour un lien (v0.9.5 : aussi utilisé pour partager l'étude d'un mot).
export async function encodeData(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === 'function') {
    try { return 'z' + b64url(await pipe(raw, new CompressionStream('deflate-raw'))); } catch {}
  }
  return 'j' + b64url(raw);
}
export const encodePack = pack => encodeData(pack);

export async function decodeData(code) {
  code = String(code || '').trim();
  let bytes;
  try { bytes = unb64url(code.slice(1)); } catch { throw broken(); }
  if (code[0] === 'z') {
    if (typeof DecompressionStream !== 'function') throw new Error(t('Votre navigateur est trop ancien pour ouvrir ce lien. Mettez-le à jour, ou demandez le fichier « .lisaneo ».'));
    try { bytes = await pipe(bytes, new DecompressionStream('deflate-raw')); } catch { throw broken(); }
  } else if (code[0] !== 'j') throw broken();
  let data;
  try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw broken(); }
  return data;
}
export async function decodePack(code) { return checkPack(await decodeData(code)); }
function broken() {
  return new Error(t('Ce lien est incomplet ou abîmé (certaines messageries coupent les liens trop longs). Demandez plutôt le fichier « .lisaneo ».'));
}

export function packLink(code) {
  return location.origin + location.pathname + '#/recevoir/' + code;
}

// ---------- Contrôle d'un paquet reçu (lien ou fichier) ----------
const str = (v, max) => String(v ?? '').slice(0, max);
export function checkPack(p) {
  if (!p || typeof p !== 'object') throw new Error(t('Fichier non reconnu.'));
  if (p.stores) throw new Error(t('C’est une sauvegarde complète : utilisez Réglages → Sauvegarde → Importer.'));
  if (!p.lisaneo || !p.doc) throw new Error(t('Ce n’est pas un paquet Lisaneo.'));
  if (p.lisaneo > PACK_FORMAT) throw new Error(t('Paquet créé par une version plus récente de Lisaneo : mettez l’application à jour.'));
  const d = p.doc;
  const content = str(d.content, MAX_CONTENT);
  if (!content.trim()) throw new Error(t('Ce paquet ne contient pas de texte.'));
  const doc = { title: str(d.title, 200).trim() || t('Texte partagé'), kind: d.kind === 'bible' ? 'bible' : 'texte', content,
    version: d.version ? str(d.version, 80) : undefined, ref: d.ref ? str(d.ref, 120) : undefined,
    tags: Array.isArray(d.tags) ? d.tags.slice(0, 20).map(tg => str(tg, 40)) : [] };
  const o = p.outputs && typeof p.outputs === 'object' ? p.outputs : {};
  const outputs = {};
  const src = s => ['auto', 'ai', 'manuel'].includes(s) ? s : 'manuel';
  const opts = v => v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).slice(0, 10).filter(([, x]) => ['string', 'number', 'boolean'].includes(typeof x)).map(([k, x]) => [str(k, 30), typeof x === 'string' ? str(x, 100) : x])) : undefined;
  for (const m of SHEETS) if (o[m] && typeof o[m].text === 'string' && o[m].text.trim()) outputs[m] = { text: str(o[m].text, 200000), source: src(o[m].source), at: +o[m].at || Date.now(), opts: opts(o[m].opts) };
  if (o.carte && o.carte.tree) { const tree = sanitizeTree(o.carte.tree); if (tree) outputs.carte = { tree: tree, source: src(o.carte.source), at: +o.carte.at || Date.now() }; }
  if (o.quiz && Array.isArray(o.quiz.questions)) {
    const qs = o.quiz.questions.slice(0, 200).filter(q => q && typeof q.q === 'string' && Array.isArray(q.options) && q.options.length >= 2
      && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)
      .map(q => ({ q: str(q.q, 1000), options: q.options.slice(0, 8).map(x => str(x, 400)), answer: q.answer, explain: q.explain ? str(q.explain, 2000) : undefined }))
      .filter(q => q.answer < q.options.length);
    if (qs.length) outputs.quiz = { questions: qs, source: src(o.quiz.source), at: +o.quiz.at || Date.now() };
  }
  if (o.notes && Array.isArray(o.notes.items)) {
    const items = o.notes.items.slice(0, 2000).filter(a => a && Number.isFinite(a.start) && Number.isFinite(a.end) && typeof a.quote === 'string')
      .map(a => ({ id: uid(), start: a.start, end: a.end, quote: str(a.quote, 3000), color: str(a.color, 20) || 'jaune', note: str(a.note, 5000), at: +a.at || Date.now() }));
    if (items.length) outputs.notes = { items };
  }
  const cards = (Array.isArray(p.cards) ? p.cards : []).slice(0, 2000)
    .map(c => Array.isArray(c) ? c : [c && c.front, c && c.back])
    .filter(c => typeof c[0] === 'string' && typeof c[1] === 'string' && c[0].trim() && c[1].trim())
    .map(c => [str(c[0], 2000), str(c[1], 4000)]);
  return { lisaneo: PACK_FORMAT, doc, outputs, cards };
}

// Ajoute le paquet comme un nouveau texte (jamais d'écrasement) ; les flashcards repartent à zéro.
export async function addPack(p) {
  const id = uid();
  await put('docs', { ...p.doc, id, createdAt: Date.now(), shared: true });
  for (const [m, data] of Object.entries(p.outputs)) await put('outputs', { id: id + ':' + m, docId: id, module: m, data });
  for (const [front, back] of p.cards) await put('cards', newCard(id, front, back));
  return id;
}

export function packFileName(doc) {
  const base = String(doc.title || 'texte').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'texte';
  return base + '.lisaneo';
}
