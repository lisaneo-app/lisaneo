// Module « Exporter » (v0.7) : dossier PDF, diaporama plein écran, partage par lien ou par fichier.
// Tout se fait dans le navigateur : l'impression du système crée le PDF, le lien contient le paquet compressé.
import { t } from '../core/i18n.js';
import { h, icon, toast, download, fmtDate } from '../core/ui.js';
import { all } from '../core/store.js';
import { splitVerses } from '../core/bible.js';
import { loadOutput, renderSheet } from './common.js';
import { drawMap, toOutline } from './mindmap.js';
import { playSlides, textSlides, sheetSlides, mapSlides, quizSlides, cardSlides } from '../core/slides.js';
import { buildPack, encodePack, packLink, packFileName, packSummary, isProtectedBible, LINK_MAX, QR_MAX } from '../core/pack.js';

const SECTIONS = [
  ['texte', t('Texte')],
  ['notes', t('Surlignages et notes')],
  ['fiche', t('Fiche de synthèse')],
  ['predication', t('Plan de message')],
  ['animation', t('Animation de groupe')],
  ['carte', t('Carte mentale')],
  ['quiz', t('Quiz')],
  ['flashcards', t('Flashcards')]
];

async function gather(doc) {
  const g = { texte: doc.content };
  for (const m of ['notes', 'fiche', 'predication', 'animation', 'carte', 'quiz']) g[m] = await loadOutput(doc.id, m);
  if (!(g.notes && Array.isArray(g.notes.items) && g.notes.items.length)) g.notes = null;
  for (const m of ['fiche', 'predication', 'animation']) if (!(g[m] && g[m].text)) g[m] = null;
  if (!(g.carte && g.carte.tree)) g.carte = null;
  if (!(g.quiz && Array.isArray(g.quiz.questions) && g.quiz.questions.length)) g.quiz = null;
  const cards = (await all('cards')).filter(c => c.docId === doc.id).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id)));
  g.flashcards = cards.length ? cards : null;
  return g;
}

export default {
  id: 'exporter', label: t('Exporter'), icon: 'share',
  desc: t('Créez un PDF, projetez en diaporama ou partagez ce texte et tout ce que vous avez préparé.'),
  async render(el, { doc }) {
    const g = await gather(doc);
    const have = SECTIONS.filter(([k]) => g[k]);
    el.append(pdfCard(doc, g, have), slidesCard(doc, g), await shareCard(doc, g));
  }
};

// ---------- 1. Dossier PDF ----------
function pdfCard(doc, g, have) {
  const checks = SECTIONS.map(([k, label]) => {
    const on = !!g[k];
    const cb = h('input', { type: 'checkbox', value: k, checked: on && k !== 'notes' ? true : null, disabled: on ? null : true });
    return h('label', { class: 'check-line' + (on ? '' : ' off') }, cb, h('span', {}, label, on ? '' : h('span', { class: 'muted small' }, t(' — pas encore préparé'))));
  });
  const answers = h('input', { type: 'checkbox', checked: true });
  return h('div', { class: 'card' },
    h('h3', {}, icon('print', 20), t(' Dossier PDF')),
    h('p', { class: 'muted small' }, t('Choisissez ce que contient le document, puis, dans la fenêtre d’impression, sélectionnez « Enregistrer au format PDF » (ou imprimez-le directement).')),
    h('div', { class: 'check-grid' }, checks),
    g.quiz ? h('label', { class: 'check-line', style: { marginTop: '6px' } }, answers, h('span', {}, t('Ajouter le corrigé du quiz à la fin'))) : null,
    h('div', { class: 'row', style: { marginTop: '12px' } },
      h('button', { class: 'btn primary', onclick: () => {
        const keys = checks.map(c => c.querySelector('input')).filter(i => i.checked && !i.disabled).map(i => i.value);
        if (!keys.length) return toast(t('Cochez au moins un élément.'), 'error');
        printPack(doc, g, keys, { answers: answers.checked });
      } }, icon('download', 18), t('Créer le PDF'))),
    have.length <= 1 ? h('p', { class: 'muted small' }, t('Astuce : préparez d’abord une fiche, une carte mentale, un quiz ou des flashcards dans les autres onglets pour les ajouter au dossier.')) : null);
}

