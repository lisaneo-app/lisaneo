// Origine d'un mot en français (v1.6.1) : l'étymologie du dictionnaire de Strong (« from G25 (ἀγαπάω); ») est écrite
// dans un anglais très régulier. On la traduit par formules, proposition par proposition (séparées par « ; »).
// Une proposition qu'on ne sait pas traduire entièrement (sens libre en anglais) est laissée de côté : rien n'est inventé,
// et l'original anglais reste visible avec la case « Afficher l'anglais ».

// Formules, de la plus longue à la plus courte. « § » = renvoi Strong (H1234 ou G25 suivi éventuellement de sa forme).
const RULES = [
  [/^\s*(\(Aramaic\)\s*)?(or|and)\b/g, (m, a) => (a ? '(araméen) ' : '') + 'aussi écrit'],
  [/\b(an? )?adverb from\b/g, 'adverbe, de'],
  [/\bplural of\b/g, 'pluriel de'],
  [/\ban? diminutive (of|from)\b/g, 'diminutif de'],
  [/\bby contraction (from|for)\b/g, 'par contraction, de'],
  [/\bstrengthened (for|from)\b/g, 'renforcé, de'],
  [/\ba reduplicated and prolonged form of\b/g, 'forme redoublée et allongée de'],
  [/\ban? (presumed|obsolete) form of\b/g, (m, w) => w === 'presumed' ? 'une forme supposée de' : 'une forme inusitée de'],
  [/\(as a particle of union\)/g, '(comme particule d’union)'],
  [/\(as an? negative particle\)/g, '(comme particule négative)'],
  [/\(including its alternate\)/g, '(y compris sa variante)'],
  [/\(in its original sense\)|in its original sense/g, '(dans son sens premier)'],
  [/\bof every gender and number\b/g, 'de tout genre et de tout nombre'],
  [/\ba primitive relative pronoun\b/g, 'pronom relatif primitif'],
  [/\bfrom an unused root of uncertain (meaning|signification)\b/g, 'd’une racine inusitée de sens incertain'],
  [/\bfrom an unused root\b/g, 'd’une racine inusitée'],
  [/\ban unused root\b/g, 'une racine inusitée'],
  [/\bfrom a root corresponding to that of\b/g, 'd’une racine correspondant à celle de'],
  [/\bfrom a root corresponding to\b/g, 'd’une racine correspondant à'],
  [/\bcorresponding to\b/g, 'correspondant à'],
  [/\bfrom a presumed compound of\b/g, 'd’un composé supposé de'],
  [/\bfrom a compound of\b/g, 'd’un composé de'],
  [/\ba presumed compound of\b/g, 'un composé supposé de'],
  [/\ba compound of\b/g, 'un composé de'],
  [/\bfrom a presumed derivative of\b/g, 'd’un dérivé supposé de'],
  [/\bfrom a derivative of\b/g, 'd’un dérivé de'],
  [/\ba presumed derivative of\b/g, 'un dérivé supposé de'],
  [/\ban? derivative of\b/g, 'un dérivé de'],
  [/\bfrom the base of\b/g, 'de la base de'],
  [/\bthe base of\b/g, 'la base de'],
  [/\bfrom the alternate of\b/g, 'de la variante de'],
  [/\bthe alternate of\b/g, 'la variante de'],
  [/\bfrom the same as\b/g, 'de la même origine que'],
  [/\bthe same as\b/g, 'identique à'],
  [/\bfrom another form of\b/g, 'd’une autre forme de'],
  [/\banother form (of|for)\b/g, 'autre forme de'],
  [/\ba prolonged form of\b/g, 'forme allongée de'],
  [/\bprolonged form of\b/g, 'forme allongée de'],
  [/\ba collateral form of\b/g, 'forme parallèle de'],
  [/\ba form of\b/g, 'une forme de'],
  [/\ban? (orthographical )?variation (of|for)\b/g, (m, o) => o ? 'variante orthographique de' : 'variante de'],
  [/\bby reduplication from\b/g, 'par redoublement, de'],
  [/\breduplicated\b/g, 'redoublé'],
  [/\bby transposition for\b/g, 'par transposition, pour'],
  [/\bby permutation for\b/g, 'par permutation, pour'],
  [/\bprolongation for\b/g, 'forme allongée de'],
  [/\b(prolonged|contracted|shortened|strengthened|intensive) from\b/g, (m, w) => ({ prolonged: 'allongé', contracted: 'contracté', shortened: 'abrégé', strengthened: 'renforcé', intensive: 'intensif' })[w] + ', de'],
  [/\ba denominative from\b|\bdenominative from\b/g, 'dénominatif, de'],
  [/\balso as denominative from\b|\balso denominative from\b/g, 'aussi dénominatif, de'],
  [/\bpatronymic(ally|al)? from\b/g, 'patronyme, de'],
  [/\bpatrial from\b/g, 'nom de peuple, de'],
  [/\bordinal from\b/g, 'ordinal, de'],
  [/\bdiminutive (of|from)\b/g, 'diminutif de'],
  [/\bcomparative of\b/g, 'comparatif de'],
  [/\bsuperlative of\b/g, 'superlatif de'],
  [/\bmultiple of\b/g, 'multiple de'],
  [/\bmiddle voice (of|from)\b/g, 'voix moyenne de'],
  [/\b(feminine )?(active |passive )?participle of\b/g, (m, f, a) => 'participe ' + (a ? (a.trim() === 'active' ? 'actif ' : 'passif ') : '') + (f ? 'féminin ' : '') + 'de'],
  [/\badverb from\b/g, 'adverbe, de'],
  [/\badverb of\b/g, 'adverbe de'],
  [/\bfeminine (of|from)\b/g, 'féminin de'],
  [/\bmasculine (of|from)\b/g, 'masculin de'],
  [/\bneuter (of|from)\b/g, 'neutre de'],
  [/\bplural (of|from)\b/g, 'pluriel de'],
  [/\bdual (of|from)\b/g, 'duel de'],
  [/\bakin to\b/g, 'apparenté à'],
  [/\bidentical with\b/g, 'identique à'],
  [/\ban apparently primary verb\b/g, 'verbe apparemment primaire'],
  [/\ba primitive root\b/g, 'racine primitive'],
  [/\ba primitive (word|particle)\b/g, (m, w) => w === 'word' ? 'mot primitif' : 'particule primitive'],
  [/\ba primary (verb|word|particle|preposition|number|numeral)\b/g, (m, w) => ({ verb: 'verbe primaire', word: 'mot primaire', particle: 'particule primaire', preposition: 'préposition primaire', number: 'nombre primaire', numeral: 'nombre primaire' })[w]],
  [/\bof (Hebrew|Chaldee|foreign|Latin|Persian|Egyptian|uncertain) (origin|derivation)\b/g, (m, a, o) => (o === 'origin' ? 'd’origine ' : 'de dérivation ') + ({ Hebrew: 'hébraïque', Chaldee: 'chaldéenne', foreign: 'étrangère', Latin: 'latine', Persian: 'perse', Egyptian: 'égyptienne', uncertain: 'incertaine' })[a]],
  [/\bof uncertain affinity\b/g, 'de parenté incertaine'],
  [/\(Aramaic\)/g, '(araméen)'],
  [/\(feminine\)/g, '(féminin)'],
  [/\(masculine\)/g, '(masculin)'],
  [/\((shortened|shorter|fully|contracted)\)/g, (m, w) => '(' + ({ shortened: 'abrégé', shorter: 'plus court', fully: 'forme pleine', contracted: 'contracté' })[w] + ')'],
  [/\(intensive\)/g, '(intensif)'],
  [/\bwith the article\b/g, 'avec l’article'],
  [/\b(probably|perhaps|apparently|properly|also)\b/g, (m, w) => ({ probably: 'probablement', perhaps: 'peut-être', apparently: 'apparemment', properly: 'proprement', also: 'aussi' })[w]],
  [/\bcompare\b/g, 'comparer'],
  [/\bfrom\b/g, 'de'],
  [/\bfor\b/g, 'pour'],
  [/\band\b/g, 'et'],
  [/\bor\b/g, 'ou'],
  [/\bwith\b/g, 'avec'],
  [/\bof\b/g, 'de']
];
const REF = /([HG])0*(\d+)([A-Za-z]?)(\s*\([^()]*\))?/g;
const NON_LATIN = /[Ͱ-Ͽἀ-῿֐-׿יִ-ﭏ]/;

