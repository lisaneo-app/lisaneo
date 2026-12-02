// Démarrage : la langue est chargée AVANT le reste de l'application,
// pour que tous les textes (y compris ceux définis au chargement des modules) soient déjà traduits.
import { initLang } from './core/i18n.js';
await initLang();
await import('./app.js');