export function buildPrintPack(doc, g, keys, { answers = true } = {}) {
  const meta = [doc.kind === 'bible' ? (doc.version || t('Bible')) : t('Texte d’étude'), t('préparé avec Lisaneo le ') + fmtDate(Date.now())].join(' · ');
  const root = h('div', { class: 'print-pack' },
    h('header', { class: 'pp-head' },
      h('img', { src: 'icons/logo.svg', alt: '', width: 34, height: 34 }),
      h('div', {}, h('div', { class: 'pp-brand' }, t('Lisaneo')), h('div', { class: 'pp-meta' }, meta))),
    h('h1', { class: 'pp-title' }, doc.title));
  const toc = keys.map(k => SECTIONS.find(s => s[0] === k)[1]);
  if (toc.length > 2) root.append(h('p', { class: 'pp-toc' }, t('Contenu : ') + toc.join(' · ')));
  const sec = (k, ...kids) => root.append(h('section', { class: 'pp-sec pp-' + k }, h('h2', {}, SECTIONS.find(s => s[0] === k)[1]), ...kids));
  for (const k of keys) {
    if (k === 'texte') {
      const lines = doc.kind === 'bible' ? splitVerses(doc.content) : null;
      sec(k, lines && lines.some(l => l.v)
        ? h('div', { class: 'pp-read' }, lines.map(l => [l.v ? h('sup', { class: 'verse-n' }, l.v) : null, l.t + ' ']))
        : h('div', { class: 'pp-read' }, doc.content.split(/\n\s*\n/).map(p => h('p', {}, p.trim()))));
    } else if (k === 'notes') {
      sec(k, h('ul', { class: 'pp-notes' }, g.notes.items.slice().sort((a, b) => a.start - b.start).map(a =>
        h('li', {}, h('span', { class: 'swatch hl-' + a.color }), h('q', {}, a.quote), a.note ? h('div', { class: 'pp-note' }, a.note) : null))));
    } else if (['fiche', 'predication', 'animation'].includes(k)) {
      sec(k, renderSheet(g[k].text));
    } else if (k === 'carte') {
      const svg = drawMap(JSON.parse(JSON.stringify(g.carte.tree)));
      svg.removeAttribute('width'); svg.removeAttribute('height');
      sec(k, h('div', { class: 'pp-map' }, svg), h('details', { class: 'pp-outline' }, h('summary', {}, t('Plan')), h('pre', {}, toOutline(g.carte.tree))));
    } else if (k === 'quiz') {
      const L = 'ABCDEFGH';
      sec(k, h('ol', { class: 'pp-quiz' }, g.quiz.questions.map(q => h('li', {}, h('p', {}, q.q),
        h('ul', { class: 'pp-opts' }, q.options.map((o, j) => h('li', {}, h('span', { class: 'box' }, L[j]), o)))))));
      if (answers) root.append(h('section', { class: 'pp-sec pp-answers' }, h('h2', {}, t('Corrigé du quiz')),
        h('ol', {}, g.quiz.questions.map(q => h('li', {}, h('b', {}, L[q.answer] + ' — ' + q.options[q.answer]), q.explain ? h('span', { class: 'pp-explain' }, ' ' + q.explain) : null)))));
    } else if (k === 'flashcards') {
      sec(k, h('table', { class: 'pp-cards' }, h('thead', {}, h('tr', {}, h('th', {}, t('Question')), h('th', {}, t('Réponse')))),
        h('tbody', {}, g.flashcards.map(c => h('tr', {}, h('td', {}, c.front), h('td', {}, c.back))))));
    }
  }
  root.append(h('footer', { class: 'pp-foot' }, t('Lisaneo — application gratuite d’étude · lisaneo-app.github.io/lisaneo')));
  return root;
}

function printPack(doc, g, keys, opts) {
  document.querySelectorAll('.print-pack').forEach(n => n.remove());
  const root = buildPrintPack(doc, g, keys, opts);
  document.body.append(root);
  const html = document.documentElement;
  html.classList.add('pp-on');
  const oldTitle = document.title;
  document.title = doc.title; // nom proposé pour le fichier PDF
  let done = false;
  const clean = () => { if (done) return; done = true; html.classList.remove('pp-on'); root.remove(); document.title = oldTitle; window.removeEventListener('afterprint', clean); };
  window.addEventListener('afterprint', clean);
  // Laisse le temps aux images (logo) de s'afficher avant d'ouvrir la fenêtre d'impression.
  setTimeout(() => { try { window.print(); } catch { toast(t('Impression impossible sur cet appareil.'), 'error'); } setTimeout(clean, 1500); }, 250);
}

