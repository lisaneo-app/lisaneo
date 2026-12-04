// Plans de lecture de la Bible (v0.9.5) : chapitres répartis régulièrement sur la durée du plan.
// L'avancement est rangé dans « kv » (id « plan:<id> ») : il est sauvegardé et synchronisé entre appareils.
import { t, LANG } from './i18n.js';
import { get, put, all, remove, logActivity } from './store.js';
import { BOOKS, bookName } from './bible.js';

const range = (a, z) => Array.from({ length: z - a + 1 }, (_, i) => a + i);
const chaptersOf = books => books.flatMap(b => range(1, BOOKS[b - 1][2]).map(c => [b, c]));

// [id, nom, livres (numéros 1 à 66), nombre de jours]
export const PLANS = [
  ['jean21', () => t('L’Évangile de Jean en 21 jours'), [43], 21],
  ['marc16', () => t('L’Évangile de Marc en 16 jours'), [41], 16],
  ['ps30', () => t('Les Psaumes en 30 jours'), [19], 30],
  ['pr31', () => t('Les Proverbes en un mois'), [20], 31],
  ['nt90', () => t('Le Nouveau Testament en 90 jours'), range(40, 66), 90],
  ['bible365', () => t('Toute la Bible en un an'), range(1, 66), 365]
].map(([id, name, books, days]) => ({ id, name, books, days }));

export const planById = id => PLANS.find(p => p.id === id);

// Lectures de chaque jour : liste de [livre, chapitre].
const cache = {};
export function planDays(plan) {
  if (cache[plan.id]) return cache[plan.id];
  const ch = chaptersOf(plan.books), n = ch.length, d = plan.days;
  return (cache[plan.id] = range(0, d - 1).map(i => ch.slice(Math.floor(i * n / d), Math.floor((i + 1) * n / d))));
}

// « Genèse 50 ; Exode 1-2 »
export function dayLabel(chs) {
  const groups = [];
  for (const [b, c] of chs) {
    const g = groups[groups.length - 1];
    if (g && g.b === b && g.z === c - 1) g.z = c; else groups.push({ b, a: c, z: c });
  }
  return groups.map(g => bookName(g.b - 1) + ' ' + g.a + (g.z > g.a ? '-' + g.z : '')).join(LANG === 'fr' ? ' ; ' : '; ');
}

const key = id => 'plan:' + id;
const DAY = 86400000;
const dayStart = (ts = Date.now()) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };

export async function planState(id) {
  const r = await get('kv', key(id));
  const v = r && r.value;
  return v && typeof v === 'object' && v.start ? { start: +v.start, done: Array.isArray(v.done) ? v.done.filter(Number.isInteger) : [] } : null;
}

// Plans commencés, avec le jour à lire et le retard éventuel.
export async function activePlans() {
  const out = [];
  for (const r of await all('kv')) {
    if (!String(r.id).startsWith('plan:')) continue;
    const plan = planById(r.id.slice(5));
    const st = plan && await planState(plan.id);
    if (!st) continue;
    const days = planDays(plan), done = new Set(st.done);
    const next = days.findIndex((_, i) => !done.has(i));
    const expected = Math.min(plan.days, Math.floor((dayStart() - dayStart(st.start)) / DAY + 0.5) + 1);
    out.push({ plan, state: st, done, next, finished: next < 0, late: next < 0 ? 0 : Math.max(0, expected - 1 - next),
      pct: Math.round(done.size / plan.days * 100) });
  }
  return out.sort((a, b) => b.state.start - a.state.start);
}

export async function startPlan(id) {
  await put('kv', { id: key(id), value: { start: Date.now(), done: [] } });
}
export async function stopPlan(id) { await remove('kv', key(id)); }

export async function setDayDone(id, day, on) {
  const st = (await planState(id)) || { start: Date.now(), done: [] };
  const done = new Set(st.done);
  if (on) done.add(day); else done.delete(day);
  await put('kv', { id: key(id), value: { start: st.start, done: [...done].sort((a, b) => a - b) } });
  if (on) await logActivity('lecture', { plan: id, day });
}

// Méditation du jour (v0.9.6) : questions qui changent chaque jour, sans IA et sans téléchargement.
const THINK = [
  () => t('Qu’est-ce que ce passage m’apprend sur Dieu ?'),
  () => t('Quel verset me frappe le plus aujourd’hui, et pourquoi ?'),
  () => t('Qu’est-ce que ce passage révèle sur Jésus-Christ ?'),
  () => t('Y a-t-il une promesse à recevoir ?'),
  () => t('Y a-t-il un commandement à suivre ou un exemple à imiter ?'),
  () => t('Y a-t-il un péché à éviter ou une mise en garde ?'),
  () => t('Qu’est-ce que ce passage dit de l’être humain et de son besoin de Dieu ?'),
  () => t('Quel mot ou quelle expression revient plusieurs fois ? Que souligne-t-il ?'),
  () => t('Comment les personnes de ce passage réagissent-elles à Dieu ?'),
  () => t('Quelle question ce passage me pose-t-il personnellement ?'),
  () => t('Comment ce passage s’accorde-t-il avec le reste de la Bible ?'),
  () => t('Si je devais résumer ce passage en une phrase, que dirais-je ?')
];
const LIVE = [
  () => t('Quelle petite chose concrète puis-je faire aujourd’hui à la lumière de ce texte ?'),
  () => t('À qui pourrais-je partager ce que j’ai lu ?'),
  () => t('Quelle attitude ce texte m’invite-t-il à changer ?'),
  () => t('Pour quoi puis-je dire merci à Dieu aujourd’hui ?'),
  () => t('Quel verset vais-je garder en tête toute la journée ?'),
  () => t('Comment ce texte peut-il m’aider dans une situation que je vis ?'),
  () => t('Quelle relation ce texte m’encourage-t-il à soigner ?')
];
const PRAY = [
  () => t('Remerciez Dieu pour ce que vous avez découvert dans ce passage.'),
  () => t('Demandez à Dieu de vous aider à mettre en pratique ce que vous avez lu.'),
  () => t('Confiez à Dieu une personne à qui ce texte vous fait penser.'),
  () => t('Transformez le verset qui vous a touché en prière, avec vos mots.'),
  () => t('Louez Dieu pour qui il est, d’après ce passage.'),
  () => t('Présentez à Dieu une inquiétude, à la lumière de ce texte.'),
  () => t('Demandez à Dieu de vous faire comprendre ce qui reste obscur.')
];
export function meditation(day) {
  return { think: THINK[day % THINK.length](), live: LIVE[(day * 3) % LIVE.length](), pray: PRAY[(day * 5) % PRAY.length]() };
}

// Carnet du jour : une courte note par plan et par jour (synchronisée), id « plannote:<plan>:<jour> ».
const noteKey = (id, day) => 'plannote:' + id + ':' + day;
export async function getDayNote(id, day) { const r = await get('kv', noteKey(id, day)); return (r && typeof r.value === 'string') ? r.value : ''; }
export async function setDayNote(id, day, text) {
  const v = String(text || '').slice(0, 5000);
  if (v.trim()) await put('kv', { id: noteKey(id, day), value: v });
  else if (await get('kv', noteKey(id, day))) await remove('kv', noteKey(id, day));
}
