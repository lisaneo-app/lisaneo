// Réception d'un paquet partagé (v0.7) : par lien (#/recevoir/…) ou par fichier « .lisaneo ».
// Rien n'est ajouté sans l'accord de l'utilisateur ; le paquet devient toujours un nouveau texte.
import { t } from '../core/i18n.js';
import { h, icon, toast } from '../core/ui.js';
import { all } from '../core/store.js';
import { decodePack, addPack, packSummary } from '../core/pack.js';
import { wordCount } from '../core/text.js';

export async function receiveView(el, args) {
  el.append(h('h1', {}, t('Texte partagé avec vous')));
  const box = h('div');
  el.append(box);
  try {
    const pack = await decodePack(args.join('/'));
    await showPack(box, pack);
  } catch (e) {
    box.append(h('div', { class: 'card ai-note' }, h('p', {}, e.message),
      h('a', { class: 'btn', href: '#/' }, t('Retour à l’accueil'))));
  }
}

export async function showPack(box, pack) {
  const d = pack.doc;
  const items = packSummary(pack);
  const twin = (await all('docs')).find(x => x.title === d.title && x.content === d.content);
  const preview = d.content.length > 600 ? d.content.slice(0, 600).trimEnd() + '…' : d.content;
  const addBtn = h('button', { class: 'btn primary', onclick: async () => {
    addBtn.disabled = true;
    try {
      const id = await addPack(pack);
      toast(t('Ajouté à votre bibliothèque'), 'success');
      location.replace('#/doc/' + id); // l'adresse du lien disparaît : un retour arrière ne l'ajoute pas deux fois
    } catch (e) { addBtn.disabled = false; toast(t('Ajout impossible : ') + e.message, 'error', 6000); }
  } }, icon('plus', 18), twin ? t('Ajouter quand même une copie') : t('Ajouter à ma bibliothèque'));
  box.replaceChildren(h('div', { class: 'card' },
    h('div', { class: 'row pack-head' },
      h('div', { class: 'ic' + (d.kind === 'bible' ? ' bible' : ''), style: { flexShrink: 0 } }, icon(d.kind === 'bible' ? 'book' : 'doc')),
      h('div', { style: { minWidth: 0 } },
        h('h2', { style: { margin: '0 0 4px' } }, d.title),
        h('p', { class: 'muted small', style: { margin: 0 } }, (d.kind === 'bible' ? (d.version || t('Bible')) + ' · ' : '') + wordCount(d.content) + t(' mots')))),
    h('p', {}, t('Contient : '), h('b', {}, [t('le texte'), ...items].join(', ')), '.'),
    h('div', { class: 'reading clamp' }, preview),
    twin ? h('p', { class: 'small ai-note card', style: { margin: '10px 0' } }, t('Vous avez déjà ce texte dans votre bibliothèque.')) : null,
    h('p', { class: 'muted small' }, t('Les flashcards arrivent comme des cartes nouvelles : votre révision commence à zéro. Vérifiez que vous connaissez la personne qui vous a envoyé ce lien.')),
    h('div', { class: 'row' }, addBtn,
      twin ? h('a', { class: 'btn', href: '#/doc/' + twin.id }, t('Ouvrir mon exemplaire')) : null,
      h('a', { class: 'btn ghost', href: '#/' }, t('Ne pas ajouter')))));
}
