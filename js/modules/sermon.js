import { sheetModule, docContext } from './common.js';
import { keySentences, keywords } from '../core/text.js';
import { h } from '../core/ui.js';

function options(prev) {
  const dur = h('select', {}, ['15', '25', '35', '45'].map(d => h('option', { value: d }, d + ' minutes')));
  const pub = h('select', {}, ['Culte dominical', 'Réunion de jeunes', 'Groupe de maison', 'Évangélisation'].map(p => h('option', { value: p }, p)));
  dur.value = (prev && prev.duree) || '25'; pub.value = (prev && prev.public) || 'Culte dominical';
  return {
    el: h('div', { class: 'card soft row no-print' },
      h('label', { class: 'field', style: { flex: '1 1 160px', margin: 0 } }, h('span', {}, 'Durée'), dur),
      h('label', { class: 'field', style: { flex: '1 1 200px', margin: 0 } }, h('span', {}, 'Contexte'), pub)),
    values: () => ({ duree: dur.value, public: pub.value })
  };
}

function auto(doc, o = {}) {
  const k = keywords(doc.content, 6);
  const s = keySentences(doc.content, 3);
  const pt = (i) => [
    `## ${i + 1}. ${k[i] ? k[i][0].toUpperCase() + k[i].slice(1) : 'Point ' + (i + 1)}`,
    `- Texte d’appui : « ${s[i] || '…'} »`,
    '- Explication : que dit le texte ? (contexte, mots importants)',
    '- Illustration : une histoire, une image, un exemple concret',
    '- Application : que changer cette semaine ?', ''];
  return [
    `# Plan de prédication — ${doc.title}`,
    `**${o.public || 'Culte'} · environ ${o.duree || 25} minutes**`, '',
    '## Idée centrale', `- En une phrase : ce que ce texte révèle sur ${k[0] || 'Dieu'} et ce qu’il appelle à vivre.`, '',
    '## Introduction (≈ 10 %)', '- Accroche : question, fait de la vie quotidienne ou anecdote', `- Lecture du texte : ${doc.ref || doc.title}`, '- Annonce du plan', '',
    ...pt(0), ...pt(1), ...pt(2),
    '## Conclusion (≈ 10 %)', '- Rappel des trois points', '- Appel personnel et concret', '- Prière', '',
    '## Notes', '- Passages parallèles à consulter :', '- Questions possibles de l’auditoire :'
  ].join('\n');
}

const aiPrompt = (doc, o = {}) => `${docContext(doc)}

Prépare un plan de prédication en français, fidèle au texte, dans une perspective protestante évangélique respectueuse.
Contexte : ${o.public || 'Culte dominical'}. Durée visée : ${o.duree || 25} minutes.
Format imposé (texte simple) :
# Plan de prédication — (titre accrocheur)
## Idée centrale (une phrase)
## Introduction (accroche concrète, lecture, annonce du plan)
## 1. (titre du point) — puis puces : explication du texte (avec versets), illustration concrète, application pratique
## 2. ...
## 3. ...
## Conclusion (récapitulatif, appel, prière)
## Passages parallèles (références réelles uniquement)
Indique entre parenthèses le temps approximatif de chaque partie.`;

export default sheetModule({ id: 'predication', label: 'Prédication', iconName: 'mic', desc: 'Un plan de message en trois points, avec illustrations et applications.', auto, aiPrompt, options });
