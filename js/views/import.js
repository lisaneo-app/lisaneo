import { h, icon, toast, uid, spinner } from '../core/ui.js';
import { put, getSetting, setSetting } from '../core/store.js';
import { TRANSLATIONS, BOOKS, fetchPassage, refLabel, parseRef } from '../core/bible.js';
import { normalize } from '../core/text.js';

const DEMO = {
  title: 'Exemple — La parabole du fils prodigue (présentation)',
  content: `La parabole du fils prodigue se trouve dans l'Évangile de Luc, au chapitre 15. Jésus la raconte après avoir été critiqué par les pharisiens et les scribes, qui lui reprochaient d'accueillir les pécheurs et de manger avec eux.

Un homme avait deux fils. Le plus jeune demande sa part d'héritage, part dans un pays lointain et dissipe tout son bien. Lorsqu'une famine survient, il se retrouve à garder des pourceaux et désire se nourrir de leurs caroubes. Il rentre alors en lui-même et décide de retourner chez son père pour lui demander d'être traité comme un simple ouvrier.

Le père l'aperçoit de loin, est ému de compassion, court vers lui et l'embrasse. Il lui fait donner la plus belle robe, un anneau et des souliers, puis organise un festin, car son fils était perdu et il est retrouvé.

Le fils aîné, revenant des champs, se met en colère et refuse d'entrer. Le père sort pour le supplier et lui rappelle que tout ce qu'il possède est à lui. La parabole se termine sans dire si le fils aîné a finalement rejoint la fête.

Cette histoire forme une trilogie avec la brebis perdue et la drachme perdue. Les trois récits soulignent la joie qui accompagne la repentance et révèlent un Dieu qui cherche et accueille. Le fils aîné représente ceux qui pensent mériter l'amour du père par leur obéissance, et il invite chaque lecteur à examiner son propre cœur.`
};

export async function importView(el, args) {
  const tabs = [['bible', 'Bible', 'book'], ['texte', 'Coller un texte', 'doc'], ['fichier', 'Fichier', 'upload']];
  let mode = args[0] === 'demo' ? 'texte' : (await getSetting('local:import:mode', 'bible'));
  if (!tabs.some(t => t[0] === mode)) mode = 'bible';
  const body = h('div');
  const tabBar = h('div', { class: 'tabs', role: 'tablist' });
  const draw = () => {
    tabBar.replaceChildren(...tabs.map(([id, label, ic]) => h('button', { class: 'tab' + (mode === id ? ' active' : ''), role: 'tab', 'aria-selected': String(mode === id),
      onclick: () => { mode = id; setSetting('local:import:mode', id); draw(); } }, icon(ic, 18), label)));
    body.replaceChildren(mode === 'bible' ? bibleForm() : mode === 'texte' ? textForm(args[0] === 'demo' ? DEMO : null) : fileForm());
  };
  el.append(h('h1', {}, 'Ajouter un texte'), tabBar, body);
  draw();
}

async function save(doc) {
  const d = await put('docs', { id: uid(), createdAt: Date.now(), tags: [], ...doc, content: normalize(doc.content) });
  toast('Texte ajouté à la bibliothèque', 'success');
  location.hash = '#/doc/' + d.id;
}

