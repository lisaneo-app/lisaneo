// v1.7 : navigation cohérente, retour direct au point précédent.
// Une pile des écrans visités (adresse, titre, position de défilement) est gardée pour l'onglet en cours
// (sessionStorage). Le bouton « ‹ » de l'en-tête ramène à l'écran précédent, à l'endroit exact où l'on était ;
// le geste « retour » du téléphone fait de même. Toucher un onglet du menu repart de zéro dans cette rubrique.
import { h, icon } from './ui.js';
import { t } from './i18n.js';

const KEY = 'lisaneo:nav';
const MAX = 40;
const CHAPTER = /^#\/bible\/\d+\/\d+$/;
let stack = [];
try { stack = JSON.parse(sessionStorage.getItem(KEY) || '[]').filter(e => e && typeof e.h === 'string'); } catch { stack = []; }
let tabReset = false, lastKind = 'push';

const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(stack.slice(-MAX))); } catch {} };
const cur = () => location.hash || '#/';

// Un onglet du menu (barre du bas ou latérale) vient d'être touché : la rubrique repart de son début.
export function markTab() { tabReset = true; }

// Appelée au début de chaque affichage d'écran. Renvoie 'back', 'same', 'reset', 'replace' ou 'push'.
export function enter() {
  const hash = cur();
  const top = stack[stack.length - 1];
  let kind;
  if (tabReset || hash === '#/' || hash === '#') { stack = [{ h: hash, y: 0 }]; kind = 'reset'; }
  else if (top && top.h === hash) kind = 'same';
  else if (stack.length >= 2 && stack[stack.length - 2].h === hash) { stack.pop(); kind = 'back'; }
  else if (top && CHAPTER.test(top.h) && CHAPTER.test(hash)) { stack[stack.length - 1] = { h: hash, y: 0 }; kind = 'replace'; } // chapitre suivant : pas d'empilement
  else { stack.push({ h: hash, y: 0 }); kind = 'push'; }
  tabReset = false;
  lastKind = kind;
  if (stack.length > MAX) stack = stack.slice(-MAX);
  save();
  return kind;
}

// Après l'affichage : titre de l'écran (pour le libellé du bouton retour) et retour à la position d'avant.
export function settle(title) {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (title) top.t = String(title).replace(/\s+/g, ' ').trim().slice(0, 40);
  save();
  if ((lastKind === 'back' || lastKind === 'same') && top.y > 0) {
    const y = top.y;
    // Le contenu peut arriver un peu après (Bible en ligne) : plusieurs essais courts.
    [0, 120, 350, 800].forEach(ms => setTimeout(() => { if (cur() === top.h && Math.abs(window.scrollY - y) > 4) window.scrollTo(0, y); }, ms));
  }
}
export const cameBack = () => lastKind === 'back';

// Position de défilement de l'écran affiché.
let raf = 0;
window.addEventListener('scroll', () => {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; const top = stack[stack.length - 1]; if (top && top.h === cur()) { top.y = Math.round(window.scrollY); save(); } });
}, { passive: true });

export function previous() { return stack.length >= 2 ? stack[stack.length - 2] : null; }

// Revenir à l'écran précédent ; s'il n'y en a pas (lien ouvert directement), aller à « fallback ».
export function goBack(fallback = '#/') {
  const p = previous();
  location.hash = p ? p.h : fallback;
}

// Bouton « ‹ Psaume 23 » : rien s'il n'y a pas d'écran précédent.
export function backBtn(cls = 'back-chip') {
  const p = previous();
  if (!p) return null;
  const label = p.t || t('Retour');
  return h('button', { type: 'button', class: cls + ' no-print', title: t('Revenir à : {s}', { s: label }), 'aria-label': t('Revenir à : {s}', { s: label }), onclick: () => goBack() },
    icon('back', 18), h('span', { class: 'bc-t' }, label));
}

// Lien vers la page parente, montré seulement s'il n'y a pas d'écran précédent (sinon le « ‹ » de l'en-tête suffit).
export function parentLink(href, label, cls = 'btn ghost small no-print') {
  return previous() ? '' : h('a', { class: cls, href }, icon('back', 18), label); // '' et pas null : el.append(null) écrirait « null »
}
