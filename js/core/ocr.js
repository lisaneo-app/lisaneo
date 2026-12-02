import { t } from './i18n.js';
// Lecture de PDF et de photos, entièrement dans le navigateur (gratuit, sans compte, aucun envoi du document).
// - PDF avec texte : pdf.js lit le texte directement.
// - Photos et PDF scannés : Tesseract.js reconnaît le texte (OCR).
// Les deux bibliothèques ne sont téléchargées qu'au premier usage (versions figées), puis gardées en cache.
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/';
const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/';
const TESS_CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@7.0.0';

export const OCR_LANGS = [['fra', t('Français')], ['eng', t('Anglais')], ['fra+eng', t('Français et anglais')], ['deu', t('Allemand')], ['spa', t('Espagnol')], ['ita', t('Italien')], ['por', t('Portugais')]];

let pdfjsP = null;
function pdfjs() {
  if (!pdfjsP) {
    pdfjsP = import(PDFJS + 'pdf.min.mjs').then(lib => {
      lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
      return lib;
    }).catch(e => { pdfjsP = null; throw offline(e); });
  }
  return pdfjsP;
}

let tessP = null;
function tesseract() {
  if (!tessP) {
    tessP = new Promise((resolve, reject) => {
      if (window.Tesseract) return resolve(window.Tesseract);
      const s = document.createElement('script');
      s.src = TESS + 'tesseract.min.js';
      s.crossOrigin = 'anonymous';
      s.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error(t('Tesseract indisponible')));
      s.onerror = () => { s.remove(); tessP = null; reject(offline()); };
      document.head.append(s);
    });
  }
  return tessP;
}

function offline(e) {
  const err = new Error(t('Impossible de télécharger l’outil de lecture. Vérifiez votre connexion Internet (nécessaire la première fois).'));
  err.cause = e;
  return err;
}

// Remet en forme le texte reconnu : mots coupés en fin de ligne, lignes d'un même paragraphe.
export function tidy(raw) {
  const lines = String(raw || '').replace(/\r/g, '').replace(/[ \t ]+/g, ' ').split('\n').map(l => l.trim());
  const paras = [];
  let cur = '';
  for (const l of lines) {
    if (!l) { if (cur) { paras.push(cur); cur = ''; } continue; }
    if (!cur) { cur = l; continue; }
    if (/[a-zà-ÿ]-$/i.test(cur) && /^[a-zà-ÿ]/.test(l)) cur = cur.slice(0, -1) + l; // mot coupé
    else if (/^(\d{1,3}\s|[-•–*]\s)/.test(l) || /[.!?:»”"]$/.test(cur) && /^[A-ZÀ-Ý«“"]/.test(l) && cur.length < 60) { paras.push(cur); cur = l; } // nouvelle ligne de liste, verset ou titre court
    else cur += ' ' + l;
  }
  if (cur) paras.push(cur);
  return paras.join('\n\n').trim();
}

function check(signal) { if (signal && signal.aborted) throw new DOMException(t('Annulé'), 'AbortError'); }

// Image (fichier ou canvas) → image réduite à 2400 px maximum, orientation corrigée.
async function prepare(src) {
  if (typeof src === 'function') src = await src(); // page de PDF rendue à la demande (une à la fois, pour la mémoire)
  if (src instanceof HTMLCanvasElement) return src;
  const bmp = await createImageBitmap(src, { imageOrientation: 'from-image' }).catch(() => null);
  if (!bmp) throw new Error(t('Image illisible : « ') + (src.name || 'photo') + t(' ». Formats acceptés : JPEG, PNG, WebP (et HEIC sur iPhone).'));
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close && bmp.close();
  return c;
}

