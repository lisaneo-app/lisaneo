// Partager l'étude d'un mot avec un groupe (v0.9.5) : panneau d'envoi et page de réception (#/partage-mot/…).
import { t, locale, LANG } from '../core/i18n.js';
import { h, icon, toast, modal, spinner } from '../core/ui.js';
import { fetchChapter, defaultTranslation } from '../core/bible.js';
import { entry, translit, strongLabel, loadVmap, localParts, vidLabel, frGloss } from '../core/words.js';
import { getWordNote } from '../core/wordnotes.js';
import { QR_MAX, LINK_MAX } from '../core/pack.js';
import { buildWordShare, shareable, encodeWordShare, decodeWordShare, wordShareLink, mergeWordShare } from '../core/wordshare.js';
import { renderSheet } from '../modules/common.js';
import { qrCanvas } from './pair.js';

// Panneau « Partager l'étude de ce mot ».
export async function shareWordPanel(e, title) {
  const have = await shareable(e.key);
  const opts = [['note', t('Mes notes (et ma couleur)')], ['verses', t('Mes versets clés')], ['ai', t('La synthèse exégétique (IA)')]];
  const boxes = opts.map(([k, label]) => {
    const cb = h('input', { type: 'checkbox', value: k, checked: have[k], disabled: !have[k] });
    cb.addEventListener('change', refresh);
    return h('label', { class: 'check-line' + (have[k] ? '' : ' muted') }, cb, h('span', {}, label + (have[k] ? '' : t(' (rien pour l’instant)'))));
  });
  const info = h('p', { class: 'small' }), out = h('div');
  let link = '';
  const pick = () => Object.fromEntries(boxes.map(l => l.querySelector('input')).map(i => [i.value, i.checked]));
  const copyBtn = h('button', { class: 'btn primary', onclick: async () => {
    try { await navigator.clipboard.writeText(link); toast(t('Lien copié : colle-le dans un message ou un e-mail.'), 'success', 4000); }
    catch { showLink(); }
  } }, icon('link', 18), t('Copier le lien'));
  const showLink = () => { const ta = h('textarea', { rows: 3, readonly: true, 'aria-label': t('Lien de partage') }); ta.value = link; out.replaceChildren(ta); ta.focus(); ta.select(); };
  const sendBtn = h('button', { class: 'btn', hidden: !navigator.share, onclick: async () => {
    try { await navigator.share({ title, text: t('Ma découverte du mot « {w} » (Lisaneo) :', { w: title }), url: link }); }
    catch (err) { if (err && err.name !== 'AbortError') showLink(); }
  } }, icon('share', 18), t('Envoyer…'));
  const qrBtn = h('button', { class: 'btn', onclick: async () => {
    if (link.length > QR_MAX) return out.replaceChildren(h('p', { class: 'small ai-note card' }, t('Le lien est trop long pour un QR code ({n} caractères, {max} au maximum). Décoche la synthèse ou utilise « Copier le lien ».', { n: link.length, max: QR_MAX })));
    try { out.replaceChildren(h('div', { class: 'qr-box' }, await qrCanvas(link, t('QR code du lien de partage')), h('p', { class: 'small' }, t('À scanner avec l’appareil photo d’un téléphone : la découverte s’ouvre dans Lisaneo.')))); }
    catch { toast(t('QR code indisponible hors ligne la première fois.'), 'error'); }
  } }, icon('qr', 18), t('QR code'));
  async function refresh() {
    const p = await buildWordShare(e.key, pick());
    link = wordShareLink(await encodeWordShare(p));
    const parts = [t('le mot'), p.note ? t('tes notes') : '', p.verses ? t('{n} verset(s) clé(s)', { n: p.verses.length }) : '', p.ai ? t('la synthèse') : ''].filter(Boolean);
    const long = link.length > LINK_MAX;
    info.replaceChildren(t('Le lien contient : '), h('b', {}, parts.join(', ')), '.', long ? h('span', { class: 'muted' }, ' ' + t('Lien très long : certaines messageries risquent de le couper.')) : '');
    out.replaceChildren();
  }
  await refresh();
  await modal(t('Partager ma découverte de ce mot'), h('div', {},
    h('p', { class: 'muted small' }, t('Idéal pour un groupe d’étude : chaque personne ouvre le lien (ou scanne le QR code) et retrouve le mot avec ce que tu as choisi d’y joindre. Le contenu voyage dans le lien lui-même : rien n’est envoyé sur un serveur.')),
    h('div', { class: 'check-grid' }, boxes), info,
    h('div', { class: 'row' }, copyBtn, sendBtn, qrBtn), out), [{ label: t('Fermer'), value: true, class: 'ghost' }]);
}

