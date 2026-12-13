// v1.7 : partager un verset (ou le trésor du jour) en belle image, par le menu de partage du téléphone
// (WhatsApp, Mail, SMS…). L'image est dessinée dans l'appareil (canvas) : rien ne passe par un serveur.
//   #/partage/v/<livre>/<chap>/<verset>   → un verset de la Bible (version choisie dans la lecture)
//   #/partage/t/<id du trésor>            → le trésor du jour (titre, ce qui est révélé, référence)
// Repli si l'appareil ne sait pas partager une image : enregistrer l'image, ou copier le texte.
import { h, icon, toast, spinner } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { getSetting, setSetting } from '../core/store.js';
import { TRANSLATIONS, BOOKS, defaultTranslation, fetchChapter } from '../core/bible.js';
import { treasureById, todayTreasure } from '../core/treasures.js';
import { textOf, mainRef, refText, readHref } from '../core/mysteries.js';
import { chapLabel, verseText, verseRef } from './bible.js';

const SITE = 'https://lisaneo-app.github.io/lisaneo/';
const BGS = [
  { id: 'ciel', src: 'img/ciel-verset.webp', y: 0.5 },
  { id: 'cerisier', src: 'img/cerisier-verset.webp', y: 0.5 },
  { id: 'lavande', src: 'img/lavande-soleil.webp', y: 0.35 },
  { id: 'plage', src: 'img/plage-story.webp', y: 0.45 },
  { id: 'sentier', src: 'img/sentier-soleil.webp', y: 0.4 },
  // v1.8 : été et hiver, lumineux et joyeux (générés avec Gemini)
  { id: 'tournesols', src: 'img/tournesols-ete.webp', y: 0.5 },
  { id: 'plage-turquoise', src: 'img/plage-turquoise.webp', y: 0.5 },
  { id: 'ble', src: 'img/ble-coquelicots.webp', y: 0.5 },
  { id: 'lac', src: 'img/lac-montagne.webp', y: 0.5 },
  { id: 'montagne-neige', src: 'img/montagne-neige.webp', y: 0.5 },
  { id: 'sapins', src: 'img/sapins-neige.webp', y: 0.5 },
  { id: 'givre', src: 'img/givre-aurore.webp', y: 0.5 },
  { id: 'chalet', src: 'img/chalet-neige.webp', y: 0.5 },
  { id: 'aube', grad: ['#8B7BEA', '#4FA3E0'] },
  { id: 'prune', grad: ['#B866AC', '#6D5BD0'] }
];
const FORMATS = { carre: [1080, 1080], story: [1080, 1920] };
const trName = tr => (TRANSLATIONS.find(x => x.id === tr) || TRANSLATIONS[0]).name;
const imgs = new Map();
const loadImg = src => {
  if (!imgs.has(src)) imgs.set(src, new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; }));
  return imgs.get(src);
};

