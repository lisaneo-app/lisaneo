// Point d'entrée : navigation, coquille de l'application, service worker.
import { h, clear, icon, toast } from './core/ui.js';
import { t, LANG, LANGS, setLang } from './core/i18n.js';
import { getSetting, persistStorage } from './core/store.js';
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
import { maybeStartTour, helpPop } from './core/tour.js';
import { maybeWelcome } from './core/privacy.js';
import { privacyView } from './views/privacy.js';
import { enter as navEnter, settle as navSettle, markTab, backBtn } from './core/nav.js';
import { shareView } from './views/share.js';

export const APP_VERSION = '1.8.0';

// Navigation v1.0 : cinq rubriques, chacune avec sa couleur (attribut data-rub, voir css/app.css).
// v1.5 : nouveaux noms (Accueil, Bible, Explorer, Retenir, Mon chemin) ; les adresses (#/etudier, #/reviser, #/moi) restent les mêmes.
// Les libellés sont traduits au moment de l'affichage (t()).
const NAV = [
  { href: '#/', rub: 'sun', label: 'Accueil', sub: 'Ton rendez-vous du jour', icon: 'sun', routes: [''] },
  { href: '#/bible', rub: 'bib', label: 'Bible', sub: 'Lire en un geste', icon: 'book', routes: ['bible', 'plans', 'mot', 'partage-mot', 'requetes', 'mysteres', 'partage'] },
  { href: '#/etudier', rub: 'stu', label: 'Explorer', sub: 'Ma bibliothèque', icon: 'compass', routes: ['etudier', 'doc', 'recherche', 'ajouter', 'recevoir', 'parcours'] },
  { href: '#/reviser', rub: 'rev', label: 'Retenir', sub: 'Cartes et défis', icon: 'cards', routes: ['reviser'] },
  { href: '#/moi', rub: 'me', label: 'Mon chemin', short: 'Moi', sub: 'Mes pas, mes badges', icon: 'route', routes: ['moi', 'progres', 'reglages', 'guide', 'appairer', 'confidentialite'] }
];
// v1.6 : « Discuter » (ton compagnon) : bulle au centre de la barre du bas, bouton dans la barre latérale.
const TALK = { href: '#/question', rub: 'bib', label: 'Discuter', sub: 'Ton compagnon', icon: 'chat', routes: ['question'] };
export const rubOf = route => (TALK.routes.includes(route) ? TALK : NAV.find(n => n.routes.includes(route)) || NAV[0]);
// La bulle connaît le texte en cours : un chapitre de la Bible ou un texte de la bibliothèque.
function talkHref({ name, args }) {
  if (name === 'bible' && args[0] !== 'livres') return +args[0] >= 1 && +args[1] >= 1 ? '#/question/b/' + args[0] + '/' + args[1] : '#/question/b';
  if ((name === 'doc' || name === 'parcours') && args[0]) return '#/question/d/' + args[0];
  return '#/question';
}

// v1.5.1 : slogan de Lisaneo (en-tête du téléphone, barre latérale, titre de la page).
export const SLOGAN = () => t('Savoure tout texte, la Bible en tête');
document.title = 'Lisaneo - ' + SLOGAN();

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

function buildNav() {
  const cur = rubOf(parse().name);
  clear(side).append(h('a', { class: 'brand', href: '#/', title: 'Lisaneo - ' + SLOGAN() }, logoEl('brand-logo', 'nav'),
      h('span', { class: 'brand-txt' }, h('span', { class: 'wordmark' }, 'Lisaneo'), h('small', { class: 'slogan' }, SLOGAN()))),
    h('a', { class: 'side-add', href: '#/ajouter' }, icon('plus'), t('Ajouter un texte')));
  clear(bottom);
  const talk = talkHref(parse()), talkOn = cur === TALK;
  NAV.forEach((n, i) => {
    const active = n === cur;
    side.append(h('a', { href: n.href, 'data-rub': n.rub, class: active ? 'active' : '', 'aria-current': active ? 'page' : null, onclick: markTab },
      h('span', { class: 'nav-ic' }, icon(n.icon)), h('span', { class: 'nav-txt' }, t(n.label), h('small', {}, t(n.sub)))));
    bottom.append(h('a', { href: n.href, 'data-rub': n.rub, class: active ? 'active' : '', 'aria-current': active ? 'page' : null, onclick: markTab },
      h('span', { class: 'nav-ic' }, icon(n.icon, 22)), h('span', { class: 'nav-l' }, t(n.short || n.label))));
    if (i === 1) bottom.append(h('a', { href: talk, class: 'talk' + (talkOn ? ' active' : ''), 'aria-current': talkOn ? 'page' : null, title: t('Discuter avec ton compagnon') },
      h('span', { class: 'talk-btn' }, icon('chat', 25)), h('span', { class: 'nav-l' }, t('Discuter'))));
  });
  side.append(h('a', { href: talk, class: 'side-talk' + (talkOn ? ' active' : ''), 'aria-current': talkOn ? 'page' : null },
    h('span', { class: 'nav-ic' }, icon('chat')), h('span', { class: 'nav-txt' }, t('Discuter'), h('small', {}, t('Ton compagnon')))));
  side.append(h('div', { style: { flex: 1 } }),
    h('a', { href: '#/recherche', class: 'side-low' }, icon('search'), t('Rechercher')),
    h('a', { href: '#/guide', class: 'side-low' }, icon('help'), t('Guide') + ' v' + APP_VERSION));
}

