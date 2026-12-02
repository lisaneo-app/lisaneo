import { t } from './i18n.js';
// Répétition espacée (variante de SM-2, l'algorithme historique d'Anki).
// Notes : 0 = À revoir, 1 = Difficile, 2 = Bien, 3 = Facile.
const DAY = 86400000;

export function newCard(docId, front, back, extra = {}) {
  return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), docId, front, back,
    due: Date.now(), interval: 0, ease: 2.5, reps: 0, lapses: 0, ...extra };
}

export function review(card, grade) {
  const c = { ...card };
  const now = Date.now();
  if (grade === 0) {
    c.reps = 0; c.lapses = (c.lapses || 0) + 1;
    c.ease = Math.max(1.3, c.ease - 0.2);
    c.interval = 0;
    c.due = now + 10 * 60 * 1000; // revoir dans 10 minutes
  } else {
    if (c.reps === 0) c.interval = grade === 3 ? 4 : grade === 2 ? 1 : 0.5;
    else if (c.reps === 1) c.interval = grade === 3 ? 7 : grade === 2 ? 3 : 1.5;
    else c.interval = Math.max(1, c.interval * (grade === 1 ? 1.2 : grade === 3 ? c.ease * 1.3 : c.ease));
    c.ease = Math.max(1.3, c.ease + (grade === 3 ? 0.15 : grade === 1 ? -0.15 : 0));
    c.reps += 1;
    c.interval = Math.min(c.interval, 3650);
    c.due = now + c.interval * DAY;
  }
  c.lastReview = now;
  return c;
}

export function isDue(card, at = Date.now()) { return !card.deleted && card.due <= at; }

export function nextLabel(card, grade) {
  const r = review(card, grade);
  const ms = r.due - Date.now();
  if (ms < 3600000) return Math.max(1, Math.round(ms / 60000)) + t(' min');
  if (ms < DAY) return Math.round(ms / 3600000) + t(' h');
  const d = Math.round(ms / DAY);
  return d < 31 ? d + t(' j') : d < 365 ? Math.round(d / 30) + t(' mois') : (d / 365).toFixed(1) + t(' an(s)');
}

export function mastery(card) {
  // 0 = nouvelle, 1 = en cours, 2 = acquise (intervalle ≥ 21 jours)
  if (!card.reps) return 0;
  return card.interval >= 21 ? 2 : 1;
}
