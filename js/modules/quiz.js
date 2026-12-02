import { h, icon, toast, shuffle } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { put, all, logActivity } from '../core/store.js';
import { keySentences, keywords, cloze, sentences, extractJSON } from '../core/text.js';
import { newCard } from '../core/srs.js';
import { loadOutput, saveOutput, aiButton, runAI, docContext } from './common.js';

// Questions sans IA : phrases importantes transformées en textes à trous, avec 3 leurres tirés des mots-clés.
export function autoQuiz(doc, n = 10) {
  const kws = keywords(doc.content, 40);
  const pool = keySentences(doc.content, n * 2);
  const ss = pool.length >= 3 ? pool : sentences(doc.content);
  const qs = [];
  const used = new Set();
  for (const s of ss) {
    const c = cloze(s, kws.filter(k => !used.has(k)));
    if (!c) continue;
    const ans = c.answer.toLowerCase();
    if (used.has(ans)) continue;
    used.add(ans);
    const distract = shuffle(kws.filter(k => k !== ans && !s.toLowerCase().includes(k))).slice(0, 3);
    if (distract.length < 2) continue;
    const options = shuffle([c.answer, ...distract]);
    qs.push({ q: t('Complétez : ') + c.question, options, answer: options.indexOf(c.answer), explain: s });
    if (qs.length >= n) break;
  }
  return qs;
}

function aiPrompt(doc, n) {
  return docContext(doc) + '\n\n' + t(`Crée un quiz de {p0} questions à choix multiples (QCM) sur ce texte, en français, de difficulté progressive :
compréhension, détails importants, sens et application. Chaque question a 4 propositions plausibles et une seule bonne réponse.
Réponds uniquement avec ce JSON :
{"questions":[{"q":"question","options":["A","B","C","D"],"answer":0,"explain":"brève explication avec référence au texte"}]}
(« answer » est l'indice 0 à 3 de la bonne réponse.)`, { p0: n });
}

function valid(qs) {
  return (qs || []).filter(q => q && typeof q.q === 'string' && Array.isArray(q.options) && q.options.length >= 2
    && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length).map(q => ({ ...q, options: q.options.map(String) }));
}

const SECONDS_PER_Q = 30;
const mixOptions = q => { const o = shuffle(q.options.map((s, k) => ({ t: s, k }))); return { ...q, options: o.map(x => x.t), answer: o.findIndex(x => x.k === q.answer) }; };

