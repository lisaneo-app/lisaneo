// v1.6 : « Ta vie privée » (#/confidentialite). Ce que fait vraiment Lisaneo, vérifié dans le code :
// aucun serveur Lisaneo ; seuls partent les échanges que l'utilisateur déclenche (Bible en ligne, IA, synchro, outils PDF/photo).
import { h, icon } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { promiseRows, seal } from '../core/privacy.js';

export async function privacyView(el) {
  const item = (ic, tone, title, ...body) => h('div', { class: 'pv-row' }, h('span', { class: 'd-ic', 'data-tone': tone }, icon(ic, 18)),
    h('div', {}, h('b', {}, title), ...body.map(p => h('span', {}, p))));
  el.append(
    h('div', { class: 'photo-band' }, h('img', { src: 'img/maison-jardin.webp', alt: '', loading: 'lazy' })),
    h('section', { class: 'card pv-card' },
      seal('shield', 'heart'),
      h('h1', { class: 'pv-title' }, t('Ici, tout reste chez toi')),
      h('p', { class: 'pv-lead' }, t('Lisaneo est gratuit, sans compte et sans publicité. Il n’a aucun serveur : tout ce que tu écris est rangé dans ton appareil.')),
      h('div', { class: 'pv-list' }, promiseRows())),
    h('h2', { class: 'sec-h' }, t('Ce qui quitte ton appareil, seulement quand tu le demandes')),
    h('section', { class: 'card pv-list pv-detail' },
      item('book', 'bleu', t('Le texte de la Bible'), t('Quand tu ouvres un chapitre, Lisaneo le demande au service biblique gratuit getBible (api.getbible.net). Seule la référence du chapitre est envoyée. Le texte est ensuite gardé sur ton appareil.')),
      item('spark', 'violet', t('Ton compagnon IA (si tu l’actives)'),
        t('Ta question, le texte dont tu discutes (6 000 caractères au plus) et les derniers échanges partent directement de ton appareil vers le fournisseur que tu as choisi, avec ta propre clé. Ta clé reste sur cet appareil : elle n’est jamais synchronisée.'),
        t('Claude (Anthropic) et OpenAI : par défaut, les échanges par leur API ne servent pas à entraîner leurs IA. Gemini gratuit : dans l’Union européenne, en Suisse et au Royaume-Uni, Google ne s’en sert pas pour améliorer ses services ; ailleurs, il peut le faire, et des personnes peuvent relire des échanges rendus anonymes. Ces règles peuvent changer : elles sont publiées par chaque fournisseur.'),
        t('Conseil : n’écris pas d’informations très personnelles dans tes questions.')),
      item('sync', 'sarcelle', t('La synchronisation (si tu l’actives)'), t('Tes données, sans tes clés, sont copiées dans un « Gist secret » de ton propre compte GitHub. Il n’est pas public ni listé, mais une personne qui aurait son adresse exacte pourrait le lire : garde-la pour toi.')),
      item('image', 'ambre', t('Lire un PDF ou une photo'), t('Les outils de lecture (pdf.js et Tesseract) sont téléchargés une fois depuis jsDelivr. Tes fichiers, eux, sont lus sur ton appareil et ne sont envoyés nulle part.')),
      item('share', 'rose', t('Partager un texte'), t('Le lien ou le QR code contient le texte lui-même, après le « # » de l’adresse : cette partie n’est jamais envoyée à un serveur. Seules les personnes à qui tu le donnes peuvent l’ouvrir.')),
      item('external', 'ambre', t('Les sites d’étude extérieurs'), t('Depuis la fiche d’un mot ou l’onglet Mots, des liens ouvrent des sites gratuits (Lueur.org, Bible Hub…) dans un nouvel onglet. Seul le numéro du mot ou du chapitre figure dans l’adresse ; rien d’autre ne leur est envoyé.')),
      item('globe', 'ciel', t('L’application elle-même'), t('Lisaneo est servi par GitHub Pages. Comme pour tout site, GitHub voit l’adresse IP de l’appareil qui télécharge l’application, mais rien de ce que tu y écris. Les polices sont incluses dans l’application.'))),
    h('h2', { class: 'sec-h' }, t('Tu gardes la main')),
    h('section', { class: 'card' },
      h('p', {}, t('Exporte une copie de tout ce que tu as fait, ou efface tout sur cet appareil, à tout moment.')),
      h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/reglages/sauvegarde' }, icon('download', 18), t('Exporter ou effacer')),
        h('a', { class: 'btn ghost', href: '#/reglages/ia' }, icon('spark', 18), t('Mon compagnon IA')),
        h('a', { class: 'btn ghost', href: '#/reglages/synchro' }, icon('sync', 18), t('Synchronisation')))));
}