function bibleForm() {
  const tr = h('select', { 'aria-label': 'Version' }, TRANSLATIONS.map(t => h('option', { value: t.id }, t.name + ' — ' + t.note)));
  getSetting('local:bible:tr', 'ls1910').then(v => { tr.value = v; });
  tr.addEventListener('change', () => setSetting('local:bible:tr', tr.value));
  const book = h('select', { 'aria-label': 'Livre' }, BOOKS.map((b, i) => h('option', { value: i }, b[0])));
  const chap = h('select', { 'aria-label': 'Chapitre' });
  const fillCh = () => chap.replaceChildren(...Array.from({ length: BOOKS[book.value][2] }, (_, i) => h('option', { value: i + 1 }, 'Chapitre ' + (i + 1))));
  book.value = 42; fillCh(); chap.value = 3;
  book.addEventListener('change', fillCh);
  const v1 = h('input', { type: 'number', min: 1, placeholder: 'tous', 'aria-label': 'Du verset' });
  const v2 = h('input', { type: 'number', min: 1, placeholder: 'tous', 'aria-label': 'Au verset' });
  const quick = h('input', { type: 'text', placeholder: 'Ou tapez une référence : Jean 3:16-21, Ps 23, 1 Co 13…' });
  const out = h('div');

  const go = async (useQuick) => {
    let ref;
    if (useQuick && quick.value.trim()) {
      ref = parseRef(quick.value);
      if (!ref) return toast('Référence non reconnue. Exemple : « Romains 8:28-39 »', 'error');
    } else {
      const b = +book.value;
      const a = v1.value ? +v1.value : null, z = v2.value ? +v2.value : a;
      if (a && z < a) return toast('Le verset de fin doit suivre le verset de début.', 'error');
      ref = { book: b + 1, bookName: BOOKS[b][0], chapter: +chap.value, from: a, to: z };
    }
    out.replaceChildren(spinner('Récupération du passage…'));
    try {
      const p = await fetchPassage(tr.value, ref);
      const version = TRANSLATIONS.find(t => t.id === tr.value).name;
      const title = h('input', { type: 'text', value: refLabel(p.ref) });
      out.replaceChildren(h('div', { class: 'card' },
        h('label', { class: 'field' }, h('span', {}, 'Titre'), title),
        h('div', { class: 'reading clamp' }, p.verses.map(v => [h('span', { class: 'verse-n' }, v.v), v.t + '\n'])),
        h('p', { class: 'muted small' }, p.verses.length + ' verset(s) · ' + version),
        h('button', { class: 'btn primary', onclick: () => save({ title: title.value.trim() || refLabel(p.ref), kind: 'bible', version, ref: refLabel(p.ref), content: p.text }) }, icon('plus'), 'Ajouter à ma bibliothèque')));
    } catch (e) {
      out.replaceChildren(h('div', { class: 'card ai-note' }, h('p', {}, e.message),
        h('p', { class: 'muted small' }, 'Astuce : vous pouvez aussi coller le texte dans l’onglet « Coller un texte ».')));
    }
  };
  quick.addEventListener('keydown', e => { if (e.key === 'Enter') go(true); });
  return h('div', {},
    h('div', { class: 'card' },
      h('label', { class: 'field' }, h('span', {}, 'Version'), tr),
      h('div', { class: 'row' }, h('div', { style: { flex: '2 1 180px' } }, book), h('div', { style: { flex: '1 1 120px' } }, chap)),
      h('div', { class: 'row', style: { marginTop: '10px' } },
        h('label', { class: 'field', style: { flex: 1, margin: 0 } }, h('span', {}, 'Du verset'), v1),
        h('label', { class: 'field', style: { flex: 1, margin: 0 } }, h('span', {}, 'Au verset'), v2)),
      h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn primary', onclick: () => go(false) }, 'Afficher le passage')),
      h('hr'),
      h('div', { class: 'row' }, h('div', { style: { flex: '1 1 220px' } }, quick), h('button', { class: 'btn', onclick: () => go(true) }, icon('search', 18), 'Chercher'))),
    h('p', { class: 'muted small' }, 'Segond 21, NEG, Colombe… sont protégées par le droit d’auteur : elles ne sont pas incluses. Si vous en possédez une, collez vous-même le passage dans « Coller un texte » et indiquez la version.'),
    out);
}

function textForm(preset) {
  const title = h('input', { type: 'text', placeholder: 'Ex. : Cours d’histoire — La Réforme', value: preset ? preset.title : '' });
  const kind = h('select', {}, h('option', { value: 'texte' }, 'Texte (cours, article, livre…)'), h('option', { value: 'bible' }, 'Passage biblique (import personnel)'));
  const version = h('input', { type: 'text', placeholder: 'Ex. : Segond 21 (copie personnelle)' });
  const versionField = h('label', { class: 'field', style: { display: 'none' } }, h('span', {}, 'Version biblique'), version);
  kind.addEventListener('change', () => { versionField.style.display = kind.value === 'bible' ? '' : 'none'; });
  const content = h('textarea', { rows: 12, placeholder: 'Collez votre texte ici. Pour un passage biblique, gardez si possible les numéros de versets en début de ligne.' });
  if (preset) content.value = preset.content;
  const tags = h('input', { type: 'text', placeholder: 'Ex. : évangiles, paraboles' });
  return h('div', { class: 'card' },
    h('label', { class: 'field' }, h('span', {}, 'Titre'), title),
    h('label', { class: 'field' }, h('span', {}, 'Type'), kind), versionField,
    h('label', { class: 'field' }, h('span', {}, 'Texte'), content),
    h('label', { class: 'field' }, h('span', {}, 'Mots-clés (facultatif, séparés par des virgules)'), tags),
    h('button', { class: 'btn primary', onclick: () => {
      if (normalize(content.value).length < 20) return toast('Le texte est trop court.', 'error');
      save({ title: title.value.trim() || content.value.trim().slice(0, 50), kind: kind.value, version: kind.value === 'bible' ? (version.value.trim() || 'Import personnel') : undefined,
        content: content.value, tags: tags.value.split(',').map(t => t.trim()).filter(Boolean) });
    } }, icon('plus'), 'Ajouter à ma bibliothèque'));
}

function fileForm() {
  const input = h('input', { type: 'file', accept: '.txt,.md,.markdown,.csv,text/plain' });
  const out = h('div');
  input.addEventListener('change', async () => {
    const f = input.files[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return toast('Fichier trop volumineux (5 Mo maximum).', 'error');
    out.replaceChildren(spinner('Lecture…'));
    const text = await f.text();
    out.replaceChildren(textForm({ title: f.name.replace(/\.[^.]+$/, ''), content: text }));
  });
  return h('div', {}, h('div', { class: 'card' },
    h('p', {}, 'Choisissez un fichier texte (.txt, .md). Les PDF et photos arriveront dans une prochaine version ; en attendant, copiez-collez leur texte.'),
    input), out);
}