// Page de réception.
export async function wordShareView(el, args) {
  el.append(h('h1', {}, t('Découverte d’un mot partagée avec toi')));
  let s, e;
  try { s = await decodeWordShare(args.join('/')); e = await entry(s.key); if (!e) throw new Error(t('Mot introuvable')); }
  catch (err) { el.append(h('div', { class: 'card ai-note' }, h('p', {}, err.message), h('a', { class: 'btn', href: '#/' }, t('Retour à l’accueil')))); return; }
  await loadVmap().catch(() => {});
  const tr = defaultTranslation();
  const gloss = LANG === 'fr' ? await frGloss(e.key) : e.g;
  const lang = e.key[0] === 'H' ? 'he' : 'grc';
  const mine = await getWordNote(e.key);
  const verseLine = id => {
    const txt = h('span', { class: 'muted small' }, ' …');
    const { b, c, v } = localParts(id, tr);
    fetchChapter(tr, b, c).then(vs => { txt.textContent = ' ' + ((vs.find(x => x.v === v) || {}).t || ''); }, () => { txt.textContent = ''; });
    return h('li', {}, h('b', {}, vidLabel(id, tr)), txt);
  };
  const addBtn = h('button', { class: 'btn primary', onclick: async () => {
    addBtn.disabled = true;
    try {
      const r = await mergeWordShare(s);
      toast(t('Ajouté à tes notes sur ce mot'), 'success');
      if (s.ai && !r.ai) toast(t('Tu avais déjà une synthèse pour ce mot : elle est conservée.'), 'info', 5000);
      location.replace('#/mot/' + e.key); // l'adresse du lien disparaît : un retour arrière ne l'ajoute pas deux fois
    } catch (err) { addBtn.disabled = false; toast(err.message, 'error'); }
  } }, icon('plus', 18), t('Ajouter à mes notes'));
  el.append(h('div', { class: 'card word-hero' },
    h('div', { class: 'w-big' + (s.color ? ' hl-' + s.color : ''), lang, dir: lang === 'he' ? 'rtl' : 'ltr' }, e.l),
    h('div', { class: 'w-hero-info' }, h('h2', { style: { margin: '0 0 4px' } }, translit(e.x, e.key), ' ', h('span', { class: 'muted' }, '« ' + (gloss || e.g) + ' »')),
      h('span', { class: 'chip' }, 'Strong ' + strongLabel(e.key)))),
    s.note ? h('div', { class: 'card' }, h('h3', {}, icon('edit', 18), ' ', t('Notes')), h('p', { class: 'reading', style: { fontSize: '1rem' } }, s.note)) : null,
    s.verses && s.verses.length ? h('div', { class: 'card' }, h('h3', {}, icon('star', 18), ' ', t('Versets clés')), h('ul', { class: 'share-verses' }, s.verses.map(verseLine))) : null,
    s.ai ? h('div', { class: 'card ai-note' }, h('div', { class: 'row between' }, h('span', { class: 'chip warm' }, t('Généré avec l’IA — à vérifier')), h('span', { class: 'muted small' }, new Date(s.ai.at).toLocaleDateString(locale()))), renderSheet(s.ai.text)) : null,
    h('div', { class: 'card' },
      mine.note || mine.verses.length ? h('p', { class: 'small' }, t('Tu as déjà des notes sur ce mot : rien n’est effacé, la note reçue s’ajoute à la suite et les versets se cumulent.')) : null,
      h('p', { class: 'muted small' }, t('Vérifie que tu connais la personne qui t’a envoyé ce lien.')),
      h('div', { class: 'row' }, addBtn, h('a', { class: 'btn', href: '#/mot/' + e.key }, icon('type', 18), t('Ouvrir la fiche du mot')), h('a', { class: 'btn ghost', href: '#/' }, t('Ne pas ajouter')))));
}
