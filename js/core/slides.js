// Diaporama plein écran (v0.7) : flèches, espace, balayage du doigt, clic. Aucune bibliothèque externe.
// Une diapositive : { kicker?, title?, body?: Node|string, reveal?: Node|string, big?: true }
// « reveal » s'affiche au pas suivant (réponse d'un quiz, verso d'une flashcard).
import { t } from './i18n.js';
import { h, icon } from './ui.js';

export function playSlides(slides, { title = '' } = {}) {
  if (!slides.length) return;
  let i = 0, shown = false;
  const prevFocus = document.activeElement;
  const stage = h('div', { class: 'show-stage', 'aria-live': 'polite' });
  const count = h('span', { class: 'show-count' });
  const bar = h('i');
  const btn = (ic, label, fn) => h('button', { class: 'show-btn', title: label, 'aria-label': label, onclick: e => { e.stopPropagation(); fn(); } }, icon(ic, 22));
  const fsBtn = btn('expand', t('Plein écran (F)'), () => toggleFs());
  const root = h('div', { class: 'show', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Diaporama : ') + title, tabindex: '-1' },
    h('div', { class: 'show-bar' }, bar),
    stage,
    h('div', { class: 'show-ctrl' },
      btn('back', t('Précédent (←)'), () => go(-1)),
      count,
      btn('next', t('Suivant (→ ou espace)'), () => go(1)),
      h('span', { style: { flex: 1 } }),
      document.fullscreenEnabled || document.webkitFullscreenEnabled ? fsBtn : null,
      btn('x', t('Fermer (Échap)'), () => close())));

  const paint = () => {
    const s = slides[i];
    const needReveal = s.reveal && !shown;
    stage.replaceChildren(h('div', { class: 'slide' + (s.big ? ' big' : '') },
      s.kicker ? h('div', { class: 'slide-kicker' }, s.kicker) : null,
      s.title ? h('h2', { class: 'slide-title' }, s.title) : null,
      s.body ? h('div', { class: 'slide-body' }, s.body) : null,
      s.reveal ? (shown ? h('div', { class: 'slide-reveal' }, s.reveal) : h('div', { class: 'slide-hint' }, t('Touchez l’écran ou appuyez sur → pour voir la réponse'))) : null));
    count.textContent = (i + 1) + ' / ' + slides.length;
    bar.style.width = ((i + (needReveal ? 0.5 : 1)) / slides.length * 100) + '%';
    fit(stage.firstChild);
  };
  // Réduit la taille du texte si la diapositive déborde de l'écran.
  const fit = el => {
    if (!el) return;
    const cs = getComputedStyle(stage);
    const availH = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const availW = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let size = 100;
    el.style.fontSize = '';
    while (size > 40 && (el.scrollHeight > availH + 1 || el.scrollWidth > availW + 1)) { size -= 5; el.style.fontSize = size + '%'; }
  };
  const go = d => {
    const s = slides[i];
    if (d > 0 && s.reveal && !shown) { shown = true; return paint(); }
    const n = i + d;
    if (n < 0 || n >= slides.length) return;
    i = n; shown = d < 0 && !!slides[i].reveal; paint();
  };
  const toggleFs = () => {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else (root.requestFullscreen || root.webkitRequestFullscreen)?.call(root)?.catch?.(() => {});
  };
  const onKey = e => {
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(1); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(-1); }
    else if (e.key === 'Home') { i = 0; shown = false; paint(); }
    else if (e.key === 'End') { i = slides.length - 1; shown = false; paint(); }
    else if (e.key === 'Escape') { if (!(document.fullscreenElement || document.webkitFullscreenElement)) close(); }
    else if (e.key === 'f' || e.key === 'F') toggleFs();
  };
  // Balayage : gauche = suivant, droite = précédent ; simple toucher sur la moitié droite/gauche.
  let x0 = null, y0 = null;
  stage.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { go(dx < 0 ? 1 : -1); e.preventDefault(); }
  });
  stage.addEventListener('click', e => {
    if (e.target.closest('a,button') || String(window.getSelection())) return;
    go(e.clientX < window.innerWidth / 3 ? -1 : 1);
  });
  const onResize = () => fit(stage.firstChild);
  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('hashchange', close);
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    root.remove();
    document.documentElement.classList.remove('show-on');
    prevFocus && prevFocus.focus && prevFocus.focus();
  };
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);
  window.addEventListener('hashchange', close, { once: true });
  document.documentElement.classList.add('show-on');
  document.body.append(root);
  root.focus();
  paint();
  return { close, go };
}

