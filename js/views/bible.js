// Rubrique « Bible » (v1.5 : la Bible en un geste).
//   #/bible                  → lecture, au dernier chapitre lu (Jean 1 au premier lancement)
//   #/bible/<livre>/<chap>   → lecture d'un chapitre (livre 1 à 66)
//   #/bible/livres[/at|nt]   → « Que veux-tu lire ? » : les 66 livres par groupes de couleur
//   #/bible/livres/<livre>   → les chapitres d'un livre (sur ordinateur : à côté des livres)
// Les outils (Observer, Mots, Question, Surligner, Fiche, Carte, Quiz) travaillent sur un texte de la
// bibliothèque : le chapitre y est ajouté au premier outil utilisé (une seule fois par chapitre et par version).
import { h, icon, toast, uid, spinner } from '../core/ui.js';
import { t, tn } from '../core/i18n.js';
import { all, put, getSetting, setSetting } from '../core/store.js';
import { TRANSLATIONS, BOOKS, bookName, defaultTranslation, fetchChapter, parseRef, findBook } from '../core/bible.js';
import { GROUPS, FAVORITES, bookAbbr, bookGroup, bookHook, bookShort, groupName, groupVars } from '../core/books.js';
import { normalize } from '../core/text.js';
import { readTools } from '../core/readsize.js';
import { tileIc } from './today.js';

const POS = 'bible:pos';             // dernier chapitre ouvert { tr, b, c } (synchronisé)
const VERSE = 'local:bible:verse';   // dernier verset visible { b, c, v } (cet appareil seulement)
const READ = 'bible:read';           // chapitres lus jusqu'au bout { "<livre>": [chapitres] } (synchronisé)
const wide = () => matchMedia('(min-width: 900px)').matches;
const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
export const chapLabel = (b, c) => (b === 19 ? t('Psaume') : bookName(b - 1)) + ' ' + c; // « Psaume 23 », au singulier
const trName = tr => (TRANSLATIONS.find(x => x.id === tr) || TRANSLATIONS[0]).name;
const TR_SHORT = { ls1910: 'LSG 1910', darby: 'Darby', martin: 'Martin', kjv: 'KJV' };

export async function lastPosition() {
  const p = await getSetting(POS, null);
  if (!p || !(p.b >= 1 && p.b <= 66) || !(p.c >= 1 && p.c <= BOOKS[p.b - 1][2])) return null;
  return p;
}
export async function lastVerse(p) {
  const v = await getSetting(VERSE, null);
  return v && p && v.b === p.b && v.c === p.c ? v.v : null;
}
async function readMap() { return (await getSetting(READ, null)) || {}; }
async function markRead(b, c) {
  const m = await readMap();
  const l = m[b] || [];
  if (l.includes(c)) return;
  await setSetting(READ, { ...m, [b]: [...l, c].sort((x, y) => x - y) });
}

// Pastille d'un livre (abréviation sur le dégradé de son groupe).
export function bookBadge(i, cls = '') {
  return h('span', { class: 'bookbadge ' + cls, style: groupVars(bookGroup(i)), 'aria-hidden': 'true' }, bookAbbr(i));
}

// Le chapitre comme texte de la bibliothèque (créé au premier outil utilisé, puis réutilisé).
export async function ensureDoc(tr, b, c, verses) {
  const version = trName(tr);
  const ref = chapLabel(b, c);
  const docs = await all('docs');
  const found = docs.find(d => d.kind === 'bible' && d.version === version && (d.ref === ref || d.title === ref));
  if (found) return found;
  const content = verses.map(v => v.v + ' ' + v.t).join('\n');
  const d = await put('docs', { id: uid(), createdAt: Date.now(), lastOpened: Date.now(), tags: [], title: ref, kind: 'bible', version, ref, content: normalize(content) });
  toast(t('{r} ajouté à ta bibliothèque', { r: ref }), 'success');
  return d;
}

