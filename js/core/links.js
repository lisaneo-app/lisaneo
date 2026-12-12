// Sites gratuits pour aller plus loin dans l'hébreu, l'araméen et le grec (v1.6.4).
// Lisaneo n'en copie rien : ce sont de simples liens, ouverts dans un nouvel onglet (rel noopener noreferrer).
// Adresses vérifiées le 2026-12-12 (fiches Strong H1 à H8674 et G1 à G5624, chapitres des 66 livres).
import { t, LANG } from './i18n.js';
import { h, icon } from './ui.js';

// Codes de livres (ordre du canon protestant, index 0 = Genèse).
const HUB = 'genesis exodus leviticus numbers deuteronomy joshua judges ruth 1_samuel 2_samuel 1_kings 2_kings 1_chronicles 2_chronicles ezra nehemiah esther job psalms proverbs ecclesiastes songs isaiah jeremiah lamentations ezekiel daniel hosea joel amos obadiah jonah micah nahum habakkuk zephaniah haggai zechariah malachi matthew mark luke john acts romans 1_corinthians 2_corinthians galatians ephesians philippians colossians 1_thessalonians 2_thessalonians 1_timothy 2_timothy titus philemon hebrews james 1_peter 2_peter 1_john 2_john 3_john jude revelation'.split(' ');
const OSIS = 'Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev'.split(' ');

// Numéro Strong classique d'une clé Lisaneo (H0430, H2617A, G0026) : { L: 'H'|'G', n: 430 } ;
// null pour les numéros ajoutés par STEPBible (H9001…, G6000…), inconnus des autres sites.
export function strongNum(key) {
  const m = /^([HG])0*(\d{1,5})/.exec(String(key || ''));
  if (!m) return null;
  const n = +m[2];
  return n >= 1 && n <= (m[1] === 'H' ? 8674 : 5624) ? { L: m[1], n } : null;
}
// Petit mot sans accents pour les adresses qui en demandent un (n'importe quel mot convient).
const slug = x => String(x || '').normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase().slice(0, 30) || 'mot';
const pad4 = n => String(n).padStart(4, '0');

// fr : site en français ; word(s, e) : fiche du mot ; chapter(b, c) : chapitre (b de 1 à 66).
export const SITES = [
  { id: 'concordance', name: 'Concordance.bible', fr: true, home: 'https://concordance.bible/',
    desc: () => t('Recherche par mot, numéro Strong ou racine ; dictionnaires hébreu et grec ; bibles en parallèle. Sans publicité.'),
    word: s => `https://concordance.bible/dico/DarbyR/${s.L === 'H' ? 'hebrew' : 'greek'}/${s.n}/` },
  { id: 'lueur', name: 'Lueur.org', fr: true, home: 'https://www.lueur.org/bible/hebreu-grec/',
    desc: () => t('Segond 1910 avec codes Strong cliquables ; pour chaque mot : racine, translittération, prononciation, grammaire et définitions.'),
    word: s => `https://www.lueur.org/bible/strong/${s.L.toLowerCase()}${s.n}` },
  { id: 'bibleaudio', name: 'Bible.audio', fr: true, home: 'https://www.bible.audio/liste-strong-hebreu.php',
    desc: () => t('Lexiques hébreu-français et grec-français, versions avec codes Strong pour remonter au texte d’origine.'),
    word: (s, e) => `https://www.bible.audio/lexique-${s.L === 'H' ? 'hebreu' : 'grec'}-${s.n}-${slug(e && e.x)}.htm` },
  { id: 'emci', name: 'EMCI TV · Lexique biblique', fr: true, home: 'https://emcitv.com/bible/strong-biblique.html',
    desc: () => t('Recherche rapide en français, en caractères hébreux ou grecs, ou par numéro Strong, avec toutes les occurrences.'),
    word: (s, e) => `https://emcitv.com/bible/strong-biblique-${s.L === 'H' ? 'hebreu' : 'grec'}-${slug(e && e.x)}-${s.n}.html` },
  { id: 'biblindex', name: 'BiblIndex', fr: true, home: 'https://www.biblindex.org/fr/bible-correspondence',
    desc: () => t('Outil universitaire : texte massorétique, Septante, Nouveau Testament grec et Vulgate en parallèle avec des traductions modernes.') },
  { id: 'biblehub', name: 'Bible Hub', fr: false, home: 'https://biblehub.com/interlinear/',
    desc: () => t('En anglais. Interlinéaire mot à mot : texte original, translittération, numéro Strong et analyse grammaticale de chaque mot.'),
    word: s => `https://biblehub.com/${s.L === 'H' ? 'hebrew' : 'greek'}/${s.n}.htm`,
    chapter: (b, c) => `https://biblehub.com/interlinear/${HUB[b - 1]}/${c}.htm` },
  { id: 'blb', name: 'Blue Letter Bible', fr: false, home: 'https://www.blueletterbible.org/',
    desc: () => t('En anglais. Lexiques de référence (Brown-Driver-Briggs pour l’hébreu, Thayer pour le grec), recherche par racine et statistiques.'),
    word: s => `https://www.blueletterbible.org/lexicon/${s.L.toLowerCase()}${s.n}/kjv/${s.L === 'H' ? 'wlc' : 'tr'}/0-1/` },
  { id: 'step', name: 'STEP Bible', fr: false, home: 'https://www.stepbible.org/',
    desc: () => t('En anglais (interface en français possible). Conçu à Cambridge (Tyndale House) : textes originaux, dictionnaires et couleurs grammaticales, sans connaître les langues anciennes.'),
    // Recherche par numéro Strong : fiable pour le grec ; pour l'hébreu, STEP distingue des sous-numéros (H0430G),
    // on ouvre donc le chapitre de la première occurrence, où chaque mot se touche.
    word: (s, e, first) => s.L === 'G' ? `https://www.stepbible.org/?q=version=KJV|strong=G${pad4(s.n)}`
      : first ? `https://www.stepbible.org/?q=version=KJV|reference=${OSIS[first.b - 1]}.${first.c}` : null,
    chapter: (b, c) => `https://www.stepbible.org/?q=version=KJV|reference=${OSIS[b - 1]}.${c}` }
];

