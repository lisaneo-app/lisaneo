// Point d'entrée : navigation, coquille de l'application, service worker.
import { h, clear, icon, toast } from './core/ui.js';
import { t, LANG, LANGS, setLang } from './core/i18n.js';
import { all, onChange, getSetting, persistStorage } from './core/store.js';
import { isDue } from './core/srs.js';
import { startAutoSync, onSyncStatus, syncEnabled, refreshSyncStatus } from './core/sync.js';
import { pairView } from './views/pair.js';
import { libraryView } from './views/library.js';
import { importView } from './views/import.js';
import { docView } from './views/doc.js';
import { reviewView } from './views/review.js';
import { progressView } from './views/progress.js';
import { settingsView } from './views/settings.js';
import { guideView } from './views/guide.js';
import { searchView } from './views/search.js';
import { receiveView } from './views/receive.js';
import { wordView } from './views/word.js';
import { plansView } from './views/plans.js';
import { wordShareView } from './views/wordshare.js';
import { applyReadSize } from './core/readsize.js';
import { promptsView } from './views/prompts.js';
import { todayView } from './views/today.js';
import { bibleView } from './views/bible.js';
import { meView } from './views/me.js';
import { chatView } from './views/chat.js';
import { mysteriesView } from './views/mysteries.js';
import { parcoursView } from './views/parcours.js';
import { getScore, fmtPts } from './core/level.js';
import { maybeStartTour, helpPop } from './core/tour.js';

export const APP_VERSION = '1.4.0';

// Navigation v1.0 : cinq rubriques, chacune avec sa couleur (attribut data-rub, voir css/app.css).
// Les libellés sont traduits au moment de l'affichage (t()).
const NAV = [
  { href: '#/', rub: 'sun', label: 'Aujourd’hui', icon: 'sun', routes: [''] },
  { href: '#/bible', rub: 'bib', label: 'Bible', icon: 'book', routes: ['bible', 'plans', 'mot', 'partage-mot', 'requetes', 'mysteres', 'question'] },
  { href: '#/etudier', rub: 'stu', label: 'Étudier', icon: 'doc', routes: ['etudier', 'doc', 'recherche', 'ajouter', 'recevoir', 'parcours'] },
  { href: '#/reviser', rub: 'rev', label: 'Réviser', icon: 'cards', routes: ['reviser'], badge: true },
  { href: '#/moi', rub: 'me', label: 'Moi', icon: 'user', routes: ['moi', 'progres', 'reglages', 'guide', 'appairer'] }
];
export const rubOf = route => (NAV.find(n => n.routes.includes(route)) || NAV[0]);

const main = h('main', { class: 'main', id: 'main' });
const side = h('nav', { class: 'sidebar', 'aria-label': 'Navigation' });
const bottom = h('nav', { class: 'bottomnav', 'aria-label': 'Navigation' });

// Sélecteur de langue visible en haut de chaque écran (v0.8.1) : FR | EN.
// Indicateur de synchronisation (v0.9.3), visible seulement si la synchronisation automatique est activée.
const syncPill = h('a', { class: 'sync-pill', href: '#/reglages', hidden: true });
function ago(ts) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return t('à l’instant');
  if (s < 3600) return t('il y a {n} min', { n: Math.floor(s / 60) });
  if (s < 86400) return t('il y a {n} h', { n: Math.floor(s / 3600) });
  return new Date(ts).toLocaleDateString();
}
let syncState = { state: 'idle', last: 0, error: '' };
const drawPill = async () => {
  const on = await syncEnabled();
  syncPill.hidden = !on;
  if (!on) return;
  const { state, last, error } = syncState;
  const label = state === 'running' ? t('Synchronisation…') : state === 'pending' ? t('Modifications à envoyer…') : state === 'offline' ? t('Hors ligne') :
    state === 'error' ? t('Synchronisation impossible') : last ? t('Synchronisé {t}', { t: ago(last) }) : t('Pas encore synchronisé');
  syncPill.className = 'sync-pill ' + state;
  syncPill.title = state === 'error' ? error : t('Synchronisation entre appareils');
  syncPill.replaceChildren(icon('sync', 14), h('span', {}, label));
};
onSyncStatus(st => { syncState = st; drawPill(); });
setInterval(drawPill, 60000);