// Outils autour du texte : [id, icône, libellé court, libellé long, description, teinte, destination]
// v1.6 : « Question » est remplacé par la bulle « Discuter » (barre du bas, barre latérale), qui connaît le chapitre ouvert.
const TOOLS = [
  ['observer', 'eye', 'Observer', 'Observer', 'Qui, quoi, où, quand, pourquoi, comment', 'ciel', id => '#/doc/' + id + '/observer'],
  ['mots', 'alpha', 'Mots', 'Mots hébreu / grec', 'Le passage dans sa langue d’origine', 'indigo', id => '#/doc/' + id + '/mots'],
  ['surligner', 'pen', 'Surligner', 'Surligner', 'Couleurs et notes sur les versets', 'ambre', id => '#/doc/' + id + '/lire'],
  ['fiche', 'doc', 'Fiche', 'Fiche', 'Les idées clés du chapitre', 'sarcelle', id => '#/doc/' + id + '/fiche'],
  ['carte', 'map', 'Carte', 'Carte des idées', 'Le chapitre en carte mentale', 'rose', id => '#/doc/' + id + '/carte'],
  ['quiz', 'quiz', 'Quiz', 'Quiz du chapitre', 'Quelques questions, pour le plaisir', 'corail', id => '#/doc/' + id + '/quiz']
];

// ---------- Lecture ----------
async function readerView(el, b, c) {
  const tr = await getSetting('local:bible:tr', defaultTranslation());
  const g = bookGroup(b - 1), n = BOOKS[b - 1][2];
  const old = await getSetting(POS, null);
  if (!old || old.b !== b || old.c !== c || old.tr !== tr) setSetting(POS, { tr, b, c });

  const verSel = h('select', { class: 'ver-sel', 'aria-label': t('Version') }, TRANSLATIONS.map(x => h('option', { value: x.id, selected: x.id === tr || null, title: x.name }, TR_SHORT[x.id] || x.name)));
  verSel.addEventListener('change', async () => { await setSetting('local:bible:tr', verSel.value); window.dispatchEvent(new HashChangeEvent('hashchange')); });
  const prev = c > 1 ? [b, c - 1] : b > 1 ? [b - 1, BOOKS[b - 2][2]] : null;
  const next = c < n ? [b, c + 1] : b < 66 ? [b + 1, 1] : null;
  const go = x => '#/bible/' + x[0] + '/' + x[1];

  const bar = h('div', { class: 'reader-bar' },
    prev ? h('a', { class: 'circle-btn', href: go(prev), title: chapLabel(...prev), 'aria-label': t('Chapitre précédent') }, icon('back')) : h('span', { class: 'circle-btn off', 'aria-hidden': 'true' }, icon('back')),
    h('a', { class: 'picker-btn', href: '#/bible/livres/' + b, title: t('Choisir un livre et un chapitre') }, bookBadge(b - 1),
      h('span', { class: 'pb-t' }, h('b', {}, chapLabel(b, c)), h('span', {}, groupName(g), h('i', { class: 'pb-n' }, ' · ' + t('{n} ch.', { n })))), icon('down')),
    h('label', { class: 'ver-btn', title: t('Version') }, verSel, icon('down', 16)),
    next ? h('a', { class: 'circle-btn nx', href: go(next), title: chapLabel(...next), 'aria-label': t('Chapitre suivant') }, icon('next')) : null);

  const text = h('div', { class: 'reading bible-text' }, spinner(t('Récupération du passage…')));
  const end = h('div', { class: 'ch-nav no-print' },
    prev ? h('a', { class: 'btn', href: go(prev) }, icon('back', 18), chapLabel(...prev)) : h('span'),
    next ? h('a', { class: 'btn primary', href: go(next) }, chapLabel(...next), icon('next', 18)) : null);
  const card = h('article', { class: 'card text-card' },
    h('h1', { class: 'tc-title' }, chapLabel(b, c)),
    h('div', { class: 'tc-hook' }, h('span', { class: 'chip hook-chip', style: groupVars(g) }, icon('spark', 14), bookHook(b - 1))),
    h('div', { class: 'row tc-tools no-print' }, readTools()),
    text, h('p', { class: 'muted small tc-ver' }, trName(tr)), end);

  let verses = null;
  const useTool = async tool => {
    if (!verses) return toast(t('Le chapitre n’est pas encore chargé.'), 'error');
    try { const d = await ensureDoc(tr, b, c, verses); location.hash = tool[6](d.id); }
    catch (e) { toast(e.message, 'error'); }
  };
  const dock = h('nav', { class: 'dock no-print', 'aria-label': t('Enrichir ma lecture') }, TOOLS.map(x => h('button', { type: 'button', class: 'dock-btn', 'data-tool': x[0], onclick: () => useTool(x), title: t(x[3]) },
    h('span', { class: 'd-ic', 'data-tone': x[5] }, icon(x[1], 18)), h('span', { class: 'd-l' }, t(x[2])))));
  const panel = h('aside', { class: 'tools-panel no-print' },
    h('div', { class: 'card' }, h('div', { class: 'kicker-s' }, t('Enrichir ma lecture')),
      TOOLS.map(x => h('button', { type: 'button', class: 'tool', 'data-tool': x[0], onclick: () => useTool(x) }, h('span', { class: 'd-ic', 'data-tone': x[5] }, icon(x[1], 20)),
        h('span', { class: 'tool-t' }, h('b', {}, t(x[3])), h('span', {}, t(x[4])))))),
    moreCard());

  el.classList.add('bible-view');
  el.append(bar, h('div', { class: 'bible-grid' }, h('div', { class: 'stack-col' }, card, h('div', { class: 'more-phone no-print' }, moreCard())), panel), dock);
  document.body.classList.add('has-dock');

  try {
    verses = await fetchChapter(tr, b, c);
    text.replaceChildren(...verses.map(v => h('span', { class: 'vs', 'data-v': v.v }, h('sup', { class: 'verse-n' }, v.v), v.t + ' ')));
    // Reprendre au verset où l'on s'était arrêté.
    const v0 = await lastVerse({ b, c });
    if (v0 && v0 > 1) {
      const target = text.querySelector(`[data-v="${v0}"]`);
      if (target) setTimeout(() => { if (!target.isConnected) return; const bh = document.querySelector('.reader-bar')?.offsetHeight || 0; window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY - bh - 12); }, 60);
    }
    trackVerse(text, b, c);
    // Chapitre lu : quand la fin du texte apparaît.
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); markRead(b, c); } });
      io.observe(end);
    }
  } catch (e) {
    text.replaceChildren(h('div', { class: 'ai-note' }, h('p', {}, e.message),
      h('button', { class: 'btn small', type: 'button', onclick: () => window.dispatchEvent(new HashChangeEvent('hashchange')) }, icon('sync', 16), t('Réessayer'))));
  }
}

