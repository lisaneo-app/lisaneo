// Ajouter un appareil (v0.9.3) : un QR code transmet l'accès de synchronisation à un autre appareil, sans rien recopier.
// L'accès voyage après le signe « # » de l'adresse : il n'est jamais envoyé au site, et il est retiré de l'adresse dès l'ouverture.
import { t } from '../core/i18n.js';
import { h, icon, toast } from '../core/ui.js';
import { getSetting, setSetting } from '../core/store.js';
import { syncSafe, refreshSyncStatus } from '../core/sync.js';

const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = s => JSON.parse(decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')))));

export async function pairLink() {
  const tk = await getSetting('local:sync:token', '');
  if (!tk) return null;
  return location.origin + location.pathname + '#/appairer/' + enc({ v: 1, t: tk, g: await getSetting('local:sync:gistId', '') });
}

// QR code dessiné dans un canevas (bibliothèque locale js/lib/qrcode.mjs, aucun service extérieur).
export async function qrCanvas(text, label) {
  const qrcode = (await import('../lib/qrcode.mjs')).default;
  const qr = qrcode(0, text.length > 1200 ? 'L' : 'M'); qr.addData(text, 'Byte'); qr.make();
  const n = qr.getModuleCount(), q = 4, px = Math.max(3, Math.floor(560 / (n + q * 2)));
  const c = h('canvas', { class: 'qr', width: (n + q * 2) * px, height: (n + q * 2) * px, role: 'img', 'aria-label': label });
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) x.fillRect((k + q) * px, (r + q) * px, px, px);
  return c;
}

export async function pairView(el, [code]) {
  let data = null;
  try { data = code ? dec(code) : null; } catch {}
  // Retirer l'accès de l'adresse tout de suite (historique, favoris).
  try { history.replaceState(null, '', location.pathname + '#/appairer'); } catch {}
  if (!data || !data.t) {
    el.append(h('div', { class: 'card empty' }, icon('sync', 40), h('h2', {}, t('Lien d’appairage invalide')),
      h('p', {}, t('Sur l’appareil déjà synchronisé, ouvre Moi → Synchronisation entre appareils → « Ajouter un appareil », puis scanne le QR code.')),
      h('a', { class: 'btn', href: '#/reglages' }, t('Ouvrir les réglages'))));
    return;
  }
  const had = await getSetting('local:sync:token', '');
  el.append(h('div', { class: 'card pair-card' }, icon('sync', 40), h('h1', {}, t('Synchroniser cet appareil')),
    h('p', {}, t('Cet appareil va partager la même bibliothèque que ton autre appareil : textes, fiches, quiz, flashcards, aventure et réglages (sauf les clés d’IA, qui restent propres à chaque appareil).')),
    had && had !== data.t ? h('p', { class: 'small ai-note card' }, t('Un autre accès de synchronisation était déjà enregistré ici : il sera remplacé.')) : null,
    h('p', { class: 'muted small' }, t('Ce que tu as déjà sur cet appareil est conservé et fusionné : la version la plus récente de chaque élément l’emporte.')),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', onclick: async ev => {
        const b = ev.currentTarget; b.disabled = true;
        await setSetting('local:sync:token', data.t);
        if (data.g) await setSetting('local:sync:gistId', data.g);
        await setSetting('local:sync:auto', true);
        try { const r = await syncSafe(); toast(t('Appareil synchronisé : {n} élément(s) reçu(s).', { n: r.pulled }), 'success', 5000); location.hash = '#/'; }
        catch (e) { toast(t('Synchronisation : ') + e.message, 'error', 7000); b.disabled = false; refreshSyncStatus('error'); }
      } }, icon('sync', 18), t('Activer la synchronisation')),
      h('a', { class: 'btn ghost', href: '#/' }, t('Annuler')))));
}