// ---------- 2. Diaporama ----------
function slidesCard(doc, g) {
  const SRC = [['texte', t('Le texte')], ['fiche', t('La fiche de synthèse')], ['predication', t('Le plan de message')], ['animation', t('L’animation de groupe')],
    ['carte', t('La carte mentale')], ['quiz', t('Le quiz (question, puis réponse)')], ['flashcards', t('Les flashcards (question, puis réponse)')]].filter(([k]) => g[k]);
  const sel = h('select', { 'aria-label': t('Contenu à projeter') }, SRC.map(([k, l]) => h('option', { value: k }, l)));
  const start = () => {
    const k = sel.value;
    const slides = k === 'texte' ? textSlides(doc, splitVerses)
      : k === 'carte' ? mapSlides(doc.title, g.carte.tree)
      : k === 'quiz' ? quizSlides(doc.title, g.quiz.questions)
      : k === 'flashcards' ? cardSlides(doc.title, g.flashcards.map(c => [c.front, c.back]))
      : sheetSlides(doc.title, SECTIONS.find(s => s[0] === k)[1], g[k].text, renderSheet);
    playSlides(slides, { title: doc.title });
  };
  return h('div', { class: 'card' },
    h('h3', {}, icon('slides', 20), t(' Diaporama')),
    h('p', { class: 'muted small' }, t('Projetez le texte ou vos contenus en plein écran, pour un groupe, une classe ou une réunion. Passez d’une diapositive à l’autre avec les flèches, la barre d’espace ou en balayant l’écran.')),
    h('div', { class: 'row' }, h('label', { class: 'field', style: { flex: '1 1 220px', margin: 0 } }, h('span', {}, t('Contenu')), sel),
      h('button', { class: 'btn primary', style: { alignSelf: 'flex-end' }, onclick: start }, icon('play', 18), t('Lancer le diaporama'))));
}

// ---------- 3. Partage ----------
async function shareCard(doc, g) {
  // Contenus à joindre (seulement ceux qui existent ; notes personnelles décochées par défaut).
  const picks = SECTIONS.filter(([k]) => k !== 'texte' && g[k]).map(([k, label]) => {
    const cb = h('input', { type: 'checkbox', value: k, checked: k === 'notes' ? null : true });
    cb.addEventListener('change', refresh);
    return h('label', { class: 'check-line' }, cb, h('span', {}, k === 'notes' ? t('Mes surlignages et notes personnelles') : label));
  });
  const info = h('p', { class: 'small' });
  const linkBox = h('div');
  const protectedText = isProtectedBible(doc);
  let pack = null, code = '';
  const include = () => new Set(picks.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value));
  async function refresh() {
    pack = await buildPack(doc, { include: include() });
    code = await encodePack(pack);
    const items = packSummary(pack);
    info.replaceChildren(t('Le paquet contient : '), h('b', {}, [t('le texte'), ...items].join(', ')), '.');
    const tooLong = code.length > LINK_MAX;
    linkBox.replaceChildren(tooLong ? h('p', { class: 'muted small' }, t('Ce texte est trop long pour tenir dans un lien : utilisez le fichier.')) : '');
    linkBtn.disabled = shareBtn.disabled = qrBtn.disabled = tooLong;
  }
  const link = () => packLink(code);
  const linkBtn = h('button', { class: 'btn primary', onclick: async () => {
    try { await navigator.clipboard.writeText(link()); toast(t('Lien copié : collez-le dans un message ou un e-mail.'), 'success', 4000); }
    catch { showLink(); }
  } }, icon('link', 18), t('Copier le lien'));
  const showLink = () => {
    const ta = h('textarea', { rows: 3, readonly: true, 'aria-label': t('Lien de partage') }); ta.value = link();
    linkBox.replaceChildren(h('p', { class: 'muted small' }, t('Copiez ce lien :')), ta);
    ta.focus(); ta.select();
  };
  const shareBtn = h('button', { class: 'btn', hidden: !navigator.share, onclick: async () => {
    try { await navigator.share({ title: doc.title, text: t('Je vous partage « ') + doc.title + t(' » (Lisaneo) :'), url: link() }); }
    catch (e) { if (e && e.name !== 'AbortError') showLink(); }
  } }, icon('share', 18), t('Envoyer…'));
  const qrBtn = h('button', { class: 'btn', onclick: () => showQr(doc, link(), linkBox) }, icon('qr', 18), t('QR code'));
  const fileBtn = h('button', { class: 'btn', onclick: async () => {
    const p = pack || await buildPack(doc, { include: include() });
    download(packFileName(doc), JSON.stringify(p, null, 1), 'application/json');
    toast(t('Fichier enregistré. Le destinataire l’ouvre dans Lisaneo : Ajouter → PDF, photo.'), 'success', 5000);
  } }, icon('download', 18), t('Télécharger le fichier'));
  await refresh();
  return h('div', { class: 'card' },
    h('h3', {}, icon('share', 20), t(' Partager')),
    h('p', { class: 'muted small' }, t('Envoyez ce texte avec ce que vous avez préparé. La personne qui ouvre le lien (ou scanne le QR code) le retrouve dans sa propre bibliothèque Lisaneo, sans compte. Le contenu voyage dans le lien lui-même : il n’est stocké sur aucun serveur. Votre progression de révision n’est pas partagée.')),
    protectedText ? h('div', { class: 'card ai-note', style: { margin: '8px 0' } }, h('p', { class: 'small', style: { margin: 0 } },
      t('Ce passage vient d’une version biblique protégée par le droit d’auteur (') + (doc.version || t('version personnelle')) + t('). Ne le partagez qu’avec des personnes qui en possèdent aussi un exemplaire.'))) : null,
    picks.length ? h('div', {}, h('p', { class: 'small', style: { margin: '4px 0' } }, t('Joindre au texte :')), h('div', { class: 'check-grid' }, picks)) : null,
    info,
    h('div', { class: 'row', style: { marginTop: '12px' } }, linkBtn, shareBtn, qrBtn, fileBtn),
    linkBox);
}

