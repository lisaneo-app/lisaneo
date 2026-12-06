// Page « Poser une question » (v1.2) : #/question (nouvelle question), #/question/d/<texte> (avec un texte ouvert
// comme contexte), #/question/c/<conversation> (reprendre une conversation).
import { h, icon, toast, confirmBox, fmtDate, uid } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { get, put } from '../core/store.js';
import { aiReady, aiConfig } from '../core/ai.js';
import { getLevel, LEVELS } from '../core/profile.js';
import { textOf } from '../core/mysteries.js';
import { todayTreasure } from '../core/treasures.js';
import { listConvs, getConv, newConv, deleteConv, askChat, MAX_CONVS } from '../core/chat.js';
import { tileIc } from './today.js';

const refHref = r => '#/bible/' + r.book + '/' + r.chapter; // v1.5 : ouvre la lecture de la Bible

function suggestions(doc) {
  if (doc) return doc.kind === 'bible'
    ? [t('Explique ce passage simplement'), t('Quel est le contexte historique ?'), t('Que nous apprend ce passage sur Jésus ?'), t('Quels mots clés faut-il retenir ?')]
    : [t('Résume les idées principales de ce texte'), t('Quels passages de la Bible éclairent ce texte ?'), t('Quels mots clés faut-il retenir ?')];
  const m = textOf(todayTreasure());
  return [t('Explique-moi le trésor du jour : {t}', { t: m.t }), t('Que signifie « grâce » dans la Bible ?'), t('Par où commencer pour lire la Bible ?'), t('Qui a écrit les évangiles ?')];
}

function bubbleA(m) {
  return h('div', { class: 'chat-a' },
    h('div', { class: 'chat-lbl' }, icon('spark', 14), t('Réponse de l’IA (à vérifier)')),
    m.t.split(/\n+/).filter(Boolean).map(p => h('p', {}, p)),
    m.refs && m.refs.length ? h('div', { class: 'chat-refs' }, m.refs.map(r => h('a', { class: 'chip', href: refHref(r), title: t('Lire le passage') }, icon('book', 14), r.label))) : null);
}

// Garder une réponse : elle devient un texte de la bibliothèque (étudiable avec tous les outils).
async function keep(q, a, thenFiche) {
  const content = t('Question : ') + q + '\n\n' + a.t + (a.refs && a.refs.length ? '\n\n' + t('Références : ') + a.refs.map(r => r.label).join(' ; ') : '');
  const title = q.length > 70 ? q.slice(0, 67) + '…' : q;
  const d = await put('docs', { id: uid(), createdAt: Date.now(), tags: [t('question')], kind: 'text', title, content });
  if (thenFiche) { location.hash = '#/doc/' + d.id + '/fiche'; return; }
  toast(t('Réponse ajoutée à ta bibliothèque'), 'success', 5000, { label: t('Ouvrir'), onClick: () => { location.hash = '#/doc/' + d.id; } });
}

function actions(q, a) {
  return h('div', { class: 'chat-acts' },
    h('button', { class: 'btn small', type: 'button', title: t('Ajouter la question et la réponse à ma bibliothèque'), onclick: () => keep(q, a, false) }, icon('plus', 16), t('Garder la réponse')),
    h('button', { class: 'btn small ghost', type: 'button', title: t('Ajouter à ma bibliothèque et ouvrir la fiche'), onclick: () => keep(q, a, true) }, icon('doc', 16), t('Faire une fiche')));
}

