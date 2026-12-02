import { t } from './i18n.js';
// Surlignage, notes et repérage d'un mot dans le texte affiché.
// Une annotation est ancrée par sa position dans le texte visible (numéros de versets exclus)
// et par la citation elle-même : si le texte est modifié, on retrouve la citation la plus proche.

export const COLORS = [['jaune', t('Jaune')], ['vert', t('Vert')], ['bleu', t('Bleu')], ['rose', t('Rose')]];

function textNodes(root) {
  const out = [];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.parentElement && n.parentElement.closest('.verse-n') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  let n; while ((n = w.nextNode())) out.push(n);
  return out;
}

export function plainText(root) { return textNodes(root).map(n => n.data).join(''); }

// Position [début, fin[ de la sélection courante dans le texte visible de root (null si hors de root ou vide).
export function selectionOffsets(root) {
  const sel = window.getSelection && window.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
  const r = sel.getRangeAt(0);
  if (!root.contains(r.commonAncestorContainer)) return null;
  let pos = 0, start = null, end = null;
  for (const n of textNodes(root)) {
    let hit = false;
    try { hit = r.intersectsNode(n); } catch { hit = false; }
    if (hit) {
      const s = n === r.startContainer ? r.startOffset : 0;
      const e = n === r.endContainer ? r.endOffset : n.data.length;
      if (e > s) { if (start === null) start = pos + s; end = pos + e; }
    }
    pos += n.data.length;
  }
  if (start === null || end <= start) return null;
  const text = plainText(root);
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  if (end <= start) return null;
  return { start, end, quote: text.slice(start, end) };
}

// Retrouve une annotation dans le texte (même position, sinon occurrence la plus proche de la citation).
export function locate(text, a) {
  if (!a || !a.quote) return null;
  if (text.slice(a.start, a.end) === a.quote) return [a.start, a.end];
  let best = -1, i = text.indexOf(a.quote);
  while (i >= 0) {
    if (best < 0 || Math.abs(i - a.start) < Math.abs(best - a.start)) best = i;
    i = text.indexOf(a.quote, i + 1);
  }
  return best < 0 ? null : [best, best + a.quote.length];
}

// Entoure la portion [start, end[ du texte visible par des éléments créés par make() (un par nœud traversé).
export function wrapRange(root, start, end, make) {
  const made = [];
  let pos = 0;
  for (const n of textNodes(root)) {
    const len = n.data.length;
    const s = Math.max(start, pos) - pos, e = Math.min(end, pos + len) - pos;
    pos += len;
    if (s >= e) continue;
    let mid = n;
    if (s > 0) mid = mid.splitText(s);
    if (e - s < mid.data.length) mid.splitText(e - s);
    if (!mid.data.trim()) continue; // pas de surlignage sur un simple retour à la ligne
    const w = make();
    mid.parentNode.insertBefore(w, mid);
    w.append(mid);
    made.push(w);
  }
  return made;
}

// Minuscules et sans accents, en gardant exactement la même longueur (pour surligner au bon endroit).
export function fold(s) {
  let o = '';
  for (const ch of String(s)) {
    let f = ch;
    if (ch.length === 1) {
      const d = ch.normalize('NFD')[0].toLowerCase();
      if (d.length === 1) f = d;
    }
    o += f;
  }
  return o;
}

// Positions de toutes les occurrences d'un terme (insensible à la casse et aux accents).
export function findAll(text, term) {
  const q = fold(term.trim());
  if (q.length < 2) return [];
  const hay = fold(text), out = [];
  let i = hay.indexOf(q);
  while (i >= 0 && out.length < 500) { out.push([i, i + q.length]); i = hay.indexOf(q, i + q.length); }
  return out;
}
