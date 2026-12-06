import { h, icon, toast, confirmBox, modal, fmtDate, uid } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { COLORS, plainText, selectionOffsets, locate, wrapRange, findAll } from '../core/marks.js';
import { speechBar } from '../core/speech.js';
import { loadOutput, saveOutput } from '../modules/common.js';
import { get, put, setSetting, getSetting } from '../core/store.js';
import { deleteWithUndo, deleteMsg } from './library.js';
import { MODULES } from '../modules/index.js';
import { aiReady } from '../core/ai.js';
import { splitVerses } from '../core/bible.js';
import { wordCount, readingMinutes } from '../core/text.js';
import { readTools } from '../core/readsize.js';
import { all as allOf } from '../core/store.js';
import { helpPop } from '../core/tour.js';
import { TOOL_HELP } from '../core/toolhelp.js';

// Familles d'outils d'un texte (v1.0). Un nouveau module s'ajoute ici dans la famille qui lui convient
// (sinon il apparaît dans « Comprendre »).
const FAMILIES = [
  { id: 'lire', label: 'Lire', icon: 'book', rub: 'bib', ids: ['lire', 'mots', 'comparer', 'references'] },
  { id: 'comprendre', label: 'Comprendre', icon: 'bulb', rub: 'stu', ids: ['observer', 'fiche', 'carte', 'feynman', 'requetes'] },
  { id: 'entrainer', label: 'Mémoriser', icon: 'quiz', rub: 'rev', ids: ['quiz', 'flashcards'] },
  { id: 'transmettre', label: 'Transmettre', icon: 'megaphone', rub: 'tra', ids: ['predication', 'animation', 'exporter'] }
];
const known = new Set(FAMILIES.flatMap(f => f.ids));

// Ligne de progression du texte : fiche faite, meilleur quiz, flashcards acquises.
async function progressLine(doc) {
  const [cards, outs, acts] = await Promise.all([allOf('cards'), allOf('outputs'), allOf('activity')]);
  const dc = cards.filter(c => c.docId === doc.id);
  const learned = dc.filter(c => c.reps && c.interval >= 21).length;
  const has = m => outs.some(o => o.docId === doc.id && o.module === m && o.data);
  const qz = acts.filter(a => a.type === 'quiz' && a.docId === doc.id && a.total);
  const best = qz.length ? Math.max(...qz.map(a => Math.round(a.score / a.total * 100))) : null;
  const chips = [];
  if (has('observer')) chips.push(h('span', { class: 'chip', 'data-rub': 'stu' }, icon('check', 14), t('Observation')));
  if (has('fiche')) chips.push(h('span', { class: 'chip', 'data-rub': 'stu' }, icon('check', 14), t('Fiche')));
  if (has('carte')) chips.push(h('span', { class: 'chip', 'data-rub': 'stu' }, icon('check', 14), t('Carte mentale')));
  if (best !== null) chips.push(h('span', { class: 'chip', 'data-rub': 'rev' }, t('Meilleur quiz : {p} %', { p: best })));
  if (dc.length) chips.push(h('span', { class: 'chip', 'data-rub': 'rev' }, t('{n} cartes · {p} % retenues', { n: dc.length, p: Math.round(learned / dc.length * 100) })));
  if (!chips.length) return h('p', { class: 'muted small doc-progress no-print' }, t('Choisis un outil ci-dessous : lire, comprendre, mémoriser ou transmettre.'));
  return h('div', { class: 'row doc-progress no-print' }, ...chips);
}

