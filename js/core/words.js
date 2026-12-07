// Mots des langues bibliques (v0.9) : texte hébreu, araméen et grec mot à mot, lexiques et occurrences.
// Données libres : STEPBible.org (Tyndale House, CC BY 4.0) et dictionnaire de Strong (domaine public,
// version JSON OpenScriptures sous CC BY-SA). Fichiers dans data/words/ (fabriqués par data/words-build.js) :
//   b/<livre>.json    les mots de chaque verset : [forme, translittération, sens en contexte (anglais), clé Strong]
//   e/<H|G><n>.json   les fiches des mots, par tranche de 250 numéros Strong
//   index-H.json / index-G.json   la liste des mots (pour la recherche), du plus fréquent au plus rare
// Français (v0.9.2, fabriqués par data/words-fr-build.py) : Louis Segond 1910 (domaine public) avec les numéros Strong
// affectés par « Concordances et Traductions de la Bible » (concordance.bible) :
//   f/<livre>.json    pour chaque verset, le mot de la Segond qui traduit chaque mot hébreu ou grec (même ordre que b/)
//   t/<H|G><n>.json   pour chaque mot, ses traductions dans la Segond (total et par ensemble de livres)
//   fr-H.json / fr-G.json   les 3 traductions les plus fréquentes (listes et recherche en français)
//   d/<H|G><n>.json         définitions françaises (v1.6.1, data/words-defs-build.py)
//   fr-plus.json            traductions françaises rédigées pour les 161 mots sans équivalent Segond aligné (v1.6.1)
// Chaque fichier est téléchargé seulement quand on en a besoin, puis gardé hors ligne par le service worker.
import { t, LANG } from './i18n.js';
import { bookName, defaultTranslation } from './bible.js';
import { all, put, get, getSetting, setSetting } from './store.js';
import { newCard } from './srs.js';

const cache = new Map();
function load(path) {
  if (!cache.has(path)) cache.set(path, fetch('data/words/' + path).then(r => {
    if (!r.ok) throw new Error(t('Données des langues bibliques indisponibles (') + r.status + ').');
    return r.json();
  }).catch(e => { cache.delete(path); throw /\(\d+\)/.test(e.message) ? e : new Error(t('Données des langues bibliques indisponibles hors connexion. Elles se chargent une fois, puis restent disponibles.')); }));
  return cache.get(path);
}

export const bookWords = book => load(`b/${book}.json`);
export const wordIndex = lang => load(`index-${lang}.json`);
// Français : chargé à part, la page reste utilisable si ces fichiers manquent (hors connexion).
export const bookFr = book => load(`f/${book}.json`).catch(() => ({}));
// v1.6.1 : fr-plus.json complète les mots que la Segond ne traduit pas mot pour mot (pronoms suffixes hébreux, οἶδα…).
const frPlus = () => load('fr-plus.json').catch(() => ({}));
const FRG = {};
export const frGlosses = lang => FRG[lang] || (FRG[lang] = Promise.all([load(`fr-${lang}.json`).catch(() => ({})), frPlus()])
  .then(([a, p]) => {
    if (!Object.keys(a).length) delete FRG[lang]; // hors connexion : on réessaiera la prochaine fois
    const o = { ...a }; for (const k in p) if (k[0] === lang && !o[k]) o[k] = p[k]; return o;
  }));
export async function frEntry(key) {
  try { return (await load(`t/${key[0]}${Math.floor(+key.slice(1, 5) / 250)}.json`))[key] || null; } catch { return null; }
}
// Concordance (v0.9.3) : c/<H|G><n>.json → { clé: { w: [traductions Segond], c: "0a1.." } } ;
// un caractère par verset (même ordre que les occurrences) : rang de la traduction en base 36, « . » sans mot, « z » autre.
export async function concEntry(key) {
  try { return (await load(`c/${key[0]}${Math.floor(+key.slice(1, 5) / 250)}.json`))[key] || null; } catch { return null; }
}
// Définitions françaises (v1.6.1) : d/<H|G><n>.json → { clé: [[définition, « r » relue | « a » traduction automatique], …] }.
export async function frDefs(key) {
  try { return (await load(`d/${key[0]}${Math.floor(+key.slice(1, 5) / 250)}.json`))[key] || []; } catch { return []; }
}
export const DEF_SOURCE = 'Définitions françaises : projet « Bible Strong » (Joel237-code/bible-strong), adaptations de STEPBible TBESG / Abbott-Smith (CC BY 4.0), du LSJ (Perseus, CC BY-SA 4.0) et du dictionnaire de Strong (Open Scriptures, CC BY-SA 3.0).';
export const frGloss = async key => key ? ((await frGlosses(key[0]))[key] || '') : '';

