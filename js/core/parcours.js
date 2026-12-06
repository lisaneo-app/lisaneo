// Parcours guidés d'étude (v1.4.0) : cinq étapes sur un texte de la bibliothèque (passage biblique ou autre texte).
// Lire, observer, comprendre, mémoriser, appliquer. Chaque étape renvoie vers un outil qui existe déjà.
// L'avancement est rangé dans « kv » (id « parcours:<docId> ») : sauvegardé et synchronisé entre appareils.
// Les points sont calculés à partir de cet avancement (voir level.js) : rien n'est compté deux fois.
import { t } from './i18n.js';
import { get, put, all, remove, logActivity } from './store.js';

// [id, icône, teinte (palette v1.3.1), titre, consigne]
export const STEPS = [
  { id: 'lire', icon: 'book', tone: 'bleu', title: () => t('Lire'),
    goal: () => t('Lis le texte en entier, lentement, si possible à voix haute. Relis ensuite le passage qui te frappe le plus.') },
  { id: 'observer', icon: 'eye', tone: 'sarcelle', title: () => t('Observer'),
    goal: () => t('Remplis la grille Qui ? Quoi ? Quand ? Où ? Pourquoi ? Comment ? avec ce que dit vraiment le texte, avant de l’interpréter.') },
  { id: 'comprendre', icon: 'bulb', tone: 'ambre', title: () => t('Comprendre'),
    goal: () => t('Fais la fiche de synthèse ou la carte mentale, ou explique le texte avec tes mots (méthode Feynman). Une question ? Pose-la.') },
  { id: 'memoriser', icon: 'cards', tone: 'rose', title: () => t('Mémoriser'),
    goal: () => t('Fais un quiz sur le texte ou crée des flashcards, puis retrouve-les les jours suivants.') },
  { id: 'appliquer', icon: 'heart', tone: 'prune', title: () => t('Appliquer'),
    goal: () => t('Écris ce que tu retiens et ce que tu vas en faire concrètement.') }
];
export const stepById = id => STEPS.find(s => s.id === id);

// Liens vers les outils de chaque étape : [libellé, adresse relative au texte].
export function stepLinks(step, doc) {
  const d = '#/doc/' + doc.id + '/';
  return {
    lire: [[t('Ouvrir le texte'), d + 'lire', 'book']],
    observer: [[t('Ouvrir la grille'), d + 'observer', 'eye']],
    comprendre: [[t('Fiche'), d + 'fiche', 'doc'], [t('Carte mentale'), d + 'carte', 'map'], [t('Feynman'), d + 'feynman', 'bulb'], [t('Poser une question'), '#/question/d/' + doc.id, 'chat']],
    memoriser: [[t('Quiz'), d + 'quiz', 'quiz'], [t('Flashcards'), d + 'flashcards', 'cards']],
    appliquer: []
  }[step.id];
}

// Questions de l'étape « Appliquer » : propres à la Bible ou générales, selon le texte.
const APPLY_BIBLE = [
  () => t('Qu’est-ce que ce passage m’apprend sur Dieu ?'),
  () => t('Quelle petite chose concrète puis-je faire aujourd’hui à la lumière de ce texte ?'),
  () => t('Quelle attitude ce texte m’invite-t-il à changer ?'),
  () => t('Quel verset vais-je garder en tête cette semaine ?'),
  () => t('À qui pourrais-je partager ce que j’ai découvert ?')
];
const APPLY_TEXT = [
  () => t('Quelle est l’idée principale de ce texte, en une phrase ?'),
  () => t('Qu’est-ce que ce texte m’a appris que je ne savais pas ?'),
  () => t('Comment vais-je utiliser ce que j’ai appris ?'),
  () => t('Avec quoi suis-je d’accord ou pas d’accord, et pourquoi ?'),
  () => t('À qui pourrais-je expliquer ce texte ?')
];
// Deux questions, toujours les mêmes pour un texte donné.
export function applyQuestions(doc) {
  const list = doc.kind === 'bible' ? APPLY_BIBLE : APPLY_TEXT;
  let n = 0;
  for (const ch of String(doc.id)) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  const a = n % list.length, b = (a + 1 + (n >> 4) % (list.length - 1)) % list.length;
  return [list[a](), list[b]()];
}

