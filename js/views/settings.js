import { h, icon, toast, confirmBox, download } from '../core/ui.js';
import { getSetting, setSetting, all, purge, STORES, isPersistent } from '../core/store.js';
import { PROVIDERS, ask } from '../core/ai.js';
import { snapshot, merge, syncNow } from '../core/sync.js';
import { APP_VERSION, applyTheme } from '../app.js';
import { getGoal, reminderICS } from '../core/goal.js';

export async function settingsView(el) {
  el.append(h('h1', {}, 'Réglages'));
  if (!isPersistent()) el.append(h('div', { class: 'card ai-note' }, h('p', {}, 'Attention : ce navigateur n’autorise pas le stockage local. Vos données seront perdues à la fermeture. Installez l’application ou utilisez un navigateur normal (pas en navigation privée).')));

  // Apparence
  const theme = h('select', {}, [['auto', 'Automatique (suit l’appareil)'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, l]) => h('option', { value: v }, l)));
  theme.value = await getSetting('local:theme', 'auto');
  theme.addEventListener('change', async () => { await setSetting('local:theme', theme.value); applyTheme(); });
  el.append(h('section', { class: 'card' }, h('h2', {}, 'Apparence'), h('label', { class: 'field' }, h('span', {}, 'Thème'), theme)));

  // Objectif et rappel
  const goal = h('input', { type: 'number', min: '0', max: '500', step: '5', inputmode: 'numeric', value: String(await getGoal()) });
  goal.addEventListener('change', async () => { const n = Math.max(0, Math.min(500, Math.round(+goal.value || 0))); goal.value = n; await setSetting('goal:daily', n); toast(n ? 'Objectif : ' + n + ' par jour' : 'Objectif désactivé', 'success'); });
  const hour = h('input', { type: 'time', value: await getSetting('local:reminder:time', '19:00') });
  hour.addEventListener('change', () => setSetting('local:reminder:time', hour.value || '19:00'));
  el.append(h('section', { class: 'card' }, h('h2', {}, 'Objectif et rappel'),
    h('label', { class: 'field' }, h('span', {}, 'Objectif quotidien (cartes révisées + questions de quiz ; 0 pour désactiver)'), goal),
    h('label', { class: 'field' }, h('span', {}, 'Heure du rappel'), hour),
    h('p', { class: 'muted small' }, 'Le rappel s’ajoute à l’agenda de votre téléphone ou ordinateur (Google Agenda, Calendrier Apple, Outlook…) : il vous prévient chaque jour à l’heure choisie, même quand Lisaneo est fermé, et le lien ouvre directement la révision. Pour l’arrêter, supprimez l’événement « Lisaneo : moment de révision » de votre agenda.'),
    h('button', { class: 'btn', onclick: async () => {
      const url = location.origin + location.pathname.replace(/index\.html$/, '') + '#/reviser';
      download('lisaneo-rappel.ics', reminderICS(hour.value, +goal.value, url), 'text/calendar');
      toast('Ouvrez le fichier téléchargé pour l’ajouter à votre agenda', 'success', 6000);
    } }, icon('download', 18), 'Ajouter le rappel à mon agenda')));

  // IA
  const prov = h('select', {}, Object.entries(PROVIDERS).sort((a, b) => (b[0] === 'gemini') - (a[0] === 'gemini')).map(([id, p]) => h('option', { value: id }, p.name)));
  prov.value = await getSetting('local:ai:provider', 'gemini');
  const aiBox = h('div');
  const drawAI = async () => {
    const p = PROVIDERS[prov.value];
    const key = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Collez votre clé API ici', value: await getSetting('local:ai:key:' + prov.value, '') });
    const model = h('select', {}, p.models.map(m => h('option', { value: m.id }, m.label)), h('option', { value: '__custom' }, 'Autre modèle…'));
    const custom = h('input', { type: 'text', placeholder: 'Nom exact du modèle' });
    const savedModel = await getSetting('local:ai:model:' + prov.value, p.models[0].id);
    if (p.models.some(m => m.id === savedModel)) model.value = savedModel; else { model.value = '__custom'; custom.value = savedModel; }
    const customField = h('label', { class: 'field', style: { display: model.value === '__custom' ? '' : 'none' } }, h('span', {}, 'Modèle personnalisé'), custom);
    model.addEventListener('change', () => { customField.style.display = model.value === '__custom' ? '' : 'none'; });
    const saveAll = async () => {
      await setSetting('local:ai:provider', prov.value);
      await setSetting('local:ai:key:' + prov.value, key.value.trim());
      const m = model.value === '__custom' ? custom.value.trim() : model.value;
      if (m) await setSetting('local:ai:model:' + prov.value, m);
    };
    aiBox.replaceChildren(
      h('p', { class: 'muted small' }, p.keyHelp, ' ', h('a', { href: p.keyUrl, target: '_blank', rel: 'noopener' }, 'Obtenir une clé')),
      h('label', { class: 'field' }, h('span', {}, 'Clé API'), key),
      h('label', { class: 'field' }, h('span', {}, 'Modèle'), model), customField,
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: async () => { await saveAll(); toast('Réglages IA enregistrés', 'success'); } }, 'Enregistrer'),
        h('button', { class: 'btn', onclick: async e => {
          const b = e.currentTarget; await saveAll(); b.disabled = true; b.textContent = 'Test en cours…';
          try { const r = await ask('Réponds simplement « Connexion réussie ! » en français.', { maxTokens: 2000 }); toast('IA : ' + r.slice(0, 80), 'success', 5000); }
          catch (err) { toast(err.message, 'error', 7000); }
          finally { b.disabled = false; b.textContent = 'Tester la connexion'; }
        } }, 'Tester la connexion'),
        h('button', { class: 'btn ghost', onclick: async () => { key.value = ''; await saveAll(); toast('Clé supprimée de cet appareil'); } }, 'Effacer la clé')),
      h('p', { class: 'muted small', style: { marginTop: '10px' } }, 'Votre clé reste uniquement sur cet appareil (elle n’est jamais synchronisée) et n’est envoyée qu’au fournisseur choisi. Conseil : fixez un plafond de dépenses mensuel dans la console du fournisseur.'));
  };
  prov.addEventListener('change', drawAI);
  await drawAI();
  el.append(h('section', { class: 'card' }, h('h2', {}, 'Intelligence artificielle (facultatif)'),
    h('p', { class: 'muted small' }, 'Sans clé, toutes les fonctions marchent en mode automatique. Avec une clé, les fiches, quiz, cartes et plans sont rédigés par l’IA.'),
    h('label', { class: 'field' }, h('span', {}, 'Fournisseur'), prov), aiBox));

  // Synchronisation
  const token = h('input', { type: 'password', autocomplete: 'off', placeholder: 'ghp_… ou github_pat_…', value: await getSetting('local:sync:token', '') });
  const autoSync = h('input', { type: 'checkbox' }); autoSync.checked = await getSetting('local:sync:auto', false);
  const last = await getSetting('local:sync:last', 0);
  const status = h('p', { class: 'muted small' }, last ? 'Dernière synchronisation : ' + new Date(last).toLocaleString('fr-FR') : 'Jamais synchronisé.');
  el.append(h('section', { class: 'card' }, h('h2', {}, 'Synchronisation entre appareils'),
    h('p', { class: 'small' }, 'Gratuit, grâce à un « Gist » privé sur votre compte GitHub. Utilisez le même jeton sur chaque appareil.'),
    h('details', {}, h('summary', { class: 'small', style: { cursor: 'pointer', fontWeight: 600 } }, 'Comment obtenir un jeton (2 minutes)'),
      h('ol', { class: 'small' },
        h('li', {}, 'Créez un compte gratuit sur github.com (si besoin).'),
        h('li', {}, 'Ouvrez ', h('a', { href: 'https://github.com/settings/tokens/new?scopes=gist&description=Lisaneo%20sync', target: '_blank', rel: 'noopener' }, 'cette page'), ' (Settings → Developer settings → Tokens (classic)).'),
        h('li', {}, 'Cochez uniquement « gist », choisissez « No expiration » ou une longue durée, puis « Generate token ».'),
        h('li', {}, 'Copiez le jeton et collez-le ci-dessous, sur chaque appareil.'))),
    h('label', { class: 'field', style: { marginTop: '10px' } }, h('span', {}, 'Jeton GitHub (permission « gist »)'), token),
    h('label', { class: 'row small', style: { marginBottom: '12px', cursor: 'pointer' } }, autoSync, 'Synchroniser automatiquement à l’ouverture'),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', onclick: async e => {
        const b = e.currentTarget;
        await setSetting('local:sync:token', token.value.trim()); await setSetting('local:sync:auto', autoSync.checked);
        b.disabled = true;
        try { const r = await syncNow(); toast('Synchronisé ! ' + r.pulled + ' élément(s) reçu(s).', 'success'); status.textContent = 'Dernière synchronisation : ' + new Date().toLocaleString('fr-FR'); }
        catch (err) { toast(err.message, 'error', 7000); }
        finally { b.disabled = false; }
      } }, icon('sync', 18), 'Synchroniser maintenant'),
      h('button', { class: 'btn ghost', onclick: async () => { await setSetting('local:sync:token', token.value.trim()); await setSetting('local:sync:auto', autoSync.checked); toast('Enregistré'); } }, 'Enregistrer')),
    status));

  // Sauvegarde
  const file = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    try { const n = await merge(JSON.parse(await f.text())); toast(n + ' élément(s) importé(s)', 'success'); }
    catch (e) { toast('Import impossible : ' + e.message, 'error', 6000); }
    file.value = '';
  });
  el.append(h('section', { class: 'card' }, h('h2', {}, 'Sauvegarde'),
    h('p', { class: 'small muted' }, 'Exportez toutes vos données dans un fichier, pour les garder ou les transférer sans compte. L’import fusionne : rien n’est écrasé par une version plus ancienne.'),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: async () => download('lisaneo-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(await snapshot())) }, icon('download', 18), 'Exporter'),
      h('button', { class: 'btn', onclick: () => file.click() }, icon('upload', 18), 'Importer'), file)));

  // Données
  el.append(h('section', { class: 'card' }, h('h2', {}, 'Données'),
    h('button', { class: 'btn ghost', onclick: async () => {
      if (!await confirmBox('Effacer TOUTES les données de cet appareil (textes, cartes, progrès, réglages) ? Exportez d’abord une sauvegarde si besoin.', 'Tout effacer', true)) return;
      for (const s of STORES) for (const x of await all(s, { includeDeleted: true })) await purge(s, x.id);
      toast('Données effacées'); location.hash = '#/';
    } }, icon('trash', 18), 'Tout effacer sur cet appareil')));

  el.append(h('section', { class: 'card soft' }, h('h2', {}, 'À propos'),
    h('p', {}, 'Lisaneo, version ' + APP_VERSION + ' · application gratuite, hors ligne, sans publicité.'),
    h('p', { class: 'small muted' }, 'Textes bibliques en ligne : Louis Segond 1910, Darby, Martin 1744 (domaine public), fournis par le service gratuit getBible. Aucune version sous droits d’auteur n’est incluse.'),
    h('a', { class: 'btn', href: '#/guide' }, icon('help', 18), 'Ouvrir le guide')));
}
