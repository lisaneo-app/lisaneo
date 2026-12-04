import { h, icon, toast, uid, spinner } from '../core/ui.js';
import { t, locale } from '../core/i18n.js';
import { put, getSetting, setSetting } from '../core/store.js';
import { TRANSLATIONS, BOOKS, bookName, defaultTranslation, fetchPassage, refLabel, parseRef } from '../core/bible.js';
import { normalize } from '../core/text.js';
import { OCR_LANGS, ocrImages, readPdf, pdfPageImages } from '../core/ocr.js';
import { checkPack } from '../core/pack.js';
import { showPack } from './receive.js';

const DEMO = {
  title: t('Exemple — La parabole du fils prodigue (présentation)'),
  content: t(`La parabole du fils prodigue se trouve dans l'Évangile de Luc, au chapitre 15. Jésus la raconte après avoir été critiqué par les pharisiens et les scribes, qui lui reprochaient d'accueillir les pécheurs et de manger avec eux.

Un homme avait deux fils. Le plus jeune demande sa part d'héritage, part dans un pays lointain et dissipe tout son bien. Lorsqu'une famine survient, il se retrouve à garder des pourceaux et désire se nourrir de leurs caroubes. Il rentre alors en lui-même et décide de retourner chez son père pour lui demander d'être traité comme un simple ouvrier.

Le père l'aperçoit de loin, est ému de compassion, court vers lui et l'embrasse. Il lui fait donner la plus belle robe, un anneau et des souliers, puis organise un festin, car son fils était perdu et il est retrouvé.

Le fils aîné, revenant des champs, se met en colère et refuse d'entrer. Le père sort pour le supplier et lui rappelle que tout ce qu'il possède est à lui. La parabole se termine sans dire si le fils aîné a finalement rejoint la fête.

Cette histoire forme une trilogie avec la brebis perdue et la drachme perdue. Les trois récits soulignent la joie qui accompagne la repentance et révèlent un Dieu qui cherche et accueille. Le fils aîné représente ceux qui pensent mériter l'amour du père par leur obéissance, et il invite chaque lecteur à examiner son propre cœur.`)
};

export async function importView(el, args) {
  const tabs = [['bible', t('Bible'), 'book'], ['texte', t('Coller'), 'doc'], ['fichier', t('PDF, photo'), 'upload']];
  // #/ajouter/bible/<livre>/<chapitre> (v0.9.5, depuis un plan de lecture) : passage déjà choisi.
  const preset = args[0] === 'bible' && +args[1] >= 1 && +args[1] <= 66 && +args[2] >= 1 && +args[2] <= BOOKS[+args[1] - 1][2] ? [+args[1], +args[2]] : null;
  let mode = args[0] === 'demo' ? 'texte' : preset ? 'bible' : (await getSetting('local:import:mode', 'bible'));
  if (!tabs.some(x => x[0] === mode)) mode = 'bible';
  const body = h('div');
  const tabBar = h('div', { class: 'tabs', role: 'tablist' });
  const draw = () => {
    tabBar.replaceChildren(...tabs.map(([id, label, ic]) => h('button', { class: 'tab' + (mode === id ? ' active' : ''), role: 'tab', 'aria-selected': String(mode === id),
      onclick: () => { mode = id; setSetting('local:import:mode', id); draw(); } }, icon(ic, 18), label)));
    body.replaceChildren(mode === 'bible' ? bibleForm(preset) : mode === 'texte' ? textForm(args[0] === 'demo' ? DEMO : null) : fileForm());
  };
  el.append(h('h1', {}, t('Ajouter un texte')), tabBar, body);
  draw();
}

async function save(doc) {
  const d = await put('docs', { id: uid(), createdAt: Date.now(), tags: [], ...doc, content: normalize(doc.content) });
  toast(t('Texte ajouté à la bibliothèque'), 'success');
  location.hash = '#/doc/' + d.id;
}