// Reconnaissance du texte de plusieurs images. onProgress(part 0..1, libellé)
export async function ocrImages(images, { lang = 'fra', onProgress = () => {}, signal, unit = 'image', numbers = null } = {}) {
  onProgress(0, t('Préparation de la lecture (premier usage : téléchargement d’environ 5 Mo)…'));
  const T = await tesseract();
  check(signal);
  let page = 0;
  const n = images.length;
  const created = T.createWorker(lang, 1, {
    workerPath: TESS + 'worker.min.js', corePath: TESS_CORE, workerBlobURL: true,
    logger: m => {
      if (m.status === 'recognizing text') onProgress((page + m.progress) / n, n > 1 ? (unit === 'page' ? t('Lecture de la page {p} ({i} sur {n})…', { p: numbers ? numbers[page] : page + 1, i: page + 1, n }) : t('Lecture de l’image {p} ({i} sur {n})…', { p: page + 1, i: page + 1, n })) : t('Lecture du texte…'));
      else if (/loading|initializ/.test(m.status)) onProgress(0, t('Chargement de la langue…'));
    }
  });
  // « Annuler » répond tout de suite, même pendant le chargement de la langue.
  let onAbort;
  const aborted = new Promise((_, reject) => {
    onAbort = () => reject(new DOMException(t('Annulé'), 'AbortError'));
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
  aborted.catch(() => {});
  let worker;
  try { worker = await Promise.race([created, aborted]); }
  catch (e) { created.then(w => w.terminate()).catch(() => {}); signal && signal.removeEventListener('abort', onAbort); throw e; }
  const abort = () => worker.terminate();
  signal && signal.addEventListener('abort', abort, { once: true });
  try {
    const out = [];
    for (; page < n; page++) {
      check(signal);
      const img = await prepare(images[page]);
      const { data } = await Promise.race([worker.recognize(img), aborted]);
      out.push({ text: tidy(data.text), confidence: data.confidence });
      if (img.width) { img.width = 0; img.height = 0; } // libère la mémoire de l'image
    }
    onProgress(1, t('Terminé'));
    return out;
  } finally {
    if (signal) { signal.removeEventListener('abort', abort); signal.removeEventListener('abort', onAbort); }
    worker.terminate().catch(() => {});
  }
}

// Assemble les morceaux de texte d'une page : un grand écart vertical entre deux lignes = nouveau paragraphe.
export function pdfText(items) {
  // 1) regrouper les morceaux en lignes
  const lines = [];
  let cur = null;
  for (const it of items) {
    if (!('str' in it)) continue;
    const y = it.transform ? it.transform[5] : 0, hgt = it.height || 0;
    if (!cur || Math.abs(cur.y - y) > Math.max(1, hgt * 0.5)) { cur = { y, h: hgt, s: '' }; lines.push(cur); }
    cur.s += it.str + (it.str && !/\s$/.test(it.str) && !it.hasEOL ? ' ' : '');
    cur.h = Math.max(cur.h, hgt);
    if (it.hasEOL) cur = null;
  }
  const L = lines.filter(l => l.s.trim());
  // 2) écart habituel entre deux lignes (médiane) ; un écart nettement plus grand ou un changement de taille = paragraphe
  const gaps = L.slice(1).map((l, k) => Math.abs(L[k].y - l.y)).filter(d => d > 0).sort((a, b) => a - b);
  const med = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
  let s = '';
  L.forEach((l, k) => {
    if (k) {
      const prev = L[k - 1], d = Math.abs(prev.y - l.y);
      const sizeChange = prev.h && l.h && Math.abs(prev.h - l.h) > 0.18 * Math.max(prev.h, l.h);
      s += (med && d > med * 1.35) || sizeChange ? '\n\n' : '\n';
    }
    s += l.s.trim();
  });
  return s;
}

// Lecture d'un PDF : texte direct ; pages sans texte signalées (scannées).
export async function readPdf(file, { onProgress = () => {}, signal } = {}) {
  onProgress(0, t('Ouverture du PDF…'));
  const lib = await pdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  let doc;
  try { doc = await lib.getDocument({ data, isEvalSupported: false }).promise; }
  catch (e) {
    if (e && e.name === 'PasswordException') throw new Error(t('Ce PDF est protégé par un mot de passe : ouvrez-le, puis enregistrez une copie sans protection.'));
    throw new Error(t('PDF illisible ou endommagé.'));
  }
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    check(signal);
    const p = await doc.getPage(i);
    const tc = await p.getTextContent();
    pages.push(tidy(pdfText(tc.items)));
    onProgress(i / doc.numPages, t('Lecture de la page {i} sur {n}…', { i, n: doc.numPages }));
  }
  const scanned = pages.map((pg, i) => pg.replace(/\s/g, '').length < 15 ? i + 1 : 0).filter(Boolean);
  return { doc, pages, scanned, title: (await doc.getMetadata().catch(() => null))?.info?.Title || '' };
}

// Pages PDF à lire par reconnaissance du texte : chaque page n'est dessinée qu'au moment de sa lecture.
export function pdfPageImages(doc, numbers) {
  return numbers.map(i => async () => {
    const p = await doc.getPage(i);
    const v = p.getViewport({ scale: 1 });
    const vp = p.getViewport({ scale: Math.min(3, 2200 / Math.max(v.width, v.height)) });
    const c = document.createElement('canvas');
    c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await p.render({ canvasContext: ctx, canvas: c, viewport: vp }).promise;
    p.cleanup && p.cleanup();
    return c;
  });
}
