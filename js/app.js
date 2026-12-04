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

export const APP_VERSION = '0.9.6';

// Les libellés sont traduits au moment de l'affichage (t()).
const NAV = [
  { href: '#/', label: 'Accueil', icon: 'home', match: r => r === '' || r === 'doc' || r === 'recherche' || r === 'recevoir' || r === 'plans' || r === 'requetes' },
  { href: '#/ajouter', label: 'Ajouter', icon: 'plus', match: r => r === 'ajouter' },
  { href: '#/mot', label: 'Mots', icon: 'type', match: r => r === 'mot' || r === 'partage-mot' },
  { href: '#/reviser', label: 'Réviser', icon: 'cards', match: r => r === 'reviser', badge: true },
  { href: '#/progres', label: 'Progrès', icon: 'chart', match: r => r === 'progres' },
  { href: '#/reglages', label: 'Réglages', icon: 'gear', match: r => r === 'reglages' || r === 'guide' }
];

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

function buildNav(dueCount) {
  const route = parse().name;
  clear(side).append(h('div', { class: 'brand' }, h('img', { src: 'icons/logo.svg', alt: '' }), h('span', { class: 'wordmark' }, 'Lisaneo')));
  clear(bottom);
  for (const n of NAV) {
    const active = n.match(route);
    const b = n.badge && dueCount ? h('span', { class: 'badge' }, dueCount > 99 ? '99+' : dueCount) : null;
    side.append(h('a', { href: n.href, class: active ? 'active' : '' }, icon(n.icon), t(n.label), b && b.cloneNode(true)));
    bottom.append(h('a', { href: n.href, class: active ? 'active' : '', 'aria-current': active ? 'page' : null }, icon(n.icon, 22), t(n.label), b));
  }
  side.append(h('div', { style: { flex: 1 } }), h('a', { href: '#/guide' }, icon('help'), t('Guide') + ' v' + APP_VERSION));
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
  const top = h('div', { class: 'topbar' }, h('img', { class: 'logo', src: 'icons/logo.svg', alt: '' }), h('span', { class: 'title wordmark' }, 'Lisaneo'), h('span', { class: 'spacer' }), syncPill, langSwitch());
  try {
    const views = { '': libraryView, ajouter: importView, doc: docView, reviser: reviewView, progres: progressView, reglages: settingsView, guide: guideView, recherche: searchView, recevoir: receiveView, mot: wordView, appairer: pairView, plans: plansView, 'partage-mot': wordShareView, requetes: promptsView };
    const fn = views[name] || libraryView;
    await fn(view, args);
  } catch (e) {
    console.error(e);
    view.append(h('div', { class: 'card' }, h('h2', {}, t('Oups')), h('p', {}, t('Une erreur est survenue : ') + e.message), h('a', { class: 'btn', href: '#/' }, t('Retour à l’accueil'))));
  }
  if (token !== renderToken) return; // une navigation plus récente a eu lieu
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
            toast(t('Nouvelle version disponible : fermez puis rouvrez l’application.'), 'success', 8000);
        });
      });
    } catch (e) { /* hébergement sans service worker (aperçu) : l'appli fonctionne quand même */ }
  }
}

export function rerender() { render(); }
boot();