export async function chatView(el, args) {
  let conv = null, doc = null;
  if (args[0] === 'c' && args[1]) conv = await getConv(args[1]);
  if (args[0] === 'd' && args[1]) doc = await get('docs', args[1]);
  if (conv && conv.docId) doc = await get('docs', conv.docId);
  if (!conv) conv = newConv(doc);
  const ai = await aiReady();
  const lvId = await getLevel();
  const lv = LEVELS.find(l => l.id === lvId);

  el.append(h('a', { class: 'btn ghost small no-print', href: doc ? '#/doc/' + doc.id : '#/bible' }, icon('back', 18), doc ? doc.title : t('Bible')),
    h('div', { class: 'chat-head' }, tileIc('chat', 'bib', true, 'violet'),
      h('div', {}, h('h1', { style: { margin: 0 } }, t('Poser une question')),
        h('p', { class: 'muted small', style: { margin: '2px 0 0' } }, t('Une question sur la Bible ou sur le texte que tu étudies : l’IA répond en citant ses références.')))));

  if (!ai) {
    el.append(h('section', { class: 'card chat-nokey', 'data-rub': 'bib' },
      h('h2', {}, t('Il faut d’abord une clé IA')),
      h('p', {}, t('Le chat utilise l’IA de ton choix, avec ta propre clé. La plus simple est gratuite :')),
      h('ol', {}, h('li', {}, t('Va sur aistudio.google.com et connecte-toi avec un compte Google.')),
        h('li', {}, t('Clique sur « Get API key », puis « Create API key », et copie la clé.')),
        h('li', {}, t('Dans Lisaneo : Moi → Réglages → Intelligence artificielle, choisis Google Gemini et colle la clé.'))),
      h('a', { class: 'btn primary', href: '#/reglages' }, icon('gear', 18), t('Ouvrir les réglages')),
      h('p', { class: 'muted small' }, t('Tout le reste de Lisaneo fonctionne sans IA.'))));
  }

  el.append(h('div', { class: 'row chat-ctx' },
    doc ? [h('span', { class: 'muted small' }, t('Texte ouvert :')), h('a', { class: 'chip', href: '#/doc/' + doc.id }, icon('book', 14), doc.title + (doc.version ? ' · ' + doc.version : ''))] : null,
    h('a', { class: 'chip warm', href: '#/reglages', title: t('Changer mon niveau biblique') }, t('Niveau : {n}', { n: lv.name() }))));

  const thread = h('div', { class: 'chat-thread', 'aria-live': 'polite' });
  const draw = () => {
    thread.replaceChildren();
    conv.msgs.forEach((m, i) => {
      if (m.r === 'u') thread.append(h('div', { class: 'chat-q' }, m.t));
      else { thread.append(bubbleA(m)); const q = conv.msgs[i - 1]; thread.append(actions(q ? q.t : '', m)); }
    });
  };
  draw();

  const ta = h('textarea', { rows: 2, maxlength: 1000, placeholder: t('Pose ta question sur la Bible…'), 'aria-label': t('Ta question'), disabled: ai ? null : true });
  const send = h('button', { class: 'btn primary', type: 'submit', disabled: ai ? null : true }, icon('next', 18), t('Envoyer'));
  const sugg = h('div', { class: 'chat-sugg' }, suggestions(doc).map(s => h('button', { class: 'chip', type: 'button', disabled: ai ? null : true, onclick: () => go(s) }, s)));
  let busy = false;
  async function go(q) {
    q = String(q || '').trim();
    if (!q || busy) return;
    busy = true; send.disabled = true; ta.disabled = true; sugg.hidden = true;
    thread.append(h('div', { class: 'chat-q' }, q));
    const wait = h('div', { class: 'chat-a chat-wait' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')), t('L’IA réfléchit…'));
    thread.append(wait); wait.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    try {
      await askChat(conv, doc, q);
      ta.value = '';
      if (!location.hash.includes(conv.id)) history.replaceState(null, '', '#/question/c/' + encodeURIComponent(conv.id));
      draw();
      const last = thread.querySelectorAll('.chat-a'); if (last.length) last[last.length - 1].scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (e) {
      wait.remove(); thread.lastChild && thread.lastChild.remove();
      ta.value = q; toast(e.message, 'error', 7000);
      if (!conv.msgs.length) sugg.hidden = false;
    } finally { busy = false; send.disabled = false; ta.disabled = false; }
  }
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); go(ta.value); } });
  const form = h('form', { class: 'chat-form', onsubmit: e => { e.preventDefault(); go(ta.value); } }, ta, send);
  if (conv.msgs.length) sugg.hidden = true;
  const cfg = ai ? await aiConfig() : null;
  el.append(sugg, thread, form,
    h('p', { class: 'muted small chat-note' }, t('Les réponses s’appuient sur les Bibles protestantes. Vérifie toujours dans le texte.'),
      cfg ? ' ' + t('IA utilisée : {p}.', { p: cfg.p.name }) : ''));

  // Mes questions : les conversations précédentes.
  const convs = (await listConvs()).filter(c => c.id !== conv.id);
  if (convs.length) {
    const list = h('div', { class: 'card list-card' });
    for (const c of convs) {
      const row = h('div', { class: 'list-row' },
        h('a', { class: 'lr-text', href: '#/question/c/' + encodeURIComponent(c.id) }, h('b', {}, c.title || t('Conversation')),
          h('span', { class: 'muted small' }, [fmtDate(c.at), c.docTitle].filter(Boolean).join(' · '))),
        h('button', { class: 'btn icon ghost small', type: 'button', title: t('Effacer cette conversation'), 'aria-label': t('Effacer cette conversation'),
          onclick: async () => { if (await confirmBox(t('Effacer cette conversation ?'), t('Effacer'), true)) { await deleteConv(c.id); row.remove(); } } }, icon('trash', 18)));
      list.append(row);
    }
    el.append(h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Mes questions')),
      conv.msgs.length ? h('a', { class: 'small strong', href: '#/question' + (doc ? '/d/' + doc.id : '') }, t('Nouvelle question')) : null),
      list, h('p', { class: 'muted small' }, t('Les {n} dernières conversations sont gardées et synchronisées avec tes autres appareils.', { n: MAX_CONVS })));
  } else if (conv.msgs.length) {
    el.append(h('a', { class: 'btn ghost', href: '#/question' + (doc ? '/d/' + doc.id : '') }, icon('plus', 18), t('Nouvelle question')));
  }
}