function bibleForm(preset) {
  const tr = h('select', { 'aria-label': t('Version') }, TRANSLATIONS.map(x => h('option', { value: x.id }, x.name + ' — ' + x.note)));
  getSetting('local:bible:tr', defaultTranslation()).then(v => { tr.value = v; if (preset) go(false); });
  tr.addEventListener('change', () => setSetting('local:bible:tr', tr.value));
  const book = h('select', { 'aria-label': t('Livre') }, BOOKS.map((b, i) => h('option', { value: i }, bookName(i))));
  const chap = h('select', { 'aria-label': t('Chapitre') });
  const fillCh = () => chap.replaceChildren(...Array.from({ length: BOOKS[book.value][2] }, (_, i) => h('option', { value: i + 1 }, t('Chapitre ') + (i + 1))));
  book.value = preset ? preset[0] - 1 : 42; fillCh(); chap.value = preset ? preset[1] : 3;
  book.addEventListener('change', fillCh);
  const v1 = h('input', { type: 'number', min: 1, placeholder: t('tous'), 'aria-label': t('Du verset') });
  const v2 = h('input', { type: 'number', min: 1, placeholder: t('tous'), 'aria-label': t('Au verset') });
  const quick = h('input', { type: 'text', placeholder: t('Ou tapez une référence : Jean 3:16-21, Ps 23, 1 Co 13…') });
  const out = h('div');

  const go = async (useQuick) => {
    let ref;
    if (useQuick && quick.value.trim()) {
      ref = parseRef(quick.value);
      if (!ref) return toast(t('Référence non reconnue. Exemple : « Romains 8:28-39 »'), 'error');
    } else {
      const b = +book.value;
      const a = v1.value ? +v1.value : null, z = v2.value ? +v2.value : a;
      if (a && z < a) return toast(t('Le verset de fin doit suivre le verset de début.'), 'error');
      ref = { book: b + 1, bookName: bookName(b), chapter: +chap.value, from: a, to: z };
    }
    out.replaceChildren(spinner(t('Récupération du passage…')));
    try {
      const p = await fetchPassage(tr.value, ref);
      const version = TRANSLATIONS.find(x => x.id === tr.value).name;
      const title = h('input', { type: 'text', value: refLabel(p.ref) });
      out.replaceChildren(h('div', { class: 'card' },
        h('label', { class: 'field' }, h('span', {}, t('Titre')), title),
        h('div', { class: 'reading clamp' }, p.verses.map(v => [h('span', { class: 'verse-n' }, v.v), v.t + '\n'])),
        h('p', { class: 'muted small' }, p.verses.length + t(' verset(s) · ') + version),
        h('button', { class: 'btn primary', onclick: () => save({ title: title.value.trim() || refLabel(p.ref), kind: 'bible', version, ref: refLabel(p.ref), content: p.text }) }, icon('plus'), t('Ajouter à ma bibliothèque'))));
    } catch (e) {
      out.replaceChildren(h('div', { class: 'card ai-note' }, h('p', {}, e.message),
        h('p', { class: 'muted small' }, t('Astuce : vous pouvez aussi coller le texte dans l’onglet « Coller ».'))));
    }
  };
  quick.addEventListener('keydown', e => { if (e.key === 'Enter') go(true); });
  return h('div', {},
    h('div', { class: 'card' },
      h('label', { class: 'field' }, h('span', {}, t('Version')), tr),
      h('div', { class: 'row' }, h('div', { style: { flex: '2 1 180px' } }, book), h('div', { style: { flex: '1 1 120px' } }, chap)),
      h('div', { class: 'row', style: { marginTop: '10px' } },
        h('label', { class: 'field', style: { flex: 1, margin: 0 } }, h('span', {}, t('Du verset')), v1),
        h('label', { class: 'field', style: { flex: 1, margin: 0 } }, h('span', {}, t('Au verset')), v2)),
      h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn primary', onclick: () => go(false) }, t('Afficher le passage'))),
      h('hr'),
      h('div', { class: 'row' }, h('div', { style: { flex: '1 1 220px' } }, quick), h('button', { class: 'btn', onclick: () => go(true) }, icon('search', 18), t('Chercher')))),
    h('p', { class: 'muted small' }, t('Segond 21, NEG, Colombe… sont protégées par le droit d’auteur : elles ne sont pas incluses. Si vous en possédez une, collez vous-même le passage dans l’onglet « Coller » et indiquez la version.')),
    out);
}

function textForm(preset, note) {
  const title = h('input', { type: 'text', placeholder: t('Ex. : Cours d’histoire — La Réforme'), value: preset ? preset.title : '' });
  const kind = h('select', {}, h('option', { value: 'texte' }, t('Texte (cours, article, livre…)')), h('option', { value: 'bible' }, t('Passage biblique (import personnel)')));
  const version = h('input', { type: 'text', placeholder: t('Ex. : Segond 21 (copie personnelle)') });
  const versionField = h('label', { class: 'field', style: { display: 'none' } }, h('span', {}, t('Version biblique')), version);
  kind.addEventListener('change', () => { versionField.style.display = kind.value === 'bible' ? '' : 'none'; });
  const content = h('textarea', { rows: 12, placeholder: t('Collez votre texte ici. Pour un passage biblique, gardez si possible les numéros de versets en début de ligne.') });
  if (preset) content.value = preset.content;
  const tags = h('input', { type: 'text', placeholder: t('Ex. : évangiles, paraboles') });
  return h('div', { class: 'card' }, note || null,
    h('label', { class: 'field' }, h('span', {}, t('Titre')), title),
    h('label', { class: 'field' }, h('span', {}, t('Type')), kind), versionField,
    h('label', { class: 'field' }, h('span', {}, t('Texte')), content),
    h('label', { class: 'field' }, h('span', {}, t('Mots-clés (facultatif, séparés par des virgules)')), tags),
    h('button', { class: 'btn primary', onclick: () => {
      if (normalize(content.value).length < 20) return toast(t('Le texte est trop court.'), 'error');
      save({ title: title.value.trim() || content.value.trim().slice(0, 50), kind: kind.value, version: kind.value === 'bible' ? (version.value.trim() || t('Import personnel')) : undefined,
        content: content.value, tags: tags.value.split(',').map(x => x.trim()).filter(Boolean) });
    } }, icon('plus'), t('Ajouter à ma bibliothèque')));
}

