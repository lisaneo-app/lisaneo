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
import { openSheet, actionGrid } from '../core/sheet.js';
import { biblePlayer, ttsAvailable, notAvailable } from '../core/speech.js';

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
  ['quiz', 'quiz', 'Quiz', 'Quiz du chapitre', 'Quelques questions, pour le plaisir', 'corail', id => '#/doc/' + id + '/quiz'],
  ['comparer', 'columns', 'Comparer', 'Comparer les versions', 'Le chapitre dans plusieurs traductions', 'ciel', id => '#/doc/' + id + '/comparer']
];

const PILL = ['mots', 'observer', 'comparer'];
const REFS = ['references', 'link', 'Renvois', 'Renvois', 'Les passages qui en parlent ailleurs', 'indigo', id => '#/doc/' + id + '/references'];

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

  // v1.7 : barre allégée (livre, version, « Aa ») ; chapitres précédent/suivant sur grand écran et en fin de texte.
  const sizeBtn = h('button', { type: 'button', class: 'circle-btn aa-btn', title: t('Taille du texte'), 'aria-label': t('Taille du texte'),
    onclick: () => openSheet({ title: t('Taille du texte'), cls: 'bs-small', body: [h('div', { class: 'aa-row' }, readTools())] }) }, h('span', { 'aria-hidden': 'true' }, 'Aa'));
  const bar = h('div', { class: 'reader-bar' },
    prev ? h('a', { class: 'circle-btn wide-only', href: go(prev), title: chapLabel(...prev), 'aria-label': t('Chapitre précédent') }, icon('back')) : null,
    h('a', { class: 'picker-btn', href: '#/bible/livres/' + b, title: t('Choisir un livre et un chapitre') }, bookBadge(b - 1),
      h('span', { class: 'pb-t' }, h('b', {}, chapLabel(b, c)), h('span', {}, groupName(g), h('i', { class: 'pb-n' }, ' · ' + t('{n} ch.', { n })))), icon('down')),
    h('label', { class: 'ver-btn', title: t('Version') }, verSel, icon('down', 16)),
    sizeBtn,
    next ? h('a', { class: 'circle-btn nx wide-only', href: go(next), title: chapLabel(...next), 'aria-label': t('Chapitre suivant') }, icon('next')) : null);

  const text = h('div', { class: 'reading bible-text' }, spinner(t('Récupération du passage…')));
  const end = h('div', { class: 'ch-nav no-print' },
    prev ? h('a', { class: 'btn', href: go(prev) }, icon('back', 18), chapLabel(...prev)) : h('span'),
    next ? h('a', { class: 'btn primary', href: go(next) }, chapLabel(...next), icon('next', 18)) : null);
  // v1.8 : écouter le chapitre (voix de l'appareil, femme ou homme).
  let player = null;
  const firstVisible = () => {
    if (window.scrollY < 150) return null;
    const top = (document.querySelector('.reader-bar')?.getBoundingClientRect().bottom || 0) + 10;
    const vs = [...text.querySelectorAll('.vs')].find(x => x.getBoundingClientRect().bottom > top);
    return vs ? +vs.dataset.v : null;
  };
  const listen = h('button', { type: 'button', class: 'btn small listen-btn no-print', title: t('Écouter ce chapitre'), onclick: () => {
    if (!ttsAvailable()) return notAvailable();
    if (!verses) return toast(t('Le chapitre n’est pas encore chargé.'), 'error');
    if (player && player.state === 'playing') return;
    player = player || biblePlayer({ verses, textEl: text, lang: tr === 'kjv' ? 'en' : 'fr', label: chapLabel(b, c), onEnd: () => {
      if (!next) return player.stop();
      try { sessionStorage.setItem('lisaneo:tts:go', '1'); } catch {}
      location.hash = go(next);
    } });
    player.start(firstVisible());
  } }, icon('headphones', 17), h('span', {}, t('Écouter')));
  window.addEventListener('hashchange', () => { if (player) player.stop(); }, { once: true });
  const card = h('article', { class: 'card text-card' },
    h('div', { class: 'tc-head' }, h('h1', { class: 'tc-title' }, chapLabel(b, c)), listen),
    h('div', { class: 'tc-hook' }, h('span', { class: 'chip hook-chip', style: groupVars(g) }, icon('spark', 14), bookHook(b - 1))),
    h('p', { class: 'muted small tc-tip no-print' }, t('Touche un verset pour le partager, le surligner ou l’approfondir.')),
    text, h('p', { class: 'muted small tc-ver' }, trName(tr)), end);

  let verses = null;
  const useTool = async tool => {
    if (!verses) return toast(t('Le chapitre n’est pas encore chargé.'), 'error');
    try { const d = await ensureDoc(tr, b, c, verses); location.hash = tool[6](d.id); }
    catch (e) { toast(e.message, 'error'); }
  };
  const tool = id => TOOLS.find(x => x[0] === id);
  // v1.7 : sur téléphone et tablette, une petite barre de 4 outils (au lieu de 6 pastilles de couleur),
  // qui s'efface pendant la lecture vers le bas et revient dès qu'on remonte.
  const plusSheet = () => openSheet({ title: chapLabel(b, c), sub: t('Tous les outils de ce chapitre'), body: [
    actionGrid(TOOLS.filter(x => !PILL.includes(x[0])).map(x => [x[1], t(x[3]), 'indigo', () => useTool(x)])
      .concat([['link', t('Renvois'), 'indigo', () => useTool(REFS)], ['chat', t('Demander'), 'ciel', () => { location.hash = '#/question/b/' + b + '/' + c; }]])),
    h('div', { class: 'bs-more' }, moreCard())] });
  const pill = h('nav', { class: 'ctx-pill no-print', 'aria-label': t('Enrichir ma lecture') },
    PILL.map(id => { const x = tool(id); return h('button', { type: 'button', 'data-tool': id, onclick: () => useTool(x), title: t(x[4]) }, icon(x[1], 17), h('span', {}, t(x[2]))); }),
    h('button', { type: 'button', class: 'more', onclick: plusSheet, title: t('Tous les outils de ce chapitre') }, icon('spark', 17), h('span', {}, t('Plus'))));
  const panel = h('aside', { class: 'tools-panel no-print' },
    h('div', { class: 'card' }, h('div', { class: 'kicker-s' }, t('Enrichir ma lecture')),
      [...TOOLS, REFS].map(x => h('button', { type: 'button', class: 'tool', 'data-tool': x[0], onclick: () => useTool(x) }, h('span', { class: 'd-ic', 'data-tone': x[5] }, icon(x[1], 20)),
        h('span', { class: 'tool-t' }, h('b', {}, t(x[3])), h('span', {}, t(x[4])))))),
    moreCard());

  el.classList.add('bible-view');
  el.append(bar, h('div', { class: 'bible-grid' }, h('div', { class: 'stack-col' }, card), panel), pill);
  document.body.classList.add('has-dock');
  autoHide(pill);

  try {
    verses = await fetchChapter(tr, b, c);
    const hl = await highlights();
    text.replaceChildren(...verses.map(v => {
      const m = hl[b + ':' + c + ':' + v.v];
      return h('span', { class: 'vs', 'data-v': v.v, 'data-hl': m && m.c || null, role: 'button', tabindex: '0' },
        h('sup', { class: 'verse-n' }, v.v), m && m.n ? h('span', { class: 'vs-note', title: m.n, 'aria-label': t('Note') }, icon('edit', 12)) : null, v.t + ' ');
    }));
    const pickVerse = e => {
      const vs = e.target.closest('.vs');
      if (!vs || (window.getSelection && String(window.getSelection()).length > 2)) return;
      verseSheet({ tr, b, c, v: +vs.dataset.v, verses, el: vs, useTool });
    };
    text.addEventListener('click', pickVerse);
    text.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickVerse(e); } });
    // Reprendre au verset où l'on s'était arrêté.
    const v0 = await lastVerse({ b, c });
    if (v0 && v0 > 1) {
      const target = text.querySelector(`[data-v="${v0}"]`);
      if (target) setTimeout(() => { if (!target.isConnected) return; const bh = document.querySelector('.reader-bar')?.offsetHeight || 0; window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY - bh - 12); }, 60);
    }
    trackVerse(text, b, c);
    // Lecture enchaînée depuis le chapitre précédent.
    let goOn = false;
    try { goOn = sessionStorage.getItem('lisaneo:tts:go') === '1'; sessionStorage.removeItem('lisaneo:tts:go'); } catch {}
    if (goOn && ttsAvailable()) { window.scrollTo(0, 0); listen.click(); }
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

