// Onglet « Requêtes IA » des passages bibliques (v0.9.6).
import { t } from '../core/i18n.js';
import { promptsPanel } from '../views/prompts.js';

export default {
  id: 'requetes', label: t('Questions à poser'), icon: 'spark', only: doc => doc.kind === 'bible',
  desc: t('Six questions prêtes à poser sur ce passage : observation, contexte, structure, mots-clés, liens, méditation.'),
  async render(el, { doc, ai }) { await promptsPanel(el, () => ({ ref: doc.ref || doc.title, doc }), ai); }
};
