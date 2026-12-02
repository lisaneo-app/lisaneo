// Langues de l'interface (v0.8). Le français est la langue de référence, écrite directement dans le code :
//   t('Ajouter un texte')                → « Ajouter un texte » ou sa traduction
//   t('{n} carte(s) à réviser', { n: 3 }) → variables entre accolades
// Une autre langue = un fichier js/i18n/<code>.js qui associe chaque phrase française à sa traduction.
// Il n'est téléchargé que si cette langue est choisie : le français ne charge rien de plus.
// Ajouter une langue : copier js/i18n/en.js, traduire les valeurs, l'inscrire dans LANGS ci-dessous.
export const LANGS = [['fr', 'Français'], ['en', 'English']];

let dict = null;
export let LANG = 'fr';

const KEY = 'lisaneo:lang'; // gardé dans le navigateur (lu avant la base de données, pour un affichage immédiat)

export function savedLang() {
  try { const v = localStorage.getItem(KEY); if (v && LANGS.some(l => l[0] === v)) return v; } catch {}
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'fr';
  return /^fr/i.test(nav) ? 'fr' : LANGS.some(l => l[0] === nav.slice(0, 2).toLowerCase()) ? nav.slice(0, 2).toLowerCase() : 'en';
}

export async function initLang(code = savedLang()) {
  LANG = code;
  dict = null;
  if (code !== 'fr') {
    try { dict = (await import(`../i18n/${code}.js`)).default; }
    catch (e) { console.warn('Langue indisponible', code, e); LANG = 'fr'; }
  }
  document.documentElement.lang = LANG;
  return LANG;
}

export function setLang(code) {
  try { localStorage.setItem(KEY, code); } catch {}
}

export function t(fr, vars) {
  let s = (dict && dict[fr]) || fr;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

// Accord simple : tn(n, 'carte', 'cartes') → « 1 carte », « 3 cartes » (dans la langue choisie).
export function tn(n, one, many, vars = {}) {
  return t(n > 1 ? many : one, { n, ...vars });
}

// Locale pour les dates et nombres, et langue de la synthèse vocale.
export function locale() { return LANG === 'fr' ? 'fr-FR' : LANG === 'en' ? 'en-GB' : LANG; }
