// Taille du texte de lecture (v0.9.6) : réglage « read:size » (synchronisé), appliqué à tous les textes à lire
// (Lire, plans de lecture, comparateur…) grâce à la variable CSS --read-scale.
import { h } from './ui.js';
import { t } from './i18n.js';
import { getSetting, setSetting } from './store.js';

export const SIZES = [0.85, 1, 1.15, 1.3, 1.5, 1.75];
const clampSize = v => SIZES.includes(+v) ? +v : 1;

export async function applyReadSize(v) {
  const s = clampSize(v === undefined ? await getSetting('read:size', 1) : v);
  document.documentElement.style.setProperty('--read-scale', String(s));
  return s;
}

// Petite barre « A− 100 % A+ » au-dessus d'un texte.
export function readTools() {
  const pct = h('span', { class: 'rs-val', 'aria-live': 'polite' }, '100 %');
  let cur = 1;
  const show = () => { pct.textContent = Math.round(cur * 100) + ' %'; minus.disabled = cur <= SIZES[0]; plus.disabled = cur >= SIZES[SIZES.length - 1]; };
  const step = async d => {
    const i = Math.max(0, Math.min(SIZES.length - 1, SIZES.indexOf(cur) + d));
    cur = SIZES[i]; show();
    await applyReadSize(cur); await setSetting('read:size', cur);
  };
  const minus = h('button', { class: 'btn small ghost rs-btn', type: 'button', title: t('Texte plus petit'), 'aria-label': t('Texte plus petit'), onclick: () => step(-1) }, h('span', { style: { fontSize: '.8em' } }, 'A'), '−');
  const plus = h('button', { class: 'btn small ghost rs-btn', type: 'button', title: t('Texte plus grand'), 'aria-label': t('Texte plus grand'), onclick: () => step(1) }, h('span', { style: { fontSize: '1.15em' } }, 'A'), '+');
  getSetting('read:size', 1).then(v => { cur = clampSize(v); show(); });
  show();
  return h('div', { class: 'read-size no-print', role: 'group', 'aria-label': t('Taille du texte') }, h('span', { class: 'muted small' }, t('Taille du texte')), minus, pct, plus);
}
