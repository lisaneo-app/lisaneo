// v1.5 : présentation des 66 livres (sélecteur de la rubrique Bible) : groupe, couleur, abréviation et accroche.
// L'ordre suit BOOKS (core/bible.js) : index 0 = Genèse … 65 = Apocalypse.
import { LANG } from './i18n.js';

// Groupes de livres : nom FR / EN, icône, deux teintes (dégradé) et encre lisible sur fond clair / sombre.
export const GROUPS = {
  loi:   { fr: 'La Loi', en: 'The Law', ic: 'scroll', c1: '#FCD34D', c2: '#F59E0B', ink: '#92400E', dk: '#FCD34D' },
  hist:  { fr: 'Les Histoires', en: 'History', ic: 'crown', c1: '#FFAB91', c2: '#FF7043', ink: '#9A3412', dk: '#FFAB91' },
  poe:   { fr: 'Poésie et Sagesse', en: 'Poetry and Wisdom', ic: 'music', c1: '#F9A8D4', c2: '#DB2777', ink: '#9D174D', dk: '#F9A8D4' },
  gp:    { fr: 'Grands Prophètes', en: 'Major Prophets', ic: 'horn', c1: '#C4B5FD', c2: '#7C3AED', ink: '#5B21B6', dk: '#C4B5FD' },
  pp:    { fr: 'Petits Prophètes', en: 'Minor Prophets', ic: 'horn', c1: '#A5B4FC', c2: '#6366F1', ink: '#4338CA', dk: '#A5B4FC' },
  evan:  { fr: 'Les Évangiles', en: 'The Gospels', ic: 'cross', c1: '#8C9EFF', c2: '#3F51B5', ink: '#303F9F', dk: '#A5B4FC' },
  actes: { fr: 'Les Actes', en: 'Acts', ic: 'flame', c1: '#7DD3FC', c2: '#0284C7', ink: '#075985', dk: '#7DD3FC' },
  epi:   { fr: 'Les Lettres', en: 'The Letters', ic: 'mail', c1: '#5EEAD4', c2: '#0D9488', ink: '#115E59', dk: '#5EEAD4' },
  apo:   { fr: 'L’Apocalypse', en: 'Revelation', ic: 'sunrise', c1: '#FDBA74', c2: '#F43F5E', ink: '#9F1239', dk: '#FDA4AF' }
};

