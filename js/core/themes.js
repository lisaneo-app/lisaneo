// v1.6 : le chat sans IA. Lisaneo reconnaît un thème (ou une référence) dans la question et propose des passages
// et des outils. Tout est ici, dans l'application : aucun service extérieur.
// Références : [livre (1 à 66), chapitre, verset de début, verset de fin] ; sans verset = tout le chapitre.
// Psaumes : toujours des chapitres entiers (la numérotation des versets diffère selon les versions).
// Ajouter un thème = ajouter une ligne : mots-clés (français et anglais, sans accents), libellés, mot à étudier, passages.
import { t, LANG } from './i18n.js';
import { BOOKS, BOOKS_EN, bookName, parseRef } from './bible.js';

export const THEMES = [
  { k: ['inquiet', 'angoiss', 'stress', 'souci', 'anxi', 'worr', 'lendemain'], fr: 'l’inquiétude', en: 'worry', w: ['souci', 'anxious'], r: [[50, 4, 6, 7], [40, 6, 25, 34], [60, 5, 7], [19, 23]] },
  { k: ['peur', 'crain', 'effray', 'fear', 'afraid', 'scared'], fr: 'la peur', en: 'fear', w: ['crainte', 'fear'], r: [[23, 41, 10], [19, 27], [6, 1, 9], [55, 1, 7]] },
  { k: ['triste', 'deprim', 'cafard', 'pleur', 'larme', 'sad', 'depress', 'tears'], fr: 'la tristesse', en: 'sadness', w: ['consolation', 'comfort'], r: [[19, 34], [40, 5, 4], [43, 11, 33, 36], [66, 21, 4]] },
  { k: ['deuil', 'deces', 'mort d', 'decede', 'perdu quelqu', 'grief', 'mourn', 'passed away'], fr: 'le deuil', en: 'grief', w: ['résurrection', 'resurrection'], r: [[43, 11, 25, 26], [52, 4, 13, 18], [47, 1, 3, 4], [66, 21, 1, 5]] },
  { k: ['pardon', 'peche', 'coupab', 'culpabil', 'forgiv', 'sin', 'guilt'], fr: 'le pardon', en: 'forgiveness', w: ['pardon', 'forgive'], r: [[62, 1, 9], [19, 51], [42, 15, 11, 32], [40, 6, 14, 15]] },
  { k: ['seul', 'solitude', 'isole', 'lonel', 'alone'], fr: 'la solitude', en: 'loneliness', w: ['présence', 'presence'], r: [[58, 13, 5, 6], [19, 139], [40, 28, 20], [5, 31, 8]] },
  { k: ['colere', 'enerve', 'fache', 'anger', 'angry'], fr: 'la colère', en: 'anger', w: ['colère', 'anger'], r: [[49, 4, 26, 32], [59, 1, 19, 20], [20, 15, 1]] },
  { k: ['joie', 'heureux', 'bonheur', 'joy', 'happ'], fr: 'la joie', en: 'joy', w: ['joie', 'joy'], r: [[50, 4, 4, 7], [19, 16], [43, 15, 9, 11], [40, 5, 1, 12]] },
  { k: ['merci', 'reconnaiss', 'gratitude', 'remerci', 'louange', 'thank', 'grateful', 'praise'], fr: 'la reconnaissance', en: 'gratitude', w: ['louange', 'praise'], r: [[19, 103], [52, 5, 16, 18], [19, 100], [51, 3, 15, 17]] },
  { k: ['prier', 'priere', 'pray'], fr: 'la prière', en: 'prayer', w: ['prière', 'prayer'], r: [[40, 6, 5, 15], [42, 11, 1, 13], [50, 4, 6, 7], [45, 8, 26, 27]] },
  { k: ['doute', 'foi', 'croire', 'doubt', 'faith', 'believ'], fr: 'la foi', en: 'faith', w: ['foi', 'faith'], r: [[58, 11, 1, 6], [41, 9, 23, 24], [43, 20, 24, 29], [45, 10, 17]] },
  { k: ['amour', 'aimer', 'aime', 'love'], fr: 'l’amour', en: 'love', w: ['amour', 'love'], r: [[46, 13], [43, 3, 16], [62, 4, 7, 21], [45, 8, 38, 39]] },
  { k: ['grace', 'misericord', 'mercy'], fr: 'la grâce', en: 'grace', w: ['grâce', 'grace'], r: [[49, 2, 8, 9], [45, 3, 23, 24], [56, 2, 11, 14], [47, 12, 9]] },
  { k: ['salut', 'sauve', 'nouvelle naissance', 'vie eternelle', 'salvation', 'saved', 'born again', 'eternal life'], fr: 'le salut', en: 'salvation', w: ['salut', 'salvation'], r: [[43, 3, 1, 21], [45, 10, 9, 10], [44, 4, 12], [43, 5, 24]] },
  { k: ['jesus', 'christ', 'messie', 'messiah'], fr: 'Jésus', en: 'Jesus', w: ['Christ', 'Christ'], r: [[43, 1, 1, 18], [51, 1, 15, 20], [50, 2, 5, 11], [40, 16, 13, 17]] },
  { k: ['saint esprit', 'saintesprit', 'esprit saint', 'holy spirit', 'saint-esprit'], fr: 'le Saint-Esprit', en: 'the Holy Spirit', w: ['esprit', 'spirit'], r: [[43, 14, 15, 26], [44, 2, 1, 21], [48, 5, 22, 23], [45, 8, 1, 17]] },
  { k: ['croix', 'resurrect', 'paques', 'crucifi', 'cross', 'easter'], fr: 'la croix et la résurrection', en: 'the cross and the resurrection', w: ['croix', 'cross'], r: [[46, 15, 1, 8], [23, 53], [43, 20], [42, 24, 1, 12]] },
  { k: ['noel', 'naissance de jesus', 'christmas', 'nativit'], fr: 'la naissance de Jésus', en: 'the birth of Jesus', w: ['Emmanuel', 'Immanuel'], r: [[42, 2, 1, 20], [40, 1, 18, 25], [42, 1, 26, 38], [43, 1, 14]] },
  { k: ['commencer', 'par ou', 'debut', 'lire la bible', 'start', 'begin', 'where to'], fr: 'commencer à lire la Bible', en: 'starting to read the Bible', w: ['parole', 'word'], r: [[41, 1], [43, 1], [1, 1], [19, 23]], plans: true },
  { k: ['paul', 'saul de tarse'], fr: 'l’apôtre Paul', en: 'the apostle Paul', w: ['apôtre', 'apostle'], r: [[44, 9, 1, 31], [50, 3, 4, 14], [47, 11, 21, 33], [44, 26]] },
  { k: ['moise', 'moses', 'exode', 'exodus'], fr: 'Moïse', en: 'Moses', w: ['alliance', 'covenant'], r: [[2, 3], [2, 14], [5, 34], [58, 11, 23, 29]] },
  { k: ['david', 'goliath'], fr: 'David', en: 'David', w: ['roi', 'king'], r: [[9, 16], [9, 17], [10, 7], [19, 23]] },
  { k: ['abraham', 'abram'], fr: 'Abraham', en: 'Abraham', w: ['promesse', 'promise'], r: [[1, 12, 1, 9], [1, 15], [1, 22], [45, 4]] },
  { k: ['marie', 'mary'], fr: 'Marie, mère de Jésus', en: 'Mary, mother of Jesus', w: ['servante', 'servant'], r: [[42, 1, 26, 56], [43, 2, 1, 11], [43, 19, 25, 27], [44, 1, 14]] },
  { k: ['pierre', 'peter', 'simon'], fr: 'l’apôtre Pierre', en: 'the apostle Peter', w: ['pierre', 'rock'], r: [[40, 16, 13, 20], [42, 22, 54, 62], [43, 21, 15, 19], [44, 2, 14, 41]] },
  { k: ['mariage', 'couple', 'mari', 'epou', 'conjoint', 'marriage', 'husband', 'wife'], fr: 'le couple', en: 'marriage', w: ['amour', 'love'], r: [[1, 2, 18, 25], [49, 5, 21, 33], [46, 13, 4, 7]] },
  { k: ['famille', 'enfant', 'parent', 'family', 'child', 'parent'], fr: 'la famille', en: 'family', w: ['enfant', 'child'], r: [[5, 6, 4, 9], [49, 6, 1, 4], [19, 127], [20, 22, 6]] },
  { k: ['travail', 'argent', 'chomage', 'dette', 'emploi', 'work', 'money', 'debt'], fr: 'le travail et l’argent', en: 'work and money', w: ['richesse', 'riches'], r: [[40, 6, 19, 34], [51, 3, 23, 24], [54, 6, 6, 10], [20, 3, 9, 10]] },
  { k: ['malad', 'guerison', 'guerir', 'sick', 'ill', 'heal'], fr: 'la maladie et la guérison', en: 'illness and healing', w: ['guérir', 'heal'], r: [[59, 5, 13, 16], [47, 12, 7, 10], [19, 103], [45, 8, 18, 28]] },
  { k: ['souffr', 'injust', 'pourquoi le mal', 'pourquoi dieu', 'suffer', 'evil', 'unfair'], fr: 'la souffrance', en: 'suffering', w: ['souffrance', 'suffering'], r: [[18, 1], [45, 8, 18, 28], [35, 1], [66, 21, 1, 5]] },
  { k: ['volonte de dieu', 'decision', 'avenir', 'choix', 'discern', 'will of god', 'gods will', 'future', 'guidance'], fr: 'la volonté de Dieu', en: 'God’s will', w: ['volonté', 'will'], r: [[20, 3, 5, 6], [24, 29, 11], [45, 12, 1, 2], [19, 32]] },
  { k: ['paix', 'peace', 'calme'], fr: 'la paix', en: 'peace', w: ['paix', 'peace'], r: [[43, 14, 27], [50, 4, 6, 7], [23, 26, 3], [45, 5, 1]] },
  { k: ['espoir', 'esperance', 'decourag', 'hope', 'discourag'], fr: 'l’espérance', en: 'hope', w: ['espérance', 'hope'], r: [[45, 15, 13], [25, 3, 21, 26], [58, 6, 19], [23, 40, 28, 31]] },
  { k: ['fatigu', 'epuis', 'force', 'courage', 'tired', 'weary', 'strength', 'exhaust'], fr: 'la fatigue et la force', en: 'weariness and strength', w: ['force', 'strength'], r: [[23, 40, 28, 31], [40, 11, 28, 30], [47, 12, 9, 10], [19, 121]] },
  { k: ['tentation', 'tente', 'tempt'], fr: 'la tentation', en: 'temptation', w: ['tentation', 'temptation'], r: [[46, 10, 13], [40, 4, 1, 11], [59, 1, 12, 15], [58, 4, 15, 16]] },
  { k: ['eglise', 'communaute', 'assemblee', 'church', 'community'], fr: 'l’Église', en: 'the Church', w: ['église', 'church'], r: [[44, 2, 42, 47], [46, 12], [58, 10, 24, 25], [49, 4, 1, 16]] },
  { k: ['bapteme', 'baptis', 'baptism'], fr: 'le baptême', en: 'baptism', w: ['baptême', 'baptism'], r: [[40, 28, 18, 20], [45, 6, 1, 11], [44, 8, 26, 40], [40, 3, 13, 17]] },
  { k: ['cene', 'communion', 'lords supper', 'lord s supper'], fr: 'la sainte cène', en: 'the Lord’s Supper', w: ['alliance', 'covenant'], r: [[42, 22, 14, 20], [46, 11, 23, 26], [43, 6, 35, 51]] },
  { k: ['ciel', 'paradis', 'retour de jesus', 'fin des temps', 'apocalyps', 'heaven', 'second coming', 'end times'], fr: 'le ciel et le retour de Jésus', en: 'heaven and the return of Jesus', w: ['ciel', 'heaven'], r: [[43, 14, 1, 3], [52, 4, 13, 18], [66, 21], [40, 24, 36, 44]] },
  { k: ['creation', 'origine', 'creat', 'origin'], fr: 'la création', en: 'creation', w: ['créer', 'create'], r: [[1, 1], [19, 104], [43, 1, 1, 5], [51, 1, 15, 17]] },
  { k: ['qui est dieu', 'dieu est', 'caractere de dieu', 'who is god', 'god is'], fr: 'qui est Dieu', en: 'who God is', w: ['saint', 'holy'], r: [[2, 34, 6, 7], [19, 139], [62, 4, 7, 16], [23, 40]] },
  { k: ['bible', 'ecriture', 'parole de dieu', 'scripture', 'word of god'], fr: 'la Parole de Dieu', en: 'the Word of God', w: ['parole', 'word'], r: [[55, 3, 14, 17], [19, 119], [58, 4, 12], [23, 55, 10, 11]] },
  { k: ['aider', 'servir', 'pauvre', 'prochain', 'help', 'serve', 'poor', 'neighbo'], fr: 'aimer et servir les autres', en: 'loving and serving others', w: ['prochain', 'neighbour'], r: [[40, 25, 31, 46], [59, 2, 14, 17], [41, 10, 42, 45], [42, 10, 25, 37]] }
];

