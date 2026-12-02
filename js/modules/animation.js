import { sheetModule, docContext } from './common.js';
import { t } from '../core/i18n.js';
import { keySentences, keywords } from '../core/text.js';
import { h } from '../core/ui.js';

const PUBLICS = [t('Enfants (6-10 ans)'), t('Préados (11-14 ans)'), t('Adolescents'), t('Adultes'), t('Familles (tous âges)')];

function options(prev) {
  const pub = h('select', {}, PUBLICS.map(p => h('option', { value: p }, p)));
  const dur = h('select', {}, ['30', '45', '60', '90'].map(d => h('option', { value: d }, d + t(' minutes'))));
  pub.value = (prev && prev.public) || PUBLICS[0]; dur.value = (prev && prev.duree) || '45';
  return {
    el: h('div', { class: 'card soft row no-print' },
      h('label', { class: 'field', style: { flex: '1 1 200px', margin: 0 } }, h('span', {}, t('Public')), pub),
      h('label', { class: 'field', style: { flex: '1 1 140px', margin: 0 } }, h('span', {}, t('Durée')), dur)),
    values: () => ({ public: pub.value, duree: dur.value })
  };
}

function auto(doc, o = {}) {
  const k = keywords(doc.content, 6);
  const s = keySentences(doc.content, 3);
  const child = [0, 1, 4].includes(PUBLICS.indexOf(o.public)) || /Enfants|Préados|Familles|Children|Pre-teens|Families/i.test(o.public || '');
  return [
    t(`# Animation biblique — {p0}`, { p0: doc.title }),
    '**' + (o.public || t('Groupe')) + ' · ' + (o.duree || 45) + ' minutes**', '',
    t('## Objectif'), t(`- Découvrir ce que le texte enseigne sur **{p0}** et le vivre concrètement.`, { p0: k[0] || t('le thème') }), '',
    t('## 1. Accueil et brise-glace (5-10 min)'), child ? t('- Jeu : « Jacques a dit » avec des mots du texte : ') + k.slice(0, 4).join(', ') : t('- Question d’ouverture : « Quand avez-vous vécu une situation liée à « {w} » ? »', { w: k[0] || t('ce thème') }), '',
    t('## 2. Lecture vivante (10 min)'), t(`- Lire {p0} à plusieurs voix ou le mimer.`, { p0: doc.ref || t('le passage') }), t('- Demander à chacun de retenir un mot ou une image.'), '',
    t('## 3. Questions de découverte (10-15 min)'),
    t('- Qui sont les personnages ? Où et quand cela se passe-t-il ?'),
    t('- Que se passe-t-il ? Racontez-le avec vos mots.'),
    ...k.slice(0, 3).map(w => t(`- Que nous apprend ce texte sur « {p0} » ?`, { p0: w })),
    s[0] ? t(`- Pourquoi est-il écrit : « {p0} » ?`, { p0: s[0].slice(0, 120) }) : '', '',
    t('## 4. Activité (10-15 min)'), child ? t('- Bricolage ou dessin de la scène principale ; quiz par équipes (onglet Quiz).') : t('- Petits groupes : réécrire le passage dans un contexte d’aujourd’hui ; quiz (onglet Quiz).'), '',
    t('## 5. Application (5 min)'), t('- Un geste concret à vivre cette semaine.'), t('- Un verset à mémoriser (onglet Flashcards).'), '',
    t('## 6. Prière (5 min)'), t('- Prière de remerciement et sujets du groupe.'), '',
    t('## Matériel'), t('- Bibles, feuilles, crayons, éventuellement des accessoires pour le mime.')
  ].filter(l => l !== null).join('\n');
}

const aiPrompt = (doc, o = {}) => docContext(doc) + '\n\n' + t(`Prépare une animation biblique complète en français à partir de ce texte.
Public : {p0}. Durée totale : {p1} minutes.
Format imposé (texte simple) :
# Animation biblique — (titre attrayant)
## Objectif
## 1. Accueil et brise-glace (durée) — un jeu précis adapté à l'âge
## 2. Lecture vivante (durée)
## 3. Questions de découverte (5 à 7 questions adaptées au public)
## 4. Activité (jeu, bricolage, saynète ou débat, avec déroulé)
## 5. Application concrète
## 6. Prière
## Matériel
## Verset à mémoriser
Adapte le vocabulaire et les activités à l'âge. Reste fidèle au texte biblique.`, { p0: o.public || t('Enfants (6-10 ans)'), p1: o.duree || 45 });

export default sheetModule({ id: 'animation', label: t('Animation'), iconName: 'users', desc: t('Une séance clé en main pour un groupe : jeu, lecture vivante, questions, activité, prière.'), auto, aiPrompt, options });
