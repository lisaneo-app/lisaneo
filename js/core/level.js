// Rangs, points et badges (v1.0). Tout est calculé à partir des données déjà enregistrées
// (journal d'activité, cartes, textes, plans, notes de mots) : rien de nouveau n'est stocké,
// donc rien à synchroniser et aucun risque de conflit entre appareils.
import { t } from './i18n.js';
import { all } from './store.js';
import { studyStats } from './streak.js';
import { activePlans } from './plans.js';
import { MYSTERIES } from './mysteries.js';
import { ALL_TREASURES } from './treasures.js';
import { allParcours, parcoursCounts } from './parcours.js';
const REV_IDS = new Set(MYSTERIES.map(m => m.id));

// Points gagnés pour chaque action.
export const POINTS = { day: 10, answer: 2, card: 1, feynman: 15, lecture: 10, mot: 5, doc: 5, mystere: 5, observer: 15, etape: 5, parcours: 25 };

// Rangs : seuils de points croissants. Le libellé est traduit à l'affichage.
export const RANKS = [
  [0, 'Curieux'], [100, 'Lecteur'], [250, 'Explorateur'], [500, 'Disciple'], [900, 'Témoin'],
  [1400, 'Messager'], [2100, 'Bâtisseur'], [3000, 'Enseignant'], [4200, 'Sage'], [6000, 'Pilier']
];

// Badges : [identifiant, icône, nom, condition sous forme de fonction des compteurs].
export const BADGES = [
  ['serie3', 'flame', '3 jours d’affilée', c => c.best >= 3],
  ['serie7', 'flame', '7 jours d’affilée', c => c.best >= 7],
  ['serie30', 'flame', '30 jours d’affilée', c => c.best >= 30],
  ['serie100', 'flame', '100 jours d’affilée', c => c.best >= 100],
  ['texte1', 'doc', 'Premier texte', c => c.docs >= 1],
  ['texte10', 'book', '10 textes', c => c.docs >= 10],
  ['quiz1', 'quiz', 'Premier quiz', c => c.quiz >= 1],
  ['quiz10', 'quiz', '10 quiz', c => c.quiz >= 10],
  ['parfait', 'star', 'Sans faute', c => c.perfect >= 1],
  ['cartes100', 'cards', '100 cartes révisées', c => c.cards >= 100],
  ['acquis50', 'check', '50 cartes acquises', c => c.mastered >= 50],
  ['lecture7', 'calendar', '7 jours de plan', c => c.lecture >= 7],
  ['plan1', 'calendar', 'Plan terminé', c => c.plansDone >= 1],
  ['mots10', 'type', '10 mots étudiés', c => c.words >= 10],
  ['feynman1', 'bulb', 'Explique-le !', c => c.feynman >= 1],
  ['enqueteur', 'eye', 'Enquêteur', c => c.observer >= 1],
  ['mysteres7', 'key', '7 trésors médités', c => c.mysteres >= 7],
  ['mysteres45', 'key', 'Toutes les révélations', c => c.revs >= MYSTERIES.length],
  // v1.3 : toute l'année du Trésor du jour (les quatre séries).
  ['tresors', 'star', 'Tous les trésors de l’année', c => c.mysteres >= ALL_TREASURES.length],
  // v1.4 : parcours guidés d'étude.
  ['parcours1', 'route', 'Premier parcours', c => c.parcours >= 1],
  ['parcours5', 'route', '5 parcours', c => c.parcours >= 5]
];

export function rankOf(points) {
  let i = 0;
  while (i + 1 < RANKS.length && points >= RANKS[i + 1][0]) i++;
  const [from, name] = RANKS[i];
  const next = RANKS[i + 1] || null;
  return {
    n: i + 1, name: t(name), from, next: next ? next[0] : null, nextName: next ? t(next[1]) : null,
    pct: next ? Math.min(100, Math.round((points - from) / (next[0] - from) * 100)) : 100
  };
}

// Calcul pur (testable) à partir des listes brutes.
export function computeScore({ acts = [], cards = [], docs = [], plansDone = 0, parcours = [] }) {
  const st = studyStats(acts);
  const by = type => acts.filter(a => a.type === type);
  const quizzes = by('quiz');
  const reviewed = by('review').reduce((s, a) => s + (+a.total || 0), 0);
  const answers = quizzes.reduce((s, a) => s + (+a.score || 0), 0);
  const words = new Set(by('mot').map(a => a.key)).size;
  // Une journée de plan cochée, décochée puis recochée ne compte qu'une fois.
  const lecture = new Set(by('lecture').map(a => a.plan + ':' + a.day)).size;
  const c = {
    days: st.total, best: st.best, streak: st.streak, today: st.today,
    docs: docs.length, quiz: quizzes.length, perfect: quizzes.filter(a => a.total && a.score >= a.total).length,
    cards: reviewed, mastered: cards.filter(x => x.reps && x.interval >= 21).length,
    lecture, plansDone, words, feynman: by('feynman').length,
    // v1.1 : un mystère et une grille d'observation ne comptent qu'une fois chacun.
    // v1.3 : « mysteres » compte les quatre séries du Trésor du jour ; « revs » la seule série Révélation.
    mysteres: new Set(by('mystere').map(a => a.key)).size, revs: new Set(by('mystere').map(a => a.key).filter(k => REV_IDS.has(k))).size, observer: new Set(by('observer').map(a => a.docId)).size,
    // v1.4 : étapes et parcours terminés, d'après l'avancement enregistré (une fois par texte).
    etapes: parcoursCounts(parcours).steps, parcours: parcoursCounts(parcours).finished
  };
  const points = c.days * POINTS.day + answers * POINTS.answer + reviewed * POINTS.card + c.feynman * POINTS.feynman
    + c.lecture * POINTS.lecture + by('mot').length * POINTS.mot + c.docs * POINTS.doc
    + c.mysteres * POINTS.mystere + c.observer * POINTS.observer
    + c.etapes * POINTS.etape + c.parcours * POINTS.parcours;
  const badges = BADGES.map(([id, icon, name, ok]) => ({ id, icon, name: t(name), on: !!ok(c) }));
  return { points, rank: rankOf(points), badges, earned: badges.filter(b => b.on).length, counts: c, streak: st };
}

export async function getScore() {
  const [acts, cards, docs, plans, parcours] = await Promise.all([all('activity'), all('cards'), all('docs'), activePlans(), allParcours()]);
  return computeScore({ acts, cards, docs, plansDone: plans.filter(p => p.finished).length, parcours });
}

export const fmtPts = n => Math.round(n).toLocaleString(document.documentElement.lang === 'en' ? 'en-GB' : 'fr-FR');
