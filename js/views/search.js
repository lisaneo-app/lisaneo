// Recherche d'un mot ou d'une expression dans tous les textes de la bibliothèque (sans accents ni majuscules).
import { h, icon } from '../core/ui.js';
import { all } from '../core/store.js';
import { findAll } from '../core/marks.js';
import { splitVerses } from '../core/bible.js';

// Texte tel qu'il est affiché en lecture (mêmes positions que la page « Lire »).
function shown(doc) {
  if (doc.kind !== 'bible') return { text: doc.content, verseAt: null };
  const lines = splitVerses(doc.content);
  if (!lines.some(l => l.v)) return { text: doc.content, verseAt: null };
  let text = '', marks = [];
  for (const l of lines) { marks.push([text.length, l.v]); text += l.t + '\n'; }
  return { text, verseAt: pos => { let v = null; for (const [p, n] of marks) { if (p > pos) break; if (n) v = n; } return v; } };
}

function snippet(text, [s, e], verse) {
  const a = Math.max(0, s - 70), b = Math.min(text.length, e + 70);
  const before = (a > 0 ? '…' : '') + text.slice(a, s).replace(/\s+/g, ' ');
  const after = text.slice(e, b).replace(/\s+/g, ' ') + (b < text.length ? '…' : '');
  return h('p', { class: 'snippet' }, verse ? h('b', { class: 'verse-ref' }, 'v. ' + verse + ' ') : null, before, h('mark', { class: 'find' }, text.slice(s, e)), after);
}

export async function searchView(el, [initial = '']) {
  const docs = (await all('docs')).sort((a, b) => a.title.localeCompare(b.title, 'fr'));
  const input = h('input', { type: 'search', placeholder: 'Un mot ou une expression (ex. : grâce, pardonner, fils prodigue)', 'aria-label': 'Rechercher dans mes textes', value: initial });
  const out = h('div', { 'aria-live': 'polite' });
  const run = () => {
    const q = input.value.trim();
    history.replaceState(null, '', '#/recherche/' + encodeURIComponent(q));
    if (q.length < 2) { out.replaceChildren(h('p', { class: 'muted' }, docs.length ? 'Tapez au moins 2 lettres. Les accents et majuscules sont ignorés.' : 'Votre bibliothèque est vide.')); return; }
    let total = 0;
    const blocks = [];
    for (const d of docs) {
      const { text, verseAt } = shown(d);
      const hits = findAll(text, q);
      const inTitle = findAll(d.title, q).length > 0;
      if (!hits.length && !inTitle) continue;
      total += hits.length;
      blocks.push(h('a', { class: 'card result', href: '#/doc/' + d.id + '/lire/' + encodeURIComponent(q) },
        h('div', { class: 'row between', style: { flexWrap: 'nowrap' } }, h('h3', { style: { margin: 0, minWidth: 0 } }, d.title),
          h('span', { class: 'chip' }, hits.length + ' fois')),
        hits.slice(0, 3).map(r => snippet(text, r, verseAt && verseAt(r[0]))),
        hits.length > 3 ? h('p', { class: 'muted small', style: { margin: 0 } }, '+ ' + (hits.length - 3) + ' autre(s) dans ce texte') : null));
    }
    out.replaceChildren(h('p', { class: 'muted' }, blocks.length ? `« ${q} » : ${total} occurrence(s) dans ${blocks.length} texte(s).` : `Aucun résultat pour « ${q} ».`), ...blocks);
  };
  let t;
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 200); });
  el.append(h('h1', {}, 'Rechercher dans mes textes'),
    h('div', { class: 'searchbox' }, icon('search', 20), input), out);
  run();
  setTimeout(() => input.focus(), 50);
}