export async function docView(el, [id, modId, term]) {
  const doc = await get('docs', id);
  if (!doc) {
    el.append(h('div', { class: 'card empty' }, h('h2', {}, t('Texte introuvable')), h('a', { class: 'btn', href: '#/etudier' }, t('Retour'))));
    return;
  }
  put('docs', { ...doc, lastOpened: Date.now() }, { silent: true, keepTime: true });
  const ai = await aiReady();
  const mods = MODULES.filter(m => !m.only || m.only(doc));
  const current = modId && (modId === 'lire' || mods.some(m => m.id === modId)) ? modId : await getSetting('local:lastModule', 'lire');
  const all = [{ id: 'lire', label: t('Texte'), icon: 'book' }, ...mods];
  const mod = all.find(m => m.id === current) || all[0];
  // Quatre familles d'outils (v1.0), chacune avec sa couleur : Lire, Comprendre, S'entraîner, Transmettre.
  const extra = all.filter(m => !known.has(m.id)).map(m => m.id);
  const fams = FAMILIES.map(f => ({ ...f, mods: (f.id === 'comprendre' ? [...f.ids, ...extra] : f.ids).map(id => all.find(m => m.id === id)).filter(Boolean) })).filter(f => f.mods.length);
  const fam = fams.find(f => f.mods.includes(mod)) || fams[0];
  const lastIn = async f => { const v = await getSetting('local:lastModule:' + f.id, ''); return f.mods.some(m => m.id === v) ? v : f.mods[0].id; };
  const famHref = {};
  for (const f of fams) famHref[f.id] = f === fam ? `#/doc/${doc.id}/${mod.id}` : `#/doc/${doc.id}/${await lastIn(f)}`;
  const choose = m => { setSetting('local:lastModule', m.id); setSetting('local:lastModule:' + fam.id, m.id); };

  el.append(
    h('div', { class: 'row doc-top', style: { marginBottom: '6px' } },
      h('a', { class: 'btn ghost small no-print', href: '#/etudier' }, icon('back', 18), t('Ma bibliothèque')),
      h('span', { class: 'spacer', style: { flex: 1 } }),
      h('a', { class: 'btn small no-print ask-btn', href: '#/question/d/' + doc.id, 'data-rub': 'bib' }, icon('chat', 18), t('Poser une question'))),
    h('h1', {}, doc.title),
    h('p', { class: 'muted small' }, [doc.kind === 'bible' ? (doc.version || t('Bible')) : t('Texte'), wordCount(doc.content) + t(' mots'), readingMinutes(doc.content) + t(' min de lecture'), t('ajouté le ') + fmtDate(doc.createdAt)].join(' · ')),
    await progressLine(doc),
    // v1.4 : parcours guidé (cinq étapes) sur ce texte.
    h('div', { class: 'row no-print', style: { margin: '2px 0 10px' } }, h('a', { class: 'btn small path-btn', href: '#/parcours/' + doc.id, 'data-tone': 'framboise' }, icon('route', 18), t('Parcours de découverte'), h('span', { class: 'muted small path-sub' }, t('lire, observer, comprendre, mémoriser, appliquer')))),
    h('nav', { class: 'families no-print', 'aria-label': t('Familles d’outils') }, fams.map(f => h('a', { class: 'family' + (f === fam ? ' active' : ''), 'data-rub': f.rub,
      href: famHref[f.id], 'aria-current': f === fam ? 'true' : null }, icon(f.icon, 20), h('span', {}, t(f.label))))),
    h('div', { class: 'tabs', role: 'tablist', 'data-rub': fam.rub, 'aria-label': t(fam.label) }, fam.mods.map(m => h('a', { class: 'tab' + (m.id === mod.id ? ' active' : ''), role: 'tab',
      'aria-selected': m.id === mod.id ? 'true' : 'false', href: `#/doc/${doc.id}/${m.id}`, onclick: () => choose(m) }, icon(m.icon, 18), m.label))));

  const body = h('div', { class: 'fam-body', 'data-rub': fam.rub });
  el.append(body);
  // Bulle d'aide de l'outil (v1.1) : à quoi il sert, comment faire, un exemple.
  const helpBtn = TOOL_HELP[mod.id] ? h('button', { class: 'help-btn', type: 'button', 'aria-expanded': 'false', title: t('Comment ça marche ?'), 'aria-label': t('Aide : {r}', { r: mod.label || t('Texte') }),
    onclick: e => helpPop(e.currentTarget, fam.rub, mod.id) }, '?') : null;
  const desc = mod.desc || (mod.id === 'lire' ? t('Lis, écoute et surligne le texte.') : null);
  if (desc || helpBtn) body.append(h('div', { class: 'tool-intro' }, desc ? h('p', { class: 'muted' }, desc) : h('span'), helpBtn));
  if (mod.id === 'lire') return readView(body, doc, term);
  await mod.render(body, { doc, ai, refresh: () => window.dispatchEvent(new HashChangeEvent('hashchange')) });
}

