// Trésor du jour (v1.3) : quatre séries qui alternent chaque jour, toujours dans le même ordre.
// 1) Révélation (les mystères révélés), 2) Jésus cite l'Écriture, 3) Prophétie accomplie, 4) Verset difficile.
// Les textes sont fixes (français et anglais) : aucune IA, aucun réseau. Format d'une entrée : voir mysteries.js.
// Les clés d'activité restent de type « mystere » ; les entrées des nouvelles séries ont un id préfixé (j-, p-, d-).
import { MYSTERIES } from './mysteries.js';
import { JESUS } from './series/jesus.js';
import { PROPHECIES } from './series/prophecies.js';
import { HARD } from './series/hard.js';

// name : titre de la série ; reveal : libellé du bandeau mis en évidence ; rub : couleur ; icon : pastille.
export const SERIES = [
  { id: 'rev', items: MYSTERIES, rub: 'bib', icon: 'key', name: 'Révélation', plural: 'Révélations', reveal: 'Ce qui est révélé' },
  { id: 'jesus', items: JESUS, rub: 'tra', icon: 'chat', name: 'Jésus cite l’Écriture', plural: 'Jésus cite l’Écriture', reveal: 'Ce que Jésus en tire' },
  { id: 'prophetie', items: PROPHECIES, rub: 'stu', icon: 'eye', name: 'Prophétie accomplie', plural: 'Prophéties accomplies', reveal: 'Comment elle s’est accomplie' },
  { id: 'difficile', items: HARD, rub: 'rev', icon: 'help', name: 'Verset difficile', plural: 'Versets difficiles', reveal: 'Les interprétations courantes' }
];

// Chaque entrée connaît sa série (pour le titre, la couleur et le bandeau).
const BY_ID = new Map();
for (const s of SERIES) for (const m of s.items) { m.serie = s; BY_ID.set(m.id, m); }
export const treasureById = id => BY_ID.get(id) || null;
export const ALL_TREASURES = SERIES.flatMap(s => s.items);
export const seriesOf = m => m.serie || SERIES[0];

// Premier jour du cycle : le samedi 5 décembre 2026 (mise en ligne de la v1.3.0) = Révélation n° 1, puis Jésus n° 1, Prophétie n° 1, Verset difficile n° 1, Révélation n° 2…
const START = Date.UTC(2026, 11, 5);
const DAY = 86400000;
const mod = (a, n) => ((a % n) + n) % n;

// Trésor du jour selon la date locale : le même pour tout le monde le même jour.
export function todayTreasure(date = new Date()) {
  const d = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - START) / DAY);
  const on = SERIES.filter(s => s.items.length); // une série encore vide est simplement sautée
  const s = on[mod(d, on.length)];
  return s.items[mod(Math.floor(d / on.length), s.items.length)];
}
