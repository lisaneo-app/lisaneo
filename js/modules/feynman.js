import { h, icon, toast } from '../core/ui.js';
import { t, locale } from '../core/i18n.js';
import { logActivity } from '../core/store.js';
import { keywords, words, extractJSON, wordCount } from '../core/text.js';
import { loadOutput, saveOutput, aiButton, runAI, docContext } from './common.js';

// Méthode Feynman : expliquer avec ses propres mots, repérer ses lacunes, simplifier, recommencer.
function autoCheck(doc, expl) {
  const kws = keywords(doc.content, 10);
  const mine = new Set(words(expl));
  const covered = kws.filter(k => mine.has(k) || [...mine].some(w => w.length > 4 && (w.startsWith(k.slice(0, 5)) || k.startsWith(w.slice(0, 5)))));
  const missing = kws.filter(k => !covered.includes(k));
  const n = wordCount(expl);
  const longWords = words(expl).filter(w => w.length >= 13).length;
  const score = Math.round(Math.min(10, 2 + (covered.length / Math.max(1, kws.length)) * 6 + Math.min(2, n / 30)));
  const tips = [];
  if (n < 40) tips.push(t('Développez davantage : une bonne explication fait souvent au moins 5 à 6 phrases.'));
  if (missing.length) tips.push(t('Notions absentes de votre explication : ') + missing.join(', ') + '.');
  if (longWords > 3) tips.push(t('Plusieurs mots longs ou techniques : essayez de les remplacer par des mots simples.'));
  if (!tips.length) tips.push(t('Très bonne couverture du texte. Essayez maintenant de l’expliquer encore plus simplement, avec une image ou un exemple.'));
  return { score, forces: covered.length ? [t('Notions bien présentes : ') + covered.join(', ') + '.'] : [], lacunes: tips, questions: missing.slice(0, 3).map(m => t('Que dit le texte au sujet de « {m} » ?', { m })) };
}

const aiPrompt = (doc, expl) => docContext(doc) + '\n\n' + t(`Un étudiant applique la méthode Feynman : il explique ce texte avec ses propres mots, comme à un enfant de 12 ans.
Voici son explication :
<explication>
{p0}
</explication>

Évalue-la avec bienveillance et précision : exactitude par rapport au texte, clarté, simplicité, notions oubliées, erreurs.
Réponds uniquement avec ce JSON :
{"score": nombre de 0 à 10, "forces": ["..."], "lacunes": ["erreurs ou oublis précis"], "questions": ["2 ou 3 questions pour approfondir"], "version_simple": "une explication modèle très simple en 4 à 6 phrases"}`, { p0: expl });

export default {
  id: 'feynman', label: t('Feynman'), icon: 'bulb',
  desc: t('Expliquez le texte avec vos mots, comme à un enfant de 12 ans. Vos lacunes apparaissent : vous savez quoi revoir.'),
  async render(el, { doc, ai }) {
    const hist = (await loadOutput(doc.id, 'feynman')) || { attempts: [] };
    const ta = h('textarea', { rows: 8, placeholder: t('Sans regarder le texte, expliquez-le simplement : de quoi parle-t-il ? Quelles sont les idées importantes ? Pourquoi est-ce important ?') });
    const result = h('div');
    const show = (fb, source) => {
      result.replaceChildren(h('div', { class: 'card' + (source === 'ai' ? ' ai-note' : '') },
        h('div', { class: 'row between' }, h('h3', { style: { margin: 0 } }, t('Votre retour')), h('span', { class: 'chip ' + (fb.score >= 7 ? 'accent' : 'warm') }, (fb.score ?? '?') + ' / 10')),
        fb.forces && fb.forces.length ? [h('h3', {}, t('Points forts')), h('ul', {}, fb.forces.map(x => h('li', {}, x)))] : null,
        fb.lacunes && fb.lacunes.length ? [h('h3', {}, t('À améliorer')), h('ul', {}, fb.lacunes.map(x => h('li', {}, x)))] : null,
        fb.questions && fb.questions.length ? [h('h3', {}, t('Pour aller plus loin')), h('ul', {}, fb.questions.map(x => h('li', {}, x)))] : null,
        fb.version_simple ? [h('h3', {}, t('Exemple d’explication simple')), h('p', { class: 'reading' }, fb.version_simple)] : null,
        h('p', { class: 'muted small' }, t('Étape suivante : relisez le texte sur les points à améliorer, puis réécrivez votre explication.'))));
    };
    const record = async (fb, source) => {
      hist.attempts.unshift({ at: Date.now(), text: ta.value, score: fb.score, source });
      hist.attempts = hist.attempts.slice(0, 20);
      await saveOutput(doc.id, 'feynman', hist);
      await logActivity('feynman', { docId: doc.id, score: Number(fb.score) || 0, total: 10 });
      drawHist();
    };
    const histBox = h('div');
    const drawHist = () => histBox.replaceChildren(hist.attempts.length ? h('div', { class: 'card soft' }, h('h3', {}, t('Mes essais')),
      ...hist.attempts.slice(0, 6).map(a => h('div', { class: 'row between small', style: { padding: '4px 0' } },
        h('span', {}, new Date(a.at).toLocaleString(locale())), h('span', { class: 'chip' }, (a.score ?? '?') + ' / 10'))) ) : '');
    const check = () => {
      if (wordCount(ta.value) < 10) { toast(t('Écrivez au moins quelques phrases.'), 'error'); return false; }
      return true;
    };
    el.append(h('div', { class: 'card' },
      h('ol', { class: 'small muted', style: { paddingLeft: '1.2em', marginTop: 0 } },
        h('li', {}, t('Lisez le texte (onglet Lire), puis fermez-le.')),
        h('li', {}, t('Expliquez-le ci-dessous avec des mots simples.')),
        h('li', {}, t('Analysez : vos oublis apparaissent.')),
        h('li', {}, t('Relisez, simplifiez, recommencez.'))),
      ta,
      h('div', { class: 'row', style: { marginTop: '12px' } },
        h('button', { class: 'btn primary', onclick: async () => { if (!check()) return; const fb = autoCheck(doc, ta.value); show(fb, 'auto'); await record(fb, 'auto'); } }, t('Analyser (sans IA)')),
        aiButton(ai, t('Analyse par l’IA'), async () => {
          if (!check()) return;
          const txt = await runAI(result, aiPrompt(doc, ta.value), t('L’IA lit votre explication…'));
          if (!txt) return;
          try {
            const fb = extractJSON(txt);
            fb.score = Math.max(0, Math.min(10, Number(fb.score) || 0));
            ['forces', 'lacunes', 'questions'].forEach(k => { fb[k] = Array.isArray(fb[k]) ? fb[k].map(String) : []; });
            if (fb.version_simple) fb.version_simple = String(fb.version_simple);
            show(fb, 'ai'); await record(fb, 'ai');
          } catch (e) { toast(t('Réponse de l’IA illisible (') + e.message + t('). Réessayez.'), 'error'); }
        }))),
      result, histBox);
    drawHist();
  }
};
