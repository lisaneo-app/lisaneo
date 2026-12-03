// Étude d'un mot biblique (v0.9) : « #/mot » = recherche (numéro Strong, translittération, sens) ; « #/mot/H7225 » = fiche du mot.
import { t, locale, LANG } from '../core/i18n.js';
import { h, icon, toast } from '../core/ui.js';
import { get, put } from '../core/store.js';
import { aiReady } from '../core/ai.js';
import { fetchChapter, defaultTranslation, TRANSLATIONS, bookName } from '../core/bible.js';
import { aiButton, runAI, renderSheet } from '../modules/common.js';
import { entry, normKey, strongLabel, vidParts, vidLabel, wordIndex, searchWords, SECTIONS, isEschato, ESCHATO_NOTE,
  wordLang, langLabel, kindLabel, isContentWord, addVocab, bookWords, localParts, loadVmap,
  bookFr, frEntry, frGlosses, frGloss, loadShowEn, showEn, frMode, translit, FR_SOURCE, concEntry } from '../core/words.js';
import { enToggle } from '../modules/words.js';

export async function wordView(el, [key, q]) {
  await loadShowEn();
  if (key === 'q') return searchPage(el, q || '');
  if (key) return wordPage(el, key);
  return searchPage(el);
}

// ---------- Recherche
async function resultList(rows) {
  const fr = LANG === 'fr' ? { H: await frGlosses('H'), G: await frGlosses('G') } : null;
  return h('div', { class: 'word-results' }, rows.map(r => h('a', { class: 'card result word-row', href: '#/mot/' + r[0] },
    h('span', { class: 'w-lemma', lang: r[0][0] === 'H' ? 'he' : 'grc', dir: r[0][0] === 'H' ? 'rtl' : 'ltr' }, r[1]),
    h('span', { class: 'w-info' }, h('b', {}, translit(r[2], r[0])),
      fr && fr[r[0][0]][r[0]] ? [' · ', h('span', {}, fr[r[0][0]][r[0]])] : null,
      showEn() || !(fr && fr[r[0][0]][r[0]]) ? [' · ', h('span', { lang: 'en', class: fr ? 'muted' : null }, r[3])] : null),
    h('span', { class: 'chip' }, strongLabel(r[0])), h('span', { class: 'muted small' }, r[4] + '×'))));
}

async function searchPage(el, initial = '') {
  const input = h('input', { type: 'search', placeholder: t('Mot français (amour, grâce), numéro Strong (H7225, G26), translittération (agapē) ou sens anglais (love)'), 'aria-label': t('Chercher un mot hébreu ou grec') });
  input.value = initial;
  const out = h('div', { 'aria-live': 'polite' });
  const run = async () => {
    const q = input.value.trim();
    if (q.length < 2) { out.replaceChildren(h('p', { class: 'muted' }, t('Tapez au moins 2 caractères.'))); return; }
    out.replaceChildren(h('p', { class: 'muted' }, t('Recherche…')));
    try {
      const rows = await searchWords(q);
      out.replaceChildren(rows.length ? await resultList(rows) : h('p', { class: 'muted' }, t('Aucun mot trouvé pour « {q} ».', { q })));
    } catch (e) { out.replaceChildren(h('p', { class: 'muted' }, e.message)); }
  };
  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 250); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(timer); run(); } });
  const top = async (lang, n, btn) => {
    btn.disabled = true;
    try {
      const idx = await wordIndex(lang);
      const list = [];
      for (const r of idx) { if (list.length >= n) break; if (isContentWord(r[5])) list.push(await entry(r[0])); }
      const k = await addVocab(list);
      toast(k ? t('{n} mot(s) ajouté(s) aux flashcards « Vocabulaire biblique »', { n: k }) : t('Ces mots sont déjà dans vos flashcards'), k ? 'success' : 'info', 4500);
    } catch (e) { toast(e.message, 'error'); }
    btn.disabled = false;
  };
  const showTop = async lang => {
    try { const idx = await wordIndex(lang); out.replaceChildren(h('h3', {}, lang === 'H' ? t('Mots hébreux et araméens les plus fréquents') : t('Mots grecs les plus fréquents')), await resultList(idx.filter(r => isContentWord(r[5])).slice(0, 60))); }
    catch (e) { out.replaceChildren(h('p', { class: 'muted' }, e.message)); }
  };
  el.append(
    h('h1', {}, t('Mots hébreux et grecs')),
    h('p', { class: 'muted' }, t('Retrouvez un mot de la Bible dans sa langue d’origine : sa fiche donne sa racine, sa première occurrence, toutes ses occurrences de la Genèse à l’Apocalypse et sa place dans les textes prophétiques.')),
    h('div', { class: 'card' }, input,
      h('ol', { class: 'small muted steps-3' },
        h('li', {}, t('Tapez un mot en français (amour, grâce, alliance…), un numéro Strong ou un mot hébreu ou grec.')),
        h('li', {}, t('Touchez le mot voulu dans la liste.')),
        h('li', {}, t('Sa fiche s’ouvre : étymologie, première occurrence, évolution dans l’Ancienne puis la Nouvelle Alliance, perspective eschatologique.'))),
      h('p', { class: 'small muted', style: { margin: 0 } }, t('Astuce : dans un passage biblique de votre bibliothèque, l’onglet « Mots » montre chaque verset mot à mot ; touchez un mot pour ouvrir sa fiche.'))),
    h('div', { class: 'row', style: { margin: '12px 0' } },
      h('button', { class: 'btn', onclick: () => showTop('H') }, t('Hébreu : mots les plus fréquents')),
      h('button', { class: 'btn', onclick: () => showTop('G') }, t('Grec : mots les plus fréquents')),
      enToggle(() => run())),
    h('div', { class: 'row', style: { marginBottom: '14px' } },
      h('button', { class: 'btn ghost', onclick: e => top('H', 50, e.currentTarget) }, icon('cards', 18), t('Flashcards : 50 mots hébreux fréquents')),
      h('button', { class: 'btn ghost', onclick: e => top('G', 50, e.currentTarget) }, icon('cards', 18), t('Flashcards : 50 mots grecs fréquents'))),
    out,
    h('p', { class: 'muted small' }, t('Données : STEPBible.org (Tyndale House, CC BY 4.0) et dictionnaire de Strong (domaine public). Les définitions des lexiques sont en anglais.'), LANG === 'fr' ? [' ', t(FR_SOURCE)] : null));
  setTimeout(() => input.focus(), 50);
  if (initial) run();
}

