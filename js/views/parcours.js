// Parcours guidés d'étude (v1.4.0) : #/parcours (mes parcours, en commencer un) et #/parcours/<texte> (les cinq étapes).
import { h, icon, toast, confirmBox, photoVar } from '../core/ui.js';
import { t, tn } from '../core/i18n.js';
import { get, all } from '../core/store.js';
import { BOOKS, bookName, parseRef } from '../core/bible.js';
import { POINTS, fmtPts } from '../core/level.js';
import { STEPS, stepLinks, applyQuestions, parcoursState, allParcours, startParcours, stopParcours, setStep, setNote, detectSteps, nextStep, pctOf } from '../core/parcours.js';
import { tileIc } from './today.js';

// Passages conseillés pour un premier parcours : [livre (1-66), chapitre].
const STARTERS = [[19, 23], [43, 3], [42, 15], [40, 5], [45, 8], [46, 13]];
const chapLabel = (b, c) => bookName(b - 1) + ' ' + c;

// Chapitre suivant d'un passage biblique (pour continuer un livre chapitre après chapitre).
function nextChapter(doc) {
  const r = doc.kind === 'bible' && doc.ref ? parseRef(doc.ref) : null;
  if (!r) return null;
  return r.chapter < BOOKS[r.book - 1][2] ? { book: r.book, chapter: r.chapter + 1 } : { end: true, book: r.book };
}

// Carte « parcours en cours » (accueil, Bible, liste des parcours).
export function parcoursCard(p, { home = false } = {}) {
  const nx = nextStep(p);
  const pct = pctOf(p);
  return h('a', { class: 'card row link-card parcours-mini', href: '#/parcours/' + p.docId, 'data-rub': 'stu' },
    tileIc('route', 'stu', true, 'framboise'),
    h('div', { style: { flex: 1, minWidth: 0 } },
      h('div', { class: 'muted small' }, home ? t('Mon parcours de découverte') : t('Parcours de découverte')),
      h('b', { class: 'pm-title' }, p.title || t('Texte')),
      h('div', { class: 'muted small' }, nx ? t('Étape {n} sur {m} : {s}', { n: STEPS.indexOf(nx) + 1, m: STEPS.length, s: nx.title() }) : t('🎉 Parcours terminé !')),
      h('div', { class: 'progress', style: { marginTop: '6px' } }, h('i', { style: { width: pct + '%' } }))),
    icon('next'));
}

// Parcours en cours (non terminés) dont le texte existe encore.
export async function liveParcours() {
  const [list, docs] = await Promise.all([allParcours(), all('docs')]);
  const ids = new Set(docs.map(d => d.id));
  return list.filter(p => ids.has(p.docId));
}

export async function parcoursView(el, args) {
  if (args[0]) return pathView(el, args[0]);
  const [list, docs] = await Promise.all([liveParcours(), all('docs')]);
  const going = list.filter(p => nextStep(p)), done = list.filter(p => !nextStep(p));
  const used = new Set(list.map(p => p.docId));
  const free = docs.filter(d => !used.has(d.id)).sort((a, b) => (b.kind === 'bible') - (a.kind === 'bible') || (b.lastOpened || b.updatedAt) - (a.lastOpened || a.updatedAt));

  el.append(h('section', { class: 'hero photo', style: photoVar('pont-ruisseau') },
    h('span', { class: 'kicker' }, icon('route', 16), t('Parcours de découverte')),
    h('h1', {}, t('Explore un texte pas à pas')),
    h('p', { class: 'hero-sub' }, t('Cinq étapes simples sur un passage biblique ou n’importe quel texte : lire, observer, comprendre, mémoriser, appliquer. Chaque étape te rapporte des points.')),
    h('div', { class: 'parcours-steps-mini', 'aria-hidden': 'true' }, STEPS.map((s, i) => h('span', { class: 'psm', 'data-tone': s.tone }, icon(s.icon, 16), h('span', {}, (i + 1) + '. ' + s.title()))))));

  if (going.length) el.append(h('h2', { class: 'sec-h' }, t('En cours')), h('div', { class: 'grid parcours-grid' }, going.map(p => parcoursCard(p))));

  el.append(h('h2', { class: 'sec-h' }, t('Commencer un parcours')));
  if (free.length) el.append(h('div', { class: 'card list-card' }, free.slice(0, 12).map(d => h('a', { class: 'list-row', href: '#/parcours/' + d.id },
    tileIc(d.kind === 'bible' ? 'book' : 'doc', d.kind === 'bible' ? 'bib' : 'stu', false),
    h('div', { class: 'lr-text' }, h('b', {}, d.title), h('span', { class: 'muted small' }, d.kind === 'bible' ? (d.version || t('Bible')) : t('Texte'))),
    h('span', { class: 'chip' }, icon('route', 14), t('Commencer'))))),
    ...(free.length > 12 ? [h('p', { class: 'muted small' }, t('Tes autres textes : ouvre-les depuis « Explorer », puis touche « Parcours de découverte ».'))] : []));
  el.append(h('div', { class: 'card' },
    h('h3', { style: { marginTop: 0 } }, t('Un passage de la Bible pour commencer')),
    h('p', { class: 'muted small' }, t('Ajoute le chapitre à ta bibliothèque, puis touche « Parcours de découverte » sous le titre du texte.')),
    h('div', { class: 'row' }, STARTERS.map(([b, c]) => h('a', { class: 'chip-btn', href: '#/ajouter/bible/' + b + '/' + c }, chapLabel(b, c))),
      h('a', { class: 'chip-btn', href: '#/ajouter' }, icon('plus', 14), t('Autre texte')))));

  if (done.length) el.append(h('h2', { class: 'sec-h' }, tn(done.length, '{n} parcours terminé', '{n} parcours terminés')),
    h('div', { class: 'grid parcours-grid' }, done.map(p => parcoursCard(p))));
}

