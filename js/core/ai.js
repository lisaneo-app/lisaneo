// Connexion IA facultative. Chaque fournisseur est un petit adaptateur : ajouter un fournisseur = ajouter une entrée.
// La clé API reste sur l'appareil (réglage « local: », jamais synchronisé) et part uniquement vers le fournisseur choisi.
import { t } from './i18n.js';
import { getSetting, setSetting } from './store.js';
import { levelInstruction } from './profile.js';
import { FRAME } from './prompts.js';

export const PROVIDERS = {
  anthropic: {
    name: t('Claude (Anthropic)'),
    keyHelp: t('Créez une clé sur console.anthropic.com → API Keys. Facturation à l’usage, distincte de l’abonnement Claude Pro.'),
    keyUrl: 'https://console.anthropic.com/settings/keys',
    models: [
      { id: 'claude-opus-5-5', label: t('Claude Opus 5.5 (le plus capable)') },
      { id: 'claude-sonnet-5-5', label: t('Claude Sonnet 5.5 (rapide, moins cher)') },
      { id: 'claude-haiku-5-5', label: t('Claude Haiku 5.5 (très économique)') }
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
      if (j.stop_reason === 'refusal') throw new Error(t('Le modèle a refusé de traiter cette demande.'));
      const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
      if (!text) throw new Error(t('Réponse vide du modèle.'));
      return text;
    }
  },
  openai: {
    name: t('OpenAI (ChatGPT)'),
    keyHelp: t('Créez une clé sur platform.openai.com → API keys (payant à l’usage).'),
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
    name: t('Google Gemini (gratuit)'),
    keyHelp: t('Clé gratuite, sans carte bancaire : aistudio.google.com → Get API key → Create API key. Quota gratuit limité (quelques demandes par minute et par jour).'),
    keyUrl: 'https://aistudio.google.com/app/apikey',
    // Alias « latest » : Google les fait pointer vers le modèle Flash courant, ce qui évite qu'un nom de modèle périme.
    models: [
      { id: 'gemini-flash-latest', label: t('Gemini Flash (gratuit, recommandé)') },
      { id: 'gemini-flash-lite-latest', label: t('Gemini Flash-Lite (gratuit, quota plus large, plus simple)') },
      { id: 'gemini-pro-latest', label: t('Gemini Pro (quota gratuit très réduit)') }
    ],
    async call({ key, model, system, prompt, maxTokens }) {
      const base = 'https://generativelanguage.googleapis.com/v1beta/';
      const LITE = 'gemini-flash-lite-latest';
      // Délai maximal par demande : au-delà, on abandonne au lieu de rester bloqué.
      const send = async (m) => {
        const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 90000);
        try {
          const r = await fetch(base + 'models/' + encodeURIComponent(m) + ':generateContent', {
            method: 'POST', signal: ctl.signal,
            headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { maxOutputTokens: Math.min(maxTokens || 16000, 65536) }
            })
          });
          return { r, j: await r.json().catch(() => ({})) };
        } catch (e) {
          if (e.name === 'AbortError') return { r: { ok: false, status: 504 }, j: {} };
          throw e;
        } finally { clearTimeout(timer); }
      };
      let { r, j } = await send(model);
      // Modèle retiré ou renommé : on choisit automatiquement un modèle Flash disponible pour cette clé.
      if (r.status === 404) {
        const alt = await geminiPickModel(key, base);
        if (alt && alt !== model) { ({ r, j } = await send(alt)); if (r.ok) await setSetting('local:ai:model:gemini', alt); }
      }
      // Limite par minute de l'offre gratuite : une seule nouvelle tentative après le délai indiqué (20 s maximum).
      if (r.status === 429) {
        const wait = geminiRetryDelay(j);
        if (wait !== null && wait <= 20) { await new Promise(res => setTimeout(res, wait * 1000)); ({ r, j } = await send(model)); }
      }
      // Modèle surchargé ou trop lent : bascule automatique sur Flash-Lite (autre capacité chez Google, très rapide).
      if ((r.status === 503 || r.status === 504 || r.status === 500) && model !== LITE) ({ r, j } = await send(LITE));
      if (!r.ok) {
        if (r.status === 429) throw new Error(t('Quota gratuit Gemini atteint pour le moment : patientez une minute (ou jusqu’à demain si la limite du jour est atteinte), ou choisissez Gemini Flash-Lite dans les réglages.'));
        if (r.status === 503 || r.status === 500) throw new Error(t('Gemini est momentanément surchargé chez Google : réessayez dans quelques minutes.'));
        if (r.status === 504) throw new Error(t('Gemini ne répond pas (plus d’une minute et demie d’attente) : réessayez plus tard ou avec un texte plus court.'));
        if (r.status === 400 && /api key/i.test(j?.error?.message || '')) throw new Error(apiError(401, t('clé Gemini invalide : recopiez-la depuis aistudio.google.com')));
        throw new Error(apiError(r.status, j?.error?.message));
      }
      if (j.promptFeedback?.blockReason) throw new Error(t('Gemini a bloqué cette demande (filtre de sécurité : ') + j.promptFeedback.blockReason + ').');
      const cand = j.candidates?.[0];
      const text = (cand?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
      if (!text) throw new Error(cand?.finishReason === 'MAX_TOKENS' ? t('Réponse coupée : le texte est trop long pour cette analyse. Découpez-le.') : t('Réponse vide de Gemini') + (cand?.finishReason ? ' (' + cand.finishReason + ')' : '') + '.');
      return text;
    }
  }
};

