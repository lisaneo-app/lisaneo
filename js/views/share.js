// v1.7 : partager un verset (ou le trésor du jour) en belle image, par le menu de partage du téléphone
// (WhatsApp, Mail, SMS…). L'image est dessinée dans l'appareil (canvas) : rien ne passe par un serveur.
//   #/partage/v/<livre>/<chap>/<verset>   → un verset de la Bible (version choisie dans la lecture)
//   #/partage/t/<id du trésor>            → le trésor du jour (titre, ce qui est révélé, référence)
// Repli si l'appareil ne sait pas partager une image : enregistrer l'image, ou copier le texte.
import { h, icon, toast, spinner } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { getSetting, setSetting } from '../core/store.js';
import { TRANSLATIONS, BOOKS, defaultTranslation, fetchChapter } from '../core/bible.js';
import { treasureById } from '../core/treasures.js';
import { textOf, mainRef, refText, readHref } from '../core/mysteries.js';
import { chapLabel, verseText, verseRef } from './bible.js';

const SITE = 'https://lisaneo-app.github.io/lisaneo/';
const BGS = [
  { id: 'ciel', src: 'img/ciel-verset.webp', y: 0.5 },
  { id: 'cerisier', src: 'img/cerisier-verset.webp', y: 0.5 },
  { id: 'lavande', src: 'img/lavande-soleil.webp', y: 0.35 },
  { id: 'plage', src: 'img/plage-story.webp', y: 0.45 },
  { id: 'sentier', src: 'img/sentier-soleil.webp', y: 0.4 },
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
  // Voile doux au centre pour que le texte blanc reste bien lisible.
  const v = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.62);
  v.addColorStop(0, 'rgba(30,40,95,0.42)'); v.addColorStop(1, 'rgba(30,40,95,0.10)');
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
  ctx.shadowColor = 'rgba(15,25,70,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 2;
  for (const l of lines) { ctx.fillText(l, W / 2, y); y += lh; }
  ctx.font = '700 30px Inter, system-ui, sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillText(ref.toUpperCase(), W / 2, y + 26);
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
  let quote = '', ref = '', text = '', link = SITE, name = 'lisaneo';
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
    } else if (args[0] === 't' && treasureById(args[1])) {
      const m = treasureById(args[1]), x = textOf(m), r = mainRef(m);
      quote = x.rv ? x.rv : x.t;
      if (quote.length > 260) quote = quote.slice(0, 257).replace(/\s+\S*$/, '') + '…';
      ref = x.t + ' · ' + refText(r);
      link = SITE + readHref(r);
      text = x.t + '\n' + (x.rv || '') + '\n' + refText(r);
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
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: text + '\n' + link }); return; }
      await save();
      toast(t('Image enregistrée. Tu peux l’envoyer depuis tes photos ou tes fichiers.'), 'success', 6000);
    } catch (e) { if (e && e.name !== 'AbortError') toast(t('Partage impossible : ') + e.message, 'error'); }
  };
  const sendText = async () => {
    if (navigator.share) { try { await navigator.share({ text, url: link }); } catch (e) { if (e && e.name !== 'AbortError') copyText(); } }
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
