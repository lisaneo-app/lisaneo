// Visite guidée (v1.1) : au premier lancement, des bulles présentent chaque rubrique.
// Rejouable depuis le Guide et depuis la bulle d'aide « ? ». Aucune bibliothèque externe.
import { h, icon } from './ui.js';
import { t } from './i18n.js';
import { getSetting, setSetting } from './store.js';
import { TOOL_HELP } from './toolhelp.js';

const DONE = 'local:tour:done';

// Présentation courte de chaque rubrique (bulle « ? » et visite).
export const RUB_HELP = {
  sun: { title: () => t('Accueil'), text: () => t('Ton rendez-vous du jour : le trésor du jour, ta lecture à reprendre, le mot du jour et un livre à découvrir. Les cartes et ta série attendent en bas, sans pression.') },
  bib: { title: () => t('Bible'), text: () => t('Lis la Bible en un geste : le bouton du livre ouvre les 66 livres, puis les chapitres. Autour du texte : observer, mots hébreux et grecs, surligner, fiche, carte, quiz.') },
  stu: { title: () => t('Explorer'), text: () => t('Ta bibliothèque : passages bibliques, articles, notes… Ouvre un texte pour ses quatre familles d’outils : Lire, Comprendre, Mémoriser, Transmettre, ou suis un parcours de découverte pas à pas.') },
  rev: { title: () => t('Retenir'), text: () => t('Ce que tu veux garder en mémoire, quand tu veux : tes cartes (répétition espacée), tes mots hébreux et grecs, les défis et le défi chrono.') },
  me: { title: () => t('Mon chemin'), text: () => t('Ton aventure : tes jours de suite, tes badges, ce que tu as découvert, ton rythme, les réglages (IA, synchronisation, apparence) et le guide.') }
};

// Étapes de la visite : cible (sélecteurs essayés dans l'ordre, le premier visible est retenu).
const nav = rub => [`.bottomnav a[data-rub="${rub}"]`, `.sidebar a[data-rub="${rub}"]`];
const STEPS = [
  { sel: [], title: () => t('Bienvenue sur Lisaneo !'), text: () => t('Découvre en une minute les rubriques de l’application et la bulle « Discuter ». Tu peux passer la visite à tout moment.') },
  ...['sun', 'bib'].map(r => ({ sel: nav(r), rub: r, title: RUB_HELP[r].title, text: RUB_HELP[r].text })),
  // v1.6 : la bulle « Discuter », au centre de la barre du bas.
  { sel: ['.bottomnav a.talk', '.sidebar a.side-talk'], rub: 'bib', title: () => t('Discuter'), text: () => t('Une question sur la Bible ou sur le texte que tu lis ? Touche la bulle, à tout moment : ton compagnon te répond et t’oriente vers les bons outils.') },
  ...['stu', 'rev', 'me'].map(r => ({ sel: nav(r), rub: r, title: RUB_HELP[r].title, text: RUB_HELP[r].text })),
  { sel: ['.topbar .top-add', '.sidebar .side-add'], title: () => t('Ajouter un texte'), text: () => t('Ajoute un passage de la Bible, colle un texte, ou importe un PDF ou une photo.') },
  { sel: ['.topbar .help-btn'], title: () => t('Besoin d’aide ?'), text: () => t('Touche « ? » en haut de chaque rubrique pour une courte explication. Tu peux revoir cette visite à tout moment dans le Guide.') }
];

const visible = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
const find = sels => { for (const s of sels) { const el = [...document.querySelectorAll(s)].find(visible); if (el) return el; } return null; };

// Place la bulle au-dessus ou au-dessous de la cible, sans sortir de l'écran (marge de 12 px).
function place(pop, arrow, target) {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight, m = 12;
  const pw = Math.min(340, vw - 2 * m);
  pop.style.width = pw + 'px';
  if (!target) { pop.style.left = (vw - pw) / 2 + 'px'; pop.style.top = Math.max(m, (vh - pop.offsetHeight) / 2) + 'px'; arrow.hidden = true; return; }
  const r = target.getBoundingClientRect();
  const ph = pop.offsetHeight;
  const below = r.bottom + 14 + ph <= vh - m || r.top < vh / 2;
  const top = below ? Math.min(r.bottom + 14, vh - m - ph) : Math.max(m, r.top - 14 - ph);
  const left = Math.max(m, Math.min(vw - m - pw, r.left + r.width / 2 - pw / 2));
  pop.style.left = left + 'px'; pop.style.top = top + 'px';
  arrow.hidden = false;
  arrow.className = 'tour-arrow ' + (below ? 'up' : 'down');
  arrow.style.left = Math.max(16, Math.min(pw - 16, r.left + r.width / 2 - left)) + 'px';
}

let active = null;

