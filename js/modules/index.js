// Registre des modules d'étude. Pour ajouter une nouvelle déclinaison :
// 1) créer un fichier dans js/modules/ qui exporte { id, label, icon, desc, render(el, ctx) }
// 2) l'ajouter dans la liste ci-dessous. Rien d'autre à modifier.
import summary from './summary.js';
import quiz from './quiz.js';
import flashcards from './flashcards.js';
import mindmap from './mindmap.js';
import sermon from './sermon.js';
import animation from './animation.js';
import feynman from './feynman.js';
import compare from './compare.js';
import references from './references.js';
import words from './words.js';
import exporter from './export.js';
import prompts from './prompts.js';
import observer from './observer.js';

// « only » (facultatif) : le module n'apparaît que pour certains textes (ex. passages bibliques).
export const MODULES = [words, observer, summary, quiz, flashcards, mindmap, sermon, animation, feynman, compare, references, prompts, exporter];
