// Connexion IA facultative. Chaque fournisseur est un petit adaptateur : ajouter un fournisseur = ajouter une entrée.
// La clé API reste sur l'appareil (réglage « local: », jamais synchronisé) et part uniquement vers le fournisseur choisi.
import { t } from './i18n.js';
import { getSetting, setSetting } from './store.js';
import { levelInstruction } from './profile.js';
import { FRAME, CHARTER } from './prompts.js';

export const PROVIDERS = {
  anthropic: {
    name: t('Claude (Anthropic)'),
    keyHelp: t('Crée une clé sur console.anthropic.com → API Keys. Facturation à l’usage, distincte de l’abonnement Claude Pro.'),
    keyUrl: 'https://console.anthropic.com/settings/keys',
    models: [
      { id: 'claude-opus-5-5', label: t('Claude Opus 5.5 (le plus capable)') },
      { id: 'claude-sonnet-5-5', label: t('Claude Sonnet 5.5 (rapide, moins cher)') },
      { id: 'claude-haiku-5-5', label: t('Claude Haiku 5.5 (très économique)') }
    ],
    async call({ key, model, system, prompt, maxTokens, onText }) {
      const stream = !!onText && canStream();
      const withFallback = /^claude-(opus-5-5|sonnet-5-5|fable)/.test(model);
      const send = async (fallback) => {
        const headers = {
          'content-type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2026-10-21',
          'anthropic-dangerous-direct-browser-access': 'true'
        };
        const body = { model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: prompt }] };
        if (stream) body.stream = true;
        if (fallback) { headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; body.fallbacks = 'default'; }
        const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers, body: JSON.stringify(body) });
        // En flux (v1.6.2), la réponse est lue morceau par morceau seulement si la demande est acceptée.
        const j = stream && r.ok ? null : await r.json().catch(() => ({}));
        return { r, j };
      };
      let { r, j } = await send(withFallback);
      if (!r.ok && r.status === 400 && withFallback && /fallback|beta/i.test(JSON.stringify(j))) ({ r, j } = await send(false));
      if (!r.ok) throw new Error(apiError(r.status, j?.error?.message));
      if (stream) {
        let text = '', stop = '';
        await readSSE(r, ev => {
          if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') { text += ev.delta.text || ''; onText(text); }
          else if (ev.type === 'message_delta' && ev.delta?.stop_reason) stop = ev.delta.stop_reason;
          else if (ev.type === 'error') throw new Error(apiError(500, ev.error?.message));
        });
        if (stop === 'refusal') throw new Error(t('Le modèle a refusé de traiter cette demande.'));
        if (!text.trim()) throw new Error(t('Réponse vide du modèle.'));
        return text.trim();
      }
      if (j.stop_reason === 'refusal') throw new Error(t('Le modèle a refusé de traiter cette demande.'));
      const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
      if (!text) throw new Error(t('Réponse vide du modèle.'));
      return text;
    }
  },
  openai: {
    name: t('OpenAI (ChatGPT)'),
    keyHelp: t('Crée une clé sur platform.openai.com → API keys (payant à l’usage).'),
    keyUrl: 'https://platform.openai.com/api-keys',
    models: [{ id: 'gpt-5-mini', label: 'gpt-5-mini' }, { id: 'gpt-5', label: 'gpt-5' }],
    async call({ key, model, system, prompt, onText, fast }) {
      const stream = !!onText && canStream();
      const send = async (effort) => {
        const body = { model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] };
        if (stream) body.stream = true;
        if (effort) body.reasoning_effort = 'low';
        const r = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify(body)
        });
        return { r, j: stream && r.ok ? null : await r.json().catch(() => ({})) };
      };
      // Réponse rapide (chat) : réflexion courte ; si le modèle ne connaît pas ce réglage, on redemande sans.
      let { r, j } = await send(fast);
      if (!r.ok && r.status === 400 && fast && /reasoning/i.test(JSON.stringify(j))) ({ r, j } = await send(false));
      if (!r.ok) throw new Error(apiError(r.status, j?.error?.message));
      if (stream) {
        let text = '';
        await readSSE(r, ev => { const d = ev.choices?.[0]?.delta?.content; if (d) { text += d; onText(text); } });
        return text.trim();
      }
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
    async call({ key, model, system, prompt, maxTokens, onText, fast, onStatus }) {
      const base = 'https://generativelanguage.googleapis.com/v1beta/';
      const LITE = 'gemini-flash-lite-latest';
      const stream = !!onText && canStream();
      // Réponse rapide (chat, v1.6.2) : réflexion « low » au lieu de « medium » par défaut sur Gemini Flash et Pro.
      // Flash-Lite réfléchit déjà au minimum : on ne touche à rien. Si le modèle refuse ce réglage, on redemande sans.
      let think = !!fast;
      // Délai maximal sans nouvelles de Gemini : au-delà, on abandonne au lieu de rester bloqué.
      // En flux, le délai repart à chaque morceau reçu (une longue réponse qui arrive n'est jamais coupée).
      const send = async (m) => {
        const ctl = new AbortController(); let timer;
        const idle = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(), 90000); };
        idle();
        try {
          const gen = { maxOutputTokens: Math.min(maxTokens || 16000, 65536) };
          if (think && !/lite/.test(m)) gen.thinkingConfig = { thinkingLevel: 'low' };
          const r = await fetch(base + 'models/' + encodeURIComponent(m) + (stream ? ':streamGenerateContent?alt=sse' : ':generateContent'), {
            method: 'POST', signal: ctl.signal,
            headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: gen
            })
          });
          if (!(stream && r.ok)) return { r, j: await r.json().catch(() => ({})) };
          // Flux : on rassemble les morceaux en une seule réponse, du même format qu'une réponse complète.
          let text = '', last = {}, feedback = null;
          await readSSE(r, ev => {
            idle();
            if (ev.promptFeedback) feedback = ev.promptFeedback;
            const c = ev.candidates?.[0];
            if (!c) return;
            const piece = (c.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
            if (piece) { text += piece; onText(text); }
            if (c.finishReason) last = c;
          });
          return { r, j: { promptFeedback: feedback, candidates: [{ finishReason: last.finishReason, content: { parts: [{ text }] } }] } };
        } catch (e) {
          if (e.name === 'AbortError') return { r: { ok: false, status: 504 }, j: {} };
          throw e;
        } finally { clearTimeout(timer); }
      };
      let { r, j } = await send(model);
      if (r.status === 400 && think && /think/i.test(j?.error?.message || '')) { think = false; ({ r, j } = await send(model)); }
      // Modèle retiré ou renommé : on choisit automatiquement un modèle Flash disponible pour cette clé.
      if (r.status === 404) {
        const alt = await geminiPickModel(key, base);
        if (alt && alt !== model) { ({ r, j } = await send(alt)); if (r.ok) await setSetting('local:ai:model:gemini', alt); }
      }
      // Limite par minute de l'offre gratuite : une seule nouvelle tentative après le délai indiqué (20 s maximum).
      if (r.status === 429) {
        const wait = geminiRetryDelay(j);
        if (wait !== null && wait <= 20) { onStatus && onStatus(t('Gemini est très demandé : nouvel essai dans {n} s…', { n: wait })); await new Promise(res => setTimeout(res, wait * 1000)); ({ r, j } = await send(model)); }
      }
      // Modèle surchargé ou trop lent : bascule automatique sur Flash-Lite (autre capacité chez Google, très rapide).
      if ((r.status === 503 || r.status === 504 || r.status === 500) && model !== LITE) { onStatus && onStatus(t('Gemini est surchargé : je passe par Gemini Flash-Lite…')); ({ r, j } = await send(LITE)); }
      if (!r.ok) {
        if (r.status === 429) throw new Error(t('Quota gratuit Gemini atteint pour le moment : patiente une minute (ou jusqu’à demain si la limite du jour est atteinte), ou choisis Gemini Flash-Lite dans les réglages.'));
        if (r.status === 503 || r.status === 500) throw new Error(t('Gemini est momentanément surchargé chez Google : réessaie dans quelques minutes.'));
        if (r.status === 504) throw new Error(t('Gemini ne répond pas (plus d’une minute et demie d’attente) : réessaie plus tard ou avec un texte plus court.'));
        if (r.status === 400 && /api key/i.test(j?.error?.message || '')) throw new Error(apiError(401, t('clé Gemini invalide : recopie-la depuis aistudio.google.com')));
        throw new Error(apiError(r.status, j?.error?.message));
      }
      if (j.promptFeedback?.blockReason) throw new Error(t('Gemini a bloqué cette demande (filtre de sécurité : ') + j.promptFeedback.blockReason + ').');
      const cand = j.candidates?.[0];
      const text = (cand?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
      if (!text) throw new Error(cand?.finishReason === 'MAX_TOKENS' ? t('Réponse coupée : le texte est trop long pour cette analyse. Découpe-le.') : t('Réponse vide de Gemini') + (cand?.finishReason ? ' (' + cand.finishReason + ')' : '') + '.');
      return text;
    }
  }
};

