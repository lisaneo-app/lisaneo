import { sheetModule, docContext } from './common.js';
import { t } from '../core/i18n.js';
import { keySentences, keywords, paragraphs } from '../core/text.js';
import { splitVerses } from '../core/bible.js';

function auto(doc) {
  const kws = keywords(doc.content, 10);
  const key = keySentences(doc.content, 6);
  const out = [t('# Fiche de synthèse — ') + doc.title, ''];
  out.push(t('## En une phrase'), key[0] || '', '');
  out.push(t('## Idées principales'), ...key.map(s => '- ' + s), '');
  out.push(t('## Mots-clés'), kws.map(k => '**' + k + '**').join(' · '), '');
  if (doc.kind === 'bible') {
    const vs = splitVerses(doc.content).filter(v => v.v);
    if (vs.length) {
      const score = v => kws.reduce((a, k) => a + (v.t.toLowerCase().includes(k) ? 1 : 0), 0);
      const best = vs.slice().sort((a, b) => score(b) - score(a)).slice(0, 3).sort((a, b) => a.v - b.v);
      out.push(t('## Versets clés'), ...best.map(v => t('- v. ') + t('{a} : {b}', { a: v.v, b: v.t })), '');
    }
  }
  const paras = paragraphs(doc.content);
  if (paras.length > 1) out.push(t('## Structure du texte'), ...paras.slice(0, 8).map((p, i) => t('- Partie ') + t('{a} : {b}', { a: i + 1, b: p.split(/[.!?;]/)[0].slice(0, 110) })), '');
  out.push(t('## À retenir'), t('- Relisez les idées principales, puis testez-vous avec le quiz et les flashcards.'));
  return out.join('\n');
}

const aiPrompt = doc => docContext(doc) + '\n\n' + t(`Rédige une fiche de synthèse claire et pédagogique de ce texte, en français.
Format imposé (texte simple, pas de JSON) :
# Fiche de synthèse — (titre)
## En une phrase
## Contexte
## Idées principales  (puces « - »)
## Mots-clés et définitions  (puces « - **mot** : définition »)
{p0}
## À retenir  (3 puces maximum)
Utilise **gras** pour les notions essentielles. Reste fidèle au texte.`, { p0: doc.kind === 'bible' ? t('## Versets clés  (puces avec numéro de verset)\n## Enseignement et application personnelle') : t('## Exemples ou arguments importants') });

export default sheetModule({ id: 'fiche', label: t('Fiche'), iconName: 'doc', desc: t('Une synthèse structurée du texte, modifiable et imprimable.'), auto, aiPrompt });