// QR code dessiné dans l'appli (bibliothèque libre intégrée, chargée seulement à la demande).
async function showQr(doc, url, box) {
  if (url.length > QR_MAX) {
    box.replaceChildren(h('div', { class: 'card ai-note', style: { margin: '10px 0 0' } }, h('p', { class: 'small', style: { margin: 0 } },
      t('Le lien est trop long pour un QR code ({n} caractères, {max} au maximum). Décochez quelques contenus ci-dessus (le quiz et les flashcards prennent le plus de place), ou utilisez « Copier le lien » ou le fichier.', { n: url.length, max: QR_MAX }))));
    return;
  }
  let qrcode;
  try { qrcode = (await import('../lib/qrcode.mjs')).default; }
  catch { return toast(t('QR code indisponible hors ligne la première fois.'), 'error'); }
  const qr = qrcode(0, url.length > 1200 ? 'L' : 'M');
  qr.addData(url, 'Byte');
  qr.make();
  const n = qr.getModuleCount(), q = 4, px = Math.max(3, Math.floor(720 / (n + q * 2)));
  const c = h('canvas', { class: 'qr', width: (n + q * 2) * px, height: (n + q * 2) * px, role: 'img', 'aria-label': t('QR code du lien de partage') });
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) x.fillRect((k + q) * px, (r + q) * px, px, px);
  const big = () => playQr(c, doc.title);
  box.replaceChildren(h('div', { class: 'qr-box' }, c,
    h('div', {},
      h('p', { class: 'small', style: { marginTop: 0 } }, t('À scanner avec l’appareil photo d’un téléphone : le texte s’ouvre dans Lisaneo.')),
      n > 100 ? h('p', { class: 'muted small' }, t('QR code très détaillé : affichez-le en grand et approchez le téléphone. Pour un QR code plus simple, joignez moins de contenus.')) : null,
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: big }, icon('expand', 16), t('Afficher en grand')),
        h('button', { class: 'btn small', onclick: () => c.toBlob(b => b && download(packFileName(doc).replace(/\.lisaneo$/, '-qr.png'), b, 'image/png')) }, icon('download', 16), t('Image PNG'))))));
}

function playQr(canvas, title) {
  const img = h('img', { src: canvas.toDataURL('image/png'), alt: t('QR code du lien de partage'), class: 'qr-big' });
  playSlides([{ big: true, kicker: t('Scannez pour ouvrir dans Lisaneo'), title, body: img }], { title });
}
