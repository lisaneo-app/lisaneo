// Objectif quotidien et rappel de révision (agenda), sans serveur.
import { t } from './i18n.js';
import { all, getSetting } from './store.js';

const startOfDay = (ts = Date.now()) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };

export async function getGoal() { return Math.max(0, +(await getSetting('goal:daily', 20)) || 0); }

// Avancement du jour : cartes révisées aujourd'hui + questions de quiz répondues aujourd'hui.
export async function todayProgress() {
  const t0 = startOfDay();
  const [cards, acts] = await Promise.all([all('cards'), all('activity')]);
  const c = cards.filter(x => x.lastReview >= t0).length;
  const q = acts.filter(a => a.type === 'quiz' && a.at >= t0).reduce((s, a) => s + (+a.total || 0), 0);
  return { cards: c, questions: q, total: c + q };
}

// Fichier agenda (.ics) : un rappel chaque jour à l'heure choisie, avec le lien vers la page Réviser.
export function reminderICS(hhmm, goal, appUrl) {
  const [hh, mm] = (hhmm || '19:00').split(':').map(n => String(+n || 0).padStart(2, '0'));
  const d = new Date(); const p = n => String(n).padStart(2, '0');
  const day = d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const esc = s => s.replace(/[\;,]/g, m => '\\' + m);
  const text = goal ? t('Mon petit défi du jour : {n} cartes ou questions.', { n: goal }) : t('Quelques minutes avec tes cartes.');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lisaneo//Rappel//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    'UID:lisaneo-rappel-quotidien@lisaneo', 'DTSTAMP:' + stamp, `DTSTART:${day}T${hh}${mm}00`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY',
    'SUMMARY:' + esc(t('Lisaneo : ton petit moment')), 'DESCRIPTION:' + esc(text + ' ' + appUrl), 'URL:' + appUrl,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(t('Lisaneo : ton petit moment')), 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
