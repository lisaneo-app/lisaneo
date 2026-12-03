// Sauvegarde et synchronisation gratuites.
// 1) Export / import d'un fichier (manuel, fonctionne partout).
// 2) Synchronisation automatique via un « Gist » GitHub privé (gratuit) : chaque appareil utilise le même jeton.
//    Fusion élément par élément : la version la plus récente (updatedAt) gagne ; les suppressions sont propagées.
import { t } from './i18n.js';
import { STORES, all, put, getRaw, getSetting, setSetting, onChange } from './store.js';

const SYNC_STORES = STORES; // kv inclus, mais jamais les clés « local: » (clés API, cache Bible, jeton)
const FILE = 'lisaneo-donnees.json';
const MARK = 'lisaneo-sync (ne pas supprimer)';
// Noms utilisés par la v0.1 (nom de travail « Étude ») : encore reconnus pour ne perdre aucune donnée.
const OLD_FILE = 'etude-donnees.json';
const OLD_MARK = 'etude-app-sync (ne pas supprimer)';
export const FORMAT = 1;

export async function snapshot() {
  const data = { format: FORMAT, exportedAt: Date.now(), stores: {} };
  for (const s of SYNC_STORES) {
    data.stores[s] = (await all(s, { includeDeleted: true })).filter(x => !(s === 'kv' && String(x.id).startsWith('local:')));
  }
  return data;
}

// Fusionne des données externes dans la base locale. Renvoie le nombre d'éléments mis à jour.
export async function merge(data) {
  if (data && data.lisaneo && data.doc) throw new Error(t('C’est un texte partagé : ouvrez-le avec Ajouter → PDF, photo.'));
  if (!data || typeof data !== 'object' || !data.stores) throw new Error(t('Fichier de sauvegarde non reconnu.'));
  if ((data.format || 1) > FORMAT) throw new Error(t('Sauvegarde créée par une version plus récente : mettez l’application à jour.'));
  let n = 0;
  for (const s of SYNC_STORES) {
    for (const rec of data.stores[s] || []) {
      if (!rec || rec.id === undefined || rec.id === null) continue;
      if (s === 'kv' && String(rec.id).startsWith('local:')) continue;
      const cur = await getRaw(s, rec.id);
      if (!cur || (rec.updatedAt || 0) > (cur.updatedAt || 0)) {
        await put(s, rec, { keepTime: true }); n++;
      }
    }
  }
  return n;
}

// ---------- GitHub Gist ----------
async function gh(path, token, opts = {}) {
  let r;
  try {
    r = await fetch('https://api.github.com' + path, {
      ...opts,
      headers: { accept: 'application/vnd.github+json', authorization: 'Bearer ' + token, 'content-type': 'application/json', ...(opts.headers || {}) }
    });
  } catch { throw new Error(t('GitHub injoignable (connexion Internet ?)')); }
  if (r.status === 401) throw new Error(t('Jeton GitHub invalide ou expiré.'));
  if (r.status === 403 || r.status === 404) throw new Error(t('Accès refusé : le jeton doit avoir la permission « Gists ».'));
  if (!r.ok) throw new Error(t('Erreur GitHub ') + r.status);
  return r.json();
}

async function findGist(token) {
  for (let page = 1; page <= 5; page++) {
    const list = await gh(`/gists?per_page=100&page=${page}`, token);
    const g = list.find(x => x.description === MARK && x.files && x.files[FILE])
      || list.find(x => x.description === OLD_MARK && x.files && x.files[OLD_FILE]);
    if (g) return g.id;
    if (list.length < 100) break;
  }
  return null;
}

async function readGist(token, id) {
  const g = await gh('/gists/' + id, token);
  const f = g.files && (g.files[FILE] || g.files[OLD_FILE]);
  if (!f) return null;
  let content = f.content;
  if (f.truncated && f.raw_url) content = await (await fetch(f.raw_url)).text();
  return JSON.parse(content);
}

export async function syncNow() {
  const token = await getSetting('local:sync:token', '');
  if (!token) throw new Error(t('Ajoutez d’abord un jeton GitHub dans Réglages → Synchronisation.'));
  let id = await getSetting('local:sync:gistId', '');
  if (!id) id = await findGist(token);
  let pulled = 0;
  if (id) {
    try {
      const remote = await readGist(token, id);
      if (remote) pulled = await merge(remote);
    } catch (e) {
      if (/Accès refusé/.test(e.message)) { id = await findGist(token); } else throw e;
    }
  }
  const content = JSON.stringify(await snapshot());
  if (id) await gh('/gists/' + id, token, { method: 'PATCH', body: JSON.stringify({ description: MARK, files: { [FILE]: { content } } }) });
  else id = (await gh('/gists', token, { method: 'POST', body: JSON.stringify({ description: MARK, public: false, files: { [FILE]: { content } } }) })).id;
  await setSetting('local:sync:gistId', id);
  await setSetting('local:sync:last', Date.now());
  return { pulled, size: content.length };
}

// ---------- Synchronisation automatique (v0.9.3) ----------
// Quand « automatique » est coché : à l'ouverture, au retour dans l'application et quelques secondes après chaque modification.
let running = null, timer = null, lastErr = '';
const listeners = new Set();
export function onSyncStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); }
async function notify(state) { const last = await getSetting('local:sync:last', 0); for (const fn of listeners) try { fn({ state, last, error: lastErr }); } catch {} }
export async function syncEnabled() { return !!(await getSetting('local:sync:auto', false)) && !!(await getSetting('local:sync:token', '')); }
// Une seule synchronisation à la fois ; renvoie la promesse en cours si besoin.
export function syncSafe() {
  if (running) return running;
  clearTimeout(timer);
  notify('running');
  running = syncNow().then(r => { lastErr = ''; return r; }, e => { lastErr = e.message; throw e; })
    .finally(() => { running = null; notify(lastErr ? 'error' : (navigator.onLine === false ? 'offline' : 'ok')); });
  return running;
}
export async function autoSync() {
  if (!(await syncEnabled())) return null;
  if (navigator.onLine === false) { notify('offline'); return null; }
  return syncSafe();
}
export function syncSoon(ms = 8000) { clearTimeout(timer); timer = setTimeout(() => autoSync().catch(() => {}), ms); }
let started = false;
export function startAutoSync(onPulled) {
  if (started) return; started = true;
  onChange((store, obj) => {
    if (running) return; // modifications reçues pendant une synchronisation
    if (store === 'kv' && obj && String(obj.id).startsWith('local:')) return;
    syncEnabled().then(on => { if (on) { notify('pending'); syncSoon(); } });
  });
  const run = () => autoSync().then(r => { if (r && r.pulled && onPulled) onPulled(r); }).catch(() => {});
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && Date.now() - (await getSetting('local:sync:last', 0)) > 30000) run();
    if (document.visibilityState === 'hidden' && timer) { clearTimeout(timer); run(); } // envoi avant de quitter
  });
  window.addEventListener('online', run);
  return run();
}
export { notify as refreshSyncStatus };
