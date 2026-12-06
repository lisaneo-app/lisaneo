// v1.5 : petites joies du jour sur l'Accueil (mot du jour, livre à découvrir). Même choix sur tous les appareils.
import { LANG } from './i18n.js';

// Jour local depuis le 1er janvier 2026 (change à minuit, heure de l'appareil).
export function dayNumber(d = new Date()) {
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5);
}

// [clé Strong (index de data/words), mot original, translittération, sens FR, sens EN]
export const DAILY_WORDS = [
  ['G0026', 'ἀγάπη', 'agapè', 'l’amour qui se donne', 'self-giving love'],
  ['H2617A', 'חֶסֶד', 'hèsèd', 'la bonté fidèle', 'steadfast love'],
  ['G5485', 'χάρις', 'charis', 'la grâce', 'grace'],
  ['H7965', 'שָׁלוֹם', 'shalom', 'la paix, la plénitude', 'peace, wholeness'],
  ['G4102', 'πίστις', 'pistis', 'la foi, la confiance', 'faith, trust'],
  ['G1680', 'ἐλπίς', 'elpis', 'l’espérance', 'hope'],
  ['G5479', 'χαρά', 'chara', 'la joie', 'joy'],
  ['H1285', 'בְּרִית', 'berith', 'l’alliance', 'covenant'],
  ['G3056', 'λόγος', 'logos', 'la parole', 'the word'],
  ['G0225', 'ἀλήθεια', 'alètheia', 'la vérité', 'truth'],
  ['G5457', 'φῶς', 'phôs', 'la lumière', 'light'],
  ['G2222', 'ζωή', 'zôè', 'la vie', 'life'],
  ['H7225', 'רֵאשִׁית', 'rèshith', 'le commencement', 'beginning'],
  ['G1515', 'εἰρήνη', 'eirènè', 'la paix', 'peace'],
  ['H0539', 'אָמַן', 'aman', 'être ferme, croire', 'to be firm, to believe'],
  ['G3341', 'μετάνοια', 'metanoia', 'le changement de cœur', 'a change of heart'],
  ['G4991', 'σωτηρία', 'sôtèria', 'le salut', 'salvation'],
  ['H7307', 'רוּחַ', 'rouah', 'le souffle, l’esprit', 'breath, spirit'],
  ['G4151', 'πνεῦμα', 'pneuma', 'l’esprit, le souffle', 'spirit, breath'],
  ['H1293', 'בְּרָכָה', 'berakah', 'la bénédiction', 'blessing'],
  ['G3107', 'μακάριος', 'makarios', 'heureux', 'blessed, happy'],
  ['H2580', 'חֵן', 'hèn', 'la faveur', 'favour'],
  ['G2842', 'κοινωνία', 'koinônia', 'la communion', 'fellowship'],
  ['H4899', 'מָשִׁיחַ', 'mashiah', 'l’oint, le Messie', 'the anointed one'],
  ['G5547', 'Χριστός', 'Christos', 'le Christ, l’oint', 'Christ, the anointed'],
  ['G1577', 'ἐκκλησία', 'ekklèsia', 'l’assemblée', 'the assembly, church'],
  ['H8451', 'תּוֹרָה', 'torah', 'l’enseignement', 'instruction, law'],
  ['G3874', 'παράκλησις', 'paraklèsis', 'l’encouragement', 'encouragement'],
  ['H3820A', 'לֵב', 'lev', 'le cœur', 'the heart']
];

export function wordOfDay(d) {
  const w = DAILY_WORDS[((dayNumber(d) % DAILY_WORDS.length) + DAILY_WORDS.length) % DAILY_WORDS.length];
  return { key: w[0], orig: w[1], tr: w[2], gloss: LANG === 'en' ? w[4] : w[3], he: w[0][0] === 'H' };
}

// Un livre de la Bible à découvrir : un par jour, dans un ordre mêlé (pas 1, 2, 3…).
export function bookOfDay(d) { return (dayNumber(d) * 23 % 66 + 66) % 66; }
