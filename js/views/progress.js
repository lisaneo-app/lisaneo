import { h, icon } from '../core/ui.js';
import { t, tn, locale } from '../core/i18n.js';
import { all } from '../core/store.js';
import { mastery, isDue } from '../core/srs.js';
import { DAY, dayKey, studyStats, MILESTONES } from '../core/streak.js';
import { activePlans, planById, planDays, dayLabel } from '../core/plans.js';
import { strongLabel } from '../core/words.js';
import { textOf } from '../core/mysteries.js';
import { treasureById } from '../core/treasures.js';

const mysteryLabel = id => { const m = treasureById(id); return m ? textOf(m).t : ''; };
import { todayCard } from './plans.js';

export async function progressView(el) {
  const [acts, cards, docs] = await Promise.all([all('activity'), all('cards'), all('docs')]);
  const titles = Object.fromEntries(docs.map(d => [d.id, d.title]));
  const liveCards = cards.filter(c => titles[c.docId]);
  // Série : jours consécutifs d'étude, en partant d'aujourd'hui (ou d'hier si l'on n'a pas encore étudié aujourd'hui).
  const st = studyStats(acts);
  const quizzes = acts.filter(a => a.type === 'quiz');
  const avg = quizzes.length ? Math.round(quizzes.reduce((s, a) => s + a.score / a.total, 0) / quizzes.length * 100) : null;
  const m = [0, 0, 0]; liveCards.forEach(c => m[mastery(c)]++);

  el.append(h('a', { class: 'btn ghost small no-print', href: '#/moi' }, icon('back', 18), t('Mon chemin')), h('h1', {}, t('Mon aventure')), streakCard(st),
    h('div', { class: 'grid stats', style: { marginBottom: '14px' } },
      h('div', { class: 'card stat' }, h('b', {}, [...st.days].filter(d => d >= dayKey(Date.now() - 29 * DAY)).length), h('span', { class: 'muted small' }, t('jour(s) de découverte sur 30 jours'))),
      h('div', { class: 'card stat' }, h('b', {}, docs.length), h('span', { class: 'muted small' }, t('texte(s) exploré(s)'))),
      h('div', { class: 'card stat' }, h('b', {}, liveCards.filter(c => isDue(c)).length), h('span', { class: 'muted small' }, t('carte(s) prête(s)'))),
      h('div', { class: 'card stat' }, h('b', {}, avg === null ? '—' : avg + ' %'), h('span', { class: 'muted small' }, t('de bonnes réponses aux quiz')))));

  el.append(heatmap(acts));
  const plans = (await activePlans()).filter(a => !a.finished);
  const redraw = () => { el.replaceChildren(); progressView(el); };
  el.append(...plans.map(a => todayCard(a, redraw, { home: true })),
    plans.length ? '' : h('a', { class: 'card plan-cta row', href: '#/plans' }, h('div', { class: 'ic' }, icon('calendar')),
      h('div', { style: { flex: 1, minWidth: 0 } }, h('b', {}, t('Plans de lecture de la Bible')), h('div', { class: 'muted small' }, t('Jean en 21 jours, les Psaumes en 30 jours, toute la Bible en un an…'))), icon('next')));

  // Activité des 14 derniers jours
  const today = dayKey(Date.now());
  const series = Array.from({ length: 14 }, (_, i) => { const d = dayKey(today - (13 - i) * DAY + DAY / 2); return { d, n: acts.filter(a => dayKey(a.at) === d).length }; });
  const max = Math.max(1, ...series.map(s => s.n));
  el.append(h('div', { class: 'card' }, h('h3', {}, t('Activité des 14 derniers jours')),
    h('div', { class: 'bars', role: 'img', 'aria-label': t('Nombre d’activités par jour') }, series.map(s =>
      h('div', { title: t('{a} : {b}', { a: new Date(s.d).toLocaleDateString(locale()), b: s.n + t(' activité(s)') }) },
        h('i', { style: { height: (s.n / max * 100) + '%' } }), new Date(s.d).getDate())))));

  const total = liveCards.length || 1;
  el.append(h('div', { class: 'card' }, h('h3', {}, t('Ce que tu retiens')),
    liveCards.length ? [
      [t('Bien ancrées (reviennent dans 3 semaines ou plus)'), m[2], 'var(--accent)'],
      [t('En train de s’ancrer'), m[1], 'var(--primary)'],
      [t('Nouvelles'), m[0], 'var(--warm)']].map(([l, n, c]) => h('div', { style: { margin: '10px 0' } },
        h('div', { class: 'row between small' }, h('span', {}, l), h('b', {}, n)),
        h('div', { class: 'progress' }, h('i', { style: { width: (n / total * 100) + '%', background: c } }))))
      : h('p', { class: 'muted' }, t('Aucune carte pour le moment.'))));

  const recent = acts.sort((a, b) => b.at - a.at).slice(0, 10);
  const lbl = { quiz: t('Quiz'), review: t('Cartes'), feynman: t('Méthode Feynman'), lecture: t('Lecture biblique'), mot: t('Découverte d’un mot'), observer: t('Observation (5 W + H)'), mystere: t('Trésor du jour'), etape: t('Étape de parcours') };
  el.append(h('div', { class: 'card' }, h('h3', {}, t('Dernières activités')),
    recent.length ? recent.map(a => h('div', { class: 'row between', style: { borderTop: '1px solid var(--border)', padding: '8px 0', flexWrap: 'nowrap' } },
      h('div', { style: { minWidth: 0 } }, h('b', {}, lbl[a.type] || a.type), h('div', { class: 'muted small', style: { overflowWrap: 'anywhere' } }, (titles[a.docId] || (a.type === 'review' ? t('Tous textes') : a.type === 'lecture' ? planLabel(a) : a.type === 'mot' ? strongLabel(a.key) : a.type === 'mystere' ? mysteryLabel(a.key) : '')) + ' · ' + new Date(a.at).toLocaleString(locale()))),
      a.total ? h('span', { class: 'chip ' + (a.score / a.total >= .7 ? 'accent' : 'warm') }, a.score + ' / ' + a.total) : null))
      : h('div', { class: 'empty' }, icon('chart', 36), h('p', {}, t('Tes quiz, cartes et explications apparaîtront ici.')))));
}

