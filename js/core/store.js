// Stockage local : IndexedDB (gros volumes, hors ligne), avec repli en mémoire si le navigateur le bloque.
// Chaque enregistrement porte id + updatedAt ; les suppressions laissent une « pierre tombale » (deleted:true)
// pour que la synchronisation entre appareils sache qu'un élément a été supprimé.
const DB_NAME = 'etude-app'; // identifiant interne conservé depuis la v0.1 (le changer effacerait les données existantes)
const DB_VERSION = 1;
export const STORES = ['docs', 'cards', 'outputs', 'activity', 'kv'];
// docs     : textes étudiés { id, title, kind:'bible'|'texte', ref, content, tags, createdAt, updatedAt }
// cards    : flashcards { id, docId, front, back, due, interval, ease, reps, lapses, updatedAt }
// outputs  : productions des modules { id: docId+':'+module, docId, module, data, updatedAt }
// activity : journal de progression { id, type, docId, score, total, at, updatedAt }
// kv       : réglages et caches { id, value, updatedAt } (non synchronisé pour les clés « local: »)

let dbp = null;
const mem = Object.fromEntries(STORES.map(s => [s, new Map()]));
let useMem = false;
const listeners = new Set();

function open() {
  if (dbp) return dbp;
  dbp = new Promise(resolve => {
    try {
      if (!('indexedDB' in window)) { useMem = true; return resolve(null); }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { useMem = true; resolve(null); };
      req.onblocked = () => { useMem = true; resolve(null); };
    } catch { useMem = true; resolve(null); }
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then(db => new Promise((resolve, reject) => {
    if (!db || useMem) return resolve(fn(null));
    try {
      const t = db.transaction(store, mode);
      const os = t.objectStore(store);
      let result;
      const r = fn(os);
      if (r && 'onsuccess' in r) r.onsuccess = () => { result = r.result; };
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    } catch (e) { useMem = true; resolve(fn(null)); }
  }));
}

export function isPersistent() { return !useMem; }

export async function get(store, id) {
  const r = await tx(store, 'readonly', os => os ? os.get(id) : mem[store].get(id));
  return r && !r.deleted ? r : undefined;
}

export async function getRaw(store, id) {
  return tx(store, 'readonly', os => os ? os.get(id) : mem[store].get(id));
}

export async function all(store, { includeDeleted = false } = {}) {
  const r = await tx(store, 'readonly', os => os ? os.getAll() : [...mem[store].values()]);
  return (r || []).filter(x => includeDeleted || !x.deleted);
}

export async function put(store, obj, { silent = false, keepTime = false } = {}) {
  const o = { ...obj };
  if (!keepTime) o.updatedAt = Date.now();
  await tx(store, 'readwrite', os => os ? os.put(o) : mem[store].set(o.id, o));
  if (!silent) emit(store, o);
  return o;
}

export async function remove(store, id) {
  // Pierre tombale (synchronisable) plutôt que suppression physique.
  const tomb = { id, deleted: true, updatedAt: Date.now() };
  await tx(store, 'readwrite', os => os ? os.put(tomb) : mem[store].set(id, tomb));
  emit(store, tomb);
}

export async function purge(store, id) {
  await tx(store, 'readwrite', os => os ? os.delete(id) : mem[store].delete(id));
}

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(store, obj) { for (const fn of listeners) { try { fn(store, obj); } catch (e) { console.error(e); } } }

// Réglages (clé/valeur)
export async function getSetting(key, def) {
  const r = await get('kv', key);
  return r ? r.value : def;
}
export async function setSetting(key, value) { return put('kv', { id: key, value }); }

// Supprime un document et tout ce qui en dépend.
export async function removeDocDeep(docId) { return removeDocsDeep([docId]); }

// Supprime plusieurs documents (et leurs fiches, quiz, flashcards) en une fois (v0.9.1).
// Renvoie une copie de tout ce qui a été supprimé, pour pouvoir annuler avec restoreDeleted().
export async function removeDocsDeep(ids) {
  const set = new Set(ids), backup = [];
  for (const id of set) { const d = await get('docs', id); if (d && !d.deleted) { backup.push(['docs', d]); await remove('docs', id); } }
  for (const s of ['cards', 'outputs']) {
    for (const x of await all(s)) if (set.has(x.docId)) { backup.push([s, x]); await remove(s, x.id); }
  }
  return backup;
}
export async function restoreDeleted(backup) {
  for (const [s, o] of backup || []) await put(s, o);
}

export async function logActivity(type, data = {}) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  return put('activity', { id, type, at: Date.now(), ...data });
}

export async function persistStorage() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch {}
  return false;
}