const key = docId => 'parcours:' + docId;
const clean = v => v && typeof v === 'object' && v.start ? {
  start: +v.start, title: String(v.title || ''), kind: v.kind === 'bible' ? 'bible' : 'texte',
  done: Array.isArray(v.done) ? [...new Set(v.done.filter(id => stepById(id)))] : [],
  note: typeof v.note === 'string' ? v.note.slice(0, 5000) : '', finished: +v.finished || 0
} : null;

export async function parcoursState(docId) {
  const r = await get('kv', key(docId));
  return clean(r && r.value);
}

// Tous les parcours (y compris ceux dont le texte a été supprimé : leurs points restent acquis).
export async function allParcours() {
  const out = [];
  for (const r of await all('kv')) {
    if (!String(r.id).startsWith('parcours:')) continue;
    const st = clean(r.value);
    if (st) out.push({ docId: r.id.slice(9), ...st });
  }
  return out.sort((a, b) => b.start - a.start);
}

export const nextStep = st => STEPS.find(s => !st.done.includes(s.id)) || null;
export const pctOf = st => Math.round(st.done.length / STEPS.length * 100);

async function save(docId, st) { await put('kv', { id: key(docId), value: st }); }

export async function startParcours(doc) {
  const old = await parcoursState(doc.id);
  if (old) return old;
  const st = { start: Date.now(), title: doc.title, kind: doc.kind === 'bible' ? 'bible' : 'texte', done: [], note: '', finished: 0 };
  await save(doc.id, st);
  return st;
}

export async function stopParcours(docId) { await remove('kv', key(docId)); }

// Coche ou décoche une étape. Renvoie l'état et vrai si le parcours vient d'être terminé.
export async function setStep(docId, stepId, on, { log = true } = {}) {
  const st = await parcoursState(docId);
  if (!st || !stepById(stepId)) return { st, justFinished: false };
  const done = new Set(st.done);
  if (on === done.has(stepId)) return { st, justFinished: false };
  if (on) done.add(stepId); else done.delete(stepId);
  st.done = STEPS.map(s => s.id).filter(id => done.has(id));
  const complete = st.done.length === STEPS.length;
  const justFinished = complete && !st.finished;
  st.finished = complete ? (st.finished || Date.now()) : 0;
  await save(docId, st);
  // Le journal d'activité sert à la série de jours (une étape cochée = un jour d'étude) ; les points viennent de l'état.
  // Une étape détectée automatiquement (travail déjà fait avec l'outil) n'est pas notée une seconde fois.
  if (on && log) await logActivity('etape', { docId, step: stepId });
  return { st, justFinished };
}

export async function setNote(docId, text) {
  const st = await parcoursState(docId);
  if (!st) return;
  st.note = String(text || '').slice(0, 5000);
  await save(docId, st);
}

// Étapes déjà faites avec les outils (détection automatique) : observation, fiche, carte, Feynman, quiz, flashcards.
export async function detectSteps(doc) {
  const [acts, outs, cards] = await Promise.all([all('activity'), all('outputs'), all('cards')]);
  const mine = a => a.docId === doc.id;
  const has = m => outs.some(o => o.docId === doc.id && o.module === m && o.data);
  const found = [];
  if (acts.some(a => a.type === 'observer' && mine(a))) found.push('observer');
  if (has('fiche') || has('carte') || acts.some(a => a.type === 'feynman' && mine(a))) found.push('comprendre');
  if (acts.some(a => a.type === 'quiz' && mine(a)) || cards.some(c => c.docId === doc.id)) found.push('memoriser');
  return found;
}

// Points (voir level.js) : 5 par étape faite, 25 de plus par parcours terminé.
export function parcoursCounts(list) {
  return { steps: list.reduce((s, p) => s + p.done.length, 0), finished: list.filter(p => p.done.length === STEPS.length).length };
}
