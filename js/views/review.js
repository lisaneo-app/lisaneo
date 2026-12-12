// Rubrique « Retenir » (v1.0, renommée en v1.5) : cartes à revoir (répétition espacée), mots, défis et défi chrono, semaine. Ton doux, sans pression.
import { h, icon, photoVar } from '../core/ui.js';
import { t, tn, locale } from '../core/i18n.js';
import { all } from '../core/store.js';
import { isDue } from '../core/srs.js';
import { DAY, dayKey } from '../core/streak.js';
import { vocabCards } from '../core/wordnotes.js';
import { reviewSession } from '../modules/reviewer.js';
import { tileIc } from './today.js';

export async function reviewView(el) {
  const [cards, docs, acts, vocab] = await Promise.all([all('cards'), all('docs'), all('activity'), vocabCards().catch(() => [])]);
  const titles = Object.fromEntries(docs.map(d => [d.id, d.title]));
  const live = cards.filter(c => titles[c.docId]);
  const due = live.filter(c => isDue(c)).sort((a, b) => a.due - b.due);
  const vocabDue = vocab.filter(c => isDue(c)).length;
  const session = h('div', { id: 'session' });
  const start = () => {
    hub.hidden = true;
    session.replaceChildren(h('button', { class: 'btn ghost small', onclick: () => { session.replaceChildren(); hub.hidden = false; } }, icon('back', 18), t('Retenir')),
      h('p', { class: 'muted' }, tn(due.length, 'Tes cartes, tous textes confondus.', 'Tes cartes, tous textes confondus.')));
    const box = h('div');
    session.append(box);
    reviewSession(box, due.slice(0, 50), { docTitles: titles, onDone: () => window.dispatchEvent(new HashChangeEvent('hashchange')) });
    window.scrollTo(0, 0);
  };
  const hub = h('div');
  el.append(hub, session);

  // Carte principale
  if (due.length) {
    hub.append(h('section', { class: 'hero photo', style: photoVar('cartes-pastel') },
      h('span', { class: 'kicker' }, icon('leaf', 16), t('Un petit moment pour toi')),
      h('h1', {}, t('Tes cartes t’attendent, quand tu veux')),
      h('p', { class: 'hero-sub' }, t('Cinq minutes suffisent. Ce que tu retiens aujourd’hui t’accompagnera demain.')),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: start }, icon('play'), t('Commencer en douceur')))));
  } else if (live.length) {
    const next = live.reduce((m, c) => Math.min(m, c.due), Infinity);
    hub.append(h('section', { class: 'hero photo', style: photoVar('cartes-pastel') },
      h('span', { class: 'kicker' }, icon('leaf', 16), t('Un petit moment pour toi')),
      h('h1', {}, t('Tout est à jour, bravo !')),
      h('p', {}, t('Tes cartes reviendront : ') + new Date(next).toLocaleString(locale(), { weekday: 'long', hour: '2-digit', minute: '2-digit' }) + '.'),
      h('p', { class: 'small', style: { margin: 0 } }, t('La répétition espacée fait revenir chaque carte juste avant l’oubli : reviens demain.'))));
  } else {
    hub.append(h('section', { class: 'hero photo', style: photoVar('cartes-pastel') },
      h('span', { class: 'kicker' }, icon('leaf', 16), t('Un petit moment pour toi')),
      h('h1', {}, t('Aucune carte pour l’instant')),
      h('p', {}, t('Ouvre un texte puis « Mémoriser » › « Flashcards » pour créer tes premières cartes.')),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/etudier' }, icon('doc'), t('Ma bibliothèque')))));
  }

  const grid = h('div', { class: 'today-grid' });
  const left = h('div', { class: 'stack-col' }), right = h('div', { class: 'stack-col' });
  grid.append(left, right);
  hub.append(grid);

  // Modes
  const lastQuizDoc = acts.filter(a => a.type === 'quiz' && titles[a.docId]).sort((a, b) => b.at - a.at)[0];
  const quizHref = lastQuizDoc ? '#/doc/' + lastQuizDoc.docId + '/quiz' : '#/etudier';
  left.append(h('h2', { class: 'sec-h' }, t('Comment veux-tu retenir ?')),
    h('div', { class: 'tiles' },
      h(due.length ? 'button' : 'a', due.length ? { class: 'card tile', type: 'button', onclick: start } : { class: 'card tile', href: '#/etudier' },
        tileIc('cards', null, true, 'rose'), h('b', {}, t('Cartes')), h('span', { class: 'muted small' }, due.length ? tn(due.length, 'Prête quand tu veux', 'Prêtes quand tu veux') : t('Retourne et souviens-toi'))),
      h('a', { class: 'card tile', href: '#/mot/revision', 'data-rub': 'bib', 'data-tone': 'indigo' }, tileIc('alpha', 'bib', true, 'indigo'), h('b', {}, t('Mes mots')),
        h('span', { class: 'muted small' }, vocab.length ? tn(vocabDue, 'Un mot à retrouver', 'Des mots à retrouver') : t('Hébreu et grec'))),
      h('a', { class: 'card tile', href: quizHref }, tileIc('quiz', null, true, 'corail'), h('b', {}, t('Défis')), h('span', { class: 'muted small' }, lastQuizDoc ? titles[lastQuizDoc.docId] : t('Des questions sur un texte'))),
      h('a', { class: 'card tile', href: quizHref }, tileIc('timer', null, true, 'prune'), h('b', {}, t('Défi chrono')), h('span', { class: 'muted small' }, t('Avec une seconde chance')))));

  // Semaine : un rond par jour (rempli si tu as étudié ce jour-là).
  const days = new Set(acts.map(a => dayKey(a.at)));
  const today = dayKey(Date.now());
  const week = Array.from({ length: 7 }, (_, i) => dayKey(today - (6 - i) * DAY + DAY / 2));
  right.append(h('h2', { class: 'sec-h' }, t('Mes moments de la semaine')),
    h('div', { class: 'card' }, h('div', { class: 'week' }, week.map(d => h('span', { class: (days.has(d) ? 'on' : '') + (d === today ? ' today' : ''),
      title: new Date(d).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' }) },
      new Date(d).toLocaleDateString(locale(), { weekday: 'narrow' })))),
      h('p', { class: 'muted small', style: { margin: '10px 0 0' } }, t('Chaque moment avec un texte compte : lecture, trésor, mot, cartes ou défi.'))));

  // Cartes par texte
  const byDoc = docs.map(d => ({ d, n: live.filter(c => c.docId === d.id).length, due: due.filter(c => c.docId === d.id).length })).filter(x => x.n).sort((a, b) => b.due - a.due).slice(0, 6);
  if (byDoc.length) right.append(h('h2', { class: 'sec-h' }, t('Par texte')), h('div', { class: 'card list-card' }, byDoc.map(x => h('a', { class: 'list-row', href: '#/doc/' + x.d.id + '/flashcards' },
    tileIc(x.d.kind === 'bible' ? 'book' : 'doc', null, false), h('div', { class: 'lr-text' }, h('b', {}, x.d.title), h('span', { class: 'muted small' }, tn(x.n, '{n} carte', '{n} cartes'))),
    x.due ? h('span', { class: 'chip' }, tn(x.due, '{n} prête', '{n} prêtes')) : icon('next')))));
}