const MAX_OCR_PAGES = 40;
const isImg = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(f.name);
const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
const baseName = f => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

function fileForm() {
  const queue = []; // photos en attente de lecture
  const pick = h('input', { type: 'file', accept: '.pdf,application/pdf,image/*,.txt,.md,.markdown,.csv,text/plain,.lisaneo,.json', multiple: true, hidden: true });
  const cam = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true });
  const lang = h('select', { 'aria-label': t('Langue du texte') }, OCR_LANGS.map(([v, l]) => h('option', { value: v }, l)));
  getSetting('local:ocr:lang', 'fra').then(v => { lang.value = v; });
  lang.addEventListener('change', () => setSetting('local:ocr:lang', lang.value));
  const list = h('div', { class: 'ocr-queue' });
  const readBtn = h('button', { class: 'btn primary', hidden: true, onclick: () => run(queue.slice(), t('Photo')) }, icon('spark', 18), t('Lire le texte'));
  const out = h('div');
  let ctrl = null;

  const drawQueue = () => {
    list.replaceChildren(...queue.map((f, i) => {
      const url = URL.createObjectURL(f);
      const img = h('img', { src: url, alt: f.name, onload: () => URL.revokeObjectURL(url) });
      return h('div', { class: 'ocr-item' }, img, h('span', { class: 'small' }, t('Image ') + (i + 1)),
        h('button', { class: 'btn small ghost ocr-x', 'aria-label': t('Retirer l’image ') + (i + 1), onclick: () => { queue.splice(i, 1); drawQueue(); } }, icon('x', 16)));
    }));
    readBtn.hidden = !queue.length;
    readBtn.replaceChildren(icon('spark', 18), queue.length > 1 ? t('Lire le texte des {n} images', { n: queue.length }) : t('Lire le texte'));
  };

  const progressCard = () => {
    const bar = h('i', { style: { width: '0%' } });
    const label = h('span', { class: 'small' }, t('Préparation…'));
    ctrl = new AbortController();
    const c = ctrl;
    out.replaceChildren(h('div', { class: 'card ocr-progress', role: 'status', 'aria-live': 'polite' },
      label, h('div', { class: 'progress' }, bar),
      h('button', { class: 'btn small ghost', onclick: () => c.abort() }, icon('x', 16), t('Annuler'))));
    return { signal: c.signal, onProgress: (p, l) => { bar.style.width = Math.round(p * 100) + '%'; if (l) label.textContent = l; } };
  };

  const fail = e => {
    if (e && e.name === 'AbortError') { out.replaceChildren(h('p', { class: 'muted small' }, t('Lecture annulée.'))); return; }
    out.replaceChildren(h('div', { class: 'card ai-note' }, h('p', {}, (e && e.message) || t('Lecture impossible.')),
      h('p', { class: 'muted small' }, t('Vous pouvez aussi copier le texte et le coller dans l’onglet « Coller ».'))));
  };

  const result = (title, text, warn) => {
    const note = h('div', { class: 'ocr-note small' }, icon('help', 18),
      h('span', {}, warn || t('Relisez le texte reconnu et corrigez-le si besoin avant de l’ajouter.')));
    out.replaceChildren(textForm({ title, content: text }, note));
    out.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  // Photos → texte
  async function run(images, title) {
    if (!images.length) return;
    const pr = progressCard();
    try {
      const res = await ocrImages(images, { lang: lang.value, ...pr });
      const text = res.map(r => r.text).filter(Boolean).join('\n\n');
      if (normalize(text).length < 3) return fail(new Error(t('Aucun texte n’a été reconnu. Essayez une photo plus nette, bien éclairée et prise bien en face.')));
      const conf = Math.min(...res.map(r => r.confidence));
      queue.length = 0; drawQueue();
      const first = text.split('\n')[0].trim();
      result(first.length >= 3 && first.length <= 70 ? first.replace(/[.:;,]$/, '') : title + t(' du ') + new Date().toLocaleDateString(locale()), text, conf < 70 ? t('Lecture difficile (photo floue, sombre ou écriture manuscrite) : relisez attentivement et corrigez le texte avant de l’ajouter.') : null);
    } catch (e) { fail(e); }
  }

  async function handlePdf(f) {
    if (f.size > 50 * 1024 * 1024) return toast(t('PDF trop volumineux (50 Mo maximum).'), 'error');
    const pr = progressCard();
    try {
      const { doc, pages, scanned, title } = await readPdf(f, pr);
      let warn = null;
      if (scanned.length) {
        const todo = scanned.slice(0, MAX_OCR_PAGES);
        const res = await ocrImages(pdfPageImages(doc, todo), { lang: lang.value, unit: 'page', numbers: todo, ...pr });
        todo.forEach((n, k) => { pages[n - 1] = res[k].text; });
        warn = (scanned.length === pages.length ? t('PDF scanné : le texte a été reconnu à partir des images des pages.') : scanned.length + t(' page(s) scannée(s) ont été lues à partir de leur image.'))
          + (scanned.length > MAX_OCR_PAGES ? ' ' + t('Seules les {n} premières pages scannées ont été lues.', { n: MAX_OCR_PAGES }) : '') + ' ' + t('Relisez le texte avant de l’ajouter.');
      }
      doc.destroy && doc.destroy();
      const text = pages.filter(Boolean).join('\n\n');
      if (normalize(text).length < 3) return fail(new Error(t('Aucun texte trouvé dans ce PDF.')));
      result((title && title.length < 120 ? title : '') || baseName(f), text, warn);
    } catch (e) { fail(e); }
  }

  // Paquet partagé (« .lisaneo ») : aperçu puis ajout, comme pour un lien.
  async function handlePack(f) {
    if (f.size > 20 * 1024 * 1024) return toast(t('Fichier trop volumineux (20 Mo maximum).'), 'error');
    try {
      let data;
      try { data = JSON.parse(await f.text()); } catch { throw new Error(t('Fichier illisible : ce n’est pas un paquet Lisaneo.')); }
      const box = h('div');
      out.replaceChildren(box);
      await showPack(box, checkPack(data));
    } catch (e) { fail(e); }
  }

  async function take(files) {
    files = [...files];
    if (!files.length) return;
    const imgs = files.filter(isImg);
    const pdfs = files.filter(isPdf);
    const texts = files.filter(f => !isImg(f) && !isPdf(f));
    if (pdfs.length + texts.length > 1 || (pdfs.length + texts.length && imgs.length)) toast(t('Un seul PDF ou fichier texte à la fois (ou plusieurs photos).'), 'error');
    if (pdfs.length) return handlePdf(pdfs[0]);
    if (texts.length) {
      const f = texts[0];
      if (/\.(lisaneo|json)$/i.test(f.name)) return handlePack(f);
      if (f.size > 5 * 1024 * 1024) return toast(t('Fichier trop volumineux (5 Mo maximum).'), 'error');
      return result(baseName(f), await f.text(), t('Vérifiez le texte importé avant de l’ajouter.'));
    }
    for (const f of imgs) {
      if (f.size > 25 * 1024 * 1024) { toast(t('Photo trop volumineuse : ') + f.name, 'error'); continue; }
      queue.push(f);
    }
    drawQueue();
    out.replaceChildren();
  }
  pick.addEventListener('change', () => { take(pick.files); pick.value = ''; });
  cam.addEventListener('change', () => { take(cam.files); cam.value = ''; });

  const zone = h('div', { class: 'card dropzone' },
    h('p', {}, t('Ajoutez un '), h('b', {}, 'PDF'), t(', une ou plusieurs '), h('b', {}, 'photos'), t(' de pages (livre, cours, notes, feuille de chants…) ou un fichier texte, ou bien un paquet « .lisaneo » reçu d’une autre personne. Le texte est lu directement sur votre appareil : rien n’est envoyé sur Internet.')),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', onclick: () => pick.click() }, icon('file', 18), t('Choisir un fichier')),
      h('button', { class: 'btn', onclick: () => cam.click() }, icon('camera', 18), t('Prendre une photo'))),
    h('label', { class: 'field', style: { marginTop: '12px' } }, h('span', {}, t('Langue du texte (pour les photos et PDF scannés)')), lang),
    pick, cam);
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('over'); take(e.dataTransfer.files); });
  window.addEventListener('hashchange', () => ctrl && ctrl.abort(), { once: true });
  return h('div', {}, zone, list, h('div', { class: 'row', style: { margin: '4px 0 12px' } }, readBtn), out);
}