// Affichage de l'anglais (case « Afficher l'anglais ») : par défaut, tout est en français ; en anglais si l'appli est en anglais.
let SHOW_EN = null;
export async function loadShowEn() { if (SHOW_EN === null) SHOW_EN = !!(await getSetting('local:words:en', false)); return showEn(); }
export const showEn = () => LANG !== 'fr' || !!SHOW_EN;
export const frMode = () => LANG === 'fr' && !SHOW_EN;
export async function setShowEn(v) { SHOW_EN = !!v; await setSetting('local:words:en', !!v); }

// Translittération à la française : « sh » → « ch », « u » → « ou », « e » ouvert → « é », « ch » (ח) → « h », « ē/ō » → « ê/ô »…
export function frTranslit(s, key) {
  s = String(s || '');
  if (!s) return s;
  if ((key || 'H')[0] === 'G') return s.replace(/ch/g, 'kh').replace(/Ch/g, 'Kh').replace(/ē/g, 'ê').replace(/ō/g, 'ô').replace(/Ē/g, 'Ê').replace(/Ō/g, 'Ô').replace(/᾽/g, '’');
  return s.split(/([\s-]+)/).map(w => /^[\s-]+$/.test(w) ? w : frHeb(w)).join('');
}
function frHeb(w) {
  const cap = /^'?[A-Z]/.test(w);
  w = w.toLowerCase().replace(/\./g, '').replace(/^'+|'+$/g, '');
  // unités : digrammes d'abord (ch = ח → h, sh → ch, kh, tz → ts)
  const units = [];
  for (let i = 0; i < w.length;) {
    const two = w.slice(i, i + 2);
    if (two === 'ch') { units.push('h'); i += 2; } else if (two === 'sh') { units.push('ch'); i += 2; }
    else if (two === 'kh') { units.push('kh'); i += 2; } else if (two === 'tz') { units.push('ts'); i += 2; }
    else { units.push(w[i]); i++; }
  }
  const vow = u => u.length === 1 && 'aeiou'.includes(u);
  let out = '';
  units.forEach((u, i) => {
    const next = units[i + 1], after = units[i + 2], prev = units[i - 1];
    if (u === 'e') { out += (next === undefined || next === "'" || (!vow(next) && after !== undefined && (vow(after) || after === "'"))) ? 'é' : 'e'; return; }
    if (u === 'u') { out += prev === 'o' ? 'u' : 'ou'; return; }
    if (u === 'i' && prev === 'a') { out += 'ï'; return; }
    if (u === 'g' && next && 'ei'.includes(next[0])) { out += 'gu'; return; }
    if (u === 's' && prev && vow(prev) && next && vow(next)) { out += 'ss'; return; }
    out += u;
  });
  return cap ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}
export const translit = (s, key) => frMode() ? frTranslit(s, key) : s;

// « H7225 », « h 7225 », « G26 », « g0026a » → clé normalisée (H7225, G0026A), sinon null.
export function normKey(s) {
  const m = /^\s*([HGhg])\s*0*(\d{1,5})\s*([A-Za-z]?)\s*$/.exec(String(s || ''));
  return m ? m[1].toUpperCase() + m[2].padStart(4, '0') + m[3].toUpperCase() : null;
}
// Numéro Strong lisible : H7225, G26 (sans les zéros de tête).
export const strongLabel = k => k ? k[0] + String(+k.slice(1, 5)) + k.slice(5) : '';

