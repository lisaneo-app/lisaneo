// Observer (5 W + H) (v1.1) : observer un texte comme un enquêteur, avant de l'interpréter.
// Qui ? Quoi ? Quand ? Où ? Pourquoi ? Comment ? Grille à remplir soi-même (indices repérés sans IA),
// puis, si une clé est configurée, suggestions de l'IA tirées uniquement du texte.
import { h, icon, toast, confirmBox } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { all, logActivity } from '../core/store.js';
import { keywords, sentences, isStop, extractJSON, wordCount } from '../core/text.js';
import { loadOutput, saveOutput, aiButton, runAI, docContext } from './common.js';

export const QUESTIONS = [
  { id: 'qui', q: () => t('Qui ?'), help: () => t('L’auteur, les destinataires, les personnages : qui parle, à qui, de qui ?') },
  { id: 'quoi', q: () => t('Quoi ?'), help: () => t('Les événements, les actions, les mots répétés, les idées principales.') },
  { id: 'quand', q: () => t('Quand ?'), help: () => t('Le moment historique, les indications de temps, l’ordre des faits.') },
  { id: 'ou', q: () => t('Où ?'), help: () => t('Les lieux, d’où viennent et où vont les personnages, le contexte géographique.') },
  { id: 'pourquoi', q: () => t('Pourquoi ?'), help: () => t('Le but de l’auteur, les raisons pour lesquelles les personnages agissent.') },
  { id: 'comment', q: () => t('Comment ?'), help: () => t('Comment les choses se déroulent, la logique du raisonnement, les liens entre les idées.') }
];

// ---- Indices repérés dans le texte, sans IA ----
const W = (alts, f = 'giu') => new RegExp('(?<![\\p{L}])(?:' + alts + ')(?![\\p{L}])', f);
const TIME = W('aujourd[’\']hui|demain|hier|lendemain|veille|aube|jour|jours|nuit|nuits|matin|soir|midi|heure|heures|semaine|mois|an|ans|année|années|temps|sabbat|pâque|fête|alors|ensuite|après|avant|puis|quand|lorsque|depuis|jusqu[’\']à|bientôt|aussitôt|today|tomorrow|yesterday|day|days|night|morning|evening|hour|week|month|year|years|time|sabbath|passover|feast|then|after|before|when|until|since|soon|immediately|straightway');
const PLACE = /(?<![\p{L}])(?:à|au|aux|en|vers|dans|de|du|depuis|sur|jusqu[’']à|in|to|from|at|into|toward|towards|unto|out of)\s+([A-ZÀ-ÖØ-Þ][\p{L}’'-]+)/gu;
const WHY = W('car|parce que|parce qu|afin que|afin qu|afin de|pour que|pour qu|c[’\']est pourquoi|donc|à cause de|puisque|because|for this cause|for this reason|so that|that ye might|therefore|wherefore|lest|since', 'iu');
const HOW = ['mais', 'cependant', 'pourtant', 'alors', 'ensuite', 'puis', 'ainsi', 'comme', 'si', 'lorsque', 'but', 'however', 'yet', 'then', 'thus', 'so', 'as', 'if'];
const clean = s => s.replace(/^\s*\d+\s+/, '').replace(/\s+\d+\s+/g, ' ').trim();
const top = (map, n) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n);