async function readView(el, doc, term) {
  const lines = doc.kind === 'bible' ? splitVerses(doc.content) : null;
  const verses = !!(lines && lines.some(l => l.v));
  // Versets (v0.9.6) : toucher le numéro d'un verset le surligne en entier (pratique sur téléphone).
  const build = () => h('div', { class: 'reading' }, verses
    ? lines.map((l, i) => [l.v ? h('span', { class: 'verse-n tap', 'data-i': i, role: 'button', tabindex: '0', title: t('Surligner le verset {v}', { v: l.v }),
      'aria-label': t('Surligner le verset {v}', { v: l.v }) }, l.v) : null, l.t + '\n'])
    : doc.content);
  // Position du verset i dans le texte visible (mêmes règles que pour une sélection : espaces retirés aux bords).
  const verseRange = i => {
    let pos = 0;
    for (let k = 0; k < i; k++) pos += lines[k].t.length + 1;
    const raw = lines[i].t, lead = raw.length - raw.trimStart().length, quote = raw.trim();
    return quote ? { start: pos + lead, end: pos + lead + quote.length, quote } : null;
  };
  let notes = (await loadOutput(doc.id, 'notes')) || { items: [] };
  if (!Array.isArray(notes.items)) notes.items = [];
  const card = h('div', { class: 'card' });
  const list = h('div');
  let text = build();

  const save = async () => { await saveOutput(doc.id, 'notes', notes); };
  const paint = () => {
    text = build();
    card.replaceChildren(text);
    const plain = plainText(text);
    // Les plus longues d'abord : une note courte posée dans un passage surligné reste cliquable.
    const placed = notes.items.map(a => ({ a, at: locate(plain, a) })).filter(x => x.at).sort((x, y) => (y.at[1] - y.at[0]) - (x.at[1] - x.at[0]));
    for (const { a, at } of placed) wrapRange(text, at[0], at[1], () => h('mark', {
      class: 'hl hl-' + (COLORS.some(c => c[0] === a.color) ? a.color : 'jaune') + (a.note ? ' has-note' : ''), 'data-id': a.id,
      title: a.note || t('Toucher pour ajouter une note'), tabindex: '0', onclick: e => { e.stopPropagation(); editNote(a); },
      onkeydown: e => { if (e.key === 'Enter') editNote(a); } }));
    if (term) {
      const hits = findAll(plain, term);
      for (const [s, e] of hits) wrapRange(text, s, e, () => h('span', { class: 'find' }));
      const first = text.querySelector('.find');
      if (first) setTimeout(() => first.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120);
    }
    drawList(placed.length < notes.items.length);
  };

  const drawList = lost => {
    const items = notes.items.slice().sort((a, b) => a.start - b.start);
    list.replaceChildren(items.length ? h('div', { class: 'card' },
      h('h3', {}, t('Mes surlignages et notes (') + items.length + ')'),
      lost ? h('p', { class: 'muted small' }, t('Certains passages surlignés ne se trouvent plus dans le texte modifié ; ils restent listés ici.')) : null,
      items.map(a => h('button', { class: 'note-item', onclick: () => {
        const m = text.querySelector(`mark[data-id="${a.id}"]`);
        if (m) { m.scrollIntoView({ block: 'center', behavior: 'smooth' }); m.classList.add('flash'); setTimeout(() => m.classList.remove('flash'), 1400); }
        else editNote(a);
      } }, h('span', { class: 'swatch hl-' + a.color }), h('span', { class: 'q' }, t('« {s} »', { s: a.quote.length > 140 ? a.quote.slice(0, 140) + '…' : a.quote }),
        a.note ? h('span', { class: 'n' }, a.note) : null)))) : '');
  };

  const editNote = async a => {
    const ta = h('textarea', { rows: 4, placeholder: t('Ta note (facultatif)') }); ta.value = a.note || '';
    let color = a.color;
    const dots = h('div', { class: 'row', role: 'radiogroup', 'aria-label': t('Couleur') }, COLORS.map(([c, l]) => h('button', {
      class: 'dot hl-' + c + (c === color ? ' on' : ''), type: 'button', title: l, 'aria-label': l, role: 'radio', 'aria-checked': String(c === color),
      onclick: e => { color = c; dots.querySelectorAll('.dot').forEach(d => { d.classList.toggle('on', d === e.currentTarget); d.setAttribute('aria-checked', String(d === e.currentTarget)); }); } })));
    const r = await modal(t('Surlignage'), h('div', {}, h('blockquote', { class: 'quote' }, a.quote), dots, h('label', { class: 'field', style: { marginTop: '10px' } }, h('span', {}, t('Note')), ta)),
      [{ label: t('Supprimer'), value: 'del', class: 'ghost' }, { label: t('Annuler'), value: null, class: 'ghost' }, { label: t('Enregistrer'), value: 'ok', class: 'primary' }]);
    if (r === 'del') notes.items = notes.items.filter(x => x.id !== a.id);
    else if (r === 'ok') { Object.assign(a, { note: ta.value.trim(), color }); setSetting('local:verseColor', color); }
    else return;
    await save(); paint();
  };

  const tapVerse = async i => {
    const r = verseRange(i);
    if (!r) return;
    const same = notes.items.find(a => a.start === r.start && a.end === r.end && a.quote === r.quote);
    if (same) return editNote(same);
    const color = await getSetting('local:verseColor', 'jaune');
    const a = { id: uid(), ...r, color: COLORS.some(c => c[0] === color) ? color : 'jaune', note: '', at: Date.now() };
    notes.items.push(a);
    await save(); paint();
    const m = text.querySelector(`mark[data-id="${a.id}"]`);
    if (m) { m.classList.add('flash'); setTimeout(() => m.classList.remove('flash'), 1000); }
    toast(t('Verset {v} surligné. Touche-le pour une note ou une autre couleur.', { v: lines[i].v }), 'success', 2500);
  };
  card.addEventListener('click', e => { const v = e.target.closest('.verse-n.tap'); if (v) tapVerse(+v.dataset.i); });
  card.addEventListener('keydown', e => { const v = e.target.closest('.verse-n.tap'); if (v && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tapVerse(+v.dataset.i); } });

  // Barre flottante qui apparaît quand on sélectionne un passage.
  const bar = h('div', { class: 'hl-bar no-print', role: 'toolbar', 'aria-label': t('Surligner la sélection') },
    COLORS.map(([c, l]) => h('button', { class: 'dot hl-' + c, title: t('Surligner en ') + l.toLowerCase(), 'aria-label': t('Surligner en ') + l.toLowerCase(),
      onmousedown: e => e.preventDefault(), onclick: () => add(c, false) })),
    h('button', { class: 'btn small', onmousedown: e => e.preventDefault(), onclick: () => add('jaune', true) }, icon('edit', 16), t('Note')));
  let current = null;
  const hideBar = () => { bar.classList.remove('show'); current = null; };
  const add = async (color, withNote) => {
    if (!current) return;
    const a = { id: uid(), start: current.start, end: current.end, quote: current.quote, color, note: '', at: Date.now() };
    notes.items.push(a);
    try { window.getSelection().removeAllRanges(); } catch {}
    hideBar();
    await save(); paint();
    if (withNote) editNote(a); else toast(t('Passage surligné'), 'success', 1500);
  };
  let timer;
  const onSel = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!card.isConnected) { document.removeEventListener('selectionchange', onSel); bar.remove(); return; }
      const off = selectionOffsets(text);
      if (!off || off.quote.length > 3000) return hideBar();
      current = off;
      const rect = window.getSelection().getRangeAt(0).getBoundingClientRect();
      bar.classList.add('show');
      const bw = bar.offsetWidth, bh = bar.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
      let top = rect.bottom + 12; // sous la sélection : le menu natif du téléphone s'affiche au-dessus
      if (top + bh > vh - 70) top = Math.max(8, rect.top - bh - 12);
      bar.style.top = top + 'px';
      bar.style.left = Math.min(Math.max(8, rect.left + rect.width / 2 - bw / 2), vw - bw - 8) + 'px';
    }, 220);
  };
  document.addEventListener('selectionchange', onSel);
  document.body.append(bar);
  const onScroll = () => { if (bar.classList.contains('show')) onSel(); };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('hashchange', () => { document.removeEventListener('selectionchange', onSel); window.removeEventListener('scroll', onScroll); bar.remove(); audio.stop && audio.stop(); }, { once: true });

  paint();
  const audio = await speechBar(() => text, doc.kind === 'bible');
  el.append(audio, readTools(),
    h('p', { class: 'muted small no-print', style: { marginTop: 0 } }, verses
      ? t('Astuce : touche le numéro d’un verset pour le surligner, ou sélectionne un passage pour le surligner ou y ajouter une note.')
      : t('Astuce : sélectionne un passage pour le surligner ou y ajouter une note.')),
    card, list,
    h('div', { class: 'row no-print' },
      h('button', { class: 'btn', onclick: () => editDoc(doc) }, icon('edit', 18), t('Modifier')),
      h('button', { class: 'btn', onclick: () => window.print() }, icon('print', 18), t('Imprimer')),
      h('button', { class: 'btn ghost', onclick: async () => {
        if (await confirmBox(deleteMsg(1), t('Supprimer'), true)) {
          location.hash = '#/etudier'; await deleteWithUndo([doc.id], restored => { if (restored) location.hash = '#/doc/' + doc.id; });
        } } }, icon('trash', 18), t('Supprimer'))));
}

async function editDoc(doc) {
  const title = h('input', { type: 'text', value: doc.title });
  const content = h('textarea', { rows: 12 }); content.value = doc.content;
  const ok = await modal(t('Modifier le texte'), h('div', {},
    h('label', { class: 'field' }, h('span', {}, t('Titre')), title),
    h('label', { class: 'field' }, h('span', {}, t('Texte')), content)),
    [{ label: t('Annuler'), value: false, class: 'ghost' }, { label: t('Enregistrer'), value: true, class: 'primary' }]);
  if (!ok) return;
  await put('docs', { ...doc, title: title.value.trim() || doc.title, content: content.value });
  toast(t('Modifications enregistrées'), 'success');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