export const decodeOcc = s => { let p = 0; return String(s || '').split('.').filter(Boolean).map(x => { p += parseInt(x, 16); return p; }); };
export const vidParts = id => ({ b: Math.floor(id / 1e6), c: Math.floor(id / 1e3) % 1000, v: id % 1000 });
// Numérotation des versets : les données suivent la numérotation anglaise (King James). Certaines Bibles françaises
// suivent la numérotation hébraïque : titres des Psaumes numérotés (Segond 1910, Darby) et, pour Darby, tout l'Ancien Testament.
export const hebrewNumbering = (tr, book) => book <= 39 && (tr === 'darby' || (book === 19 && tr !== 'kjv' && tr !== 'martin'));
let VMAP = null;
export const loadVmap = () => load('vmap.json').then(m => (VMAP = m));
// Référence d'un verset (identifiant anglais) dans la numérotation de la traduction tr.
export function localParts(id, tr) {
  const p = vidParts(id);
  if (tr && VMAP && hebrewNumbering(tr, p.b)) {
    const hk = (VMAP[p.b] || {})[p.c + '.' + p.v];
    if (hk) { const [c, v] = hk.split('.').map(Number); return { b: p.b, c, v }; }
  }
  return p;
}
export const vidLabel = (id, tr) => { const { b, c, v } = localParts(id, tr); return bookName(b - 1) + ' ' + c + ':' + v; };
// Mots d'un verset donné dans la numérotation de la traduction tr.
export function verseWords(words, c, v, tr, book) {
  if (hebrewNumbering(tr, book) && words._h && words._h[c + '.' + v]) { const [k, a, z] = words._h[c + '.' + v]; return (words[k] || []).slice(a, z); }
  return words[c + '.' + v] || [];
}
// Mots français (Segond) du même verset, dans le même ordre que verseWords.
export function verseFr(fr, words, c, v, tr, book) {
  if (hebrewNumbering(tr, book) && words._h && words._h[c + '.' + v]) { const [k, a, z] = words._h[c + '.' + v]; return (fr[k] || []).slice(a, z); }
  return fr[c + '.' + v] || [];
}
export const FR_SOURCE = 'Mots français : Louis Segond 1910 (domaine public). Numéros Strong affectés par Concordances et Traductions de la Bible (concordance.bible).';

export async function entry(key) {
  const k = normKey(key);
  if (!k) return null;
  const shard = await load(`e/${k[0]}${Math.floor(+k.slice(1, 5) / 250)}.json`);
  // Numéro sans lettre (H2617) : on prend la première variante du lexique (H2617A) si besoin.
  const e = shard[k] || (k.length === 5 ? shard[k + 'A'] : null);
  if (!e) return null;
  if (!e.occ) e.occ = decodeOcc(e.o);
  return { key: shard[k] ? k : k + 'A', ...e };
}

// Langue d'après le code de grammaire du lexique (H: hébreu, A: araméen, G: grec, N: nom propre).
export function wordLang(e) {
  const m = String(e.m || '');
  if (e.key && e.key[0] === 'G') return 'grc';
  return m.startsWith('A:') ? 'arc' : 'he';
}
export const langLabel = e => ({ he: t('Hébreu'), arc: t('Araméen'), grc: t('Grec') })[wordLang(e)];

export function kindLabel(e) {
  const m = String(e.m || '');
  if (m.startsWith('N:')) return t('nom propre');
  const p = m.split(':')[1] || '';
  if (/^V/.test(p)) return t('verbe');
  if (/^N/.test(p)) return t('nom');
  if (/^A(-|$|\s|\/)/.test(p)) return t('adjectif');
  if (/^(Adv|ADV)/.test(p)) return t('adverbe');
  if (/^(Prep|PREP)/.test(p)) return t('préposition');
  if (/^(Conj|CONJ)/.test(p)) return t('conjonction');
  return t('mot grammatical');
}
// Mots « pleins » (noms, verbes, adjectifs) : ceux qui valent une flashcard.
export const isContentWord = m => /^[HAG]:(N|V|A)(-|$|\s|\/)/.test(String(m || ''));

