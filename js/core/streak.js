// Série de jours d'étude (v0.9.5) : tout ce qui est noté dans le journal d'activité compte
// (quiz, révision, méthode Feynman, lecture d'un plan, étude d'un mot).
import { all, logActivity } from './store.js';

export const DAY = 86400000;
export const dayKey = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
const prevDay = d => dayKey(d - DAY / 2);

export const MILESTONES = [3, 7, 14, 30, 50, 100, 365];

export function studyStats(acts) {
  const days = new Set(acts.map(a => dayKey(a.at)));
  const today = dayKey(Date.now());
  let streak = 0;
  for (let d = days.has(today) ? today : prevDay(today); days.has(d); d = prevDay(d)) streak++;
  let best = 0, run = 0, last = null;
  for (const d of [...days].sort((a, b) => a - b)) { run = last !== null && prevDay(d) === last ? run + 1 : 1; best = Math.max(best, run); last = d; }
  return { days, streak, best, total: days.size, today: days.has(today), next: MILESTONES.find(m => m > streak) || null };
}

export async function getStats() { return studyStats(await all('activity')); }

// Étude d'un mot : notée une fois par jour et par mot.
export async function logWordStudy(key) {
  const t0 = dayKey(Date.now());
  if ((await all('activity')).some(a => a.type === 'mot' && a.key === key && a.at >= t0)) return;
  await logActivity('mot', { key });
}