// Affichage progressif (v1.6.2) : possible si le navigateur sait lire une réponse morceau par morceau.
function canStream() { return typeof ReadableStream !== 'undefined' && typeof TextDecoder !== 'undefined'; }

// Lit un flux « server-sent events » (Gemini, Claude, OpenAI) : chaque bloc « data: {...} » est passé à onEvent.
async function readSSE(r, onEvent) {
  if (!r.body || !r.body.getReader) throw new Error(t('Réponse vide du modèle.'));
  const rd = r.body.getReader(), dec = new TextDecoder();
  let buf = '';
  const flush = block => {
    const data = block.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n');
    if (!data || data === '[DONE]') return;
    let ev; try { ev = JSON.parse(data); } catch { return; }
    onEvent(ev);
  };
  for (;;) {
    const { value, done } = await rd.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let k;
    while ((k = buf.search(/\r?\n\r?\n/)) >= 0) { const m = buf.match(/\r?\n\r?\n/); flush(buf.slice(0, k)); buf = buf.slice(k + m[0].length); }
  }
  buf += dec.decode();
  if (buf.trim()) flush(buf);
}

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
    404: t('Modèle introuvable : vérifie le nom du modèle dans les réglages'),
    429: t('Trop de demandes ou crédit épuisé : réessaie plus tard'),
    500: t('Le fournisseur rencontre une erreur'), 529: t('Le fournisseur est surchargé : réessaie dans un moment')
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
dans une perspective protestante évangélique respectueuse, sans inventer de versets : cite seulement des références réelles.
Quand on te demande du JSON, tu réponds uniquement avec du JSON valide, sans texte autour.`);

const MAX_CHARS = 400000;

// onText(texte reçu jusqu'ici) : affichage progressif ; fast : réponse courte (chat), réflexion réduite ;
// onStatus(message) : informe l'utilisateur d'une attente (nouvel essai, changement de modèle).
export async function ask(prompt, { maxTokens = 16000, onText = null, fast = false, onStatus = null } = {}) {
  const c = await aiConfig();
  if (!c.key) throw new Error(t('Aucune clé API : ajoute-la dans Mon chemin → Mon compagnon IA.'));
  if (prompt.length > MAX_CHARS) throw new Error(t('Texte trop long pour une seule analyse IA. Découpe-le en plusieurs textes.'));
  if (!navigator.onLine) throw new Error(t('Pas de connexion Internet : l’IA est indisponible hors ligne.'));
  try {
    // Profil de niveau (v0.9.6) : ajouté à la consigne générale pour adapter le ton.
    // v1.6.4 : la charte évangélique de Lisaneo accompagne chaque requête, pour tous les fournisseurs et tous les outils.
    let system = SYSTEM + '\n' + CHARTER() + '\n' + FRAME();
    try { system += '\n' + await levelInstruction(); } catch {}
    return await c.p.call({ key: c.key, model: c.model, system, prompt, maxTokens, onText, fast, onStatus });
  } catch (e) {
    if (e instanceof TypeError) throw new Error(t('Impossible de joindre le fournisseur d’IA (connexion ou blocage réseau).'));
    throw e;
  }
}