// Grands ensembles de livres (numéros 1 à 66).
export const SECTIONS = [
  { t: 'ot', label: 'Pentateuque', from: 1, to: 5 },
  { t: 'ot', label: 'Livres historiques', from: 6, to: 17 },
  { t: 'ot', label: 'Livres poétiques et de sagesse', from: 18, to: 22 },
  { t: 'ot', label: 'Prophètes', from: 23, to: 39 },
  { t: 'nt', label: 'Évangiles', from: 40, to: 43 },
  { t: 'nt', label: 'Actes', from: 44, to: 44 },
  { t: 'nt', label: 'Épîtres de Paul', from: 45, to: 57 },
  { t: 'nt', label: 'Épîtres générales', from: 58, to: 65 },
  { t: 'nt', label: 'Apocalypse', from: 66, to: 66 }
];

// Passages prophétiques et eschatologiques (liste indicative) : [livre, chapitre, verset] de début et de fin.
const ESCHATO = [
  [19, 2, 1, 19, 2, 12], [19, 110, 1, 19, 110, 7],
  [23, 2, 1, 23, 2, 5], [23, 11, 1, 23, 11, 16], [23, 24, 1, 23, 27, 13], [23, 65, 17, 23, 66, 24],
  [26, 37, 1, 26, 48, 35], [27, 2, 31, 27, 2, 45], [27, 7, 1, 27, 12, 13], [29, 2, 28, 29, 3, 21],
  [30, 9, 11, 30, 9, 15], [33, 4, 1, 33, 4, 8], [36, 1, 14, 36, 1, 18], [36, 3, 8, 36, 3, 20],
  [38, 12, 1, 38, 14, 21], [39, 3, 1, 39, 4, 6],
  [40, 24, 1, 40, 25, 46], [41, 13, 1, 41, 13, 37], [42, 17, 20, 42, 17, 37], [42, 21, 5, 42, 21, 36],
  [43, 5, 25, 43, 5, 29], [43, 14, 1, 43, 14, 3], [44, 1, 6, 44, 1, 11], [44, 3, 19, 44, 3, 21],
  [45, 8, 18, 45, 8, 25], [45, 11, 25, 45, 11, 27], [46, 15, 1, 46, 15, 58], [47, 5, 1, 47, 5, 10],
  [50, 3, 20, 50, 3, 21], [52, 4, 13, 52, 5, 11], [53, 1, 5, 53, 2, 12], [55, 3, 1, 55, 3, 5], [55, 4, 1, 55, 4, 8],
  [58, 9, 27, 58, 9, 28], [58, 12, 25, 58, 12, 29], [59, 5, 7, 59, 5, 9], [60, 1, 3, 60, 1, 7], [60, 4, 7, 60, 4, 7],
  [61, 3, 1, 61, 3, 18], [62, 2, 18, 62, 2, 28], [62, 3, 2, 62, 3, 3], [65, 1, 14, 65, 1, 15], [66, 1, 1, 66, 22, 21]
].map(([b, c, v, b2, c2, v2]) => [b * 1e6 + c * 1e3 + v, b2 * 1e6 + c2 * 1e3 + v2]);
export const isEschato = id => ESCHATO.some(([a, z]) => id >= a && id <= z);
export const ESCHATO_NOTE = 'Psaumes 2 et 110, Ésaïe 2, 11, 24-27 et 65-66, Ézéchiel 37-48, Daniel 2 et 7-12, Joël 2-3, Zacharie 12-14, Malachie 3-4, Matthieu 24-25, Marc 13, Luc 17 et 21, 1 Corinthiens 15, 1 Thessaloniciens 4-5, 2 Thessaloniciens 1-2, 2 Pierre 3, Apocalypse…';

