// Profil de niveau biblique (v0.9.6) : adapte le ton et la profondeur des réponses de l'IA.
// Rangé dans « profile:level » (sauvegardé et synchronisé avec vos autres appareils, jamais envoyé ailleurs
// que dans la consigne donnée à l'IA quand vous appuyez sur un bouton IA).
import { t } from './i18n.js';
import { getSetting, setSetting } from './store.js';

export const LEVELS = [
  { id: 'debutant', name: () => t('Débutant'), desc: () => t('Je découvre la Bible : mots simples, contexte expliqué, pas de jargon.'),
    ai: () => t('Niveau de l’utilisateur : débutant. Il découvre la Bible. Emploie des mots simples et des phrases courtes, explique le contexte (qui, où, quand) et chaque terme religieux, évite le jargon théologique, donne des exemples concrets de la vie de tous les jours, et encourage.') },
  { id: 'intermediaire', name: () => t('Intermédiaire'), desc: () => t('Je lis la Bible régulièrement : explications claires, liens entre les passages.'),
    ai: () => t('Niveau de l’utilisateur : intermédiaire. Il lit la Bible régulièrement. Donne des explications claires, fais des liens avec d’autres passages et le contexte historique, et définis brièvement les termes techniques.') },
  { id: 'avance', name: () => t('Avancé'), desc: () => t('J’approfondis : mots hébreux et grecs, contexte historique, débats d’interprétation.'),
    ai: () => t('Niveau de l’utilisateur : avancé. Il étudie la Bible en profondeur. Tu peux citer les mots hébreux et grecs, le contexte historique et littéraire, la structure du texte et les principales interprétations protestantes, en restant précis et nuancé.') }
];

export async function getLevel() {
  const v = await getSetting('profile:level', 'intermediaire');
  return LEVELS.some(l => l.id === v) ? v : 'intermediaire';
}
export async function setLevel(id) { if (LEVELS.some(l => l.id === id)) await setSetting('profile:level', id); }
export async function levelInstruction() { const id = await getLevel(); return LEVELS.find(l => l.id === id).ai(); }
