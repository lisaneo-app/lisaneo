// v1.6 : premier lancement, deux écrans doux et sans case à cocher.
//   1) « Ici, tout reste chez toi » : la promesse de confidentialité (exacte : voir la page #/confidentialite).
//   2) « Un compagnon, si tu le souhaites » : l'IA présentée avec tact (sauté si l'IA est déjà activée).
// Une fois par appareil (réglage « local: », jamais synchronisé). Renvoie 'ia' si l'utilisateur veut découvrir le compagnon.
import { h, icon } from './ui.js';
import { t } from './i18n.js';
import { getSetting, setSetting } from './store.js';
import { aiReady } from './ai.js';

const DONE = 'local:welcome:done';

const row = (ic, tone, b, s) => h('div', { class: 'pv-row' }, h('span', { class: 'd-ic', 'data-tone': tone }, icon(ic, 18)), h('div', {}, h('b', {}, b), h('span', {}, s)));

export const promiseRows = () => [
  row('device', 'indigo', t('Lisaneo ne collecte rien.'), t('Tes textes, tes notes et ton chemin restent sur ton appareil.')),
  row('nope', 'framboise', t('Aucun compte, aucune publicité, aucune revente.'), t('Lisaneo n’a même pas de serveur pour recevoir tes données.')),
  row('hand', 'sarcelle', t('Tu gardes la main.'), t('Exporte ou efface tout, quand tu veux, dans Mon chemin.'))
];
export const companionRows = () => [
  row('book', 'indigo', t('La Bible d’abord.'), t('Il répond à partir des textes et te donne toujours les références, pour que tu vérifies toi-même.')),
  row('chat', 'violet', t('Des réponses plus riches.'), t('Le contexte, le sens des mots, les liens entre les passages… expliqués simplement.')),
  row('heart', 'sarcelle', t('Toi qui décides.'), t('Il ne remplace ni ta lecture, ni ta prière, ni ton église. Tu l’actives, ou l’arrêtes, quand tu veux.'))
];
export const seal = (ic, small) => h('div', { class: 'pv-seal' }, icon(ic, 44), h('span', { class: 'pv-spark' }, icon(small, 16)));

export async function maybeWelcome() {
  if (window.__ETUDE_PREVIEW || await getSetting(DONE, false)) return 'done';
  const skipAi = await aiReady();
  return new Promise(resolve => {
    const box = h('div', { class: 'wl-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'wl-title' });
    const root = h('div', { class: 'wl' }, box);
    const finish = async (r, hash) => {
      await setSetting(DONE, true);
      root.classList.add('off');
      setTimeout(() => root.remove(), 300);
      if (hash) location.hash = hash;
      resolve(r);
    };
    const dots = n => skipAi ? [] : [h('div', { class: 'wl-steps', 'aria-hidden': 'true' }, h('i', { class: n === 1 ? 'on' : '' }), h('i', { class: n === 2 ? 'on' : '' }))];
    const step1 = () => {
      const ok = h('button', { class: 'wl-ok', type: 'button', onclick: () => (skipAi ? finish('ok') : step2()) }, t('J’ai compris'));
      box.replaceChildren(...dots(1), seal('shield', 'heart'),
        h('h1', { id: 'wl-title', class: 'pv-title' }, t('Ici, tout reste chez toi')),
        h('p', { class: 'pv-lead' }, t('Avant de commencer, une promesse simple.')),
        h('div', { class: 'pv-list' }, promiseRows()),
        h('p', { class: 'pv-good' }, h('b', {}, t('Bon à savoir.')), ' ', t('Si tu actives l’IA avec ta clé, ta question part directement de ton appareil vers le fournisseur choisi (Gemini, Claude ou OpenAI), jamais par nous. Chacun a ses propres règles, résumées dans « En savoir plus ». Si tu actives la synchro, tes données vont dans ton propre espace GitHub, non public.')),
        h('div', { class: 'wl-actions' }, ok, h('button', { class: 'wl-more', type: 'button', onclick: () => finish('more', '#/confidentialite') }, t('En savoir plus'))));
      box.scrollTop = 0; ok.focus();
    };
    const step2 = () => {
      const ok = h('button', { class: 'wl-ok', type: 'button', onclick: () => finish('ia', '#/question/ia') }, t('Découvrir mon compagnon'));
      box.replaceChildren(...dots(2), seal('chat', 'spark'),
        h('h1', { id: 'wl-title', class: 'pv-title' }, t('Un compagnon, si tu le souhaites')),
        h('p', { class: 'pv-lead' }, t('Lisaneo marche très bien sans IA. Mais quand une question te tient à cœur, un compagnon peut t’aider à comprendre.')),
        h('div', { class: 'pv-list' }, companionRows()),
        h('p', { class: 'pv-good' }, t('Il dit quand il n’est pas sûr, et n’invente rien : il s’en tient aux Bibles protestantes. Gratuit avec Gemini, prêt en 2 minutes.')),
        h('div', { class: 'wl-actions' }, ok, h('button', { class: 'wl-more', type: 'button', onclick: () => finish('later') }, t('Plus tard, je commence à lire'))));
      box.scrollTop = 0; ok.focus();
    };
    document.body.append(root);
    step1();
  });
}
