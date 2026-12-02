// Objectif quotidien et rappel de révision (agenda), sans serveur.
import { all, getSetting } from './store.js';

const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

export async function getGoal() { return Math.max(0, +(await getSetting('goal:daily', 20)) || 0); }

// Avancement du jour : cartes révisées aujourd'hui + questions de quiz répondues aujourd'hui.
export async function todayProgress() {
  const t = startOfDay();
  const [cards, acts] = await Promise.all([all('cards'), all('activity')]);
  const c = cards.filter(x => x.lastReview >= t).length;
  const q = acts.filter(a => a.type === 'quiz' && a.at >= t).reduce((s, a) => s + (+a.total || 0), 0);
  return { cards: c, questions: q, total: c + q };
}

// Fichier agenda (.ics) : un rappel chaque jour à l'heure choisie, avec le lien vers la page Réviser.
export function reminderICS(hhmm, goal, appUrl) {
  const [hh, mm] = (hhmm || '19:00').split(':').map(n => String(+n || 0).padStart(2, '0'));
  const d = new Date(); const p = n => String(n).padStart(2, '0');
  const day = d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const esc = s => s.replace(/[\;,]/g, m => '\\' + m);
  const text = goal ? `Objectif du jour : ${goal} cartes ou questions.` : 'Quelques minutes de révision.';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lisaneo//Rappel//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    'UID:lisaneo-rappel-quotidien@lisaneo', 'DTSTAMP:' + stamp, `DTSTART:${day}T${hh}${mm}00`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY',
    'SUMMARY:' + esc('Lisaneo : moment de révision'), 'DESCRIPTION:' + esc(text + ' ' + appUrl), 'URL:' + appUrl,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc('Lisaneo : moment de révision'), 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