// [abréviation FR, abréviation EN, groupe, accroche FR, accroche EN]
const DATA = [
  ['Gn', 'Gen', 'loi', 'Au commencement, tout s’illumine', 'In the beginning, light!'],
  ['Ex', 'Ex', 'loi', 'La grande sortie vers la liberté', 'The great journey to freedom'],
  ['Lv', 'Lev', 'loi', 'Approcher un Dieu saint', 'Drawing near to a holy God'],
  ['Nb', 'Num', 'loi', 'Quarante ans de marche guidée', 'Forty years, guided all the way'],
  ['Dt', 'Dt', 'loi', 'Moïse transmet l’essentiel', 'Moses passes on what matters'],
  ['Jos', 'Jos', 'hist', 'Entrer enfin dans la promesse', 'Stepping into the promise'],
  ['Jg', 'Jdg', 'hist', 'Des héros inattendus', 'Unexpected heroes'],
  ['Rt', 'Ru', 'hist', 'Fidélité et tendresse', 'Faithfulness and kindness'],
  ['1S', '1Sa', 'hist', 'Un berger devient roi', 'A shepherd becomes king'],
  ['2S', '2Sa', 'hist', 'Le règne de David', 'The reign of David'],
  ['1R', '1Ki', 'hist', 'La sagesse de Salomon', 'The wisdom of Solomon'],
  ['2R', '2Ki', 'hist', 'Élisée et ses miracles', 'Elisha and his miracles'],
  ['1Ch', '1Ch', 'hist', 'Les racines d’un peuple', 'The roots of a people'],
  ['2Ch', '2Ch', 'hist', 'Le temple et ses rois', 'The temple and its kings'],
  ['Esd', 'Ezr', 'hist', 'Le grand retour', 'The great homecoming'],
  ['Né', 'Neh', 'hist', 'Rebâtir les murailles', 'Rebuilding the walls'],
  ['Est', 'Est', 'hist', 'Le courage d’une reine', 'The courage of a queen'],
  ['Jb', 'Job', 'poe', 'L’espérance dans l’épreuve', 'Hope in the midst of trials'],
  ['Ps', 'Ps', 'poe', '150 chants pour chaque jour', '150 songs for every day'],
  ['Pr', 'Pr', 'poe', 'La sagesse en pépites', 'Wisdom in nuggets'],
  ['Ec', 'Ecc', 'poe', 'Le sens de la vie', 'The meaning of life'],
  ['Ct', 'Sg', 'poe', 'Le plus beau des poèmes', 'The most beautiful poem'],
  ['És', 'Isa', 'gp', 'Le Messie annoncé', 'The Messiah foretold'],
  ['Jr', 'Jer', 'gp', 'Un cœur nouveau promis', 'A new heart promised'],
  ['Lm', 'Lam', 'gp', 'Ses compassions se renouvellent', 'His mercies are new'],
  ['Éz', 'Eze', 'gp', 'Des os qui reprennent vie', 'Dry bones come alive'],
  ['Dn', 'Dan', 'gp', 'Fidèle chez les lions', 'Faithful among the lions'],
  ['Os', 'Hos', 'pp', 'Un amour qui ne lâche pas', 'A love that never lets go'],
  ['Jl', 'Joel', 'pp', 'L’Esprit répandu', 'The Spirit poured out'],
  ['Am', 'Am', 'pp', 'Que la justice coule', 'Let justice roll on'],
  ['Ab', 'Ob', 'pp', 'Le jour du Seigneur', 'The day of the Lord'],
  ['Jon', 'Jon', 'pp', 'Le prophète et le grand poisson', 'The prophet and the great fish'],
  ['Mi', 'Mic', 'pp', 'Bethléhem annoncée', 'Bethlehem foretold'],
  ['Na', 'Nah', 'pp', 'Dieu est un refuge', 'God is a refuge'],
  ['Ha', 'Hab', 'pp', 'Le juste vivra par la foi', 'The righteous live by faith'],
  ['So', 'Zep', 'pp', 'Dieu se réjouit de toi', 'God rejoices over you'],
  ['Ag', 'Hag', 'pp', 'Rebâtir la maison de Dieu', 'Rebuilding God’s house'],
  ['Za', 'Zec', 'pp', 'Ton roi vient vers toi', 'Your king is coming'],
  ['Ml', 'Mal', 'pp', 'Le soleil de justice se lève', 'The sun of righteousness rises'],
  ['Mt', 'Mt', 'evan', 'Le Roi promis est là', 'The promised King is here'],
  ['Mc', 'Mk', 'evan', 'Jésus en action', 'Jesus in action'],
  ['Lc', 'Lk', 'evan', 'Une bonne nouvelle pour toi', 'Good news for you'],
  ['Jn', 'Jn', 'evan', 'Pour que tu croies et que tu vives', 'That you may believe and live'],
  ['Ac', 'Ac', 'actes', 'L’Église prend son envol', 'The Church takes flight'],
  ['Rm', 'Ro', 'epi', 'La grâce expliquée', 'Grace explained'],
  ['1Co', '1Co', 'epi', 'Le chemin de l’amour', 'The way of love'],
  ['2Co', '2Co', 'epi', 'La force dans la faiblesse', 'Strength in weakness'],
  ['Ga', 'Gal', 'epi', 'Libres en Christ', 'Free in Christ'],
  ['Ep', 'Eph', 'epi', 'Comblés de bénédictions', 'Every spiritual blessing'],
  ['Ph', 'Php', 'epi', 'La lettre de la joie', 'The letter of joy'],
  ['Col', 'Col', 'epi', 'Christ au-dessus de tout', 'Christ above all'],
  ['1Th', '1Th', 'epi', 'L’espérance du retour', 'The hope of his return'],
  ['2Th', '2Th', 'epi', 'Tenir ferme', 'Stand firm'],
  ['1Tm', '1Ti', 'epi', 'Conseils à un jeune ami', 'Advice to a young friend'],
  ['2Tm', '2Ti', 'epi', 'J’ai gardé la foi', 'I have kept the faith'],
  ['Tt', 'Tit', 'epi', 'La grâce qui enseigne', 'Grace that teaches'],
  ['Phm', 'Phm', 'epi', 'Un pardon qui libère', 'Forgiveness that sets free'],
  ['Hé', 'Heb', 'epi', 'Les yeux fixés sur Jésus', 'Eyes fixed on Jesus'],
  ['Jc', 'Jas', 'epi', 'Une foi qui agit', 'Faith that works'],
  ['1P', '1Pe', 'epi', 'Une espérance vivante', 'A living hope'],
  ['2P', '2Pe', 'epi', 'Grandir dans la grâce', 'Grow in grace'],
  ['1Jn', '1Jn', 'epi', 'Dieu est amour', 'God is love'],
  ['2Jn', '2Jn', 'epi', 'Marcher dans la vérité', 'Walking in the truth'],
  ['3Jn', '3Jn', 'epi', 'L’accueil joyeux', 'Joyful hospitality'],
  ['Jud', 'Jude', 'epi', 'Garder la foi', 'Keep the faith'],
  ['Ap', 'Rev', 'apo', 'Toutes choses nouvelles', 'All things new']
];

// Noms courts quand la pastille est trop étroite (téléphone).
const SHORT_FR = { 12: '1 Chron.', 13: '2 Chron.', 21: 'Cantique', 45: '1 Corinth.', 46: '2 Corinth.', 51: '1 Thess.', 52: '2 Thess.' };
const SHORT_EN = { 12: '1 Chron.', 13: '2 Chron.', 21: 'Song', 45: '1 Corinth.', 46: '2 Corinth.', 51: '1 Thess.', 52: '2 Thess.' };

const en = () => LANG === 'en';
export const bookAbbr = i => DATA[i][en() ? 1 : 0];
export const bookGroup = i => DATA[i][2];
export const bookHook = i => DATA[i][en() ? 4 : 3];
export const bookShort = i => (en() ? SHORT_EN : SHORT_FR)[i] || '';
export const groupName = g => GROUPS[g][en() ? 'en' : 'fr'];
// Variables CSS d'un groupe (dégradé et encre), sous forme de texte pour l'attribut style.
export const groupVars = g => `--c1:${GROUPS[g].c1};--c2:${GROUPS[g].c2};--ink2:${GROUPS[g].ink};--dk:${GROUPS[g].dk}`;

// Coups de cœur proposés dans le sélecteur : [livre (1-66), chapitre].
export const FAVORITES = [[19, 23], [43, 3], [42, 15], [45, 8]];

