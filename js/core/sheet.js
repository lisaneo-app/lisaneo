// v1.7 : feuille qui monte du bas de l'écran (outils d'un verset, « Plus », taille du texte).
// Sur ordinateur, elle s'affiche au centre, comme une petite fenêtre.
import { h, icon } from './ui.js';
import { t } from './i18n.js';

let openOne = null;

export function openSheet({ title, sub = null, body = [], cls = '', onClose = null }) {
  if (openOne) openOne();
  const prevFocus = document.activeElement;
  const dim = h('div', { class: 'bs-dim', onclick: () => close() });
  const box = h('div', { class: 'bsheet ' + cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'bs-grab', 'aria-hidden': 'true' }),
    h('div', { class: 'bs-head' }, h('div', { class: 'bs-titles' }, h('b', { class: 'bs-title' }, title), sub ? h('div', { class: 'bs-sub' }, sub) : null),
      h('button', { type: 'button', class: 'bs-x', 'aria-label': t('Fermer'), title: t('Fermer'), onclick: () => close() }, icon('x', 18))),
    ...[].concat(body).filter(Boolean));
  const onKey = e => { if (e.key === 'Escape') close(); };
  const onHash = () => close(true);
  function close(silent) {
    if (!box.isConnected) return;
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', onHash);
    box.classList.add('off'); dim.classList.add('off');
    setTimeout(() => { box.remove(); dim.remove(); }, 180);
    openOne = null;
    if (!silent && prevFocus && prevFocus.focus) try { prevFocus.focus({ preventScroll: true }); } catch {}
    if (onClose) onClose();
  }
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', onHash);
  document.body.append(dim, box);
  requestAnimationFrame(() => { box.classList.add('on'); dim.classList.add('on'); const f = box.querySelector('.bs-x'); if (f) f.focus({ preventScroll: true }); });
  openOne = close;
  return close;
}

// Grille d'actions rondes : [icône, libellé, teinte (ciel|indigo|prune|''), action]
export function actionGrid(items) {
  return h('div', { class: 'bs-grid' }, items.filter(Boolean).map(([ic, label, tone, fn]) =>
    h('button', { type: 'button', class: 'bs-act', onclick: fn }, h('i', { 'data-tone': tone || null }, icon(ic, 22)), h('span', {}, label))));
}
