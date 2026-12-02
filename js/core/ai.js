// Connexion IA facultative. Chaque fournisseur est un petit adaptateur : ajouter un fournisseur = ajouter une entrée.
// La clé API reste sur l'appareil (réglage « local: », jamais synchronisé) et part uniquement vers le fournisseur choisi.
import { getSetting } from './store.js';

export const PROVIDERS = {
  anthropic: {
    name: 'Claude (Anthropic)',
    keyHelp: 'Créez une clé sur console.anthropic.com → API Keys. Facturation à l’usage, distincte de l’abonnement Claude Pro.',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    models: [
      { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (le plus capable)' },
      { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (rapide, moins cher)' },
      { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (très économique)' }
    ],
    async call({ key, model, system, prompt, maxTokens }) {
      const withFallback = /^claude-(opus-5-5|sonnet-5-5|fable)/.test(model);
      const send = async (fallback) => {
        const headers = {
          'content-type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2026-10-21',
          'anthropic-dangerous-direct-browser-access': 'true'
        };
        const body = { model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: prompt }] };
        if (fallback) { headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; body.fallbacks = 'default'; }
        const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers, body: JSON.stringify(body) });
        const j = await r.json().catch(() => ({}));
        return { r, j };
      };
      let { r, j } = await send(withFallback);
      if (!r.ok && r.status === 400 && withFallback && /fallback|beta/i.test(JSON.stringify(j))) ({ r, j } = await send(false));
      if (!r.ok) throw new Error(apiError(r.status, j?.error?.message));
      if (j.stop_reason === 'refusal') throw new Error('Le modèle a refusé de traiter cette demande.');
      const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
      if (!text) throw new Error('Réponse vide du modèle.');
      return text;
    }
  },
  openai: {
    name: 'OpenAI (ChatGPT)',
    keyHelp: 'Créez une clé sur platform.openai.com → API keys (payant à l’usage).',
    keyUrl: 'https://platform.openai.com/api-keys',
    models: [{ id: 'gpt-5-mini', label: 'gpt-5-mini' }, { id: 'gpt-5', label: 'gpt-5' }],
    async call({ key, model, system, prompt }) {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(apiError(r.status, j?.error?.message));
      return (j.choices?.[0]?.message?.content || '').trim();
    }
  },
  gemini: {
    name: 'Google Gemini (offre gratuite)',
    keyHelp: 'Créez une clé gratuite sur aistudio.google.com → Get API key. Quota gratuit limité.',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    models: [{ id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (gratuit)' }, { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro' }],
    async call({ key, model, system, prompt }) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }] })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(apiError(r.status, j?.error?.message));
      return (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    }
  }
};

function apiError(status, msg) {
  const base = {
    400: 'Requête refusée par le fournisseur',
    401: 'Clé API invalide ou expirée',
    403: 'Accès refusé (clé ou droits du compte)',
    404: 'Modèle introuvable : vérifiez le nom du modèle dans les réglages',
    429: 'Trop de demandes ou crédit épuisé : réessayez plus tard',
    500: 'Le fournisseur rencontre une erreur', 529: 'Le fournisseur est surchargé : réessayez dans un moment'
  }[status] || ('Erreur ' + status);
  return msg ? base + ' — ' + msg : base;
}

export async function aiConfig() {
  const provider = await getSetting('local:ai:provider', 'anthropic');
  const p = PROVIDERS[provider] || PROVIDERS.anthropic;
  const key = await getSetting('local:ai:key:' + provider, '');
  const model = await getSetting('local:ai:model:' + provider, p.models[0].id);
  return { provider, p, key, model };
}

export async function aiReady() { const c = await aiConfig(); return !!c.key; }

const SYSTEM = `Tu es un assistant pédagogique francophone intégré à une application d'étude de textes.
Tu écris en français clair, structuré et bienveillant. Pour un texte biblique, tu restes fidèle au texte,
dans une perspective protestante respectueuse, sans inventer de versets : cite seulement des références réelles.
Quand on te demande du JSON, tu réponds uniquement avec du JSON valide, sans texte autour.`;

const MAX_CHARS = 400000;

export async function ask(prompt, { maxTokens = 16000 } = {}) {
  const c = await aiConfig();
  if (!c.key) throw new Error('Aucune clé API : ajoutez-la dans Réglages → Intelligence artificielle.');
  if (prompt.length > MAX_CHARS) throw new Error('Texte trop long pour une seule analyse IA. Découpez-le en plusieurs textes.');
  if (!navigator.onLine) throw new Error('Pas de connexion Internet : l’IA est indisponible hors ligne.');
  try {
    return await c.p.call({ key: c.key, model: c.model, system: SYSTEM, prompt, maxTokens });
  } catch (e) {
    if (e instanceof TypeError) throw new Error('Impossible de joindre le fournisseur d’IA (connexion ou blocage réseau).');
    throw e;
  }
}