const planLabel = a => { const p = planById(a.plan); const d = p && planDays(p)[a.day]; return d ? dayLabel(d) : ''; };

// Série en cours, record, jours d'étude et prochain palier (v0.9.5).
function streakCard(st) {
  const reached = MILESTONES.filter(m => st.best >= m);
  return h('div', { class: 'card streak-card' },
    h('div', { class: 'streak-main' }, h('div', { class: 'streak-flame' + (st.today ? ' on' : '') }, icon('flame', 34)),
      h('div', {}, h('div', { class: 'streak-n' }, tn(st.streak, '{n} jour de suite', '{n} jours de suite')),
        h('div', { class: 'muted small' }, st.today ? t('Tu as passé un moment avec un texte aujourd’hui. Bravo !') : st.streak ? t('Un petit moment aujourd’hui prolonge tes jours de suite.') : t('Un petit moment aujourd’hui lance tes jours de suite.')))),
    h('div', { class: 'streak-facts' },
      h('div', {}, h('b', {}, st.best), h('span', { class: 'muted small' }, t('ton plus beau (jours)'))),
      h('div', {}, h('b', {}, st.total), h('span', { class: 'muted small' }, t('jours de découverte en tout'))),
      st.next ? h('div', {}, h('b', {}, st.next - st.streak), h('span', { class: 'muted small' }, t('jour(s) avant le palier de {m}', { m: st.next }))) : null),
    h('div', { class: 'milestones', 'aria-label': t('Paliers') }, MILESTONES.map(m => h('span', { class: 'chip' + (reached.includes(m) ? ' accent' : ''), title: reached.includes(m) ? t('Palier atteint') : t('Palier à atteindre') },
      reached.includes(m) ? icon('check', 14) : null, tn(m, '{n} jour', '{n} jours')))));
}

// Calendrier des 12 dernières semaines (une case par jour, plus foncée selon le nombre d'activités).
function heatmap(acts) {
  const count = new Map();
  for (const a of acts) { const d = dayKey(a.at); count.set(d, (count.get(d) || 0) + 1); }
  const today = dayKey(Date.now());
  const wd = (new Date(today).getDay() + 6) % 7; // lundi = 0
  const start = dayKey(today - (7 * 11 + wd) * DAY + DAY / 2);
  const cells = [];
  for (let d = start, i = 0; d <= today; d = dayKey(d + DAY * 1.5), i++) {
    const n = count.get(d) || 0, lv = n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
    cells.push(h('i', { class: 'lv' + lv + (d === today ? ' today' : ''), title: new Date(d).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' }) + ' : ' + n + t(' activité(s)') }));
  }
  const days = [t('lun.'), '', t('mer.'), '', t('ven.'), '', ''];
  return h('div', { class: 'card' }, h('h3', {}, t('Mes jours de découverte (12 semaines)')),
    h('div', { class: 'heat-wrap' }, h('div', { class: 'heat-days muted small', 'aria-hidden': 'true' }, days.map(x => h('span', {}, x))),
      h('div', { class: 'heat', role: 'img', 'aria-label': t('Calendrier des jours de découverte des 12 dernières semaines') }, cells)),
    h('div', { class: 'heat-legend muted small' }, t('Moins'), [0, 1, 2, 3, 4].map(l => h('i', { class: 'lv' + l })), t('Plus')));
}