const fold = s => ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, ' ').replace(/[^a-z0-9 -]/g, ' ').replace(/\s+/g, ' ') + ' ';

// Libellé d'une référence dans la langue de l'interface (« Philippiens 4:6-7 », « Psaume 23 »).
export function refText([b, c, v1, v2]) {
  const name = b === 19 && !v1 ? (LANG === 'en' ? 'Psalm' : 'Psaume') : bookName(b - 1);
  return name + ' ' + c + (v1 ? ':' + v1 + (v2 && v2 !== v1 ? '-' + v2 : '') : '');
}
export const themeName = th => (LANG === 'en' ? th.en : th.fr);

// Petits mots courants qui ressemblent à une abréviation de livre (« le 3 décembre » n'est pas Lévitique 3).
const STOP = new Set(['le', 'la', 'de', 'du', 'un', 'en', 'et', 'je', 'tu', 'il', 'on', 'ma', 'me', 'mon', 'se', 'sa', 'ce', 'ne', 'ni', 'ou', 'au', 'aux', 'an', 'as', 'at', 'be', 'by', 'do', 'go', 'he', 'if', 'in', 'is', 'it', 'my', 'no', 'of', 'oh', 'or', 'so', 'to', 'up', 'us', 'we', 'am', 'are', 'les', 'des', 'est']);
// Une référence écrite dans la question (« Jean 3 », « explique Romains 8:28 »).
export function findRef(text) {
  const re = /((?:[1-3]\s*)?[A-Za-zÀ-ÿ]{2,}\.?)\s+(\d{1,3})(?:\s*[:.,]\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?)?/g;
  let m;
  while ((m = re.exec(String(text || '')))) {
    const r = parseRef(m[0]);
    // le nom doit être exactement un nom de livre ou une abréviation (« le 3 » ne doit pas devenir Lévitique 3)
    const w = fold(m[1]).trim().replace(/\s+/g, '');
    const names = r ? [BOOKS[r.book - 1], BOOKS_EN[r.book - 1]].flatMap(([n, ab]) => [n, ...ab.split(' ')]).map(x => fold(x).trim().replace(/\s+/g, '')) : [];
    if (STOP.has(w)) continue;
    if (r && names.includes(w) && r.chapter <= BOOKS[r.book - 1][2]) return [r.book, r.chapter, r.from || undefined, r.to || undefined].filter(x => x !== undefined);
  }
  return null;
}

