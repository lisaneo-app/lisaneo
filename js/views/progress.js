import { h, icon } from '../core/ui.js';
import { t, locale } from '../core/i18n.js';
import { all } from '../core/store.js';
import { mastery, isDue } from '../core/srs.js';

const DAY = 86400000;
const dayKey = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };

export async function progressView(el) {
  const [acts, cards, docs] = await Promise.all([all('activity'), all('cards'), all('docs')]);
  const titles = Object.fromEntries(docs.map(d => [d.id, d.title]));
  const liveCards = cards.filter(c => titles[c.docId]);
  const days = new Set(acts.map(a => dayKey(a.at)));
  // Série : jours consécutifs d'étude, en partant d'aujourd'hui (ou d'hier si l'on n'a pas encore étudié aujourd'hui).
  let streak = 0;
  for (let d = days.has(dayKey(Date.now())) ? dayKey(Date.now()) : dayKey(dayKey(Date.now()) - 1); days.has(d); d = dayKey(d - 1)) streak++;
  const quizzes = acts.filter(a => a.type === 'quiz');
  const avg = quizzes.length ? Math.round(quizzes.reduce((s, a) => s + a.score / a.total, 0) / quizzes.length * 100) : null;
  const m = [0, 0, 0]; liveCards.forEach(c => m[mastery(c)]++);

  el.append(h('h1', {}, t('Mes progrès')),
    h('div', { class: 'grid stats', style: { marginBottom: '14px' } },
      h('div', { class: 'card stat' }, h('b', {}, streak), h('span', { class: 'muted small' }, t('jour(s) d’affilée'))),
      h('div', { class: 'card stat' }, h('b', {}, docs.length), h('span', { class: 'muted small' }, t('texte(s) étudié(s)'))),
      h('div', { class: 'card stat' }, h('b', {}, liveCards.filter(c => isDue(c)).length), h('span', { class: 'muted small' }, t('carte(s) à réviser'))),
      h('div', { class: 'card stat' }, h('b', {}, avg === null ? '—' : avg + ' %'), h('span', { class: 'muted small' }, t('moyenne aux quiz')))));

  // Activité des 14 derniers jours
  const today = dayKey(Date.now());
  const series = Array.from({ length: 14 }, (_, i) => { const d = dayKey(today - (13 - i) * DAY + DAY / 2); return { d, n: acts.filter(a => dayKey(a.at) === d).length }; });
  const max = Math.max(1, ...series.map(s => s.n));
  el.append(h('div', { class: 'card' }, h('h3', {}, t('Activité des 14 derniers jours')),
    h('div', { class: 'bars', role: 'img', 'aria-label': t('Nombre d’activités par jour') }, series.map(s =>
      h('div', { title: t('{a} : {b}', { a: new Date(s.d).toLocaleDateString(locale()), b: s.n + t(' activité(s)') }) },
        h('i', { style: { height: (s.n / max * 100) + '%' } }), new Date(s.d).getDate())))));

  const total = liveCards.length || 1;
  el.append(h('div', { class: 'card' }, h('h3', {}, t('Mémorisation des flashcards')),
    liveCards.length ? [
      [t('Acquises (révision espacée de 3 semaines et plus)'), m[2], 'var(--accent)'],
      [t('En cours d’apprentissage'), m[1], 'var(--primary)'],
      [t('Nouvelles'), m[0], 'var(--warm)']].map(([l, n, c]) => h('div', { style: { margin: '10px 0' } },
        h('div', { class: 'row between small' }, h('span', {}, l), h('b', {}, n)),
        h('div', { class: 'progress' }, h('i', { style: { width: (n / total * 100) + '%', background: c } }))))
      : h('p', { class: 'muted' }, t('Aucune carte pour le moment.'))));

  const recent = acts.sort((a, b) => b.at - a.at).slice(0, 10);
  const lbl = { quiz: t('Quiz'), review: t('Révision'), feynman: t('Méthode Feynman') };
  el.append(h('div', { class: 'card' }, h('h3', {}, t('Dernières activités')),
    recent.length ? recent.map(a => h('div', { class: 'row between', style: { borderTop: '1px solid var(--border)', padding: '8px 0', flexWrap: 'nowrap' } },
      h('div', { style: { minWidth: 0 } }, h('b', {}, lbl[a.type] || a.type), h('div', { class: 'muted small', style: { overflowWrap: 'anywhere' } }, (titles[a.docId] || (a.type === 'review' ? t('Tous textes') : '')) + ' · ' + new Date(a.at).toLocaleString(locale()))),
      a.total ? h('span', { class: 'chip ' + (a.score / a.total >= .7 ? 'accent' : 'warm') }, a.score + ' / ' + a.total) : null))
      : h('div', { class: 'empty' }, icon('chart', 36), h('p', {}, t('Vos quiz, révisions et explications apparaîtront ici.')))));
}