// ---------- Fiche d'un mot
// Lexique : seuls <b>, <i> et les retours à la ligne sont interprétés (jamais de HTML brut).
function richText(s) {
  const p = h('p', { class: 'lexdef', lang: 'en' });
  let b = false, i = false;
  for (const part of String(s).split(/(<\/?[bi]>|\n)/)) {
    if (part === '<b>') b = true; else if (part === '</b>') b = false;
    else if (part === '<i>') i = true; else if (part === '</i>') i = false;
    else if (part === '\n') p.append(h('br'));
    else if (part) { let n = document.createTextNode(part); if (i) n = h('em', {}, n); if (b) n = h('strong', {}, n); p.append(n); }
  }
  return p;
}

// Texte « from H7218 (רֹאשׁ) » avec les numéros Strong cliquables.
function linkStrongs(s) {
  return String(s).split(/\b([HG]\d{1,5})\b/).map((part, j) => j % 2 ? h('a', { href: '#/mot/' + normKey(part) }, part) : part);
}

const tr = () => defaultTranslation();
const trName = () => (TRANSLATIONS.find(x => x.id === tr()) || TRANSLATIONS[0]).name;
async function verseText(id) {
  const { b, c, v } = localParts(id, tr());
  const vs = await fetchChapter(tr(), b, c);
  return (vs.find(x => x.v === v) || {}).t || '';
}

// Liste de références : chaque bouton affiche le verset (traduction libre) sous la référence.
function refList(ids, max = 400) {
  return h('div', { class: 'xref-list' }, ids.slice(0, max).map(id => {
    const out = h('div', { class: 'xref-text', hidden: true });
    const btn = h('button', { class: 'btn small xref-btn', 'aria-expanded': 'false', onclick: async () => {
      const open = out.hidden; out.hidden = !open; btn.setAttribute('aria-expanded', String(open));
      if (!open || out.dataset.loaded) return;
      out.replaceChildren(h('span', { class: 'muted small' }, t('Chargement…')));
      try { out.dataset.loaded = '1'; out.replaceChildren(h('p', { class: 'reading small-reading' }, await verseText(id))); }
      catch (e) { delete out.dataset.loaded; out.replaceChildren(h('span', { class: 'muted small' }, e.message)); }
    } }, vidLabel(id, tr()));
    return h('div', { class: 'xref-item' }, btn, out);
  }), ids.length > max ? h('p', { class: 'muted small' }, t('… et {n} autre(s).', { n: ids.length - max })) : null);
}