// Traduit une proposition, ou renvoie null si un mot anglais y reste.
function clause(s) {
  const refs = [];
  // Renvoi Strong (avec sa forme hébraïque ou grecque entre parenthèses) → jeton « §n ».
  let x = s.replace(REF, (m, l, n, suf, form) => { refs.push(l + n + suf + (form && NON_LATIN.test(form) ? form : '')); return ' §' + (refs.length - 1) + ' '; });
  // Formes hébraïques ou grecques isolées (« or אֲבִי ») → jetons aussi.
  const words = [];
  x = x.replace(/[Ͱ-Ͽἀ-῿֐-׿יִ-ﭏ][^\s;,()]*(?:\s+[Ͱ-Ͽἀ-῿֐-׿יִ-ﭏ][^\s;,()]*)*/g, m => { words.push(m); return ' ¤' + (words.length - 1) + ' '; });
  const done = [];
  for (const [re, to] of RULES) x = x.replace(re, (...a) => { done.push(typeof to === 'function' ? to(...a) : to); return ' ¦' + (done.length - 1) + ' '; });
  if (/[A-Za-z]/.test(x.replace(/[¦§¤]\d+/g, ''))) return null;
  return x.replace(/¦(\d+)/g, (m, i) => done[i]).replace(/§(\d+)/g, (m, i) => refs[i]).replace(/¤(\d+)/g, (m, i) => words[i])
    .replace(/\s+/g, ' ').replace(/\s+([,)])/g, '$1').replace(/\(\s+/g, '(').trim()
    .replace(/\bde ([aeiouéêAEIOU])/g, 'd’$1').replace(/\bde le\b/g, 'du');
}

