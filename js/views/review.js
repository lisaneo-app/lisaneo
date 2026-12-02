import { h, icon } from '../core/ui.js';
import { all } from '../core/store.js';
import { isDue } from '../core/srs.js';
import { reviewSession } from '../modules/reviewer.js';

export async function reviewView(el) {
  const [cards, docs] = await Promise.all([all('cards'), all('docs')]);
  const titles = Object.fromEntries(docs.map(d => [d.id, d.title]));
  const live = cards.filter(c => titles[c.docId]);
  const due = live.filter(c => isDue(c)).sort((a, b) => a.due - b.due);
  el.append(h('h1', {}, 'Réviser'));
  const box = h('div');
  el.append(box);
  if (!live.length) {
    box.append(h('div', { class: 'card empty' }, icon('cards', 44), h('h2', {}, 'Aucune flashcard'),
      h('p', {}, 'Ouvrez un texte puis l’onglet « Flashcards » pour créer vos premières cartes.'), h('a', { class: 'btn primary', href: '#/' }, 'Ma bibliothèque')));
    return;
  }
  if (!due.length) {
    const next = live.reduce((m, c) => Math.min(m, c.due), Infinity);
    box.append(h('div', { class: 'card empty' }, icon('check', 44), h('h2', {}, 'Tout est à jour !'),
      h('p', {}, 'Prochaine révision : ' + new Date(next).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) + '.'),
      h('p', { class: 'muted small' }, 'La répétition espacée fait revenir chaque carte juste avant l’oubli : revenez demain.')));
    return;
  }
  box.append(h('p', { class: 'muted' }, `${due.length} carte(s) à réviser, tous textes confondus.`));
  const session = h('div');
  box.append(session);
  reviewSession(session, due.slice(0, 50), { docTitles: titles, onDone: () => window.dispatchEvent(new HashChangeEvent('hashchange')) });
}