async function geminiPickModel(key, base) {
  try {
    const r = await fetch(base + 'models?pageSize=200', { headers: { 'x-goog-api-key': key } });
    if (!r.ok) return null;
    const ids = ((await r.json()).models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map(m => String(m.name || '').replace(/^models\//, ''))
      .filter(id => /^gemini-.*flash/.test(id) && !/(image|tts|audio|live|exp|preview|lite)/.test(id));
    return ids.includes('gemini-flash-latest') ? 'gemini-flash-latest' : (ids.sort().reverse()[0] || null);
  } catch { return null; }
}

function geminiRetryDelay(j) {
  const info = (j?.error?.details || []).find(d => String(d['@type'] || '').includes('RetryInfo'));
  if (!info) return 5;
  const n = parseFloat(String(info.retryDelay || '5'));
  return isNaN(n) ? 5 : Math.ceil(n);
}

function apiError(status, msg) {
  const base = {
    400: t('Requête refusée par le fournisseur'),
    401: t('Clé API invalide ou expirée'),
    403: t('Accès refusé (clé ou droits du compte)'),
    404: t('Modèle introuvable : vérifiez le nom du modèle dans les réglages'),
    429: t('Trop de demandes ou crédit épuisé : réessayez plus tard'),
    500: t('Le fournisseur rencontre une erreur'), 529: t('Le fournisseur est surchargé : réessayez dans un moment')
  }[status] || (t('Erreur ') + status);
  return msg ? base + ' — ' + msg : base;
}

export async function aiConfig() {
  const provider = await getSetting('local:ai:provider', 'gemini');
  const p = PROVIDERS[provider] || PROVIDERS.gemini;
  const key = await getSetting('local:ai:key:' + provider, '');
  const model = await getSetting('local:ai:model:' + provider, p.models[0].id);
  return { provider, p, key, model };
}

export async function aiReady() { const c = await aiConfig(); return !!c.key; }

const SYSTEM = t(`Tu es un assistant pédagogique francophone intégré à une application d'étude de textes.
Tu écris en français clair, structuré et bienveillant. Pour un texte biblique, tu restes fidèle au texte,
dans une perspective protestante respectueuse, sans inventer de versets : cite seulement des références réelles.
Quand on te demande du JSON, tu réponds uniquement avec du JSON valide, sans texte autour.`);

const MAX_CHARS = 400000;

export async function ask(prompt, { maxTokens = 16000 } = {}) {
  const c = await aiConfig();
  if (!c.key) throw new Error(t('Aucune clé API : ajoutez-la dans Réglages → Intelligence artificielle.'));
  if (prompt.length > MAX_CHARS) throw new Error(t('Texte trop long pour une seule analyse IA. Découpez-le en plusieurs textes.'));
  if (!navigator.onLine) throw new Error(t('Pas de connexion Internet : l’IA est indisponible hors ligne.'));
  try {
    // Profil de niveau (v0.9.6) : ajouté à la consigne générale pour adapter le ton.
    let system = SYSTEM + '\n' + FRAME();
    try { system += '\n' + await levelInstruction(); } catch {}
    return await c.p.call({ key: c.key, model: c.model, system, prompt, maxTokens });
  } catch (e) {
    if (e instanceof TypeError) throw new Error(t('Impossible de joindre le fournisseur d’IA (connexion ou blocage réseau).'));
    throw e;
  }
}
