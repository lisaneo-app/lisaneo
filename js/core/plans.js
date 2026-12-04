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