export function clues(text) {
  const body = String(text || '');
  // Noms propres : mot à majuscule qui n'ouvre pas une phrase.
  const names = new Map();
  for (const m of body.matchAll(/(?<![.!?:«"“]\s*|^\s*|\n\s*|\d\s)([A-ZÀ-ÖØ-Þ][\p{L}’'-]{1,})/gu)) {
    const w = m[1].replace(/[’']\p{L}*$/u, '');
    if (w.length > 1 && !isStop(w)) names.set(w, (names.get(w) || 0) + 1);
  }
  const time = new Map();
  for (const m of body.matchAll(TIME)) { const w = m[0].toLowerCase(); time.set(w, (time.get(w) || 0) + 1); }
  const places = new Map();
  for (const m of body.matchAll(PLACE)) { const w = m[1].replace(/[’']\p{L}*$/u, ''); if (!isStop(w)) places.set(w, (places.get(w) || 0) + 1); }
  const why = sentences(body).filter(s => WHY.test(s)).slice(0, 3).map(s => { const c = clean(s); return c.length > 170 ? c.slice(0, 167) + '…' : c; });
  const how = new Map();
  for (const w of HOW) { const n = (body.match(W(w)) || []).length; if (n) how.set(w, n); }
  return { qui: top(names, 12), quoi: keywords(body, 14).filter(k => ![...names.keys()].some(n => n.toLowerCase() === k)).slice(0, 8).map(k => [k, 0]), quand: top(time, 8), ou: top(places, 8), pourquoi: why, comment: top(how, 6) };
}

function hintsFor(id, c) {
  const chips = list => list.map(([w, n]) => h('span', { class: 'chip' }, w + (n > 1 ? ' ×' + n : '')));
  const box = (label, content) => h('div', { class: 'obs-hints' }, h('span', { class: 'muted' }, label + ' '), content);
  if (id === 'pourquoi') return c.pourquoi.length ? box(t('Phrases qui donnent une raison ou un but :'), h('ul', { style: { margin: '4px 0 0', paddingLeft: '1.2em' } }, c.pourquoi.map(s => h('li', {}, s)))) : null;
  const list = c[id];
  if (!list || !list.length) return null;
  const label = { qui: t('Noms repérés :'), quoi: t('Mots qui reviennent :'), quand: t('Indications de temps :'), ou: t('Lieux possibles :'), comment: t('Mots de liaison (le fil du texte) :') }[id];
  return box(label, chips(list));
}

// ---- IA : pré-remplissage tiré uniquement du texte ----
const aiPrompt = doc => docContext(doc) + '\n\n' + t(`Observe ce texte comme un enquêteur, avant toute interprétation, avec la méthode 5 W + H.
Pour chaque question, relève uniquement ce que le texte dit lui-même, en phrases courtes. Pour un passage biblique, indique le verset entre parenthèses, par exemple (v. 3).
N’invente rien : si le texte ne répond pas à une question, écris exactement « Le texte ne le précise pas. »
Ajoute à part, dans « contexte », 1 à 3 éléments d’arrière-plan historique ou géographique bien établis qui aident à comprendre le texte (sinon une liste vide).
Termine par 2 ou 3 questions que cette observation soulève, pour préparer l’interprétation.
Réponds uniquement avec ce JSON :
{"qui": ["..."], "quoi": ["..."], "quand": ["..."], "ou": ["..."], "pourquoi": ["..."], "comment": ["..."], "contexte": ["..."], "questions": ["..."]}`);

const asList = v => (Array.isArray(v) ? v : v ? [v] : []).map(x => String(x).trim()).filter(Boolean).slice(0, 8);

export default {
  id: 'observer', label: t('Observer'), icon: 'eye',
  desc: t('Observe le texte comme un enquêteur avant de l’interpréter : qui, quoi, quand, où, pourquoi, comment ? À la manière des Béréens, qui examinaient chaque jour les Écritures (Actes 17:11).'),
  async render(el, { doc, ai }) {
    const saved = (await loadOutput(doc.id, 'observer')) || {};
    const data = { fields: { ...(saved.fields || {}) }, ai: saved.ai || null };
    const c = clues(doc.content);
    let timer, logged = (await all('activity')).some(a => a.type === 'observer' && a.docId === doc.id);
    const filled = () => QUESTIONS.filter(q => wordCount(data.fields[q.id] || '') >= 2).length;
    const status = h('span', { class: 'muted small' });
    const drawStatus = () => { status.textContent = t('{n} questions sur 6 remplies', { n: filled() }); };
    const save = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        await saveOutput(doc.id, 'observer', { fields: data.fields, ai: data.ai, at: Date.now() });
        // Points : une fois par texte, dès que la moitié de la grille est remplie.
        if (!logged && filled() >= 3) { logged = true; await logActivity('observer', { docId: doc.id }); toast(t('Belle observation : +{p} points !', { p: 15 }), 'success'); }
      }, 600);
    };
    const areas = {}, aiBoxes = {};
    const cells = QUESTIONS.map((q, i) => {
      const ta = h('textarea', { rows: 4, 'aria-label': q.q(), placeholder: t('Ce que je vois dans le texte…') });
      ta.value = data.fields[q.id] || '';
      ta.addEventListener('input', () => { data.fields[q.id] = ta.value; drawStatus(); save(); });
      areas[q.id] = ta;
      aiBoxes[q.id] = h('div');
      return h('div', { class: 'card obs-cell', 'data-q': q.id },
        h('div', { class: 'obs-h' }, h('span', { class: 'obs-letter' }, String(i + 1)), h('h3', {}, q.q())),
        h('p', { class: 'muted small obs-help' }, q.help()),
        ta, hintsFor(q.id, c), aiBoxes[q.id]);
    });
    const extra = h('div');
    const drawAI = () => {
      const a = data.ai;
      for (const q of QUESTIONS) {
        const items = a ? asList(a[q.id]) : [];
        aiBoxes[q.id].replaceChildren(items.length ? h('div', { class: 'ai-explain obs-ai' },
          h('span', { class: 'lbl' }, '✦ ' + t('Suggestion de l’IA (à vérifier dans le texte)')),
          h('ul', {}, items.map(x => h('li', {}, x))),
          h('button', { class: 'btn ghost small', type: 'button', style: { marginTop: '6px' }, onclick: () => {
            const ta = areas[q.id];
            const add = items.filter(x => !ta.value.includes(x)).map(x => '- ' + x).join('\n');
            if (!add) return;
            ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + add;
            ta.dispatchEvent(new Event('input'));
          } }, icon('plus', 16), t('Ajouter à ma grille'))) : '');
      }
      const ctx = a ? asList(a.contexte) : [], qs = a ? asList(a.questions) : [];
      extra.replaceChildren(ctx.length || qs.length ? h('div', { class: 'card ai-note' },
        ctx.length ? [h('h3', { style: { marginTop: 0 } }, t('Arrière-plan (hors du texte)')), h('ul', {}, ctx.map(x => h('li', {}, x)))] : null,
        qs.length ? [h('h3', {}, t('Questions pour interpréter')), h('ul', {}, qs.map(x => h('li', {}, x)))] : null,
        h('p', { class: 'muted small', style: { marginBottom: 0 } }, t('L’IA peut se tromper : vérifie chaque élément dans le texte.'))) : '');
    };
    const copyGrid = async () => {
      const txt = doc.title + '\n\n' + QUESTIONS.map(q => q.q() + '\n' + ((data.fields[q.id] || '').trim() || '—')).join('\n\n');
      try { await navigator.clipboard.writeText(txt); toast(t('Grille copiée'), 'success'); } catch { toast(t('Copie impossible'), 'error'); }
    };
    drawStatus();
    el.append(
      h('div', { class: 'card soft' },
        h('ol', { class: 'small', style: { margin: 0, paddingLeft: '1.2em' } },
          h('li', {}, t('Lis le texte lentement, crayon en main.')),
          h('li', {}, t('Réponds aux six questions avec ce que le texte dit, sans encore l’interpréter.')),
          h('li', {}, t('Les indices sous chaque case t’aident à repérer noms, lieux, temps et mots de liaison.')),
          h('li', {}, t('Ensuite seulement, demande-toi ce que le texte veut dire et ce qu’il change pour toi.')))),
      h('div', { class: 'row between', style: { margin: '12px 0' } }, status,
        h('div', { class: 'row' },
          aiButton(ai, t('Suggestions de l’IA'), async () => {
            const txt = await runAI(extra, aiPrompt(doc), t('L’IA observe le texte…'));
            if (!txt) return;
            try {
              const j = extractJSON(txt);
              data.ai = { ...Object.fromEntries([...QUESTIONS.map(q => q.id), 'contexte', 'questions'].map(k => [k, asList(j[k])])), at: Date.now() };
              await saveOutput(doc.id, 'observer', { fields: data.fields, ai: data.ai, at: Date.now() });
              drawAI();
            } catch (e) { toast(t('Réponse de l’IA illisible (') + e.message + t('). Réessaie.'), 'error'); }
          }),
          h('button', { class: 'btn ghost small', type: 'button', onclick: copyGrid }, icon('copy', 16), t('Copier ma grille')),
          h('button', { class: 'btn ghost small', type: 'button', onclick: async () => {
            if (!(await confirmBox(t('Effacer ta grille d’observation et les suggestions de l’IA ?'), t('Effacer'), true))) return;
            for (const q of QUESTIONS) { data.fields[q.id] = ''; areas[q.id].value = ''; }
            data.ai = null; drawAI(); drawStatus();
            await saveOutput(doc.id, 'observer', { fields: data.fields, ai: null, at: Date.now() });
          } }, icon('trash', 16), t('Effacer')))),
      h('div', { class: 'obs-grid' }, cells), extra);
    drawAI();
  }
};