function langSwitch() {
  const box = h('div', { class: 'langsw', role: 'group', 'aria-label': 'Langue / Language', title: 'Langue / Language' }, icon('globe', 16));
  for (const [code, name] of LANGS) {
    const on = code === LANG;
    box.append(h('button', { type: 'button', class: on ? 'on' : '', lang: code, 'aria-pressed': on ? 'true' : 'false', 'aria-label': name,
      onclick: () => { if (!on) { setLang(code); location.reload(); } } }, code.toUpperCase()));
  }
  return box;
}

// v1.1.1 : logo animé au premier affichage (signets qui se déploient, étincelle qui scintille).
// Le SVG est lu une fois ; ensuite (ou s'il n'est pas encore prêt) on garde l'image simple.
// L'animation est coupée par CSS si l'appareil demande de réduire les animations.
let logoSvg = null, logoN = 0;
const logoPlayed = { nav: false, top: false };
fetch('icons/logo.svg').then(r => (r.ok ? r.text() : null)).then(x => { logoSvg = x; }).catch(() => {});
function logoEl(cls, where) {
  const first = !logoPlayed[where];
  logoPlayed[where] = true;   // une seule fois, au premier affichage : jamais en changeant d'écran
  if (first && logoSvg && logoSvg.startsWith('<svg')) {
    const n = ++logoN;
    const span = h('span', { class: cls + ' logo-anim', 'aria-hidden': 'true' });
    // identifiants rendus uniques (le logo peut figurer deux fois dans la page)
    span.innerHTML = logoSvg.replace(/id="(\w+)"/g, `id="$1-l${n}"`).replace(/url\(#(\w+)\)/g, `url(#$1-l${n})`);
    return span;
  }
  return h('img', { class: cls, src: 'icons/logo.svg', alt: '' });
}

function buildNav(dueCount) {
  const cur = rubOf(parse().name);
  clear(side).append(h('a', { class: 'brand', href: '#/' }, logoEl('brand-logo', 'nav'), h('span', { class: 'wordmark' }, 'Lisaneo')),
    h('a', { class: 'side-add', href: '#/ajouter' }, icon('plus'), t('Ajouter un texte')));
  clear(bottom);
  for (const n of NAV) {
    const active = n === cur;
    const b = n.badge && dueCount ? h('span', { class: 'badge' }, dueCount > 99 ? '99+' : dueCount) : null;
    side.append(h('a', { href: n.href, 'data-rub': n.rub, class: active ? 'active' : '', 'aria-current': active ? 'page' : null },
      h('span', { class: 'nav-ic' }, icon(n.icon)), t(n.label), b && b.cloneNode(true)));
    bottom.append(h('a', { href: n.href, 'data-rub': n.rub, class: active ? 'active' : '', 'aria-current': active ? 'page' : null },
      h('span', { class: 'nav-ic' }, icon(n.icon, 22), b), h('span', { class: 'nav-l' }, t(n.label))));
  }
  side.append(h('div', { style: { flex: 1 } }),
    h('a', { href: '#/recherche', class: 'side-low' }, icon('search'), t('Rechercher')),
    h('a', { href: '#/guide', class: 'side-low' }, icon('help'), t('Guide') + ' v' + APP_VERSION));
}

// Pastille série + points ; mise à jour dès qu'une donnée change (révision, quiz, lecture…).
const scoreChip = lv => h('a', { class: 'score-chip', href: '#/moi', title: t('Ma série et mes points') },
  h('span', { class: 'sc-flame' + (lv.streak.today ? ' on' : '') }, icon('flame', 16), lv.streak.streak),
  h('span', { class: 'sc-star' }, icon('star', 16), fmtPts(lv.points)));
let scoreTimer = null;
onChange((store, obj) => {
  if (!['activity', 'cards', 'docs', 'kv'].includes(store) || (store === 'kv' && obj && String(obj.id).startsWith('local:'))) return;
  clearTimeout(scoreTimer);
  scoreTimer = setTimeout(async () => {
    const old = document.querySelector('.topbar .score-chip');
    if (!old) return;
    const lv = await getScore().catch(() => null);
    if (lv && old.isConnected) old.replaceWith(scoreChip(lv));
  }, 600);
});

// En-tête de chaque écran : titre de la rubrique, série et points (toujours visibles, v1.0), langue.
async function topBar(route) {
  const n = rubOf(route);
  const home = n.href === '#/';
  const lv = await getScore().catch(() => null);
  const score = lv ? scoreChip(lv) : null;
  const add = (home || route === 'etudier') ? h('a', { class: 'top-add', href: '#/ajouter', title: t('Ajouter un texte'), 'aria-label': t('Ajouter un texte') }, icon('plus', 20)) : null;
  return h('div', { class: 'topbar' },
    home ? logoEl('logo', 'top') : null,
    h('span', { class: 'title' }, t(n.label)),
    // Bulle d'aide de la rubrique (v1.1).
    h('button', { class: 'help-btn', type: 'button', title: t('Aide : {r}', { r: t(n.label) }), 'aria-label': t('Aide : {r}', { r: t(n.label) }), 'aria-expanded': 'false',
      onclick: e => helpPop(e.currentTarget, n.rub) }, '?'),
    h('span', { class: 'spacer' }), syncPill, score, add, langSwitch());
}

// Pastille sur l'icône de l'application installée (Android, ordinateur ; ignoré ailleurs).
function setBadge(n) {
  try { if (n && navigator.setAppBadge) navigator.setAppBadge(n).catch(() => {}); else if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {}); } catch {}
}

function parse() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  return { name: parts[0] || '', args: parts.slice(1) };
}