// Origine en français, ou null si rien n'a pu être traduit. Les propositions intraduisibles sont omises.
export function frOrigin(dr) {
  const s = String(dr || '').trim();
  if (!s) return null;
  const parts = s
    .replace(/lemma .*? corrected to \S+/g, '') // notes de correction des éditeurs numériques
    .split(/;\s*/).map(cut).filter(Boolean);
  const out = [];
  for (const p of parts) { const f = clause(p); if (f) out.push(f); }
  if (!out.length || !clause(parts[0]) && !out.some(o => /[HG]\d/.test(o))) return null;
  let txt = out.join(' ; ');
  // Parenthèse fermante orpheline (la proposition coupée l'avait ouverte).
  while ((txt.match(/\)/g) || []).length > (txt.match(/\(/g) || []).length && txt.endsWith(')')) txt = txt.slice(0, -1);
  return txt; // en minuscule : se lit après « Origine : »
}
// Une nuance de sens rédigée librement (« in the sense of covering », « meaning to scream ») n'est pas traduite :
// la proposition s'arrête juste avant.
function cut(p) {
  p = p.trim();
  const m = /\s(?:\(?in (?:the|its) (?:\w+ )?sense of|\(?in its derivative sense|meaning\b|\(?through the idea of|with (?:a |directive )?(?:particle|enclitic)|, i\.e\.|, but\b|\(only in\b|signifying\b)/.exec(p);
  if (m && m.index > 0) p = p.slice(0, m.index);
  return p.trim().replace(/[,.(]$/, '').trim();
}

// Renvois Strong cités dans l'origine (« H2616 », « G25 »), pour les montrer même quand la phrase reste intraduisible.
export const originRefs = dr => [...String(dr || '').matchAll(/([HG])0*(\d+)([A-Za-z]?)/g)].map(m => m[1] + m[2] + m[3]);