// Mots français courants → sens anglais des lexiques (v0.9.1), pour chercher un mot biblique en français.
const FR_EN = {
  amour: 'love', aimer: 'love', grace: 'grace', faveur: 'favor', foi: 'faith', croire: 'trust', esperance: 'hope', espoir: 'hope',
  paix: 'peace', joie: 'joy', gloire: 'glory', saint: 'holy', saintete: 'holiness', sanctifier: 'sanctify', peche: 'sin', pecher: 'sin',
  pardon: 'forgiveness', pardonner: 'forgive', salut: 'salvation', sauver: 'save', sauveur: 'savior', redemption: 'redemption', racheter: 'redeem',
  alliance: 'covenant', loi: 'law', commandement: 'commandment', justice: 'righteousness', juste: 'righteous', jugement: 'judgment', juger: 'judge',
  verite: 'truth', vie: 'life', vivre: 'live', mort: 'death', mourir: 'die', resurrection: 'resurrection', ressusciter: 'raise',
  esprit: 'spirit', souffle: 'breath', ame: 'soul', coeur: 'heart', chair: 'flesh', corps: 'body', sang: 'blood', dieu: 'God', seigneur: 'lord',
  eternel: 'LORD', christ: 'Christ', messie: 'anointed', oint: 'anointed', fils: 'son', pere: 'father', roi: 'king', royaume: 'kingdom', regne: 'kingdom',
  prophete: 'prophet', pretre: 'priest', sacrifice: 'sacrifice', offrande: 'offering', temple: 'temple', autel: 'altar', parole: 'word', verbe: 'word',
  lumiere: 'light', tenebres: 'darkness', ciel: 'heaven', cieux: 'heaven', terre: 'earth', commencement: 'beginning', fin: 'end', creer: 'create',
  sagesse: 'wisdom', sage: 'wise', crainte: 'fear', craindre: 'fear', misericorde: 'mercy', compassion: 'compassion', bonte: 'kindness', fidelite: 'faithfulness',
  benir: 'bless', benediction: 'blessing', maudire: 'curse', malediction: 'curse', priere: 'prayer', prier: 'pray', louange: 'praise', louer: 'praise',
  adorer: 'worship', repentance: 'repentance', repentir: 'repent', conversion: 'turn', baptiser: 'baptize', bapteme: 'baptism', eglise: 'assembly', assemblee: 'assembly',
  disciple: 'disciple', apotre: 'apostle', evangile: 'gospel', bonne: 'good', bon: 'good', mal: 'evil', mechant: 'wicked', ange: 'angel', diable: 'devil', satan: 'Satan',
  berger: 'shepherd', agneau: 'lamb', pain: 'bread', vin: 'wine', eau: 'water', feu: 'fire', jour: 'day', nuit: 'night', heure: 'hour', temps: 'time',
  promesse: 'promise', heritage: 'inheritance', elu: 'chosen', appel: 'call', appeler: 'call', serviteur: 'servant', servir: 'serve',
  humilite: 'humility', orgueil: 'pride', patience: 'patience', obeir: 'obey', obeissance: 'obedience', temoin: 'witness', temoignage: 'testimony',
  nom: 'name', peuple: 'people', nations: 'nation', israel: 'Israel', jerusalem: 'Jerusalem', sion: 'Zion', fete: 'feast', sabbat: 'Sabbath', paque: 'Passover',
  colere: 'wrath', jalousie: 'jealousy', zele: 'zeal', puissance: 'power', force: 'strength', main: 'hand', oeil: 'eye', voix: 'voice', chemin: 'way', voie: 'way',
  tente: 'tent', tabernacle: 'tabernacle', arche: 'ark', croix: 'cross', crucifier: 'crucify', tombeau: 'tomb', retour: 'return', avenement: 'coming', venue: 'coming',
  bete: 'beast', dragon: 'dragon', trone: 'throne', couronne: 'crown', nouveau: 'new', nouvelle: 'new', eternite: 'eternal', eternelle: 'eternal', siecle: 'age'
};
// Recherche dans les index : mot français courant, numéro Strong, translittération, sens anglais ou forme hébraïque/grecque.
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-֑ͯ-ׇʼʾʿ'’.\-]/g, '');
export async function searchWords(q, limit = 60) {
  const k = normKey(q);
  const [H, G] = await Promise.all([wordIndex('H'), wordIndex('G')]);
  if (k) {
    const base = k.slice(0, 5);
    return [...(k[0] === 'H' ? H : G)].filter(r => r[0] === k || r[0].slice(0, 5) === base);
  }
  const f = fold(q);
  if (f.length < 2) return [];
  const fr = await searchFr(f, H, G, limit);
  const en = FR_EN[f.replace(/s$/, '')] || FR_EN[f];
  if (en) {
    const seen = new Set(), out = [];
    for (const r of [...fr, ...searchFold(fold(en), H, G, limit), ...(fold(en) === f ? [] : searchFold(f, H, G, limit))]) if (!seen.has(r[0])) { seen.add(r[0]); out.push(r); }
    return out.slice(0, limit);
  }
  const seen = new Set(fr.map(r => r[0]));
  return [...fr, ...searchFold(f, H, G, limit).filter(r => !seen.has(r[0]))].slice(0, limit);
}
// Mots dont une traduction de la Segond correspond au mot français cherché (« miséricorde » → חֶסֶד).
async function searchFr(f, H, G, limit) {
  const [gh, gg] = await Promise.all([frGlosses('H'), frGlosses('G')]);
  const out = [];
  for (const r of [...H, ...G]) {
    const gl = (r[0][0] === 'H' ? gh : gg)[r[0]];
    if (!gl) continue;
    const ws = gl.split(', ').map(fold);
    const sc = ws[0] === f || ws[0] === f + 's' ? 3 : ws.some(w => w === f || w === f + 's' || w + 's' === f) ? 2 : 0;
    if (sc) out.push([sc, r]);
  }
  return out.sort((a, b) => b[0] - a[0] || b[1][4] - a[1][4]).slice(0, limit).map(x => x[1]);
}
function searchFold(f, H, G, limit) {
  const score = r => {
    const x = fold(r[2]), g = fold(r[3]), l = fold(r[1]);
    if (x === f || l === f) return 3;
    if (x.startsWith(f) || l.startsWith(f) || g.split(/[^a-z]+/).includes(f)) return 2;
    if (x.includes(f) || g.includes(f) || l.includes(f)) return 1;
    return 0;
  };
  const out = [];
  for (const r of [...H, ...G]) { const s = score(r); if (s) out.push([s, r]); }
  return out.sort((a, b) => b[0] - a[0] || b[1][4] - a[1][4]).slice(0, limit).map(x => x[1]);
}

