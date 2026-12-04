// Requêtes d'étude biblique (v0.9.6) : 5 modèles prêts à l'emploi, avec le passage inséré.
// Utilisables avec l'IA de Lisaneo (clé de l'utilisateur) ou en copier-coller dans une IA gratuite (ChatGPT, Gemini).
import { t, LANG } from './i18n.js';
import { TRANSLATIONS } from './bible.js';

// Cadre commun : rappelé en tête de chaque requête copiée, et ajouté à la consigne de l'IA de Lisaneo.
export const FRAME = () => t(`Règles à respecter : cite uniquement des versets tirés de Bibles protestantes, avec leur référence exacte ; n’invente rien et n’extrapole pas (si tu n’es pas sûr, dis-le simplement) ; ancre tes réponses dans la tradition et la sensibilité évangéliques ; adopte une approche historique et littéraire du texte, selon la tradition théologique évangélique ; réponds clairement, sans jargon inutile.`);

// Versions à comparer : les versions libres incluses dans la langue de l'interface, plus la version personnelle
// du texte si l'utilisateur l'a importée lui-même (par exemple une Segond 21 collée).
export function compareVersions(doc) {
  const free = TRANSLATIONS.filter(x => x.lang === (LANG === 'en' ? 'en' : 'fr')).map(x => x.name);
  const own = doc && doc.version && !TRANSLATIONS.some(x => x.name === doc.version) ? [doc.version] : [];
  return [...free, ...own];
}

export const PROMPTS = [
  { id: 'contexte', icon: 'map', title: () => t('Contexte historique et culturel'), use: () => t('Idéal avant d’aborder un nouveau livre ou un passage difficile à situer dans le temps.'),
    text: ref => t('Agis comme un spécialiste de l’histoire biblique. Explique-moi le contexte historique, géographique et culturel du passage {ref}. Qui parle à qui, quelle est l’époque, et quelles coutumes de l’époque faut-il connaître pour bien comprendre ce texte ?', { ref }) },
  { id: 'structure', icon: 'doc', title: () => t('Structure et idée principale'), use: () => t('Pour ne pas se perdre dans les détails d’un long texte ou d’une épître.'),
    text: ref => t('Résume le passage {ref} en découpant le texte en 3 ou 4 grandes parties logiques. Pour chaque partie, donne un titre simple et explique en une phrase l’idée centrale de l’auteur.', { ref }) },
  { id: 'mots', icon: 'type', title: () => t('Mots-clés et traductions'), use: () => t('Pour saisir les nuances du texte original (hébreu ou grec), sans dictionnaire payant.'),
    text: (ref, doc) => t('Dans le passage {ref}, quels sont les 2 ou 3 mots les plus importants dans le texte original (grec ou hébreu) ? Donne leur sens exact et compare la façon dont ils sont traduits dans les versions {v}.', { ref, v: compareVersions(doc).join(LANG === 'fr' ? ', ' : ', ') }) },
  { id: 'liens', icon: 'link', title: () => t('Liens avec d’autres passages'), use: () => t('Pour voir comment la Bible s’explique par elle-même (références croisées).'),
    text: ref => t('Quels sont les 4 passages les plus pertinents (dans l’Ancien et le Nouveau Testament) qui font écho au thème abordé dans {ref} ? Explique brièvement le lien entre chacun de ces passages et mon texte de départ.', { ref }) },
  { id: 'partage', icon: 'users', title: () => t('Méditation ou partage en groupe'), use: () => t('Pour passer de la théorie à la réflexion pratique.'),
    text: ref => t('À partir du passage {ref}, propose-moi 4 questions de réflexion personnelle ou de discussion en petit groupe pour appliquer le message de ce texte dans la vie quotidienne aujourd’hui.', { ref }) }
];

// Requête complète à copier dans une autre IA.
export const copyText = (p, ref, doc) => p.text(ref, doc) + '\n\n' + FRAME();