export default {
  id: 'quiz', label: t('Quiz'), icon: 'quiz',
  desc: t('Testez-vous : QCM générés à partir du texte, en entraînement ou en examen chronométré. Les erreurs peuvent devenir un quiz de rattrapage ou des flashcards.'),
  async render(el, { doc, ai }) {
    let data = await loadOutput(doc.id, 'quiz');
    const stage = h('div');
    const mode = h('select', { 'aria-label': t('Mode') },
      h('option', { value: 'train' }, t('Entraînement (correction immédiate)')),
      h('option', { value: 'exam' }, t('Examen chronométré (') + SECONDS_PER_Q + t(' s par question)')));
    const wrongOf = () => (data && Array.isArray(data.wrong) ? data.questions.filter(q => data.wrong.includes(q.q)) : []);
    const saveWrong = async list => { if (!data) return; data = { ...data, wrong: list.map(q => q.q) }; await saveOutput(doc.id, 'quiz', data); };
    const start = (qs, opts = {}) => {
      stage.replaceChildren();
      if (!data || !data.questions || !data.questions.length) {
        stage.append(h('div', { class: 'card empty' }, icon('quiz', 40), h('p', {}, t('Aucun quiz pour le moment. Générez-en un ci-dessus.'))));
        return;
      }
      const retry = !!qs;
      const exam = !retry && mode.value === 'exam';
      if (!retry && !opts.keepOrder) data.questions = shuffle(data.questions);
      const list = retry ? qs.map(mixOptions) : data.questions;
      const pending = wrongOf();
      if (!retry && !exam && pending.length) stage.append(h('div', { class: 'row', style: { marginBottom: '10px' } },
        h('button', { class: 'btn small', onclick: () => start(shuffle(pending)) }, icon('sync', 16), t('Rattrapage de mes ') + pending.length + t(' erreur(s)'))));
      play(stage, doc, list, { exam, retry, onRestart: () => start(null), onRetry: wrong => start(wrong), onWrong: saveWrong });
    };
    mode.addEventListener('change', () => start(null, { keepOrder: true }));
    const count = h('select', { 'aria-label': t('Nombre de questions') }, [5, 10, 15, 20].map(n => h('option', { value: n }, n + t(' questions'))));
    count.value = '10';
    el.append(h('div', { class: 'row no-print', style: { marginBottom: '10px' } }, mode),
      h('div', { class: 'row no-print', style: { marginBottom: '14px' } },
      count,
      h('button', { class: 'btn primary', onclick: async () => {
        const qs = autoQuiz(doc, +count.value);
        if (qs.length < 2) return toast(t('Texte trop court pour un quiz automatique. Essayez l’IA ou un texte plus long.'), 'error', 5000);
        data = { questions: qs, source: 'auto', at: Date.now() }; await saveOutput(doc.id, 'quiz', data); start(null, { keepOrder: true });
        if (qs.length < +count.value) toast(qs.length + t(' questions ont pu être créées sans IA.'));
      } }, t('Nouveau quiz (sans IA)')),
      aiButton(ai, t('Quiz avec l’IA'), async () => {
        const txt = await runAI(stage, aiPrompt(doc, +count.value));
        if (!txt) return;
        try {
          const qs = valid(extractJSON(txt).questions);
          if (!qs.length) throw new Error(t('aucune question valide'));
          data = { questions: qs, source: 'ai', at: Date.now() }; await saveOutput(doc.id, 'quiz', data); start(null, { keepOrder: true });
        } catch (e) { toast(t('Réponse de l’IA illisible (') + e.message + t('). Réessayez.'), 'error', 6000); }
      })), stage);
    start(null, { keepOrder: true });
  }
};

const fmtTime = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