// --- Flashcards de vocabulaire : un texte « Vocabulaire biblique » rassemble les cartes des mots étudiés.
export const VOCAB_ID = 'vocabulaire-biblique';
export async function addVocab(entries) {
  let doc = await get('docs', VOCAB_ID);
  const cards = (await all('cards')).filter(c => c.docId === VOCAB_ID);
  const have = new Set(cards.map(c => c.vocab || c.front));
  let added = 0;
  const lines = doc ? doc.content.split('\n').filter(Boolean) : [];
  for (const e of entries) {
    if (!e || have.has(e.key)) continue;
    have.add(e.key);
    const first = e.occ && e.occ.length ? vidLabel(e.occ[0], defaultTranslation()) : '';
    await loadVmap().catch(() => {});
    const fg = LANG === 'fr' ? await frGloss(e.key) : '';
    const front = e.l + '\n' + translit(e.x, e.key) + ' · ' + strongLabel(e.key);
    const back = (fg ? fg + (showEn() ? ' (' + e.g + ')' : '') : e.g + (e.sd ? '\n' + e.sd : '')) + (first ? '\n' + t('Première occurrence : ') + first : '');
    await put('cards', newCard(VOCAB_ID, front, back, { vocab: e.key }));
    lines.push(strongLabel(e.key) + ' ' + e.l + ' (' + translit(e.x, e.key) + ') : ' + (fg || e.g) + (first ? ' — ' + first : ''));
    added++;
  }
  if (added || !doc) {
    doc = { ...(doc || { id: VOCAB_ID, createdAt: Date.now(), tags: [t('vocabulaire')], kind: 'text' }),
      title: t('Vocabulaire biblique (hébreu et grec)'), content: lines.join('\n') || t('Les mots ajoutés depuis l’onglet Mots apparaîtront ici.') };
    await put('docs', doc);
  }
  return added;
}
