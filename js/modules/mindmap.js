import { h, icon, toast, download } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { keywords, sentences, extractJSON } from '../core/text.js';
import { loadOutput, saveOutput, aiButton, runAI, docContext, editText } from './common.js';

// Arbre : { label, children: [...] }. Représentation texte pour l'édition : une ligne par idée, deux espaces par niveau.
export function toOutline(node, depth = 0) {
  return ['  '.repeat(depth) + '- ' + node.label, ...(node.children || []).flatMap(c => toOutline(c, depth + 1))].join('\n');
}
export function fromOutline(text) {
  const root = { label: '', children: [] };
  const stack = [{ node: root, depth: -1 }];
  for (const raw of text.split('\n')) {
    if (!raw.trim()) continue;
    const depth = Math.floor((raw.match(/^\s*/)[0].replace(/\t/g, '  ').length) / 2);
    const node = { label: raw.trim().replace(/^[-*•]\s*/, '').slice(0, 120), children: [] };
    while (stack.length > 1 && stack[stack.length - 1].depth >= depth) stack.pop();
    stack[stack.length - 1].node.children.push(node);
    stack.push({ node, depth });
  }
  return root.children.length === 1 ? root.children[0] : { label: t('Carte mentale'), children: root.children };
}

function auto(doc) {
  const kws = keywords(doc.content, 6);
  const ss = sentences(doc.content);
  return {
    label: doc.title.slice(0, 60),
    children: kws.map(k => {
      const related = ss.filter(s => s.toLowerCase().includes(k)).slice(0, 2);
      return {
        label: k[0].toUpperCase() + k.slice(1),
        children: related.map(s => {
          // extrait lisible : 7 premiers mots de la phrase, en partant du mot-clé s'il est loin
          const ws = s.split(/\s+/);
          const i = Math.max(0, ws.findIndex(w => w.toLowerCase().includes(k)) - 2);
          const part = ws.slice(i, i + 7).join(' ').replace(/[,;:.]+$/, '');
          return { label: (i > 0 ? '… ' : '') + part + (i + 7 < ws.length ? ' …' : ''), children: [] };
        })
      };
    })
  };
}

const aiPrompt = doc => docContext(doc) + '\n\n' + t(`Construis une carte mentale de ce texte : une idée centrale, 4 à 7 branches principales, et 2 à 4 sous-idées par branche (libellés très courts, 2 à 6 mots).
Réponds uniquement avec ce JSON : {"label":"idée centrale","children":[{"label":"branche","children":[{"label":"sous-idée","children":[]}]}]}`);

export function sanitize(n, d = 0) {
  if (!n || typeof n !== 'object') return null;
  return { label: String(n.label || '').slice(0, 120) || '…', children: d > 3 ? [] : (n.children || []).map(c => sanitize(c, d + 1)).filter(Boolean).slice(0, 10) };
}

const COLORS = ['#3F51B5', '#2EC4B6', '#FF8A65', '#7E57C2', '#26A69A', '#EC407A', '#5C6BC0', '#FFA726'];