async function chips(keys) {
  const out = [];
  for (const k of keys) {
    try {
      const e = await entry(k), fg = frMode() ? await frGloss(e && e.key) : '';
      if (e) out.push(h('a', { class: 'chip word-chip', href: '#/mot/' + k }, h('span', { lang: k[0] === 'H' ? 'he' : 'grc' }, e.l), ' ', translit(e.x, e.key), ' · ', fg ? fg.split(', ')[0] : h('span', { lang: 'en' }, e.g)));
    } catch {}
  }
  return out;
}

function aiPrompt(e, groups, first, firstText, escha, fe) {
  const occ = e.occ;
  const sample = occ.length <= 45 ? occ : Array.from({ length: 45 }, (_, i) => occ[Math.floor(i * occ.length / 45)]);
  const lines = [
    t('Mot étudié : {l} ({x}), {lang}, Strong {s}, sens de base (anglais) : « {g} ».', { l: e.l, x: e.x, lang: langLabel(e), s: strongLabel(e.key), g: e.g }),
    fe ? t('Traductions dans la Segond 1910 : {l}', { l: fe.t.map(([w, n]) => w + ' (' + n + ')').join(', ') }) : '',
    e.dr ? t('Étymologie (Strong) : {d}', { d: e.dr }) : '',
    e.sd ? t('Définition de Strong : {d}', { d: e.sd }) : '',
    e.v.some(v => v[3]) ? t('Lexique : {d}', { d: e.v.map(v => v[3]).filter(Boolean).join(' | ').replace(/<\/?[bi]>/g, '').slice(0, 1500) }) : '',
    t('Occurrences : {n} au total. Répartition : {r}.', { n: e.n, r: groups.map(g => g.label + ' ' + g.ids.length).join(', ') }),
    first ? t('Première occurrence : {r} — « {v} »', { r: vidLabel(first, tr()), v: firstText }) : '',
    t('Exemples de versets où il apparaît : {l}', { l: sample.map(id => vidLabel(id, tr())).join(', ') }),
    escha.length ? t('Dans des passages prophétiques ou eschatologiques : {l}', { l: escha.slice(0, 30).map(id => vidLabel(id, tr())).join(', ') }) : t('Aucune occurrence dans les passages eschatologiques retenus.'),
    e.gk ? t('Équivalents grecs dans la Septante (indicatif) : {l}', { l: e.gk.map(strongLabel).join(', ') }) : '',
    e.lx ? t('Mots hébreux qu’il traduit dans la Septante (indicatif) : {l}', { l: e.lx.map(strongLabel).join(', ') }) : ''
  ].filter(Boolean).join('\n');
  return lines + '\n\n' + t(`Rédige en français une étude exégétique de ce mot, rigoureuse et accessible, dans une perspective protestante respectueuse.
Format obligatoire (texte simple) :
# Étude du mot — (le mot et sa translittération)
## Étymologie et sens de base
## Première mention (contexte et portée)
## Dans l'Ancienne Alliance (évolution du sens, livres et passages clés)
## Dans la Nouvelle Alliance (reprise, accomplissement ; équivalent grec ou hébreu si utile)
## Perspective eschatologique (présente les principales lectures protestantes sans trancher)
## Pour aller plus loin (3 questions de méditation)
Appuie-toi sur les données fournies. Ne cite que des références réelles, de préférence celles de la liste. Signale clairement ce qui relève de l'interprétation.`);
}