// Le thème le plus proche de la question (ou null).
export function findTheme(text) {
  const f = fold(text);
  let best = null, score = 0;
  for (const th of THEMES) {
    let s = 0;
    for (const k of th.k) {
      const kk = fold(k).trim();
      if (!kk) continue;
      // mot court (3 lettres ou moins) : mot entier ; sinon début de mot
      if (kk.length <= 3 ? f.includes(' ' + kk + ' ') : f.includes(' ' + kk)) s += kk.length > 5 ? 2 : 1;
    }
    if (s > score) { score = s; best = th; }
  }
  return best;
}

// Réponse sans IA : { t, refs: [[b,c,v1,v2]], acts: [...] }. Les actions suivent le format du chat (voir chat.js).
export function localAnswer(question, ctx) {
  const ref = findRef(question);
  const th = findTheme(question);
  if (th) {
    const first = th.r[0];
    const acts = [{ k: 'lire', ref: first }, { k: 'mot', w: LANG === 'en' ? th.w[1] : th.w[0] }, { k: 'observer', ref: [first[0], first[1]] }];
    if (th.plans) acts.push({ k: 'plans' }); else acts.push({ k: 'parcours', ref: [first[0], first[1]] });
    return { t: t('Sans IA, je ne peux pas encore te répondre avec mes mots. Mais la Bible parle de {th} : voici des passages pour commencer.', { th: themeName(th) }), refs: th.r, acts };
  }
  if (ref) {
    const ch = [ref[0], ref[1]];
    return { t: t('Bonne idée de lire {r} ! Sans IA, je ne peux pas encore te l’expliquer avec mes mots, mais les outils de Lisaneo t’aident à le découvrir.', { r: refText(ref) }), refs: [ref],
      acts: [{ k: 'lire', ref }, { k: 'observer', ref: ch }, { k: 'mots', ref: ch }, { k: 'fiche', ref: ch }] };
  }
  if (ctx) {
    return { t: t('Sans IA, je ne peux pas encore te répondre avec mes mots. Pour ce texte, ces outils t’aident à aller plus loin :'), refs: [],
      acts: [{ k: 'observer' }, { k: 'fiche' }, { k: 'carte' }, { k: 'quiz' }] };
  }
  const q = String(question || '').trim().split(/\s+/).slice(0, 3).join(' ');
  return { t: t('Je n’ai pas encore trouvé de thème pour cette question. Essaie un mot simple (paix, pardon, joie, peur…) ou un passage (Jean 3, Psaume 23).'), refs: [[19, 23], [43, 3, 16], [50, 4, 6, 7]],
    acts: [{ k: 'recherche', w: q }, { k: 'mot', w: q }, { k: 'plans' }] };
}

// Suggestions de l'accueil du chat quand l'IA n'est pas activée (elles mènent à un thème connu).
export function localSuggestions() {
  return [t('Je suis inquiet pour demain'), t('J’ai besoin de pardon'), t('Je veux dire merci'), t('Par où commencer pour lire la Bible ?'), t('Qui était l’apôtre Paul ?')];
}
