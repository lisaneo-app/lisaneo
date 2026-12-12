// Discuter (v1.6, façon messagerie) : #/question (nouvelle conversation), #/question/b/<livre>/<chap> (à propos d'un
// chapitre de la Bible), #/question/b (dernier chapitre lu), #/question/d/<texte> (à propos d'un texte de la bibliothèque),
// #/question/c/<conversation> (reprendre), #/question/ia (présentation du compagnon IA, avec tact).
import { parentLink, previous } from '../core/nav.js';
import { h, icon, toast, confirmBox, modal, uid } from '../core/ui.js';
import { t, locale } from '../core/i18n.js';
import { get, put, getSetting, setSetting } from '../core/store.js';
import { aiReady, aiConfig } from '../core/ai.js';
import { getLevel, LEVELS } from '../core/profile.js';
import { textOf } from '../core/mysteries.js';
import { todayTreasure } from '../core/treasures.js';
import { BOOKS, fetchChapter, defaultTranslation, TRANSLATIONS } from '../core/bible.js';
import { refText, localSuggestions } from '../core/themes.js';
import { listConvs, getConv, newConv, deleteConv, askChat, askLocal, refOf, liveText, convInfo, convMeta } from '../core/chat.js';
import { chapLabel, ensureDoc, lastPosition } from './bible.js';
import { companionRows, seal } from '../core/privacy.js';