async function pathView(el, docId) {
  const doc = await get('docs', docId);
  if (!doc) {
    el.append(h('div', { class: 'card empty' }, h('h2', {}, t('Texte introuvable')), h('a', { class: 'btn', href: '#/parcours' }, t('Mes parcours'))));
    return;
  }
  const back = h('div', { class: 'row doc-top' },
    h('a', { class: 'btn ghost small no-print', href: '#/doc/' + doc.id }, icon('back', 18), doc.title),
    h('span', { style: { flex: 1 } }),
    h('a', { class: 'btn ghost small no-print nowrap', href: '#/parcours' }, icon('route', 16), t('Mes parcours')));
  let st = await parcoursState(doc.id);

  if (!st) {
    el.append(back, h('section', { class: 'card parcours-intro' },
      h('div', { class: 'row', style: { flexWrap: 'nowrap', alignItems: 'flex-start' } }, tileIc('route', 'stu', true, 'framboise'),
        h('div', { style: { flex: 1, minWidth: 0 } }, h('h1', { style: { margin: '0 0 4px' } }, t('Parcours de découverte')), h('p', { class: 'muted', style: { margin: 0 } }, doc.title))),
      h('ol', { class: 'parcours-preview' }, STEPS.map(s => h('li', { 'data-tone': s.tone }, tileIc(s.icon, null, false, s.tone), h('div', {}, h('b', {}, s.title()), h('div', { class: 'muted small' }, s.goal()))))),
      h('p', { class: 'muted small' }, t('{p} points par étape, {q} de plus quand le parcours est terminé. Les étapes déjà faites avec les outils sont cochées toutes seules.', { p: POINTS.etape, q: POINTS.parcours })),
      h('button', { class: 'btn primary', onclick: async () => { await startParcours(doc); toast(t('Parcours commencé : bonne découverte !'), 'success'); redraw(); } }, icon('play', 18), t('Commencer ce parcours'))));
    return;
  }

  // Étapes déjà faites avec les outils : cochées automatiquement (sans compter un jour d'étude de plus).
  const found = (await detectSteps(doc)).filter(id => !st.done.includes(id));
  let finishedNow = false;
  for (const id of found) { const r = await setStep(doc.id, id, true, { log: false }); st = r.st; finishedNow = finishedNow || r.justFinished; }
  if (found.length) toast(tn(found.length, 'Étape déjà faite avec l’outil : cochée.', '{n} étapes déjà faites avec les outils : cochées.'), 'success');

  const cur = nextStep(st);
  const pct = pctOf(st);
  const pts = st.done.length * POINTS.etape + (cur ? 0 : POINTS.parcours);
  const redrawSelf = () => redraw();

  const head = h('section', { class: 'card parcours-head', 'data-rub': 'stu' },
    h('div', { class: 'row', style: { flexWrap: 'nowrap', alignItems: 'center' } }, tileIc('route', 'stu', true, 'framboise'),
      h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 'muted small' }, t('Parcours de découverte')), h('h1', { class: 'ph-title' }, doc.title)),
      h('b', { class: 'plan-pct' }, pct + ' %')),
    h('div', { class: 'progress' }, h('i', { style: { width: pct + '%' } })),
    h('div', { class: 'row between small', style: { marginTop: '8px' } },
      h('span', { class: 'muted' }, cur ? t('Étape {n} sur {m}', { n: STEPS.indexOf(cur) + 1, m: STEPS.length }) : t('Toutes les étapes sont faites')),
      h('span', { class: 'chip pts-chip' }, icon('star', 14), t('{p} points gagnés', { p: fmtPts(pts) }))));

  const steps = h('ol', { class: 'parcours-path' });
  let noteTa = null, saveNote = async () => {};
  for (const [i, s] of STEPS.entries()) {
    const done = st.done.includes(s.id), isCur = s === cur;
    const body = h('div', { class: 'ps-body' }, h('p', { class: 'ps-goal' }, s.goal()));
    const links = stepLinks(s, doc);
    if (links.length) body.append(h('div', { class: 'row ps-links' }, links.map(([l, href, ic]) => h('a', { class: 'btn small' + (isCur ? '' : ' ghost'), href }, icon(ic, 16), l))));
    if (s.id === 'appliquer') {
      const ta = noteTa = h('textarea', { rows: 4, placeholder: t('Ce que je retiens, ce que je vais faire…'), 'aria-label': t('Ce que je retiens') });
      ta.value = st.note || '';
      const saved = h('span', { class: 'muted small', 'aria-live': 'polite' });
      let timer;
      saveNote = async () => { clearTimeout(timer); await setNote(doc.id, ta.value); saved.textContent = ta.value.trim() ? t('Enregistré') : ''; };
      ta.addEventListener('input', () => { saved.textContent = ''; clearTimeout(timer); timer = setTimeout(saveNote, 800); });
      ta.addEventListener('blur', saveNote);
      body.append(h('ul', { class: 'ps-questions' }, applyQuestions(doc).map(q => h('li', {}, q))),
        h('label', { class: 'field', style: { margin: '8px 0 0' } }, h('span', {}, t('Ce que je retiens')), ta), saved);
    }
    const toggle = h('button', { class: 'btn small ' + (done ? 'ghost' : 'primary'), type: 'button', 'aria-pressed': String(done),
      onclick: async () => {
        if (!done && s.id === 'appliquer') {
          await saveNote();
          if (noteTa.value.trim().length < 10) { toast(t('Écris d’abord quelques mots sur ce que tu retiens.'), 'error'); noteTa.focus(); return; }
        }
        const r = await setStep(doc.id, s.id, !done);
        if (!done) toast(r.justFinished ? t('🎉 Parcours terminé : +{p} points !', { p: POINTS.etape + POINTS.parcours }) : t('Étape faite : +{p} points', { p: POINTS.etape }), 'success');
        redrawSelf();
      } }, icon(done ? 'x' : 'check', 16), done ? t('Annuler') : t('C’est fait'));
    body.append(h('div', { class: 'row ps-done' }, toggle, h('span', { class: 'muted small' }, done ? '' : t('+{p} points', { p: POINTS.etape }))));
    steps.append(h('li', { class: 'ps' + (done ? ' done' : '') + (isCur ? ' current' : ''), 'data-tone': s.tone },
      h('details', { open: isCur || null },
        h('summary', {}, h('span', { class: 'ps-num' }, done ? icon('check', 18) : String(i + 1)), tileIc(s.icon, null, false, s.tone),
          h('span', { class: 'ps-title' }, s.title()), done ? h('span', { class: 'chip ps-ok' }, t('Fait')) : isCur ? h('span', { class: 'chip ps-now' }, t('À faire')) : null),
        body)));
  }

  el.append(back, head, steps);

  if (!cur) {
    const nx = nextChapter(doc);
    el.append(h('section', { class: 'card parcours-end', 'data-rub': 'stu' },
      h('h2', { style: { marginTop: 0 } }, t('🎉 Parcours terminé !')),
      h('p', {}, t('Bravo : tu as lu, observé, compris, mémorisé et appliqué ce texte. Retrouve tes cartes les jours suivants pour bien le garder en toi.')),
      h('div', { class: 'row' },
        nx && !nx.end ? h('a', { class: 'btn primary', href: '#/ajouter/bible/' + nx.book + '/' + nx.chapter }, icon('next', 18), t('Continuer le livre : {r}', { r: chapLabel(nx.book, nx.chapter) })) : null,
        nx && nx.end ? h('span', { class: 'chip' }, icon('book', 14), t('Fin du livre de {b}', { b: bookName(nx.book - 1) })) : null,
        h('a', { class: 'btn', href: '#/reviser' }, icon('cards', 18), t('Retenir')),
        h('a', { class: 'btn ghost', href: '#/parcours' }, icon('route', 18), t('Un autre parcours')))));
    if (finishedNow) toast(t('🎉 Parcours terminé : +{p} points !', { p: POINTS.parcours }), 'success');
  }

  el.append(h('div', { class: 'row', style: { marginTop: '18px' } }, h('button', { class: 'btn small ghost danger', type: 'button', onclick: async () => {
    if (!await confirmBox(t('Arrêter ce parcours ? Les étapes cochées et ta note seront effacées, ainsi que les points du parcours. Ton texte et tes fiches, quiz et cartes restent.'), t('Arrêter le parcours'), true)) return;
    await stopParcours(doc.id); location.hash = '#/parcours';
  } }, icon('x', 16), t('Arrêter ce parcours'))));

  function redraw() { el.replaceChildren(); pathView(el, docId); }
}