// Découpe un texte en lignes qui tiennent dans « w » pixels.
function wrap(ctx, text, w) {
  const words = text.split(/\s+/), lines = [];
  let line = '';
  for (const wd of words) {
    const test = line ? line + ' ' + wd : wd;
    if (ctx.measureText(test).width > w && line) { lines.push(line); line = wd; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}


// Clarté moyenne (0 à 1) de la zone centrale déjà dessinée → densité du voile (0,20 à 0,44) : la photo reste lumineuse.
function veilAlpha(ctx, W, H) {
  try {
    const x = Math.round(W * 0.1), y = Math.round(H * 0.22), w = Math.round(W * 0.8), hh = Math.round(H * 0.56);
    const d = ctx.getImageData(x, y, w, hh).data;
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4 * 37) { sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++; }
    const L = n ? sum / n : 0.5;
    return Math.max(0.2, Math.min(0.44, 0.2 + (L - 0.4) * 0.6));
  } catch { return 0.45; }
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

async function draw(canvas, { quote, ref, bg, format }) {
  const [W, H] = FORMATS[format];
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  // Fond : photo recadrée (couvre tout) ou dégradé.
  if (bg.src) {
    try {
      const im = await loadImg(bg.src);
      const sc = Math.max(W / im.width, H / im.height), dw = im.width * sc, dh = im.height * sc;
      ctx.drawImage(im, (W - dw) / 2, (H - dh) * bg.y, dw, dh);
    } catch { ctx.fillStyle = '#6D8FD8'; ctx.fillRect(0, 0, W, H); }
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, bg.grad[0]); g.addColorStop(1, bg.grad[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // v1.8 : voile adapté à la clarté de la photo derrière le texte (plus la zone est claire, plus il est dense),
  // pour que le texte blanc reste lisible sur n'importe quel fond (ciel blanc, neige, sable…).
  const a = veilAlpha(ctx, W, H);
  const v = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.62);
  v.addColorStop(0, `rgba(30,36,90,${a.toFixed(2)})`); v.addColorStop(0.7, `rgba(30,36,90,${(a * 0.7).toFixed(2)})`); v.addColorStop(1, `rgba(30,36,90,${(a * 0.35).toFixed(2)})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  try { await Promise.all([document.fonts.load('500 60px Lora'), document.fonts.load('700 30px Inter')]); } catch {}
  // Citation : taille adaptée à la longueur.
  const maxW = W * 0.8, maxH = H * (format === 'story' ? 0.5 : 0.56);
  let size = format === 'story' ? 76 : 68, lines;
  for (; size >= 30; size -= 2) {
    ctx.font = `500 ${size}px Lora, Georgia, serif`;
    lines = wrap(ctx, '« ' + quote + ' »', maxW);
    if (lines.length * size * 1.4 <= maxH) break;
  }
  const lh = size * 1.4, total = lines.length * lh + 70;
  let y = (H - total) / 2 + size;
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  // Ombre double (contour net + halo doux) : texte blanc lisible même sur la neige ou un ciel blanc.
  ctx.shadowColor = 'rgba(12,18,60,0.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 2;
  const y0 = y;
  for (const l of lines) { ctx.fillText(l, W / 2, y); y += lh; }
  ctx.shadowColor = 'rgba(12,18,60,0.6)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1; y = y0;
  for (const l of lines) { ctx.fillText(l, W / 2, y); y += lh; }
  // Référence sur une pastille sombre translucide : toujours lisible.
  ctx.font = '700 30px Inter, system-ui, sans-serif';
  ctx.letterSpacing = '3px';
  let refTxt = ref.toUpperCase();
  while (ctx.measureText(refTxt).width > W * 0.84 && refTxt.length > 12) refTxt = refTxt.slice(0, -2).trimEnd() + '…';
  const rw = ctx.measureText(refTxt).width + 56, ry = y + 26;
  ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = 'rgba(24,22,62,0.5)';
  roundRect(ctx, W / 2 - rw / 2, ry - 40, rw, 58, 29); ctx.fill(); ctx.restore();
  ctx.fillText(refTxt, W / 2, ry);
  // Petite marque en bas.
  ctx.letterSpacing = '0px';
  ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.shadowBlur = 10;
  const mark = 'Lisaneo', mw = ctx.measureText(mark).width, lx = W / 2 - (mw + 44) / 2, ly = H - 58;
  try { const logo = await loadImg('icons/logo.svg'); ctx.drawImage(logo, lx, ly - 30, 36, 36); } catch {}
  ctx.textAlign = 'left'; ctx.fillText(mark, lx + 44, ly);
}

export async function shareView(el, args = []) {
  el.classList.add('share-view');
  const box = h('div', {}, spinner(t('Préparation…')));
  el.append(h('h1', { class: 'share-h1' }, t('Partager')), box);
  let quote = '', ref = '', text = '', link = SITE, name = 'lisaneo', title = '';
  try {
    if (args[0] === 'v') {
      const b = +args[1], c = +args[2], v = +args[3];
      if (!(b >= 1 && b <= 66 && c >= 1 && c <= BOOKS[b - 1][2] && v >= 1)) throw new Error(t('Verset introuvable.'));
      const tr = await getSetting('local:bible:tr', defaultTranslation());
      const verses = await fetchChapter(tr, b, c);
      quote = verseText(verses, v);
      if (!quote) throw new Error(t('Verset introuvable.'));
      ref = verseRef(b, c, v) + ' · ' + trName(tr);
      link = SITE + '#/bible/' + b + '/' + c;
      text = '« ' + quote + ' »\n' + verseRef(b, c, v) + ' (' + trName(tr) + ')';
      name = 'lisaneo-' + chapLabel(b, c).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-') + '-' + v;
      el.querySelector('h1').textContent = t('Partager ce verset');
    } else if (args[0] === 't' && treasureById(args[1]) && args[1] === todayTreasure().id) { // v1.8.1 : seulement le trésor du jour
      const m = treasureById(args[1]), x = textOf(m), r = mainRef(m);
      quote = x.rv ? x.rv : x.t;
      if (quote.length > 260) quote = quote.slice(0, 257).replace(/\s+\S*$/, '') + '…';
      ref = x.t + ' · ' + refText(r);
      // v1.8.1 : un message chaleureux ; l'adresse (courte) seulement à la fin, pour ouvrir Lisaneo.
      link = SITE;
      title = t('Je te partage le trésor du jour');
      text = t('Je te partage le trésor du jour ✨') + '\n« ' + x.t + ' » (' + refText(r) + ')' + (x.rv ? '\n' + x.rv : '') + '\n\n' + t('À découvrir sur Lisaneo :');
      name = 'lisaneo-tresor-' + m.id;
      el.querySelector('h1').textContent = t('Partager ce trésor');
    } else throw new Error(t('Rien à partager ici.'));
  } catch (e) {
    box.replaceChildren(h('div', { class: 'card ai-note' }, h('p', {}, e.message), h('a', { class: 'btn', href: '#/bible' }, icon('book', 18), t('Ouvrir la Bible'))));
    return;
  }
  el.dataset.navTitle = el.querySelector('h1').textContent;

  const pref = (await getSetting('local:share:style', null)) || {};
  let bg = BGS.find(x => x.id === pref.bg) || BGS[0], format = FORMATS[pref.format] ? pref.format : 'carre';
  const canvas = h('canvas', { class: 'share-canvas', role: 'img', 'aria-label': text });
  const redraw = async () => { await draw(canvas, { quote, ref, bg, format }); canvas.dataset.format = format; setSetting('local:share:style', { bg: bg.id, format }); };
  const bgRow = h('div', { class: 'share-bgs', role: 'radiogroup', 'aria-label': t('Fond') }, BGS.map(x => h('button', {
    type: 'button', role: 'radio', class: 'sbg', 'aria-checked': x === bg ? 'true' : 'false', 'aria-label': t('Fond') + ' ' + x.id,
    style: x.src ? { backgroundImage: `url(${x.src})` } : { backgroundImage: `linear-gradient(135deg, ${x.grad[0]}, ${x.grad[1]})` },
    onclick: async e => { bg = x; bgRow.querySelectorAll('.sbg').forEach(b => b.setAttribute('aria-checked', b === e.currentTarget ? 'true' : 'false')); await redraw(); } })));
  const seg = h('div', { class: 'seg share-seg', role: 'radiogroup', 'aria-label': t('Format') }, [['carre', t('Carré · messages')], ['story', t('Story · statut')]].map(([id, label]) =>
    h('button', { type: 'button', role: 'radio', class: id === format ? 'on' : '', 'aria-checked': id === format ? 'true' : 'false',
      onclick: async e => { format = id; seg.querySelectorAll('button').forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); }); await redraw(); } }, label)));

  const blob = () => new Promise(ok => canvas.toBlob(ok, 'image/png'));
  const save = async () => {
    const a = h('a', { href: URL.createObjectURL(await blob()), download: name + '.png' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const copyText = async () => {
    try { await navigator.clipboard.writeText(text + '\n' + link); toast(t('Texte copié : colle-le où tu veux.'), 'success'); }
    catch { toast(t('Copie impossible sur cet appareil.'), 'error'); }
  };
  const sendImage = async () => {
    try {
      const file = new File([await blob()], name + '.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: text + '\n' + link, ...(title ? { title } : {}) }); return; }
      await save();
      toast(t('Image enregistrée. Tu peux l’envoyer depuis tes photos ou tes fichiers.'), 'success', 6000);
    } catch (e) { if (e && e.name !== 'AbortError') toast(t('Partage impossible : ') + e.message, 'error'); }
  };
  const sendText = async () => {
    if (navigator.share) { try { await navigator.share({ text: text + '\n' + link, ...(title ? { title } : {}) }); } catch (e) { if (e && e.name !== 'AbortError') copyText(); } }
    else copyText();
  };

  box.replaceChildren(
    h('div', { class: 'share-stage' }, canvas),
    h('div', { class: 'share-controls' },
      h('div', { class: 'kicker-s' }, t('Fond')), bgRow,
      h('div', { class: 'kicker-s' }, t('Format')), seg,
      h('button', { type: 'button', class: 'btn primary share-go', onclick: sendImage }, icon('share', 18), t('Envoyer l’image')),
      h('div', { class: 'share-two' },
        h('button', { type: 'button', class: 'btn', onclick: sendText }, icon('type', 18), t('Texte seul')),
        h('button', { type: 'button', class: 'btn', onclick: copyText }, icon('copy', 18), t('Copier'))),
      h('button', { type: 'button', class: 'btn ghost small', onclick: save }, icon('download', 16), t('Enregistrer l’image')),
      h('p', { class: 'muted small share-note' }, t('WhatsApp, Mail, SMS, Messenger… : ton téléphone te propose tes applications. L’image est créée dans ton appareil.'))));
  await redraw();
}