// Verset (traduction choisie) avec le mot français de la Segond surligné quand il s'y trouve.
async function markedVerse(id, key) {
  const { b, c, v } = vidParts(id);
  const [txt, ws, fr] = await Promise.all([verseText(id), bookWords(b).catch(() => ({})), bookFr(b)]);
  const i = (ws[c + '.' + v] || []).findIndex(w => w[3] === key);
  const w = i >= 0 ? ((fr[c + '.' + v] || [])[i] || '') : '';
  const p = h('p', { class: 'reading small-reading' });
  const at = w ? txt.search(new RegExp('(^|[^\\p{L}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'iu')) : -1;
  if (at < 0) { p.textContent = txt; return p; }
  const start = txt.slice(at).search(/\p{L}/u) + at;
  p.append(txt.slice(0, start), h('mark', { class: 'find' }, txt.slice(start, start + w.length)), txt.slice(start + w.length));
  return p;
}

function filDuMot(e, groups, fe, rtl) {
  const per = new Array(67).fill(0);
  for (const id of e.occ) per[vidParts(id).b]++;
  const bmax = Math.max(1, ...per);
  const strip = h('div', { class: 'fil-strip', role: 'img', 'aria-label': t('Répartition des versets dans les 66 livres, de la Genèse à l’Apocalypse') },
    per.slice(1).map((n, i) => h('i', { class: (i < 39 ? 'ot' : 'nt') + (n ? '' : ' zero'), title: bookName(i) + ' : ' + n, style: { height: n ? (12 + 88 * Math.sqrt(n / bmax)) + '%' : '3px' } })));
  const steps = groups.map((g, gi) => {
    const tr = fe && fe.s[gi] ? fe.s[gi].map(x => x[0]) : [];
    const firstId = g.ids[0];
    const out = h('div', { class: 'fil-verse', hidden: true });
    const btn = firstId ? h('button', { class: 'btn small xref-btn', 'aria-expanded': 'false', onclick: async () => {
      const open = out.hidden; out.hidden = !open; btn.setAttribute('aria-expanded', String(open));
      if (!open || out.dataset.loaded) return;
      out.replaceChildren(h('span', { class: 'muted small' }, t('Chargement…')));
      try { out.dataset.loaded = '1'; out.replaceChildren(await markedVerse(firstId, e.key)); }
      catch (err) { delete out.dataset.loaded; out.replaceChildren(h('span', { class: 'muted small' }, err.message)); }
    } }, t('1re mention : ') + vidLabel(firstId, tr0())) : null;
    return h('li', { class: 'fil-step ' + g.t + (g.ids.length ? '' : ' empty') },
      h('span', { class: 'fil-dot', 'aria-hidden': 'true' }),
      h('div', { class: 'fil-body' },
        h('div', { class: 'fil-head' }, h('b', {}, g.label), ' ', h('span', { class: 'chip' }, g.ids.length)),
        tr.length && LANG === 'fr' ? h('div', { class: 'fil-fr' }, '« ' + tr.join(' », « ') + ' »') : null,
        g.ids.length ? [btn, out] : h('p', { class: 'muted small', style: { margin: 0 } }, t('Absent de ces livres.'))));
  });
  // Évolution de la traduction : traduction principale de chaque étape, sans répétition consécutive.
  const path = [];
  groups.forEach((g, gi) => { const w = fe && fe.s[gi] && fe.s[gi][0] && fe.s[gi][0][0]; if (w && (!path.length || path[path.length - 1][0].toLowerCase() !== w.toLowerCase())) path.push([w, g.label]); });
  const used = groups.filter(g => g.ids.length).length;
  return h('div', { class: 'card fil' }, h('h2', {}, t('Fil du mot')),
    h('p', { class: 'muted small' }, t('Le parcours du mot de la Genèse à l’Apocalypse : chaque barre est un livre (indigo : Ancienne Alliance, turquoise : Nouvelle Alliance), puis une étape par ensemble de livres.')),
    strip, h('div', { class: 'fil-ends muted small' }, h('span', {}, bookName(0)), h('span', {}, bookName(38) + ' | ' + bookName(39)), h('span', {}, bookName(65))),
    h('p', {}, t('Présent dans {n} ensemble(s) de livres sur 9.', { n: used }),
      LANG === 'fr' && path.length > 1 ? [' ', t('Dans la Segond, sa traduction évolue : '), path.map(([w, l], j) => [j ? ' → ' : '', h('b', {}, w), h('span', { class: 'muted small' }, ' (' + l + ')')])] : null),
    h('ol', { class: 'fil-steps' }, steps));
}

const tr0 = () => defaultTranslation();

// ---------- Racine et famille (v0.9.3)
const refsOf = s => [...new Set((String(s || '').match(/\b[HG]\d{1,5}\b/g) || []))];
async function safeEntry(k) { try { return await entry(k); } catch { return null; } }
async function wordRow(e, current) {
  const fg = LANG === 'fr' ? await frGloss(e.key) : '';
  return h('a', { class: 'fam-row' + (current ? ' current' : ''), href: '#/mot/' + e.key },
    h('span', { class: 'fam-l', lang: e.key[0] === 'H' ? 'he' : 'grc', dir: e.key[0] === 'H' ? 'rtl' : 'ltr' }, e.l),
    h('span', { class: 'fam-x' }, translit(e.x, e.key)),
    h('span', { class: 'fam-g' }, fg ? fg.split(', ')[0] : h('span', { lang: 'en' }, e.g), showEn() && fg ? h('span', { class: 'muted small', lang: 'en' }, ' · ' + e.g) : null),
    h('span', { class: 'chip' }, e.n + '×'));
}
async function rootCard(e) {
  // Remonter vers la racine en suivant la première référence de l'étymologie de Strong (3 niveaux au plus).
  const chain = [e];
  let cur = e;
  for (let i = 0; i < 3; i++) {
    const r = refsOf(cur.dr).filter(k => k[0] === e.key[0])[0];
    if (!r) break;
    const p = await safeEntry(r);
    if (!p || chain.some(c => c.key === p.key)) break;
    chain.push(p); cur = p;
  }
  const root = chain[chain.length - 1];
  const primitive = /primitive (root|word)|primary (word|verb|preposition|particle)/i.test(root.dr || '');
  // Famille : mots dérivés de la racine, puis dérivés de ces dérivés (sans doublons).
  const keys = [];
  for (const k of root.f || []) if (!keys.includes(k)) keys.push(k);
  for (const k of [...keys]) { const c = await safeEntry(k); for (const k2 of (c && c.f) || []) if (k2 !== root.key && !keys.includes(k2)) keys.push(k2); if (keys.length > 40) break; }
  const fam = [];
  for (const k of keys.slice(0, 40)) { const c = await safeEntry(k); if (c) fam.push(c); }
  fam.sort((a, b) => b.n - a.n);
  const card = h('div', { class: 'card' }, h('h2', {}, t('Racine et famille')));
  if (chain.length > 1) {
    card.append(h('p', { class: 'muted small' }, t('Chemin de formation, du mot étudié jusqu’à sa racine (selon le dictionnaire de Strong) :')),
      h('div', { class: 'root-chain' }, chain.map((c, i) => [i ? h('span', { class: 'root-arrow', 'aria-hidden': 'true' }, '←') : null,
        h('a', { class: 'chip word-chip' + (i === chain.length - 1 ? ' root' : ''), href: '#/mot/' + c.key }, h('span', { lang: c.key[0] === 'H' ? 'he' : 'grc' }, c.l), ' ', translit(c.x, c.key))])));
  } else if (fam.length) {
    card.append(h('p', {}, t('Ce mot est lui-même une racine : les mots ci-dessous en dérivent.')));
  } else {
    card.append(h('p', { class: 'muted' }, t('Le dictionnaire de Strong ne rattache ce mot à aucune racine ni à aucun mot dérivé.')));
  }
  if (primitive) card.append(h('p', { class: 'muted small' }, t('Racine primitive : le mot ne dérive d’aucun autre mot connu.')));
  if (fam.length) {
    card.append(h('h3', {}, t('Mots de la même famille ({n})', { n: fam.length + 1 })),
      h('div', { class: 'fam-list' }, await wordRow(root, root.key === e.key), ...(await Promise.all(fam.map(c => wordRow(c, c.key === e.key))))));
  }
  return card;
}

// ---------- Concordance filtrable (v0.9.3) : tous les versets, filtres par ensemble de livres, livre et traduction Segond.
async function concordance(e, rtl) {
  const ce = await concEntry(e.key);
  const occ = e.occ;
  const code = i => { const ch = ce && ce.c[i]; return !ch || ch === '.' ? -1 : ch === 'z' ? 99 : parseInt(ch, 36); };
  const card = h('div', { class: 'card conc' }, h('h2', {}, t('Concordance')),
    h('p', { class: 'muted small' }, t('Tous les versets où le mot apparaît. Filtrez par ensemble de livres, par livre ou par traduction de la Segond, puis touchez une référence pour lire le verset.')));
  const books = [...new Set(occ.map(id => vidParts(id).b))];
  const secSel = h('select', { 'aria-label': t('Ensemble de livres') }, h('option', { value: '' }, t('Tous les livres')),
    SECTIONS.map((s, i) => occ.some(id => { const b = vidParts(id).b; return b >= s.from && b <= s.to; }) ? h('option', { value: String(i) }, t(s.label)) : null));
  const bookSel = h('select', { 'aria-label': t('Livre') });
  const fillBooks = () => {
    const si = secSel.value === '' ? null : SECTIONS[+secSel.value];
    bookSel.replaceChildren(h('option', { value: '' }, t('Tous')), ...books.filter(b => !si || (b >= si.from && b <= si.to)).map(b => h('option', { value: String(b) }, bookName(b - 1))));
  };
  fillBooks();
  let trSel = null;
  const counts = new Map();
  occ.forEach((_, i) => { const c = code(i); counts.set(c, (counts.get(c) || 0) + 1); });
  const trChips = ce && LANG === 'fr' ? h('div', { class: 'row conc-tr' }) : null;
  const drawChips = () => {
    if (!trChips) return;
    const items = [[null, t('Toutes'), occ.length], ...ce.w.map((w, i) => [i, w, counts.get(i) || 0]).filter(x => x[2]).slice(0, 12)];
    if (counts.get(99)) items.push([99, t('autres'), counts.get(99)]);
    if (counts.get(-1)) items.push([-1, t('sans mot'), counts.get(-1)]);
    trChips.replaceChildren(...items.map(([v, w, n]) => h('button', { class: 'chip conc-chip' + (trSel === v ? ' on' : ''), 'aria-pressed': String(trSel === v), onclick: () => { trSel = v; drawChips(); draw(); } }, w, ' ', h('span', { class: 'muted small' }, n))));
  };
  const info = h('p', { class: 'muted small', 'aria-live': 'polite' });
  const list = h('div', { class: 'xref-list' });
  let shown = 60;
  const more = h('button', { class: 'btn small', onclick: () => { shown += 120; draw(); } }, t('Afficher plus'));
  const draw = () => {
    const si = secSel.value === '' ? null : SECTIONS[+secSel.value], bk = bookSel.value ? +bookSel.value : null;
    const ids = [];
    occ.forEach((id, i) => {
      const b = vidParts(id).b;
      if (si && (b < si.from || b > si.to)) return;
      if (bk && b !== bk) return;
      if (trSel !== null && code(i) !== trSel) return;
      ids.push([id, i]);
    });
    info.textContent = t('{n} verset(s)', { n: ids.length });
    list.replaceChildren(...ids.slice(0, shown).map(([id, i]) => {
      const out = h('div', { class: 'xref-text', hidden: true });
      const c = code(i), w = c >= 0 && c < 99 && ce ? ce.w[c] : '';
      const btn = h('button', { class: 'btn small xref-btn', 'aria-expanded': 'false', onclick: async () => {
        const open = out.hidden; out.hidden = !open; btn.setAttribute('aria-expanded', String(open));
        if (!open || out.dataset.loaded) return;
        out.replaceChildren(h('span', { class: 'muted small' }, t('Chargement…')));
        try { out.dataset.loaded = '1'; out.replaceChildren(await markedVerse(id, e.key)); }
        catch (err) { delete out.dataset.loaded; out.replaceChildren(h('span', { class: 'muted small' }, err.message)); }
      } }, vidLabel(id, tr0()), w && LANG === 'fr' ? h('span', { class: 'conc-w' }, w) : null);
      return h('div', { class: 'xref-item' }, btn, out);
    }));
    more.hidden = ids.length <= shown;
  };
  secSel.addEventListener('change', () => { fillBooks(); shown = 60; draw(); });
  bookSel.addEventListener('change', () => { shown = 60; draw(); });
  drawChips(); draw();
  card.append(h('div', { class: 'row conc-filters' }, h('label', {}, t('Livres'), ' ', secSel), h('label', {}, t('Livre'), ' ', bookSel)),
    ...(trChips ? [h('p', { class: 'small', style: { margin: '6px 0 4px' } }, h('b', {}, t('Traduction dans la Segond : '))), trChips] : []),
    info, list, more);
  return card;
}

async function wordPage(el, rawKey) {
  const back = h('div', { class: 'row no-print', style: { marginBottom: '6px' } },
    h('button', { class: 'btn ghost small', onclick: () => (history.length > 1 ? history.back() : (location.hash = '#/mot')) }, icon('back', 18), t('Retour')),
    h('a', { class: 'btn ghost small', href: '#/mot' }, icon('search', 18), t('Chercher un autre mot')));
  el.append(back);
  let e;
  try { e = await entry(rawKey); }
  catch (err) { el.append(h('div', { class: 'card empty' }, h('p', {}, err.message))); return; }
  if (!e) { el.append(h('div', { class: 'card empty' }, h('h2', {}, t('Mot introuvable')), h('p', {}, t('Aucun mot biblique ne porte le numéro {k}.', { k: rawKey })))); return; }
  await loadVmap().catch(() => {});
  const lang = wordLang(e), rtl = lang !== 'grc';
  const ai = await aiReady();
  const fe = await frEntry(e.key), fm = frMode() && fe;
  const frTop = fe ? fe.t.slice(0, 3).map(x => x[0]).join(', ') : '';

  // Répartition par ensembles de livres
  const groups = SECTIONS.map(s => ({ ...s, label: t(s.label), ids: e.occ.filter(id => { const b = vidParts(id).b; return b >= s.from && b <= s.to; }) }));
  const ot = groups.filter(g => g.t === 'ot'), nt = groups.filter(g => g.t === 'nt');
  const max = Math.max(1, ...groups.map(g => g.ids.length));
  const first = e.occ[0];
  const escha = e.occ.filter(isEschato);

  el.append(h('div', { class: 'card word-hero' },
    h('div', { class: 'w-big', lang: lang === 'grc' ? 'grc' : 'he', dir: rtl ? 'rtl' : 'ltr' }, e.l),
    h('div', { class: 'w-hero-info' },
      h('h1', {}, translit(e.x, e.key), ' ', fm ? h('span', { class: 'muted' }, '« ' + frTop + ' »') : h('span', { class: 'muted', lang: 'en' }, '« ' + e.g + ' »')),
      fm && showEn() ? h('p', { class: 'muted small', lang: 'en', style: { margin: '0 0 6px' } }, t('Anglais : ') + e.g + ' · ' + e.x) : null,
      h('div', { class: 'row' }, h('span', { class: 'chip' }, 'Strong ' + strongLabel(e.key)), h('span', { class: 'chip' }, langLabel(e)), h('span', { class: 'chip' }, kindLabel(e)),
        h('span', { class: 'chip warm' }, t('{n} occurrence(s) dans {v} verset(s)', { n: e.n, v: e.occ.length }))),
      h('div', { class: 'row', style: { marginTop: '8px' } }, enToggle(() => { el.replaceChildren(); wordPage(el, rawKey); })))));

  const sheet = h('div');
  const saved = await get('outputs', 'mot:' + e.key);
  const drawSheet = data => sheet.replaceChildren(data ? h('div', { class: 'card ai-note' },
    h('div', { class: 'row between' }, h('span', { class: 'chip warm' }, t('Généré avec l’IA — à vérifier')), h('span', { class: 'muted small' }, new Date(data.at).toLocaleDateString(locale()))),
    renderSheet(data.text)) : '');
  drawSheet(saved && saved.data);
  el.append(h('div', { class: 'row no-print', style: { margin: '12px 0' } },
    h('button', { class: 'btn primary', onclick: async ev => {
      const b = ev.currentTarget; b.disabled = true;
      const n = await addVocab([e]); b.disabled = false;
      toast(n ? t('Ajouté aux flashcards « Vocabulaire biblique »') : t('Ce mot est déjà dans vos flashcards'), n ? 'success' : 'info');
    } }, icon('cards', 18), t('Ajouter aux flashcards')),
    aiButton(ai, saved ? t('Refaire la synthèse avec l’IA') : t('Synthèse exégétique avec l’IA'), async () => {
      let ft = ''; try { ft = first ? await verseText(first) : ''; } catch {}
      const txt = await runAI(sheet, aiPrompt(e, groups, first, ft, escha, fe));
      if (!txt) return;
      const data = { text: txt.replace(/^```\w*\n?|```$/g, '').trim(), at: Date.now(), source: 'ai' };
      await put('outputs', { id: 'mot:' + e.key, docId: 'mot', module: e.key, data });
      drawSheet(data);
    }),
    h('button', { class: 'btn', onclick: () => window.print() }, icon('print', 18), t('Imprimer / PDF'))), sheet);

  // Étymologie
  const variants = e.v.length > 1 ? e.v : [];
  const frList = fe && LANG === 'fr' ? h('div', { class: 'fr-trans' }, h('b', {}, t('Traductions dans la Segond 1910 : ')),
    fe.t.map(([w, n], j) => [j ? ' · ' : '', h('span', { class: 'fr-w' }, w), ' ', h('span', { class: 'muted small' }, n + '×')])) : null;
  el.append(h('div', { class: 'card' }, h('h2', {}, t('Étymologie et sens')), frList,
    e.dr ? h('p', {}, h('b', {}, t('Origine : ')), h('span', { lang: 'en' }, linkStrongs(e.dr))) : h('p', { class: 'muted' }, t('Le dictionnaire de Strong ne donne pas d’origine pour ce mot.')),
    showEn() && e.sd ? h('p', {}, h('b', {}, t('Définition de Strong : ')), h('span', { lang: 'en' }, e.sd)) : null,
    showEn() && e.kj ? h('p', {}, h('b', {}, t('Traductions dans la King James : ')), h('span', { lang: 'en' }, e.kj)) : null,
    showEn() && variants.length ? h('p', {}, h('b', {}, t('Sens distingués par le lexique : ')), variants.map((v, j) => [j ? ' · ' : '', h('span', { lang: 'en' }, v[2])])) : null,
    !showEn() && (e.sd || e.kj) ? h('p', { class: 'muted small' }, t('Définitions anglaises (Strong, King James) : cochez « Afficher l’anglais ».')) : null,
    showEn() && e.v.some(v => v[3]) ? h('details', {}, h('summary', {}, t('Définition complète du lexique (en anglais)')), e.v.filter(v => v[3]).map(v => richText(v[3]))) : null));

  // Racine et famille (v0.9.3)
  el.append(await rootCard(e));

  // Première occurrence
  const firstBox = h('div', { class: 'card' }, h('h2', {}, t('Première occurrence')));
  el.append(firstBox);
  if (first) {
    const { b, c, v } = vidParts(first);
    firstBox.append(h('p', {}, h('b', { class: 'verse-ref' }, vidLabel(first, tr())), ' ', h('span', { class: 'muted small' }, '(' + trName() + ')')));
    const txt = h('p', { class: 'reading small-reading' }, t('Chargement…'));
    const orig = h('p', { class: 'w-verse', dir: rtl ? 'rtl' : 'ltr', lang: lang === 'grc' ? 'grc' : 'he' });
    firstBox.append(txt, orig);
    verseText(first).then(s => { txt.textContent = s; }, err => { txt.textContent = err.message; });
    bookWords(b).then(ws => { for (const w of ws[c + '.' + v] || []) orig.append(h(w[3] === e.key ? 'mark' : 'span', { class: w[3] === e.key ? 'find' : '' }, w[0]), ' '); }).catch(() => {});
  }

  // Fil du mot (v0.9.2) : frise des 66 livres, puis une étape par ensemble de livres (nombre, traduction Segond, première mention).
  el.append(filDuMot(e, groups, fe, rtl));

  // Concordance filtrable (v0.9.3)
  el.append(await concordance(e, rtl));

  // Évolution dans l'Écriture
  const bar = g => h('div', { class: 'evo-row' },
    h('details', {}, h('summary', {}, h('span', { class: 'evo-label' }, g.label), h('span', { class: 'evo-bar' }, h('i', { style: { width: (g.ids.length / max * 100) + '%' } })), h('b', { class: 'evo-n' }, g.ids.length)),
      g.ids.length ? refList(g.ids) : h('p', { class: 'muted small' }, t('Aucune occurrence.'))));
  const nOt = ot.reduce((a, g) => a + g.ids.length, 0), nNt = nt.reduce((a, g) => a + g.ids.length, 0);
  const bridge = e.gk ? await chips(e.gk) : e.lx ? await chips(e.lx) : [];
  el.append(h('div', { class: 'card' }, h('h2', {}, t('Évolution dans l’Écriture')),
    h('p', { class: 'muted small' }, t('Nombre de versets par ensemble de livres, dans l’ordre du canon. Touchez une ligne pour voir les références, puis une référence pour lire le verset.')),
    h('h3', {}, t('Ancienne Alliance'), ' ', h('span', { class: 'chip' }, nOt)), ot.map(bar),
    h('h3', {}, t('Nouvelle Alliance'), ' ', h('span', { class: 'chip' }, nNt)), nt.map(bar),
    bridge.length ? [h('h3', {}, e.gk ? t('Équivalents grecs (Septante)') : t('Mots hébreux correspondants (Septante)')),
      h('p', { class: 'muted small' }, e.gk ? t('Mots grecs qui traduisent ce mot hébreu dans la Septante : ils permettent de le suivre dans le Nouveau Testament (indication du lexique Abbott-Smith).') : t('Mots hébreux que ce mot grec traduit dans la Septante (indication du lexique Abbott-Smith).')),
      h('div', { class: 'row' }, bridge)] :
      (lang !== 'grc' && !nNt ? h('p', { class: 'muted small' }, t('Ce mot hébreu n’apparaît pas dans le Nouveau Testament, écrit en grec. La synthèse avec l’IA peut proposer son équivalent grec.')) : null)));

  // Perspective eschatologique
  el.append(h('div', { class: 'card' }, h('h2', {}, t('Perspective eschatologique')),
    h('p', { class: 'muted small' }, t('Occurrences dans les passages prophétiques et eschatologiques (liste indicative : {l}).', { l: t(ESCHATO_NOTE) })),
    escha.length ? refList(escha) : h('p', { class: 'muted' }, t('Aucune occurrence dans ces passages.'))));

  el.append(h('p', { class: 'muted small' }, t('Données : STEPBible.org (Tyndale House, CC BY 4.0) ; dictionnaire de Strong (domaine public, version OpenScriptures CC BY-SA). Versets affichés : {v}.', { v: trName() })));
}