export async function startTour() {
  if (active) return;
  const spot = h('div', { class: 'tour-spot', 'aria-hidden': 'true' });
  const veil = h('div', { class: 'tour-veil' });
  const arrow = h('span', { class: 'tour-arrow' });
  const title = h('h2', { id: 'tour-title' });
  const text = h('p', { id: 'tour-text' });
  const count = h('span', { class: 'muted small' });
  const prev = h('button', { class: 'btn ghost small', type: 'button' }, t('Précédent'));
  const next = h('button', { class: 'btn primary small', type: 'button' });
  const skip = h('button', { class: 'tour-skip', type: 'button', 'aria-label': t('Passer la visite') }, t('Passer'));
  const pop = h('div', { class: 'tour-pop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tour-title', 'aria-describedby': 'tour-text' },
    arrow, h('div', { class: 'row between', style: { flexWrap: 'nowrap' } }, count, skip), title, text,
    h('div', { class: 'row between', style: { flexWrap: 'nowrap', marginTop: '12px' } }, prev, next));
  const root = h('div', { class: 'tour' }, veil, spot, pop);
  document.body.append(root);
  let i = 0, target = null;
  const back = document.activeElement;
  const draw = () => {
    const s = STEPS[i];
    target = find(s.sel);
    root.dataset.rub = s.rub || '';
    pop.dataset.rub = s.rub || 'bib';
    title.textContent = s.title(); text.textContent = s.text();
    count.textContent = t('{n} sur {N}', { n: i + 1, N: STEPS.length });
    prev.style.visibility = i ? 'visible' : 'hidden';
    next.replaceChildren(i === STEPS.length - 1 ? t('Terminer') : t('Suivant'), i === STEPS.length - 1 ? '' : icon('next', 16));
    if (target) {
      const r = target.getBoundingClientRect(), p = 6;
      Object.assign(spot.style, { display: 'block', left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + 2 * p + 'px', height: r.height + 2 * p + 'px' });
      veil.classList.remove('dim');
    } else { spot.style.display = 'none'; veil.classList.add('dim'); }
    place(pop, arrow, target);
    next.focus();
  };
  const go = d => { const n = i + d; if (n < 0) return; if (n >= STEPS.length) return close(); i = n; draw(); };
  const close = async () => {
    window.removeEventListener('resize', draw); window.removeEventListener('keydown', key, true);
    root.remove(); active = null;
    await setSetting(DONE, true);
    if (back && back.focus) back.focus();
  };
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    else if (e.key === 'Tab') { // garder le focus dans la bulle
      const f = [...pop.querySelectorAll('button')].filter(b => b.style.visibility !== 'hidden');
      const k = f.indexOf(document.activeElement);
      e.preventDefault(); f[(k + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  };
  prev.onclick = () => go(-1); next.onclick = () => go(1); skip.onclick = close; veil.onclick = () => go(1);
  window.addEventListener('resize', draw); window.addEventListener('keydown', key, true);
  active = { close };
  draw();
}

// Au premier lancement seulement (une fois par appareil).
export async function maybeStartTour() {
  if (window.__ETUDE_PREVIEW || await getSetting(DONE, false)) return;
  setTimeout(() => { if (!document.querySelector('.modal')) startTour(); }, 700);
}

// Bulle d'aide « ? », ancrée au bouton : rubrique (rub) ou outil d'un texte (tool, v1.1).
let openHelp = null;
export function helpPop(btn, rub, tool) {
  if (openHelp) { const same = openHelp.btn === btn; openHelp.close(); if (same) return; }
  const th = tool && TOOL_HELP[tool];
  const info = th || RUB_HELP[rub] || RUB_HELP.sun;
  const arrow = h('span', { class: 'tour-arrow up' });
  const pop = h('div', { class: 'tour-pop help-pop', role: 'dialog', 'aria-labelledby': 'help-title', 'data-rub': rub },
    arrow, h('h2', { id: 'help-title' }, info.title()), h('p', {}, info.text()),
    th ? h('ol', { class: 'help-steps' }, th.steps().map(s => h('li', {}, s))) : null,
    th ? h('p', { class: 'help-ex' }, h('b', {}, t('Exemple :')), ' ', th.example()) : null,
    h('div', { class: 'row', style: { marginTop: '10px' } },
      th ? null : h('button', { class: 'btn small primary', type: 'button', onclick: () => { close(); startTour(); } }, icon('play', 16), t('Visite guidée')),
      h('a', { class: 'btn small ghost', href: '#/guide', onclick: () => close() }, icon('help', 16), t('Guide complet'))));
  document.body.append(pop);
  place(pop, arrow, btn);
  btn.setAttribute('aria-expanded', 'true');
  const outside = e => { if (!pop.contains(e.target) && e.target !== btn && !btn.contains(e.target)) close(); };
  const key = e => { if (e.key === 'Escape') { close(); btn.focus(); } };
  const re = () => place(pop, arrow, btn);
  function close() {
    pop.remove(); btn.setAttribute('aria-expanded', 'false'); openHelp = null;
    document.removeEventListener('pointerdown', outside, true); window.removeEventListener('keydown', key); window.removeEventListener('resize', re); window.removeEventListener('hashchange', close);
  }
  setTimeout(() => document.addEventListener('pointerdown', outside, true));
  window.addEventListener('keydown', key); window.addEventListener('resize', re); window.addEventListener('hashchange', close);
  openHelp = { btn, close };
  pop.querySelector('button, a').focus();
}