// ---------- v1.7 : un verset touché ----------
// Surlignages et notes des versets lus dans la Bible : « bible:hl » = { "<livre>:<chap>:<verset>": { c: couleur, n: note } }
// (synchronisé, indépendant de la version lue).
const HL = 'bible:hl';
export const HL_COLORS = [['jaune', 'Jaune'], ['bleu', 'Bleu'], ['lavande', 'Lavande'], ['rose', 'Rose']];
async function highlights() { return (await getSetting(HL, null)) || {}; }
async function setMark(key, patch) {
  const all = await highlights();
  const m = { ...(all[key] || {}), ...patch };
  if (!m.c) delete m.c;
  if (!m.n) delete m.n;
  if (Object.keys(m).length) all[key] = m; else delete all[key];
  await setSetting(HL, all);
  return m;
}
export const verseText = (verses, v) => ((verses.find(x => x.v === v) || {}).t || '').trim();
export const verseRef = (b, c, v) => chapLabel(b, c) + ':' + v;
export const shareLine = (tr, b, c, v, txt) => '« ' + txt + ' »\n' + verseRef(b, c, v) + ' (' + trName(tr) + ')';

function verseSheet({ tr, b, c, v, verses, el, useTool }) {
  const key = b + ':' + c + ':' + v, txt = verseText(verses, v), ref = verseRef(b, c, v);
  document.querySelectorAll('.vs.sel').forEach(x => x.classList.remove('sel'));
  el.classList.add('sel');
  const paint = m => {
    el.dataset.hl = m.c || '';
    if (!m.c) delete el.dataset.hl;
    const n = el.querySelector('.vs-note');
    if (m.n && !n) el.querySelector('.verse-n').after(h('span', { class: 'vs-note', title: m.n, 'aria-label': t('Note') }, icon('edit', 12)));
    if (!m.n && n) n.remove();
    if (n && m.n) n.title = m.n;
  };
  const noteBox = h('div', { class: 'bs-note', hidden: true });
  const swatches = h('div', { class: 'bs-swatches', role: 'group', 'aria-label': t('Surligner') }, h('span', {}, t('Surligner :')),
    HL_COLORS.map(([id, name]) => h('button', { type: 'button', class: 'sw', 'data-c': id, title: t(name), 'aria-label': t(name), 'aria-pressed': el.dataset.hl === id ? 'true' : 'false',
      onclick: async e => {
        const on = el.dataset.hl === id;
        const m = await setMark(key, { c: on ? '' : id });
        paint(m);
        swatches.querySelectorAll('.sw').forEach(x => x.setAttribute('aria-pressed', x.dataset.c === m.c ? 'true' : 'false'));
        toast(on ? t('Surlignage retiré') : t('Verset surligné'), 'success', 1500);
      } })));
  const openNote = async () => {
    const cur = ((await highlights())[key] || {}).n || '';
    const ta = h('textarea', { rows: 3, placeholder: t('Ce que ce verset me dit…'), 'aria-label': t('Ma note') }, cur);
    noteBox.replaceChildren(ta, h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn primary small', onclick: async () => { paint(await setMark(key, { n: ta.value.trim() })); noteBox.hidden = true; toast(t('Note enregistrée'), 'success', 1500); } }, icon('check', 16), t('Enregistrer')),
      cur ? h('button', { type: 'button', class: 'btn ghost small', onclick: async () => { paint(await setMark(key, { n: '' })); noteBox.hidden = true; } }, icon('trash', 16), t('Effacer la note')) : null));
    noteBox.hidden = false;
    ta.focus();
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(shareLine(tr, b, c, v, txt)); toast(t('Verset copié'), 'success', 1500); }
    catch { toast(t('Copie impossible sur cet appareil.'), 'error'); }
  };
  const ask = () => {
    try { sessionStorage.setItem('lisaneo:ask', t('Que veut dire {r} : « {x} » ?', { r: ref, x: txt })); } catch {}
    location.hash = '#/question/b/' + b + '/' + c;
  };
  const byId = id => TOOLS.find(x => x[0] === id) || REFS;
  openSheet({ title: ref, sub: '« ' + (txt.length > 120 ? txt.slice(0, 118) + '…' : txt) + ' »', cls: 'verse-sheet', body: [
    actionGrid([
      ['share', t('Partager'), 'ciel', () => { location.hash = '#/partage/v/' + b + '/' + c + '/' + v; }],
      ['edit', t('Note'), '', openNote],
      ['copy', t('Copier'), '', copy],
      ['chat', t('Demander'), 'ciel', ask],
      ['alpha', t('Mots hébreux / grecs'), 'indigo', () => useTool(byId('mots'))],
      ['columns', t('Comparer'), 'indigo', () => useTool(byId('comparer'))],
      ['link', t('Renvois'), 'indigo', () => useTool(REFS)],
      ['eye', t('Observer'), 'indigo', () => useTool(byId('observer'))]]),
    swatches, noteBox],
    onClose: () => el.classList.remove('sel') });
}

// La petite barre d'outils s'efface quand on lit vers le bas, revient quand on remonte ou en fin de page.
function autoHide(bar) {
  let last = window.scrollY, ticking = false;
  const on = () => {
    if (!bar.isConnected) { window.removeEventListener('scroll', on); return; }
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY, end = y + innerHeight > document.documentElement.scrollHeight - 80;
      if (Math.abs(y - last) < 8) return;
      bar.classList.toggle('hide', y > last && y > 120 && !end);
      last = y;
    });
  };
  window.addEventListener('scroll', on, { passive: true });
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