// Mémorise le premier verset visible (sous la barre du haut), sans déclencher de synchronisation.
function trackVerse(box, b, c) {
  let timer;
  const onScroll = () => {
    if (!box.isConnected) { window.removeEventListener('scroll', onScroll); return; }
    clearTimeout(timer);
    timer = setTimeout(() => {
      const top = (document.querySelector('.reader-bar')?.getBoundingClientRect().bottom || 0) + 4;
      const vs = [...box.querySelectorAll('.vs')].find(x => x.getBoundingClientRect().bottom > top);
      if (vs) put('kv', { id: VERSE, value: { b, c, v: +vs.dataset.v } }, { silent: true });
    }, 500);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
}

// « Encore plus pour ta lecture » : les autres outils de la Bible.
function moreCard() {
  const tile = (href, ic, tone, title, sub) => h('a', { class: 'more-row', href }, tileIc(ic, null, true, tone), h('span', { class: 'tool-t' }, h('b', {}, t(title)), h('span', {}, t(sub))), icon('next', 18));
  return h('div', { class: 'card more-card' }, h('div', { class: 'kicker-s' }, t('Encore plus pour ta lecture')),
    tile('#/plans', 'calendar', 'sarcelle', 'Plans de lecture', 'Un peu chaque jour, avec une méditation'),
    tile('#/mysteres', 'gift', 'violet', 'Les trésors de la Bible', 'Révélations, prophéties, versets difficiles'),
    tile('#/mot', 'alpha', 'indigo', 'Mots hébreux et grecs', 'Chercher un mot, mes mots'),
    tile('#/parcours', 'route', 'framboise', 'Parcours de découverte', 'Pas à pas : lire, observer, comprendre…'),
    tile('#/requetes', 'spark', 'lavande', 'Questions à poser', 'Des questions prêtes pour l’IA'),
    tile('#/recherche', 'search', 'ciel', 'Rechercher', 'Un mot dans tous tes textes'));
}

// ---------- Sélecteur des 66 livres ----------
function bookTile(i, cur, pos) {
  const g = bookGroup(i), here = pos && pos.b === i + 1;
  const el = h('a', { class: 'book' + (cur === i + 1 ? ' cur' : ''), style: groupVars(g), href: '#/bible/livres/' + (i + 1), 'data-b': i + 1, title: bookName(i) + ' · ' + bookHook(i) },
    h('span', { class: 'ab' }, bookAbbr(i)),
    h('span', { class: 'nch' + (here ? ' now' : '') }, here ? t('Ch. {c}', { c: pos.c }) : t('{n} ch.', { n: BOOKS[i][2] })),
    h('b', {}, bookName(i)), h('span', { class: 'hook' }, bookHook(i)));
  const short = bookShort(i);
  if (short) el.dataset.short = short;
  return el;
}
// Nom trop long pour la pastille : police un peu plus petite, puis nom court.
function fitNames(root) {
  const run = () => root.querySelectorAll('.book').forEach(bk => {
    const b = bk.querySelector('b');
    if (!b || b.scrollWidth <= b.clientWidth + 1) return;
    b.classList.add('tight');
    if (b.scrollWidth > b.clientWidth + 1 && bk.dataset.short) { b.classList.remove('tight'); b.textContent = bk.dataset.short; }
  });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(run));
}
function groupsGrid(idx, cur, pos) {
  const out = [];
  let grp = null, box = null;
  for (const i of idx) {
    const g = bookGroup(i);
    if (g !== grp) {
      grp = g;
      const count = idx.filter(j => bookGroup(j) === g).length;
      box = h('div', { class: 'books' });
      out.push(h('div', { class: 'grp-h', style: groupVars(g) }, h('span', { class: 'gi' }, icon(GROUPS[g].ic, 16)), h('b', {}, groupName(g)),
        h('span', {}, tn(count, '{n} livre', '{n} livres'))), box);
    }
    box.append(bookTile(i, cur, pos));
  }
  return out;
}