// En-tête de chaque écran : titre de la rubrique, aide, synchronisation, langue.
// v1.5 : la série et les points ne sont plus dans l'en-tête (ils sont dans Mon chemin).
async function topBar(route) {
  const n = rubOf(route);
  const home = n.href === '#/';
  // v1.7 : en-tête allégé. Écran d'une rubrique : titre et aide. Écran secondaire : « ‹ écran précédent ».
  // Le choix de la langue et la synchronisation restent à l'accueil (et dans Mon chemin pour la synchronisation).
  const root = home || NAV.some(x => x.href === '#/' + route) || (route === 'bible');
  const back = root && route !== 'bible' ? null : backBtn();
  const add = home || route === 'etudier' ? h('a', { class: 'top-add', href: '#/ajouter', title: t('Ajouter un texte'), 'aria-label': t('Ajouter un texte') }, icon('plus', 20)) : null;
  return h('div', { class: 'topbar' + (back ? ' has-back' : '') },
    home ? logoEl('logo', 'top') : null,
    home ? h('span', { class: 'top-brand' }, h('b', { class: 'wordmark' }, 'Lisaneo')) : null,
    back,
    back ? null : h('span', { class: 'title' }, t(n.label)),
    back ? null : h('button', { class: 'help-btn', type: 'button', title: t('Aide : {r}', { r: t(n.label) }), 'aria-label': t('Aide : {r}', { r: t(n.label) }), 'aria-expanded': 'false',
      onclick: e => helpPop(e.currentTarget, n.rub) }, '?'),
    h('span', { class: 'spacer' }), home || route === 'moi' ? syncPill : null, add, home ? langSwitch() : null);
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
  const kind = navEnter(); // v1.7 : pile de retour
  buildNav(); // v1.5.1 : plus aucun compteur de cartes dans la navigation
  setBadge(0); // v1.5 : plus de compteur sur l'icône de l'application (accueil sans pression)
  const view = h('div', { class: 'view' });
  document.body.classList.remove('has-dock', 'chat-mode'); // v1.6 : écran de discussion plein écran // barre d'outils de la Bible (v1.5) : seulement sur la lecture
  const top = await topBar(name);
  try {
    const views = { '': todayView, etudier: libraryView, bible: bibleView, moi: meView, ajouter: importView, doc: docView, reviser: reviewView, progres: progressView, reglages: settingsView, guide: guideView, recherche: searchView, recevoir: receiveView, mot: wordView, appairer: pairView, plans: plansView, 'partage-mot': wordShareView, requetes: promptsView, mysteres: mysteriesView, question: chatView, parcours: parcoursView, confidentialite: privacyView, partage: shareView };
    const fn = views[name] || todayView;
    await fn(view, args);
  } catch (e) {
    console.error(e);
    view.append(h('div', { class: 'card' }, h('h2', {}, t('Oups')), h('p', {}, t('Une erreur est survenue : ') + e.message), h('a', { class: 'btn', href: '#/' }, t('Retour à l’accueil'))));
  }
  if (token !== renderToken) return; // une navigation plus récente a eu lieu
  document.body.dataset.rub = rubOf(name).rub;
  clear(main).append(top, view);
  if (kind !== 'back' && kind !== 'same') window.scrollTo(0, 0);
  // Titre de l'écran, repris par le bouton retour de l'écran suivant.
  const h1 = view.querySelector('h1, .rb-title, .cw-who b');
  const isRoot = NAV.some(x => x.href === '#/' + name) && !args.length;
  navSettle(view.dataset.navTitle || (isRoot ? t(rubOf(name).label) : (h1 && h1.textContent)) || t(rubOf(name).label));
}

async function applyTheme() {
  const theme = await getSetting('local:theme', 'auto');
  try { localStorage.setItem('lisaneo:theme', theme); } catch {} // v1.5.2 : repris par l'écran d'ouverture
  if (theme === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', theme);
}
export { applyTheme };

// v1.5.2 : l'écran d'ouverture (index.html) s'efface en douceur dès que l'accueil est prêt.
function hideSplash() {
  const sp = document.getElementById('splash');
  if (!sp) return;
  requestAnimationFrame(() => { sp.classList.add('off'); setTimeout(() => sp.remove(), 400); });
}
setTimeout(hideSplash, 8000); // sécurité : jamais bloqué sur l'écran d'ouverture

async function boot() {
  await applyTheme();
  await applyReadSize();
  window.addEventListener('hashchange', render);
  // v1.5.2 : la coquille (menu du bas) n'apparaît qu'avec le premier écran prêt : plus d'écran vide qui clignote.
  try { await render(); } finally {
    document.body.append(h('div', { class: 'app' }, side, main), bottom);
    hideSplash();
  }
  persistStorage();
  // v1.6 : au premier lancement, deux écrans doux (ta vie privée, le compagnon IA), puis la visite guidée.
  maybeWelcome().then(r => { if (r !== 'ia') maybeStartTour(); });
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