const SHORT = { anthropic: 'Claude', openai: 'OpenAI', gemini: 'Gemini' };
const INVITE = 'local:chat:invite';            // « Pas maintenant » : l'invitation se tait 14 jours
const VERSE = 'local:bible:verse';
const wide = () => matchMedia('(min-width: 900px)').matches;
const hm = ts => { try { return new Date(ts).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
const logo = (cls = '') => h('span', { class: 'cw-av ' + cls, 'aria-hidden': 'true' }, h('img', { src: 'icons/logo.svg', alt: '' }));
const closeOverlay = e => { const o = e.target.closest('.overlay'); if (o) o.remove(); };

// ---------- Contexte : le texte dont on discute ----------
async function loadCtx(ctx) {
  if (!ctx) return null;
  if (ctx.type === 'bible') {
    const tr = ctx.tr || await getSetting('local:bible:tr', defaultTranslation());
    const title = chapLabel(ctx.b, ctx.c);
    try {
      const verses = await fetchChapter(tr, ctx.b, ctx.c);
      return { ...ctx, tr, title, kind: 'bible', verses, content: verses.map(v => v.v + ' ' + v.t).join('\n'), href: '#/bible/' + ctx.b + '/' + ctx.c,
        version: (TRANSLATIONS.find(x => x.id === tr) || TRANSLATIONS[0]).name };
    } catch (e) { return { ...ctx, tr, title, kind: 'bible', verses: null, content: '', href: '#/bible/' + ctx.b + '/' + ctx.c, error: e.message }; }
  }
  if (ctx.type === 'doc') {
    const d = await get('docs', ctx.id);
    if (!d) return null;
    return { ...ctx, title: d.title, kind: d.kind, content: d.content, href: '#/doc/' + d.id, version: d.version };
  }
  return null;
}
// Un texte de la bibliothèque pour un outil : chapitre demandé, sinon le texte en cours.
async function docFor(ref, cx) {
  if (ref) {
    const tr = (cx && cx.type === 'bible' && cx.tr) || await getSetting('local:bible:tr', defaultTranslation());
    const verses = await fetchChapter(tr, ref[0], ref[1]);
    return ensureDoc(tr, ref[0], ref[1], verses);
  }
  if (!cx) return null;
  if (cx.type === 'doc') return { id: cx.id };
  if (!cx.verses) throw new Error(cx.error || t('Le chapitre n’est pas encore chargé.'));
  return ensureDoc(cx.tr, cx.b, cx.c, cx.verses);
}
function openRef(ref) {
  if (ref[2]) put('kv', { id: VERSE, value: { b: ref[0], c: ref[1], v: ref[2] } }, { silent: true });
  location.hash = '#/bible/' + ref[0] + '/' + ref[1];
}

// ---------- Boutons d'action sous une réponse ----------
const DOC_TOOLS = { observer: '/observer', mots: '/mots', surligner: '/lire', fiche: '/fiche', carte: '/carte', quiz: '/quiz', cartes: '/flashcards', comparer: '/comparer' };
const ACT_LOOK = {
  lire: ['book', 'bleu'], mot: ['alpha', 'indigo'], mots: ['alpha', 'indigo'], observer: ['eye', 'ciel'], surligner: ['pen', 'ambre'], fiche: ['doc', 'sarcelle'],
  carte: ['map', 'rose'], quiz: ['quiz', 'corail'], cartes: ['cards', 'prune'], comparer: ['columns', 'sarcelle'], parcours: ['route', 'framboise'],
  plans: ['calendar', 'sarcelle'], recherche: ['search', 'ciel']
};
function actLabel(a, cx) {
  const r = a.ref ? refText(a.ref) : null;
  const ch = a.ref ? refText([a.ref[0], a.ref[1]]) : (cx ? cx.title : null);
  switch (a.k) {
    case 'lire': return t('Lire {r}', { r });
    case 'mot': return t('Le mot « {w} »', { w: a.w });
    case 'mots': return t('Mots hébreu / grec');
    case 'observer': return ch ? t('Observer {r}', { r: ch }) : t('Observer');
    case 'surligner': return r ? t('Surligner {r}', { r }) : t('Surligner');
    case 'fiche': return t('Faire une fiche');
    case 'carte': return t('Carte des idées');
    case 'quiz': return t('Petit défi');
    case 'cartes': return t('Cartes à retenir');
    case 'comparer': return t('Comparer les versions');
    case 'parcours': return t('Un parcours de découverte');
    case 'plans': return t('Plans de lecture');
    case 'recherche': return t('Chercher « {w} » dans mes textes', { w: a.w });
  }
  return a.k;
}
// Une action n'est montrée que si elle peut vraiment aboutir.
function usable(a, cx) {
  if (DOC_TOOLS[a.k] || a.k === 'parcours') {
    if (!a.ref && !cx) return false;
    if (a.k === 'mots' || a.k === 'comparer') return !!a.ref || (cx && cx.kind === 'bible');
    return true;
  }
  return !!ACT_LOOK[a.k];
}
async function runAct(a, cx) {
  try {
    if (a.k === 'lire') return openRef(a.ref);
    if (a.k === 'mot') { location.hash = '#/mot/q/' + encodeURIComponent(a.w); return; }
    if (a.k === 'recherche') { location.hash = '#/recherche/' + encodeURIComponent(a.w); return; }
    if (a.k === 'plans') { location.hash = '#/plans'; return; }
    const d = await docFor(a.ref, cx);
    if (!d) return;
    location.hash = a.k === 'parcours' ? '#/parcours/' + d.id : '#/doc/' + d.id + DOC_TOOLS[a.k];
  } catch (e) { toast(e.message, 'error', 6000); }
}
function actsRow(m, cx, local) {
  const acts = (m.acts || []).filter(a => usable(a, cx));
  if (!acts.length) return null;
  return h('div', { class: 'cw-acts-wrap' },
    h('div', { class: 'cw-acts-h' }, local ? t('Avec Lisaneo, tu peux aussi') : t('Continuer avec Lisaneo')),
    h('div', { class: 'cw-acts' }, acts.map(a => {
      const [ic, tone] = ACT_LOOK[a.k] || ['next', 'indigo'];
      return h('button', { type: 'button', class: 'cw-act', onclick: () => runAct(a, cx) }, h('span', { class: 'd-ic', 'data-tone': tone }, icon(ic, 15)), h('span', {}, actLabel(a, cx)));
    })));
}

// ---------- Bulles ----------
// Les références citées dans le texte deviennent des liens ; les autres sont ajoutées en pastilles sous la réponse.
function linkify(text, refs, used) {
  const cands = [];
  refs.forEach((r, i) => {
    const forms = new Set([refText(r)]);
    if (r[0] === 19) { forms.add(refText(r).replace(/^Psaume /, 'Psaumes ').replace(/^Psalm /, 'Psalms ')); forms.add(refText(r).replace(/^Psaumes /, 'Psaume ').replace(/^Psalms /, 'Psalm ')); }
    forms.forEach(f => cands.push([f, i]));
  });
  if (!cands.length) return [text];
  cands.sort((a, b) => b[0].length - a[0].length);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('(' + cands.map(c => esc(c[0])).join('|') + ')(?![\\d:])', 'g');
  const out = []; let last = 0, m;
  while ((m = re.exec(text))) {
    const hit = cands.find(c => c[0] === m[1]);
    if (m.index > last) out.push(text.slice(last, m.index));
    const ref = refs[hit[1]];
    used.add(hit[1]);
    out.push(h('a', { class: 'cw-ref', href: '#/bible/' + ref[0] + '/' + ref[1], onclick: e => { e.preventDefault(); openRef(ref); } }, m[1]));
    last = m.index + m[1].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
function bubbleU(m) {
  return h('div', { class: 'cw-b cw-me' }, h('span', { class: 'cw-txt' }, m.t), m.at ? h('span', { class: 'cw-tm' }, hm(m.at)) : null);
}
function bubbleA(m, q) {
  const refs = (m.refs || []).map(refOf).filter(Boolean);
  const used = new Set();
  const paras = String(m.t).split(/\n+/).filter(Boolean).map(p => h('p', {}, linkify(p, refs, used)));
  const rest = refs.filter((r, i) => !used.has(i));
  return h('div', { class: 'cw-b cw-ai' + (m.local ? ' local' : '') },
    h('div', { class: 'cw-lbl' }, icon(m.local ? 'book' : 'spark', 13), m.local ? t('Lisaneo, sans IA') : t('Ton compagnon')),
    paras,
    rest.length ? h('div', { class: 'cw-refs' }, rest.map(r => h('a', { class: 'cw-pill', href: '#/bible/' + r[0] + '/' + r[1], onclick: e => { e.preventDefault(); openRef(r); } }, icon('book', 13), refText(r)))) : null,
    h('div', { class: 'cw-foot-b' },
      !m.local ? h('button', { type: 'button', class: 'cw-keep', title: t('Ajouter la question et la réponse à ma bibliothèque'), onclick: () => keep(q, m) }, icon('plus', 13), t('Garder')) : null,
      m.at ? h('span', { class: 'cw-tm' }, hm(m.at)) : null));
}
// Garder une réponse : elle devient un texte de la bibliothèque (avec tous ses outils).
async function keep(q, a) {
  const refs = (a.refs || []).map(refOf).filter(Boolean);
  const content = t('Question : ') + q + '\n\n' + a.t + (refs.length ? '\n\n' + t('Références : ') + refs.map(refText).join(' ; ') : '');
  const title = q.length > 70 ? q.slice(0, 67) + '…' : q;
  const d = await put('docs', { id: uid(), createdAt: Date.now(), tags: [t('question')], kind: 'text', title, content });
  toast(t('Réponse ajoutée à ta bibliothèque'), 'success', 5000, { label: t('Ouvrir'), onClick: () => { location.hash = '#/doc/' + d.id; } });
}

// Invitation douce à essayer l'IA (sans IA, après une réponse de Lisaneo).
function inviteCard(onLater) {
  const card = h('div', { class: 'cw-invite' },
    h('b', {}, h('span', { class: 'd-ic', 'data-tone': 'violet' }, icon('spark', 15)), t('Envie d’aller plus loin ?')),
    h('p', {}, t('Si tu le souhaites, ton compagnon IA peut t’expliquer ces passages en détail. Il s’appuie toujours sur la Bible, cite ses références et ne remplace jamais ta lecture. Gratuit avec Gemini, et tu peux l’arrêter quand tu veux.')),
    h('div', { class: 'row' },
      h('a', { class: 'btn primary small', href: '#/question/ia' }, icon('spark', 16), t('Découvrir')),
      h('button', { class: 'btn ghost small', type: 'button', onclick: async () => { await setSetting(INVITE, Date.now()); card.remove(); onLater && onLater(); } }, t('Pas maintenant'))));
  return card;
}

// ---------- Mes conversations ----------
// v1.6.3 : une seule présentation pour une conversation, partout (accueil du chat et « Mes conversations ») :
// titre (première question), dernière question posée, date et heure, nombre d'échanges, texte lié.
function when(ts) {
  if (!ts) return '';
  const d = new Date(ts), now = new Date();
  const hm = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return t('aujourd’hui à {h}', { h: hm });
  const opt = { day: 'numeric', month: 'short' }; if (d.getFullYear() !== now.getFullYear()) opt.year = 'numeric';
  return t('{d} à {h}', { d: d.toLocaleDateString(locale(), opt), h: hm });
}
function convCard(c, { onDelete = null } = {}) {
  const info = convInfo(c);
  const link = h('a', { class: 'cw-recent', href: '#/question/c/' + encodeURIComponent(c.id), onclick: closeOverlay },
    h('span', { class: 'd-ic', 'data-tone': 'indigo' }, icon('chat', 16)),
    h('span', { class: 'cw-recent-t' }, h('b', {}, c.title || t('Conversation')),
      info.lastQ ? h('span', { class: 'cw-lastq' }, t('Dernière question : '), info.lastQ) : null,
      h('span', {}, [when(c.at), convMeta(c), c.docTitle].filter(Boolean).join(' · '))),
    icon('next', 16));
  if (!onDelete) return link;
  const row = h('div', { class: 'cw-conv-row' }, link,
    h('button', { class: 'btn icon ghost small', type: 'button', title: t('Effacer cette conversation'), 'aria-label': t('Effacer cette conversation'),
      onclick: async () => { if (await confirmBox(t('Effacer cette conversation ?'), t('Effacer'), true)) { await deleteConv(c.id); row.remove(); onDelete(); } } }, icon('trash', 18)));
  return row;
}
async function historyBox(cur, cx, ai, cfg) {
  const lvId = await getLevel();
  const lv = LEVELS.find(l => l.id === lvId);
  const convs = (await listConvs()).filter(c => c.id !== cur.id);
  const list = h('div', { class: 'cw-hist' });
  for (const c of convs) list.append(convCard(c, { onDelete: () => {} }));
  const body = h('div', {},
    h('div', { class: 'row', style: { marginBottom: '10px' } },
      h('a', { class: 'btn primary small', href: '#/question', onclick: closeOverlay }, icon('plus', 16), t('Nouvelle conversation')),
      cx ? h('a', { class: 'btn ghost small', href: '#/question/' + (cx.type === 'bible' ? 'b/' + cx.b + '/' + cx.c : 'd/' + cx.id), onclick: closeOverlay }, icon('book', 16), t('Nouvelle sur {r}', { r: cx.title })) : null),
    convs.length ? list : h('p', { class: 'muted' }, t('Pas encore d’autre conversation.')),
    h('p', { class: 'muted small' }, t('Les {n} dernières conversations sont gardées sur ton appareil (et sur tes autres appareils si la synchronisation est activée).', { n: 20 })),
    h('div', { class: 'row' },
      h('a', { class: 'chip warm', href: '#/reglages', onclick: closeOverlay, title: t('Changer mon niveau biblique') }, t('Niveau : {n}', { n: lv.name() })),
      h('a', { class: 'chip', href: ai ? '#/reglages/ia' : '#/question/ia', onclick: closeOverlay }, icon('spark', 14), ai ? t('IA : {p}', { p: SHORT[cfg.provider] || cfg.p.name }) : t('Activer mon compagnon'))));
  modal(t('Mes conversations'), body, [{ label: t('Fermer'), value: null, class: 'ghost' }]);
}

// ---------- Présentation du compagnon IA (#/question/ia) ----------
async function companionPage(el) {
  const ai = await aiReady();
  const cfg = ai ? await aiConfig() : null;
  el.append(parentLink('#/question', t('Discuter')),
    h('section', { class: 'card pv-card' },
      seal('chat', 'spark'),
      h('h1', { class: 'pv-title' }, t('Un compagnon, si tu le souhaites')),
      h('p', { class: 'pv-lead' }, t('Lisaneo marche très bien sans IA. Mais quand une question te tient à cœur, un compagnon peut t’aider à comprendre.')),
      h('div', { class: 'pv-list' }, companionRows()),
      h('p', { class: 'pv-good' }, t('Il dit quand il n’est pas sûr, et n’invente rien : il s’en tient aux Bibles protestantes. Ta question part directement de ton appareil vers l’IA que tu choisis, jamais par nous.'))),
    ai ? h('section', { class: 'card' }, h('h2', {}, t('Ton compagnon est prêt')), h('p', {}, t('Il utilise {p}. Tu peux changer d’IA ou l’arrêter dans les réglages.', { p: cfg.p.name })),
      h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/question' }, icon('chat', 18), t('Discuter')), h('a', { class: 'btn ghost', href: '#/reglages/ia' }, icon('gear', 18), t('Réglages de l’IA'))))
      : h('section', { class: 'card' }, h('h2', {}, t('L’activer en 2 minutes, gratuitement')),
        h('ol', { class: 'pv-steps' }, h('li', {}, t('Va sur aistudio.google.com et connecte-toi avec un compte Google.')),
          h('li', {}, t('Clique sur « Get API key », puis « Create API key », et copie la clé.')),
          h('li', {}, t('Dans Lisaneo : Mon chemin → Mon compagnon IA, choisis Google Gemini et colle la clé.'))),
        h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/reglages/ia' }, icon('gear', 18), t('Ouvrir les réglages de l’IA')),
          h('a', { class: 'btn ghost', href: '#/question' }, t('Plus tard'))),
        h('p', { class: 'muted small' }, t('Tu préfères Claude ou OpenAI ? C’est possible aussi, avec ta propre clé (payante chez eux). Plus de détails dans '), h('a', { href: '#/confidentialite' }, t('Ta vie privée')), '.')));
}

// ---------- Écran principal ----------
export async function chatView(el, args) {
  if (args[0] === 'ia') return companionPage(el);
  let conv = null, ctx = null;
  if (args[0] === 'c' && args[1]) conv = await getConv(args[1]);
  if (args[0] === 'd' && args[1]) ctx = { type: 'doc', id: args[1] };
  if (args[0] === 'b') {
    let b = +args[1], c = +args[2];
    if (!(b >= 1 && b <= 66 && c >= 1 && c <= BOOKS[b - 1][2])) { const p = await lastPosition(); if (p) { b = p.b; c = p.c; } else { b = 43; c = 1; } }
    ctx = { type: 'bible', b, c };
  }
  if (conv) ctx = conv.ctx || (conv.docId ? { type: 'doc', id: conv.docId } : null);
  let cx = await loadCtx(ctx);
  if (!conv) conv = newConv(cx ? (cx.type === 'bible' ? { type: 'bible', b: cx.b, c: cx.c, tr: cx.tr } : { type: 'doc', id: cx.id }) : null, cx ? cx.title : null);
  const ai = await aiReady();
  const cfg = ai ? await aiConfig() : null;
  const snooze = await getSetting(INVITE, 0);
  let showInvite = !ai && Date.now() - (snooze || 0) > 14 * 864e5;

  document.body.classList.add('chat-mode');
  el.classList.add('cw-view');

  // En-tête façon messagerie
  const top = h('header', { class: 'cw-top' },
    h('a', { class: 'cw-back', href: previous() ? previous().h : cx ? cx.href : '#/', title: t('Retour'), 'aria-label': t('Retour') }, icon(wide() && cx ? 'x' : 'back', 22)),
    logo(),
    h('div', { class: 'cw-who' }, h('b', {}, t('Ton compagnon Lisaneo')),
      h('span', {}, ai ? [h('i', { class: 'cw-dot' }), t('IA {p} · réponses à vérifier', { p: SHORT[cfg.provider] || cfg.p.name })] : t('Sans IA pour l’instant'))),
    h('button', { class: 'cw-icbtn', type: 'button', title: t('Mes conversations'), 'aria-label': t('Mes conversations'), onclick: () => historyBox(conv, cx, ai, cfg) }, icon('history', 19)));
  const pill = cx ? h('div', { class: 'cw-ctx' }, icon('book', 16), h('span', { class: 'cw-ctx-t' }, t('Je discute de : '), h('b', {}, cx.title)),
    h('a', { class: 'cw-x', href: '#/question', title: t('Discuter d’autre chose'), 'aria-label': t('Discuter d’autre chose') }, icon('x', 14))) : null;

  const thread = h('div', { class: 'cw-thread', 'aria-live': 'polite' });
  const ta = h('textarea', { rows: 1, maxlength: 1000, enterkeyhint: 'send', placeholder: cx ? t('Ta question sur {r}…', { r: cx.title }) : (ai ? t('Écris ta question…') : t('Un mot, un thème, un passage…')), 'aria-label': t('Ta question') });
  const send = h('button', { class: 'cw-send', type: 'submit', title: t('Envoyer'), 'aria-label': t('Envoyer') }, icon('up', 22));
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 132) + 'px'; send.classList.toggle('on', !!ta.value.trim()); };
  ta.addEventListener('input', grow);

  let busy = false;
  const suggestions = () => {
    if (!ai) return localSuggestions();
    if (cx) return cx.kind === 'bible'
      ? [t('Explique-moi ce chapitre simplement'), t('Quel est le contexte historique ?'), t('Que nous apprend ce passage sur Jésus ?'), t('Les mots clés à retenir'), t('Que me dit ce texte pour aujourd’hui ?')]
      : [t('Résume les idées principales de ce texte'), t('Quels passages de la Bible éclairent ce texte ?'), t('Les mots clés à retenir'), t('Que me dit ce texte pour aujourd’hui ?')];
    const m = textOf(todayTreasure());
    return [t('Je suis inquiet… que me dit la Bible ?'), t('Explique-moi le trésor du jour : {t}', { t: m.t }), t('Qui était vraiment l’apôtre Paul ?'), t('Par où commencer pour lire la Bible ?'), t('Que veut dire « grâce » ?')];
  };
  async function welcome() {
    const others = (await listConvs()).filter(c => c.id !== conv.id);
    const cls = ['l', 'r', 'l', 'r2', 'l'];
    return h('div', { class: 'cw-welcome' },
      h('div', { class: 'cw-hello' }, cx ? null : logo('big'),
        h('h1', {}, cx ? [t('On regarde '), h('em', {}, cx.title), t(' ensemble ?')] : [t('De quoi as-tu envie de '), h('em', {}, t('parler')), t(' aujourd’hui ?')]),
        h('p', {}, ai ? (cx ? t('Je connais le texte que tu lis. Demande-moi ce que tu veux.') : t('Pose ta question comme à un ami. Je réponds avec la Bible.'))
          : t('Sans IA pour l’instant, je te guide vers des passages et des outils de Lisaneo.'))),
      h('div', { class: 'cw-sugg' }, h('span', { class: 'cw-sugg-h' }, cx && ai ? t('Idées pour ce texte') : t('Pour commencer')),
        suggestions().map((s, i) => h('button', { type: 'button', class: 'cw-sg ' + cls[i % cls.length], onclick: () => go(s) }, s))),
      !ai ? h('a', { class: 'cw-soft', href: '#/question/ia' }, icon('spark', 15), t('Ton compagnon IA, si tu le souhaites')) : null,
      others.length && !cx ? h('div', { class: 'cw-recents' }, h('span', { class: 'cw-sugg-h' }, t('Reprendre une conversation')),
        others.slice(0, 2).map(c => convCard(c)),
        others.length > 2 ? h('button', { type: 'button', class: 'btn ghost small cw-all', onclick: () => historyBox(conv, cx, ai, cfg) }, icon('history', 16), t('Toutes mes conversations ({n})', { n: others.length })) : null) : null);
  }
  async function draw(scrollTo) {
    thread.replaceChildren();
    if (!conv.msgs.length) { thread.append(await welcome()); return; }
    let lastQ = null;
    conv.msgs.forEach((m, i) => {
      if (m.r === 'u') { lastQ = bubbleU(m); thread.append(lastQ); return; }
      const q = conv.msgs[i - 1];
      thread.append(bubbleA(m, q ? q.t : ''));
      const row = actsRow(m, cx, m.local);
      if (row) thread.append(row);
      if (m.local && showInvite && i === conv.msgs.length - 1) thread.append(inviteCard(() => { showInvite = false; }));
    });
    requestAnimationFrame(() => {
      if (scrollTo === 'q' && lastQ) thread.scrollTop = Math.max(0, lastQ.offsetTop - thread.offsetTop - 8);
      else thread.scrollTop = thread.scrollHeight;
    });
  }
  async function go(q) {
    q = String(q || '').trim();
    if (!q || busy) return;
    busy = true; send.disabled = true;
    const w = thread.querySelector('.cw-welcome'); if (w) w.remove();
    const qEl = bubbleU({ t: q, at: Date.now() });
    thread.append(qEl);
    const wait = h('div', { class: 'cw-typing', 'aria-label': t('Ton compagnon écrit…') }, h('i'), h('i'), h('i'));
    thread.append(wait); thread.scrollTop = thread.scrollHeight;
    ta.value = ''; grow();
    // v1.6.2 : la réponse s'écrit sous tes yeux dès les premiers mots, comme dans une messagerie.
    let live = null, paint = 0, latest = '';
    const render = () => {
      paint = 0;
      const txt = liveText(latest);
      if (!txt) return;
      if (!live) {
        live = h('div', { class: 'cw-b cw-ai cw-live', 'aria-busy': 'true' }, h('div', { class: 'cw-lbl' }, icon('spark', 13), t('Ton compagnon')), h('div', { class: 'cw-live-t' }));
        wait.replaceWith(live);
      }
      live.lastChild.replaceChildren(...txt.split(/\n+/).filter(Boolean).map(p => h('p', {}, p)));
      // On suit la réponse, sans jamais faire sortir ta question par le haut : tu lis depuis le début.
      const qTop = Math.max(0, qEl.offsetTop - thread.offsetTop - 8);
      thread.scrollTop = Math.max(thread.scrollTop, Math.min(qTop, thread.scrollHeight - thread.clientHeight));
    };
    const onText = raw => { latest = raw; if (!paint) paint = requestAnimationFrame(render); };
    const onStatus = msg => {
      const s = wait.isConnected ? wait : null;
      if (s) { s.classList.add('note'); s.setAttribute('data-note', msg); }
    };
    try {
      if (ai) await askChat(conv, cx, q, { onText, onStatus }); else { await new Promise(r => setTimeout(r, 450)); await askLocal(conv, cx, q); }
      if (!location.hash.includes(encodeURIComponent(conv.id))) history.replaceState(null, '', '#/question/c/' + encodeURIComponent(conv.id));
      await draw('q');
    } catch (e) {
      if (paint) cancelAnimationFrame(paint);
      if (live) live.remove();
      wait.remove(); thread.lastChild && thread.lastChild.remove();
      ta.value = q; grow(); toast(e.message, 'error', 7000);
      if (!conv.msgs.length) draw();
    } finally { if (paint) cancelAnimationFrame(paint); busy = false; send.disabled = false; }
  }
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); go(ta.value); } });
  const form = h('form', { class: 'cw-form', onsubmit: e => { e.preventDefault(); go(ta.value); } }, ta, send);
  const foot = h('p', { class: 'cw-foot' }, icon('lock', 12), ai ? t('Ta question part directement vers ton IA, sans passer par Lisaneo.') : t('Sans IA, rien ne quitte ton appareil.'));

  const chat = h('section', { class: 'cw-chat' }, top, pill, thread, form, foot);
  // Sur ordinateur, le texte dont on discute reste à côté de la conversation.
  let side = null;
  if (cx && wide()) {
    const body = cx.verses ? h('div', { class: 'reading bible-text' }, cx.verses.map(v => h('span', { class: 'vs' }, h('sup', { class: 'verse-n' }, v.v), v.t + ' ')))
      : cx.content ? h('div', { class: 'reading cw-plain' }, String(cx.content).slice(0, 20000)) : h('p', { class: 'muted' }, cx.error || '');
    side = h('aside', { class: 'cw-side' }, h('div', { class: 'cw-side-in' },
      h('div', { class: 'cw-side-h' }, h('h1', {}, cx.title), h('a', { class: 'btn ghost small', href: cx.href }, icon('book', 16), t('Ouvrir'))),
      cx.version ? h('p', { class: 'muted small' }, cx.version) : null, body));
  }
  el.append(h('div', { class: 'cw' + (side ? ' split' : '') }, side, chat));
  await draw();

  // Hauteur réelle de l'écran (clavier du téléphone compris).
  const vv = window.visualViewport;
  const fit = () => {
    if (!el.isConnected) { vv && vv.removeEventListener('resize', fit); return; }
    document.documentElement.style.setProperty('--vvh', (vv ? vv.height : window.innerHeight) + 'px');
    if (document.activeElement === ta) thread.scrollTop = thread.scrollHeight;
  };
  fit(); vv && vv.addEventListener('resize', fit);
  if (args[0] === 'b' || args[0] === 'd' || !args.length) { if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => ta.focus(), 50); }
  // v1.7 : question préparée depuis un verset (« Demander » dans la feuille du verset).
  try { const pre = sessionStorage.getItem('lisaneo:ask'); if (pre) { sessionStorage.removeItem('lisaneo:ask'); ta.value = pre; grow(); setTimeout(() => ta.focus(), 60); } } catch {}
}