let renderToken = 0;
async function render() {
  const token = ++renderToken;
  const { name, args } = parse();
  const due = (await all('cards')).filter(c => isDue(c)).length;
  buildNav(due);
  setBadge(due);
  const view = h('div', { class: 'view' });
  const top = await topBar(name);
  try {
    const views = { '': todayView, etudier: libraryView, bible: bibleView, moi: meView, ajouter: importView, doc: docView, reviser: reviewView, progres: progressView, reglages: settingsView, guide: guideView, recherche: searchView, recevoir: receiveView, mot: wordView, appairer: pairView, plans: plansView, 'partage-mot': wordShareView, requetes: promptsView, mysteres: mysteriesView, question: chatView, parcours: parcoursView };
    const fn = views[name] || todayView;
    await fn(view, args);
  } catch (e) {
    console.error(e);
    view.append(h('div', { class: 'card' }, h('h2', {}, t('Oups')), h('p', {}, t('Une erreur est survenue : ') + e.message), h('a', { class: 'btn', href: '#/' }, t('Retour à l’accueil'))));
  }
  if (token !== renderToken) return; // une navigation plus récente a eu lieu
  document.body.dataset.rub = rubOf(name).rub;
  clear(main).append(top, view);
  window.scrollTo(0, 0);
}

async function applyTheme() {
  const theme = await getSetting('local:theme', 'auto');
  if (theme === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', theme);
}
export { applyTheme };

// Mise à jour des badges sans redessiner toute la page
let badgeTimer;
onChange(store => {
  if (store !== 'cards') return;
  clearTimeout(badgeTimer);
  badgeTimer = setTimeout(async () => { const n = (await all('cards')).filter(c => isDue(c)).length; buildNav(n); setBadge(n); }, 300);
});

async function boot() {
  document.body.append(h('div', { class: 'app' }, side, main), bottom);
  await applyTheme();
  await applyReadSize();
  window.addEventListener('hashchange', render);
  await render();
  persistStorage();
  maybeStartTour(); // visite guidée au premier lancement (v1.1)
  // Synchronisation automatique (v0.9.3) : à l'ouverture, au retour dans l'application et après chaque modification.
  startAutoSync(r => { toast(t('Synchronisé : {n} élément(s) reçu(s)', { n: r.pulled }), 'success'); applyReadSize(); render(); });
  refreshSyncStatus('idle');
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw && nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller)
            toast(t('Nouvelle version disponible : ferme puis rouvre l’application.'), 'success', 8000);
        });
      });
    } catch (e) { /* hébergement sans service worker (aperçu) : l'appli fonctionne quand même */ }
  }
}

export function rerender() { render(); }
boot();
