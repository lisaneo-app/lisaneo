// Séance de révision de flashcards (utilisée par l'onglet Flashcards et par la page « Réviser »).
import { t } from '../core/i18n.js';
import { h, icon } from '../core/ui.js';
import { put, logActivity } from '../core/store.js';
import { review, nextLabel } from '../core/srs.js';

export function reviewSession(el, cards, { onDone, docTitles = {} } = {}) {
  let queue = cards.slice();
  let done = 0, good = 0;
  const total = queue.length;
  const draw = () => {
    el.replaceChildren();
    if (!queue.length) {
      if (done) logActivity('review', { score: good, total: done });
      el.append(h('div', { class: 'card empty' }, icon('check', 44), h('h2', {}, t('Séance terminée !')),
        h('p', {}, done ? t('{done} carte(s) revue(s), dont {good} bien retenue(s).', { done, good }) : t('Aucune carte ne t’attend pour l’instant.')),
        onDone ? h('button', { class: 'btn primary', onclick: onDone }, t('Continuer')) : null));
      return;
    }
    const card = queue[0];
    const flip = h('div', { class: 'flip', role: 'button', tabindex: '0', 'aria-label': t('Retourner la carte') },
      h('div', { class: 'flip-inner' },
        h('div', { class: 'face front' }, h('small', {}, docTitles[card.docId] || t('Question')), h('div', { style: { whiteSpace: 'pre-wrap' } }, card.front)),
        h('div', { class: 'face back' }, h('small', {}, t('Réponse')), h('div', { style: { whiteSpace: 'pre-wrap' } }, card.back))));
    const grades = h('div', { class: 'grades', style: { visibility: 'hidden' } },
      [[t('À revoir'), 0, 'g0'], [t('Difficile'), 1, ''], [t('Bien'), 2, ''], [t('Facile'), 3, 'g3']].map(([l, g, c]) =>
        h('button', { class: 'btn ' + c, onclick: () => grade(g) }, l, h('small', {}, nextLabel(card, g)))));
    const show = () => { flip.classList.toggle('flipped'); grades.style.visibility = 'visible'; try { grades.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {} };
    flip.addEventListener('click', show);
    flip.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); show(); } });
    const grade = async g => {
      const upd = review(card, g);
      await put('cards', upd);
      done++; if (g >= 2) good++;
      queue.shift();
      if (g === 0) queue.splice(Math.min(3, queue.length), 0, upd); // revient un peu plus tard dans la séance
      draw();
    };
    el.append(h('div', { class: 'row between' }, h('span', { class: 'chip' }, `${Math.min(done + 1, total)} / ${total}`), h('span', { class: 'muted small' }, t('Touche la carte pour la retourner'))),
      h('div', { class: 'progress', style: { margin: '10px 0' } }, h('i', { style: { width: (done / Math.max(total, done + queue.length) * 100) + '%' } })),
      flip, grades);
  };
  draw();
}