// Dessin SVG : racine au centre-gauche, branches en arbre horizontal.
export function drawMap(tree) {
  const NS = 'http://www.w3.org/2000/svg';
  const charW = 7.2, padX = 12, nodeH = 32, gapY = 10, gapX = 46;
  const maxChars = Math.floor((260 - padX * 2) / charW);
  const wrap = (label, mc = maxChars) => { const parts = []; let cur = '';
    for (const w of label.split(' ')) { if ((cur + ' ' + w).trim().length > mc && cur) { parts.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
    parts.push(cur); return parts; };
  const measure = (n, d = 0) => {
    const cw = d === 0 ? 9 : charW; // la racine est en gras et plus grande
    n._parts = wrap(n.label, Math.floor((260 - padX * 2) / cw));
    n._w = Math.min(260, Math.max(60, Math.max(...n._parts.map(p => p.length)) * cw + padX * 2));
    n._h = Math.max(nodeH, n._parts.length * 16 + 16);
    const kids = n.children || [];
    n._sub = kids.length ? Math.max(n._h, kids.reduce((a, c) => a + measure(c, d + 1) + gapY, -gapY)) : n._h;
    return n._sub;
  };
  measure(tree);
  const colW = [];
  const depthW = (n, d) => { colW[d] = Math.max(colW[d] || 0, n._w); (n.children || []).forEach(c => depthW(c, d + 1)); };
  depthW(tree, 0);
  const xs = colW.reduce((acc, w, i) => { acc.push(i ? acc[i - 1] + colW[i - 1] + gapX : 20); return acc; }, []);
  const totalW = xs[xs.length - 1] + colW[colW.length - 1] + 20;
  const totalH = tree._sub + 40;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${totalW} ${totalH}`); svg.setAttribute('width', totalW); svg.setAttribute('height', totalH);
  svg.setAttribute('xmlns', NS); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', t('Carte mentale : ') + tree.label);
  const gLinks = document.createElementNS(NS, 'g'), gNodes = document.createElementNS(NS, 'g');
  svg.append(gLinks, gNodes);
  const place = (n, d, top, color) => {
    const x = xs[d], y = top + n._sub / 2 - n._h / 2;
    const c = d === 0 ? COLORS[0] : color;
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'mm-node' + (d === 0 ? ' mm-root' : ''));
    const r = document.createElementNS(NS, 'rect');
    Object.entries({ x, y, width: n._w, height: n._h, rx: d === 0 ? 14 : 10, stroke: c }).forEach(([k, v]) => r.setAttribute(k, v));
    r.style.fill = d === 0 ? c : d === 1 ? c + '22' : 'var(--surface)';
    g.append(r);
    const parts = n._parts;
    parts.forEach((p, i) => {
      const el = document.createElementNS(NS, 'text');
      el.setAttribute('x', x + padX); el.setAttribute('y', y + (n._h - parts.length * 16) / 2 + 12 + i * 16);
      el.textContent = p; g.append(el);
    });
    gNodes.append(g);
    let childTop = top + (n._sub - (n.children || []).reduce((a, k) => a + k._sub + gapY, -gapY)) / 2;
    (n.children || []).forEach((k, i) => {
      const kc = d === 0 ? COLORS[(i + 1) % COLORS.length] : c;
      const ky = childTop + k._sub / 2;
      const path = document.createElementNS(NS, 'path');
      const x1 = x + n._w, y1 = y + n._h / 2, x2 = xs[d + 1];
      path.setAttribute('d', `M${x1},${y1} C${x1 + gapX / 2},${y1} ${x2 - gapX / 2},${ky} ${x2},${ky}`);
      path.setAttribute('fill', 'none'); path.setAttribute('stroke', kc); path.setAttribute('stroke-width', d === 0 ? 2.5 : 1.6); path.setAttribute('opacity', '.7');
      gLinks.append(path);
      place(k, d + 1, childTop, kc);
      childTop += k._sub + gapY;
    });
  };
  place(tree, 0, 20, COLORS[0]);
  return svg;
}

export default {
  id: 'carte', label: t('Carte mentale'), icon: 'map',
  desc: t('Visualisez les idées du texte et leurs liens. Faites défiler la carte sur téléphone.'),
  async render(el, { doc, ai }) {
    let data = await loadOutput(doc.id, 'carte');
    const view = h('div');
    const draw = () => {
      view.replaceChildren();
      if (!data || !data.tree) { view.append(h('div', { class: 'card empty' }, icon('map', 40), h('p', {}, t('Aucune carte mentale pour le moment.')))); return; }
      const svg = drawMap(JSON.parse(JSON.stringify(data.tree)));
      const wrapBox = h('div', { class: 'mindmap-wrap fit' }, svg);
      const zoomBtn = h('button', { class: 'btn ghost', onclick: () => { const fit = wrapBox.classList.toggle('fit'); zoomBtn.textContent = fit ? t('Agrandir') : t('Vue d’ensemble'); } }, t('Agrandir'));
      view.append(wrapBox,
        h('div', { class: 'row no-print', style: { marginTop: '12px' } },
          h('button', { class: 'btn', onclick: async () => {
            const txt = await editText(t('Modifier la carte'), toOutline(data.tree), t('Une idée par ligne. Ajoutez deux espaces devant une ligne pour en faire une sous-idée de la ligne au-dessus.'));
            if (txt !== null && txt.trim()) { data = { tree: fromOutline(txt), source: 'manuel', at: Date.now() }; await saveOutput(doc.id, 'carte', data); draw(); }
          } }, icon('edit', 18), t('Modifier')),
          h('button', { class: 'btn', onclick: () => {
            const clone = svg.cloneNode(true);
            const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
            style.textContent = 'text{font-family:Inter,Arial,sans-serif;font-size:13px;fill:#1F2333}.mm-root text{fill:#fff;font-weight:700;font-size:15px}';
            clone.prepend(style);
            clone.innerHTML = clone.innerHTML.replace(/var\(--surface\)/g, '#FFFFFF');
            download(doc.title.replace(/[^\wÀ-ÿ -]/g, '') + t(' - carte mentale.svg'), new XMLSerializer().serializeToString(clone), 'image/svg+xml');
          } }, icon('download', 18), t('Télécharger (SVG)')),
          zoomBtn));
      // Ajustée à l'écran si elle reste lisible, sinon taille réelle avec défilement
      const natural = +svg.getAttribute('width');
      const avail = Math.min(window.innerWidth - 40, 920);
      if (natural > avail * 1.4) wrapBox.classList.remove('fit');
      zoomBtn.textContent = wrapBox.classList.contains('fit') ? t('Agrandir') : t('Vue d’ensemble');
    };
    el.append(h('div', { class: 'row no-print', style: { marginBottom: '14px' } },
      h('button', { class: 'btn primary', onclick: async () => { data = { tree: auto(doc), source: 'auto', at: Date.now() }; await saveOutput(doc.id, 'carte', data); draw(); } }, t('Générer (sans IA)')),
      aiButton(ai, t('Carte avec l’IA'), async () => {
        const txt = await runAI(view, aiPrompt(doc));
        if (!txt) return;
        try {
          const tree = sanitize(extractJSON(txt));
          if (!tree || !tree.children.length) throw new Error(t('carte vide'));
          data = { tree, source: 'ai', at: Date.now() }; await saveOutput(doc.id, 'carte', data); draw();
        } catch (e) { toast(t('Réponse de l’IA illisible (') + e.message + t('). Réessayez.'), 'error'); }
      })), view);
    draw();
  }
};
