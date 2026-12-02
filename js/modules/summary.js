import { sheetModule, docContext } from './common.js';
import { keySentences, keywords, paragraphs } from '../core/text.js';
import { splitVerses } from '../core/bible.js';

function auto(doc) {
  const kws = keywords(doc.content, 10);
  const key = keySentences(doc.content, 6);
  const out = ['# Fiche de synthèse — ' + doc.title, ''];
  out.push('## En une phrase', key[0] || '', '');
  out.push('## Idées principales', ...key.map(s => '- ' + s), '');
  out.push('## Mots-clés', kws.map(k => '**' + k + '**').join(' · '), '');
  if (doc.kind === 'bible') {
    const vs = splitVerses(doc.content).filter(v => v.v);
    if (vs.length) {
      const score = v => kws.reduce((a, k) => a + (v.t.toLowerCase().includes(k) ? 1 : 0), 0);
      const best = vs.slice().sort((a, b) => score(b) - score(a)).slice(0, 3).sort((a, b) => a.v - b.v);
      out.push('## Versets clés', ...best.map(v => '- v. ' + v.v + ' : ' + v.t), '');
    }
  }
  const paras = paragraphs(doc.content);
  if (paras.length > 1) out.push('## Structure du texte', ...paras.slice(0, 8).map((p, i) => '- Partie ' + (i + 1) + ' : ' + p.split(/[.!?;]/)[0].slice(0, 110)), '');
  out.push('## À retenir', '- Relisez les idées principales, puis testez-vous avec le quiz et les flashcards.');
  return out.join('\n');
}

const aiPrompt = doc => `${docContext(doc)}

Rédige une fiche de synthèse claire et pédagogique de ce texte, en français.
Format imposé (texte simple, pas de JSON) :
# Fiche de synthèse — (titre)
## En une phrase
## Contexte
## Idées principales  (puces « - »)
## Mots-clés et définitions  (puces « - **mot** : définition »)
${doc.kind === 'bible' ? '## Versets clés  (puces avec numéro de verset)\n## Enseignement et application personnelle' : '## Exemples ou arguments importants'}
## À retenir  (3 puces maximum)
Utilise **gras** pour les notions essentielles. Reste fidèle au texte.`;

export default sheetModule({ id: 'fiche', label: 'Fiche', iconName: 'doc', desc: 'Une synthèse structurée du texte, modifiable et imprimable.', auto, aiPrompt });