async function pickerView(el, arg) {
  const pos = await lastPosition();
  const sel = +arg >= 1 && +arg <= 66 ? +arg : null;
  if (sel && !wide()) return chaptersScreen(el, sel, pos);
  const cur = sel || (pos && pos.b) || null;
  const nt = arg === 'nt' || (arg !== 'at' && (cur || 40) >= 40);
  const range = nt ? Array.from({ length: 27 }, (_, i) => 39 + i) : Array.from({ length: 39 }, (_, i) => i);

  const grid = h('div', { class: 'picker-books' }, groupsGrid(range, cur, pos));
  const results = h('div', { class: 'picker-results', hidden: true });
  const q = h('input', { type: 'search', placeholder: t('Livre ou chapitre : « ps 23 », « jn 3 »…'), 'aria-label': t('Chercher un livre ou un chapitre'), autocomplete: 'off' });
  const search = () => {
    const v = q.value.trim();
    if (!v) { results.hidden = true; grid.hidden = false; return; }
    const ref = parseRef(v);
    const f = fold(v.replace(/\s*\d+([:.,]\d+(-\d+)?)?\s*$/, ''));
    const hits = f ? Array.from({ length: 66 }, (_, i) => i).filter(i => fold(bookName(i)).includes(f) || fold(bookAbbr(i)) === f || BOOKS[i][1].split(' ').some(a => fold(a).startsWith(f))) : [];
    const bi = findBook(v.replace(/\s*\d+([:.,]\d+(-\d+)?)?\s*$/, ''));
    if (bi >= 0 && !hits.includes(bi)) hits.unshift(bi);
    results.replaceChildren(
      ref ? h('a', { class: 'btn primary go-ref', href: '#/bible/' + ref.book + '/' + ref.chapter }, icon('book', 18), t('Lire {r}', { r: chapLabel(ref.book, ref.chapter) })) : null,
      hits.length ? h('div', { class: 'books' }, hits.slice(0, 12).map(i => bookTile(i, cur, pos))) : (!ref ? h('p', { class: 'muted' }, t('Aucun livre ne correspond.')) : null));
    results.hidden = false; grid.hidden = true;
    fitNames(results);
  };
  q.addEventListener('input', search);
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { const r = parseRef(q.value); if (r) location.hash = '#/bible/' + r.book + '/' + r.chapter; } });

  const head = h('div', { class: 'picker-main' },
    h('div', { class: 'sheet-head' }, h('h1', {}, t('Que veux-tu lire ?')),
      h('a', { class: 'circle-btn', href: '#/bible', title: t('Fermer'), 'aria-label': t('Fermer') }, icon('x'))),
    h('label', { class: 'search-box' }, icon('search'), q),
    h('div', { class: 'loves' }, h('span', { class: 'lbl' }, icon('heart', 14), t('Coups de cœur')),
      FAVORITES.map(([b, c]) => h('a', { class: 'love', href: '#/bible/' + b + '/' + c }, h('i', { style: { background: GROUPS[bookGroup(b - 1)].c2 } }), chapLabel(b, c)))),
    h('div', { class: 'seg', role: 'tablist' },
      h('a', { class: nt ? '' : 'on', href: '#/bible/livres/at', role: 'tab', 'aria-selected': nt ? 'false' : 'true' }, t('Ancien Testament'), h('small', {}, tn(39, '{n} livre', '{n} livres'))),
      h('a', { class: nt ? 'on' : '', href: '#/bible/livres/nt', role: 'tab', 'aria-selected': nt ? 'true' : 'false' }, t('Nouveau Testament'), h('small', {}, tn(27, '{n} livre', '{n} livres')))),
    results, grid);
  const side = cur && wide() ? h('aside', { class: 'ch-side' }, await chaptersBlock(cur, pos)) : null;
  el.classList.add('picker-view');
  el.append(h('div', { class: 'picker-wrap' + (side ? '' : ' solo') }, head, side));
  fitNames(el);
}