function play(stage, doc, qs, { exam, retry, onRestart, onRetry, onWrong }) {
  let i = 0, score = 0, timer = null, finished = false;
  const answers = [];
  const wrong = [];
  const limit = qs.length * SECONDS_PER_Q, t0 = Date.now();
  const area = h('div');
  stage.append(area);
  const clock = h('span', { class: 'chip warm timer', role: 'timer', 'aria-label': t('Temps restant') }, '⏱ ' + fmtTime(limit));
  if (exam) {
    timer = setInterval(() => {
      if (!area.isConnected) return clearInterval(timer);
      const left = Math.max(0, limit - Math.floor((Date.now() - t0) / 1000));
      clock.textContent = '⏱ ' + fmtTime(left);
      clock.classList.toggle('urgent', left <= 15);
      if (left <= 0) { toast(t('Temps écoulé !'), 'error'); finish(); }
    }, 500);
  }
  const step = () => {
    area.replaceChildren();
    if (i >= qs.length) return finish();
    const q = qs[i];
    const next = h('button', { class: 'btn primary', style: { display: 'none' }, onclick: () => { i++; step(); } }, i + 1 < qs.length ? t('Question suivante') : t('Voir le résultat'));
    const expl = h('p', { class: 'muted small', style: { display: 'none' } }, q.explain ? t('Explication : ') + q.explain : '');
    const scoreChip = h('span', { class: 'chip accent', 'aria-live': 'polite' }, t('Score : ') + score);
    const opts = q.options.map((o, k) => h('button', { class: 'option', onclick: () => {
      opts.forEach(b => b.disabled = true);
      answers[i] = k;
      if (k === q.answer) score++; else wrong.push(q);
      if (exam) { opts[k].classList.add('picked'); setTimeout(() => { i++; step(); }, 250); return; }
      opts[q.answer].classList.add('good');
      if (k === q.answer) { scoreChip.textContent = t('Score : ') + score; scoreChip.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 300 }); }
      else opts[k].classList.add('bad');
      expl.style.display = q.explain ? '' : 'none'; next.style.display = '';
      next.focus();
    } }, o));
    area.append(h('div', { class: 'card' },
      h('div', { class: 'row between' }, h('span', { class: 'chip' }, (retry ? t('Rattrapage · ') : exam ? t('Examen · ') : '') + `Question ${i + 1} / ${qs.length}`), exam ? clock : scoreChip),
      h('div', { class: 'progress', style: { margin: '12px 0' } }, h('i', { style: { width: (i / qs.length * 100) + '%' } })),
      h('h3', { style: { fontFamily: 'var(--font-read)', fontWeight: 500, fontSize: '1.1rem' } }, q.q),
      opts, expl, next));
  };
  const finish = async () => {
    if (finished) return;
    finished = true;
    clearInterval(timer);
    for (let k = 0; k < qs.length; k++) if (answers[k] === undefined) wrong.push(qs[k]); // sans réponse = erreur
    area.replaceChildren();
    const pct = Math.round(score / qs.length * 100);
    const used = Math.min(limit, Math.round((Date.now() - t0) / 1000));
    await logActivity('quiz', { docId: doc.id, score, total: qs.length, mode: exam ? 'exam' : retry ? 'retry' : 'train' });
    if (onWrong && !retry) await onWrong(wrong);
    const msg = pct === 100 ? t('Parfait, bravo !') : pct >= 70 ? t('Très bien !') : pct >= 40 ? t('Bon début, continuez !') : t('Relisez la fiche puis réessayez.');
    area.append(h('div', { class: 'card', style: { textAlign: 'center' } },
      retry ? h('span', { class: 'chip' }, t('Quiz de rattrapage')) : exam ? h('span', { class: 'chip warm' }, t('Examen · ') + fmtTime(used) + t(' utilisées sur ') + fmtTime(limit)) : null,
      h('div', { class: 'stat' }, h('b', {}, score + ' / ' + qs.length), h('span', { class: 'muted' }, pct + t(' % de bonnes réponses'))),
      h('p', { style: { marginTop: '10px' } }, msg),
      h('div', { class: 'row', style: { justifyContent: 'center' } },
        wrong.length ? h('button', { class: 'btn primary', onclick: () => onRetry(shuffle(wrong)) }, icon('sync', 18), t('Quiz de rattrapage (') + wrong.length + ')') : null,
        h('button', { class: wrong.length ? 'btn' : 'btn primary', onclick: onRestart }, t('Recommencer')),
        wrong.length ? h('button', { class: 'btn', onclick: async e => {
          const btn = e.currentTarget; btn.disabled = true;
          const have = new Set((await all('cards')).filter(c => c.docId === doc.id).map(c => c.front));
          let n = 0;
          for (const q of wrong) if (!have.has(q.q)) { await put('cards', newCard(doc.id, q.q, q.options[q.answer] + (q.explain ? '\n\n' + q.explain : ''))); n++; }
          toast(n ? n + t(' flashcard(s) ajoutée(s)') : t('Ces cartes existent déjà'), 'success');
        } }, icon('cards', 18), t('Transformer mes erreurs en flashcards')) : null)));
    if (exam) area.append(h('div', { class: 'card' }, h('h3', {}, t('Correction')),
      qs.map((q, k) => {
        const a = answers[k], ok = a === q.answer;
        return h('div', { class: 'correction ' + (ok ? 'ok' : 'ko') },
          h('p', { style: { margin: '0 0 4px', fontWeight: 600 } }, (k + 1) + '. ' + q.q),
          !ok ? h('p', { class: 'small', style: { margin: 0 } }, h('span', { class: 'chip warm' }, a === undefined ? t('Sans réponse') : t('Votre réponse : ') + q.options[a])) : null,
          h('p', { class: 'small', style: { margin: '4px 0 0' } }, h('span', { class: 'chip accent' }, (ok ? '✓ ' : t('Bonne réponse : ')) + q.options[q.answer])),
          q.explain ? h('p', { class: 'muted small', style: { margin: '4px 0 0' } }, q.explain) : null);
      })));
  };
  step();
}