// ---------- Fabrication des diapositives à partir des contenus d'étude ----------
const WORDS_PER_SLIDE = 70;

// Texte : un paragraphe (ou quelques versets) par diapositive, sans couper les phrases.
export function textSlides(doc, splitVerses) {
  const out = [{ big: true, kicker: doc.kind === 'bible' ? (doc.version || t('Bible')) : t('Texte'), title: doc.title }];
  const words = s => s.split(/\s+/).filter(Boolean).length;
  if (doc.kind === 'bible') {
    const lines = splitVerses(doc.content);
    let cur = [], n = 0;
    const flush = () => { if (cur.length) out.push({ kicker: doc.title, body: h('p', { class: 'slide-read' }, cur) }); cur = []; n = 0; };
    for (const l of lines) {
      const w = words(l.t);
      if (n && n + w > WORDS_PER_SLIDE) flush();
      cur.push(l.v ? h('sup', { class: 'verse-n' }, l.v) : '', l.t + ' ');
      n += w;
    }
    flush();
  } else {
    for (const para of doc.content.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)) {
      const sents = para.match(/[^.!?…]+[.!?…»"]*\s*/g) || [para];
      let cur = '';
      for (const s of sents) {
        if (cur && words(cur + s) > WORDS_PER_SLIDE) { out.push({ kicker: doc.title, body: h('p', { class: 'slide-read' }, cur.trim()) }); cur = ''; }
        cur += s;
      }
      if (cur.trim()) out.push({ kicker: doc.title, body: h('p', { class: 'slide-read' }, cur.trim()) });
    }
  }
  return out;
}

// Fiche structurée (« ## Titre », « - puce ») : une diapositive par partie, découpée si elle est trop longue.
export function sheetSlides(docTitle, label, text, renderSheet) {
  const out = [{ big: true, kicker: label, title: docTitle }];
  const parts = [];
  let cur = { title: '', lines: [] };
  for (const line of String(text || '').split('\n')) {
    const m = line.trim().match(/^#{1,3}\s+(.*)$/);
    if (m) { if (cur.title || cur.lines.some(l => l.trim())) parts.push(cur); cur = { title: m[1].replace(/\*\*/g, ''), lines: [] }; }
    else cur.lines.push(line);
  }
  if (cur.title || cur.lines.some(l => l.trim())) parts.push(cur);
  for (const p of parts) {
    const lines = p.lines.filter(l => l.trim());
    const chunks = [];
    for (let k = 0; k < lines.length; k += 7) chunks.push(lines.slice(k, k + 7));
    if (!chunks.length) chunks.push([]);
    chunks.forEach((c, k) => out.push({ kicker: label, title: p.title + (chunks.length > 1 ? ` (${k + 1}/${chunks.length})` : ''), body: renderSheet(c.join('\n')) }));
  }
  return out;
}

export function mapSlides(docTitle, tree) {
  const out = [{ big: true, kicker: t('Carte mentale'), title: tree.label || docTitle }];
  for (const b of tree.children || []) {
    out.push({ kicker: tree.label, title: b.label, body: (b.children || []).length ? h('ul', {}, b.children.map(c =>
      h('li', {}, c.label, (c.children || []).length ? h('ul', {}, c.children.map(g => h('li', {}, g.label))) : null))) : null });
  }
  return out;
}

export function quizSlides(docTitle, questions) {
  const L = 'ABCDEFGH';
  return [{ big: true, kicker: t('Quiz'), title: docTitle, body: h('p', {}, questions.length + t(' questions')) },
    ...questions.map((q, k) => ({
      kicker: t('Question {k} sur {n}', { k: k + 1, n: questions.length }), title: q.q,
      body: h('ol', { class: 'slide-options' }, q.options.map((o, j) => h('li', {}, h('b', {}, L[j]), o))),
      reveal: h('div', {}, h('p', { class: 'slide-answer' }, '✓ ', L[q.answer], ' — ', q.options[q.answer]), q.explain ? h('p', { class: 'slide-explain' }, q.explain) : null)
    }))];
}

export function cardSlides(docTitle, cards) {
  return [{ big: true, kicker: t('Flashcards'), title: docTitle, body: h('p', {}, cards.length + t(' cartes')) },
    ...cards.map((c, k) => ({ kicker: t('Carte {k} sur {n}', { k: k + 1, n: cards.length }), title: c[0], reveal: h('p', { class: 'slide-answer' }, c[1]) }))];
}
