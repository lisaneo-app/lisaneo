// Analyse de texte « sans IA » : découpage, mots-clés, phrases importantes, textes à trous.
import { t as tr } from './i18n.js';
const STOP = new Set(('a à afin ai aie aient aies ait alors après as au aucun aussi autre autres aux avaient avais avait avant avec avez aviez avions avoir avons ayant ayez ayons bien c ça car ce ceci cela celle celles celui ces cet cette ceux chacun chaque chez ci comme comment d dans de des devant donc dont du elle elles en encore entre es est et étaient étais était étant été êtes étions être eu eue eues eurent eus eût eux fait faire fais fut fût furent hors ici il ils j je jusqu jusque l la là le les leur leurs lui m ma mais me même mêmes mes moi mon n ne ni non nos notre nous on ont ou où par parce pas peu peut plus plutôt pour pourquoi qu quand que quel quelle quelles quels qui quoi s sa sans se sera seront ses si sien son sont sous soyez suis sur t ta te tes toi ton tous tout toute toutes très tu un une unes uns vers voici voilà vos votre vous y ô point ainsi lorsque afin celui-ci celle-ci cependant toutefois aussi lui-même elle-même eux-mêmes dit dire voici voilà sera serai seras serez serons avoit fut afin car tandis puis ceux-ci celles-ci quiconque quelque quelques aucune nul nulle autant tel telle tels telles leurs vers ou' ).split(/\s+/));
// Mots vides anglais (v0.8) : l'analyse sans IA fonctionne aussi pour les textes en anglais.
const STOP_EN = 'about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers herself him himself his how if in into is it its itself just let me more most my myself no nor not now of off on once only or other our ours ourselves out over own same shall she should so some such than that the their theirs them themselves then there these they this those through thou thee thy thine to too under until unto up upon very was we were what when where which while who whom why will with would ye yet you your yours yourself yourselves hath doth shalt unto saith said one also every even may might must us'.split(' ');
for (const w of STOP_EN) STOP.add(w);

export function normalize(t) {
  return String(t || '').replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

export function paragraphs(text) {
  return normalize(text).split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
}

export function sentences(text) {
  // les numéros de versets en début de ligne (« 16 Car Dieu… ») ne font pas partie des phrases
  const t = normalize(text).replace(/^\d{1,3}\s+/gm, '').replace(/\n+/g, ' ');
  const parts = t.match(/[^.!?;:…]+[.!?;:…]+["»”)]?|[^.!?;:…]+$/g) || [];
  return parts.map(s => s.trim()).filter(s => s.split(/\s+/).length >= 4);
}

export function words(text) {
  return (normalize(text).toLowerCase().match(/[a-zàâäçéèêëîïôöùûüÿœæ'-]+/gi) || [])
    .map(w => w.replace(/^[a-z]'/i, '').replace(/^(qu|jusqu|lorsqu|puisqu)'/i, '').replace(/^-+|-+$/g, ''))
    .filter(Boolean);
}

export function isStop(w) { return STOP.has(w.toLowerCase()) || w.length < 3 || /^\d+$/.test(w); }

// Mots-clés par fréquence (avec léger bonus pour les mots longs et les majuscules dans le texte).
export function keywords(text, n = 12) {
  const freq = new Map();
  // Noms propres probables : mots à majuscule qui ne commencent pas une phrase (sans « lookbehind », pour les vieux Safari).
  const caps = new Set();
  for (const s of normalize(text).split(/[.!?\n]+/)) {
    const ws = s.trim().split(/\s+/).slice(1);
    for (const w of ws) if (/^[A-ZÀÂÉÈÊÎÔÛÇ][a-zàâäçéèêëîïôöùûüÿ]{2,}/.test(w)) caps.add(w.toLowerCase().replace(/[^a-zàâäçéèêëîïôöùûüÿ-]/g, ''));
  }
  for (const w of words(text)) {
    if (isStop(w)) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  return [...freq.entries()]
    .map(([w, f]) => [w, f * (1 + Math.min(w.length, 12) / 12) * (caps.has(w) ? 1.3 : 1)])
    .sort((a, b) => b[1] - a[1]).slice(0, n).map(([w]) => w);
}

// Phrases les plus représentatives (score = somme des fréquences de leurs mots-clés), dans l'ordre du texte.
export function keySentences(text, n = 6) {
  const ss = sentences(text);
  if (ss.length <= n) return ss;
  const kws = keywords(text, 30);
  const weight = new Map(kws.map((k, i) => [k, 30 - i]));
  const scored = ss.map((s, i) => {
    const ws = words(s);
    const sc = ws.reduce((a, w) => a + (weight.get(w) || 0), 0) / Math.sqrt(ws.length + 1);
    return { s, i, sc };
  });
  return scored.sort((a, b) => b.sc - a.sc).slice(0, n).sort((a, b) => a.i - b.i).map(x => x.s);
}

// Crée un texte à trous : choisit le mot-clé le plus important présent dans la phrase.
export function cloze(sentence, kws) {
  const ws = sentence.match(/[A-Za-zÀ-ÿœæ'-]+/g) || [];
  let target = null;
  for (const k of kws) {
    const found = ws.find(w => w.toLowerCase().replace(/^[a-z]'/i, '') === k);
    if (found) { target = found.replace(/^[a-z]'/i, ''); break; }
  }
  if (!target) {
    const cands = ws.filter(w => !isStop(w.toLowerCase()) && w.length > 4);
    if (!cands.length) return null;
    target = cands.sort((a, b) => b.length - a.length)[0];
  }
  const esc = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('(^|[^A-Za-zÀ-ÿ])' + esc + '(?![A-Za-zÀ-ÿ])');
  if (!re.test(sentence)) return null;
  return { question: sentence.replace(re, '$1_____'), answer: target };
}

export function wordCount(text) { return (normalize(text).match(/\S+/g) || []).length; }

export function readingMinutes(text) { return Math.max(1, Math.round(wordCount(text) / 200)); }

// Extrait un objet/tableau JSON d'une réponse d'IA (tolère du texte autour ou des balises ```).
export function extractJSON(s) {
  if (!s) throw new Error(tr('Réponse vide'));
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fence ? fence[1] : s;
  const start = body.search(/[\[{]/);
  if (start < 0) throw new Error(tr('Aucun JSON trouvé dans la réponse'));
  const open = body[start], close = open === '{' ? '}' : ']';
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < body.length; i++) {
    const c = body[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === open) depth++;
    else if (c === close) { depth--; if (depth === 0) return JSON.parse(body.slice(start, i + 1)); }
  }
  throw new Error(tr('JSON incomplet dans la réponse'));
}

// Similarité grossière entre deux réponses (pour corriger une saisie libre sans IA).
export function similar(a, b) {
  const n = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const x = n(a), y = n(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const m = Array.from({ length: x.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= y.length; j++) m[0][j] = j;
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++)
    m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
  return 1 - m[x.length][y.length] / Math.max(x.length, y.length);
}