const ext = (href, ...kids) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, ...kids);
const note = () => h('p', { class: 'muted small' }, t('Sites extérieurs gratuits, indépendants de Lisaneo : ils s’ouvrent dans un nouvel onglet. Lisaneo n’y envoie que le numéro du mot ou du chapitre.'));

// Fiche d'un mot : un lien direct par site (first = { b, c } de la première occurrence, pour STEP en hébreu).
export function wordLinksCard(e, first) {
  const s = strongNum(e && e.key);
  const list = SITES.map(x => ({ x, href: s && x.word ? x.word(s, e, first) : null })).filter(o => o.href || !s);
  const row = fr => list.filter(o => o.x.fr === fr).map(o => ext(o.href || o.x.home, h('span', { class: 'chip ext-chip' }, o.x.name, ' ', icon('external', 14))));
  return h('div', { class: 'card ext-links no-print' }, h('h2', {}, t('Approfondir sur d’autres sites')),
    h('p', { class: 'muted small' }, s ? t('Ce mot ({k}) directement sur des sites spécialisés gratuits :', { k: s.L + s.n })
      : t('Ce numéro est propre aux données de Lisaneo : les sites ci-dessous s’ouvrent sur leur page d’accueil.')),
    // Les sites dans la langue de l'interface d'abord.
    (LANG === 'fr' ? [true, false] : [false, true]).map(fr => [h('p', { class: 'ext-lab' }, fr ? t('En français') : t('En anglais')), h('div', { class: 'row' }, row(fr))]), note());
}

// Onglet « Mots » d'un passage : le chapitre en interlinéaire sur Bible Hub et STEP.
export function chapterLinks(b, c) {
  if (!(b >= 1 && b <= 66 && c >= 1)) return null;
  return h('p', { class: 'small ext-chap no-print' }, t('Ce chapitre en interlinéaire (sites en anglais) : '),
    SITES.filter(x => x.chapter).map((x, i) => [i ? ' · ' : '', ext(x.chapter(b, c), x.name, ' ', icon('external', 13))]));
}

// Liste complète (page de recherche des mots) : nom, description, lien vers l'accueil du site.
export function sitesCard() {
  const item = x => h('li', {}, ext(x.home, h('b', {}, x.name), ' ', icon('external', 13)), ' : ', x.desc());
  return h('details', { class: 'card ext-links no-print' }, h('summary', {}, h('b', {}, t('Sites gratuits pour étudier l’hébreu, l’araméen et le grec'))),
    (LANG === 'fr' ? [true, false] : [false, true]).map(fr => [h('p', { class: 'ext-lab' }, fr ? t('En français') : t('En anglais (analyse grammaticale poussée)')),
      h('ul', { class: 'ext-list' }, SITES.filter(x => x.fr === fr).map(item))]), note());
}
