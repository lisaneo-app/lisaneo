import { sheetModule, docContext } from './common.js';
import { t } from '../core/i18n.js';
import { keySentences, keywords } from '../core/text.js';
import { h } from '../core/ui.js';

function options(prev) {
  const dur = h('select', {}, ['15', '25', '35', '45'].map(d => h('option', { value: d }, d + t(' minutes'))));
  const pub = h('select', {}, [t('Culte dominical'), t('Réunion de jeunes'), t('Groupe de maison'), t('Évangélisation')].map(p => h('option', { value: p }, p)));
  dur.value = (prev && prev.duree) || '25'; pub.value = (prev && prev.public) || t('Culte dominical');
  return {
    el: h('div', { class: 'card soft row no-print' },
      h('label', { class: 'field', style: { flex: '1 1 160px', margin: 0 } }, h('span', {}, t('Durée')), dur),
      h('label', { class: 'field', style: { flex: '1 1 200px', margin: 0 } }, h('span', {}, t('Contexte')), pub)),
    values: () => ({ duree: dur.value, public: pub.value })
  };
}

function auto(doc, o = {}) {
  const k = keywords(doc.content, 6);
  const s = keySentences(doc.content, 3);
  const pt = (i) => [
    `## ${i + 1}. ${k[i] ? k[i][0].toUpperCase() + k[i].slice(1) : t('Point') + ' ' + (i + 1)}`,
    t(`- Texte d’appui : « {p0} »`, { p0: s[i] || '…' }),
    t('- Explication : que dit le texte ? (contexte, mots importants)'),
    t('- Illustration : une histoire, une image, un exemple concret'),
    t('- Application : que changer cette semaine ?'), ''];
  return [
    t(`# Plan de prédication — {p0}`, { p0: doc.title }),
    '**' + t('{pub} · environ {d} minutes', { pub: o.public || t('Culte'), d: o.duree || 25 }) + '**', '',
    t('## Idée centrale'), t(`- En une phrase : ce que ce texte révèle sur {p0} et ce qu’il appelle à vivre.`, { p0: k[0] || t('Dieu') }), '',
    t('## Introduction (≈ 10 %)'), t('- Accroche : question, fait de la vie quotidienne ou anecdote'), t(`- Lecture du texte : {p0}`, { p0: doc.ref || doc.title }), t('- Annonce du plan'), '',
    ...pt(0), ...pt(1), ...pt(2),
    t('## Conclusion (≈ 10 %)'), t('- Rappel des trois points'), t('- Appel personnel et concret'), t('- Prière'), '',
    t('## Notes'), t('- Passages parallèles à consulter :'), t('- Questions possibles de l’auditoire :')
  ].join('\n');
}

const aiPrompt = (doc, o = {}) => docContext(doc) + '\n\n' + t(`Prépare un plan de prédication en français, fidèle au texte, dans une perspective protestante évangélique respectueuse.
Contexte : {p0}. Durée visée : {p1} minutes.
Format imposé (texte simple) :
# Plan de prédication — (titre accrocheur)
## Idée centrale (une phrase)
## Introduction (accroche concrète, lecture, annonce du plan)
## 1. (titre du point) — puis puces : explication du texte (avec versets), illustration concrète, application pratique
## 2. ...
## 3. ...
## Conclusion (récapitulatif, appel, prière)
## Passages parallèles (références réelles uniquement)
Indique entre parenthèses le temps approximatif de chaque partie.`, { p0: o.public || t('Culte dominical'), p1: o.duree || 25 });

export default sheetModule({ id: 'predication', label: t('Prédication'), iconName: 'mic', desc: t('Un plan de message en trois points, avec illustrations et applications.'), auto, aiPrompt, options });