// Grille des chapitres d'un livre : déjà lus, en cours, à découvrir.
async function chaptersBlock(b, pos) {
  const n = BOOKS[b - 1][2], g = bookGroup(b - 1);
  const read = new Set((await readMap())[b] || []);
  const cur = pos && pos.b === b ? pos.c : null;
  return h('div', { class: 'chap-block', style: groupVars(g) },
    h('div', { class: 'bookhero' }, h('div', { class: 'kicker' }, groupName(g) + ' · ' + tn(n, '{n} chapitre', '{n} chapitres')),
      h('h2', {}, bookName(b - 1)), h('p', {}, bookHook(b - 1)),
      h('a', { class: 'btn white', href: '#/bible/' + b + '/' + (cur || 1) }, icon('book', 18), cur ? t('Reprendre au chapitre {c}', { c: cur }) : t('Commencer au chapitre 1'))),
    h('div', { class: 'chaps' }, Array.from({ length: n }, (_, i) => {
      const c = i + 1;
      return h('a', { class: 'chap' + (read.has(c) ? ' read' : '') + (c === cur ? ' now' : ''), href: '#/bible/' + b + '/' + c,
        'aria-label': chapLabel(b, c) + (read.has(c) ? ' · ' + t('déjà lu') : '') }, c);
    })),
    h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'lg-read' }), t('Déjà lu')), h('span', {}, h('i', { class: 'lg-now' }), t('En cours')),
      h('span', {}, h('i', { class: 'lg-new' }), t('À découvrir'))));
}

async function chaptersScreen(el, b, pos) {
  el.classList.add('picker-view');
  el.append(h('div', { class: 'reader-bar' },
    h('a', { class: 'circle-btn', href: '#/bible/livres/' + (b >= 40 ? 'nt' : 'at'), 'aria-label': t('Retour aux livres') }, icon('back')),
    h('span', { class: 'rb-title' }, t('Choisis un chapitre')),
    h('a', { class: 'circle-btn', href: '#/bible', 'aria-label': t('Fermer') }, icon('x'))),
    await chaptersBlock(b, pos));
}

export async function bibleView(el, args = []) {
  if (args[0] === 'livres') return pickerView(el, args[1]);
  let b = +args[0], c = +args[1];
  if (!(b >= 1 && b <= 66 && c >= 1 && c <= BOOKS[b - 1][2])) {
    const p = await lastPosition();
    if (p) { b = p.b; c = p.c; } else { b = 43; c = 1; }
  }
  return readerView(el, b, c);
}
