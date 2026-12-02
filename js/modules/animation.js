import { sheetModule, docContext } from './common.js';
import { keySentences, keywords } from '../core/text.js';
import { h } from '../core/ui.js';

const PUBLICS = ['Enfants (6-10 ans)', 'Préados (11-14 ans)', 'Adolescents', 'Adultes', 'Familles (tous âges)'];

function options(prev) {
  const pub = h('select', {}, PUBLICS.map(p => h('option', { value: p }, p)));
  const dur = h('select', {}, ['30', '45', '60', '90'].map(d => h('option', { value: d }, d + ' minutes')));
  pub.value = (prev && prev.public) || PUBLICS[0]; dur.value = (prev && prev.duree) || '45';
  return {
    el: h('div', { class: 'card soft row no-print' },
      h('label', { class: 'field', style: { flex: '1 1 200px', margin: 0 } }, h('span', {}, 'Public'), pub),
      h('label', { class: 'field', style: { flex: '1 1 140px', margin: 0 } }, h('span', {}, 'Durée'), dur)),
    values: () => ({ public: pub.value, duree: dur.value })
  };
}

function auto(doc, o = {}) {
  const k = keywords(doc.content, 6);
  const s = keySentences(doc.content, 3);
  const child = /Enfants|Préados|Familles/.test(o.public || '');
  return [
    `# Animation biblique — ${doc.title}`,
    `**${o.public || 'Groupe'} · ${o.duree || 45} minutes**`, '',
    '## Objectif', `- Découvrir ce que le texte enseigne sur **${k[0] || 'le thème'}** et le vivre concrètement.`, '',
    '## 1. Accueil et brise-glace (5-10 min)', child ? '- Jeu : « Jacques a dit » avec des mots du texte : ' + k.slice(0, 4).join(', ') : '- Question d’ouverture : « Quand avez-vous vécu une situation liée à « ' + (k[0] || 'ce thème') + ' » ? »', '',
    '## 2. Lecture vivante (10 min)', `- Lire ${doc.ref || 'le passage'} à plusieurs voix ou le mimer.`, '- Demander à chacun de retenir un mot ou une image.', '',
    '## 3. Questions de découverte (10-15 min)',
    '- Qui sont les personnages ? Où et quand cela se passe-t-il ?',
    '- Que se passe-t-il ? Racontez-le avec vos mots.',
    ...k.slice(0, 3).map(w => `- Que nous apprend ce texte sur « ${w} » ?`),
    s[0] ? `- Pourquoi est-il écrit : « ${s[0].slice(0, 120)} » ?` : '', '',
    '## 4. Activité (10-15 min)', child ? '- Bricolage ou dessin de la scène principale ; quiz par équipes (onglet Quiz).' : '- Petits groupes : réécrire le passage dans un contexte d’aujourd’hui ; quiz (onglet Quiz).', '',
    '## 5. Application (5 min)', '- Un geste concret à vivre cette semaine.', '- Un verset à mémoriser (onglet Flashcards).', '',
    '## 6. Prière (5 min)', '- Prière de remerciement et sujets du groupe.', '',
    '## Matériel', '- Bibles, feuilles, crayons, éventuellement des accessoires pour le mime.'
  ].filter(l => l !== null).join('\n');
}

const aiPrompt = (doc, o = {}) => `${docContext(doc)}

Prépare une animation biblique complète en français à partir de ce texte.
Public : ${o.public || 'Enfants (6-10 ans)'}. Durée totale : ${o.duree || 45} minutes.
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
Adapte le vocabulaire et les activités à l'âge. Reste fidèle au texte biblique.`;

export default sheetModule({ id: 'animation', label: 'Animation', iconName: 'users', desc: 'Une séance clé en main pour un groupe : jeu, lecture vivante, questions, activité, prière.', auto, aiPrompt, options });
