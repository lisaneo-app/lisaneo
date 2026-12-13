import { voicePanel } from '../core/speech.js';
import { h, icon, toast, confirmBox, download } from '../core/ui.js';
import { parentLink } from '../core/nav.js';
import { t, locale, LANG, LANGS, setLang } from '../core/i18n.js';
import { getSetting, setSetting, all, purge, STORES, isPersistent } from '../core/store.js';
import { PROVIDERS, ask } from '../core/ai.js';
import { snapshot, merge, syncSafe, refreshSyncStatus } from '../core/sync.js';
import { pairLink, qrCanvas } from './pair.js';
import { APP_VERSION, applyTheme } from '../app.js';
import { getGoal, reminderICS } from '../core/goal.js';
import { deleteWithUndo } from './library.js';
import { LEVELS, getLevel, setLevel } from '../core/profile.js';
import { readTools } from '../core/readsize.js';

export async function settingsView(el, [sec] = []) {
  el.append(parentLink('#/moi', t('Mon chemin')), h('h1', {}, t('Réglages')));
  // #/reglages/<section> (depuis la rubrique Moi, v1.0) : on fait défiler jusqu'à la section demandée.
  if (sec) setTimeout(() => { const x = document.getElementById('set-' + (sec === 'donnees' ? 'sauvegarde' : sec)); if (x) x.scrollIntoView({ block: 'start' }); }, 150);
  if (!isPersistent()) el.append(h('div', { class: 'card ai-note' }, h('p', {}, t('Attention : ce navigateur n’autorise pas le stockage local. Tes données seront perdues à la fermeture. Installe l’application ou utilise un navigateur normal (pas en navigation privée).'))));

  // Apparence
  const theme = h('select', {}, [['auto', t('Automatique (suit l’appareil)')], ['light', t('Clair')], ['dark', t('Sombre')]].map(([v, l]) => h('option', { value: v }, l)));
  theme.value = await getSetting('local:theme', 'auto');
  theme.addEventListener('change', async () => { await setSetting('local:theme', theme.value); applyTheme(); });
  // Langue : le choix est gardé dans le navigateur, puis la page se recharge dans la nouvelle langue.
  const lang = h('select', {}, LANGS.map(([v, l]) => h('option', { value: v, lang: v }, l)));
  lang.value = LANG;
  lang.addEventListener('change', () => { setLang(lang.value); location.reload(); });
  el.append(h('section', { class: 'card', id: 'set-apparence' }, h('h2', {}, t('Apparence')),
    h('label', { class: 'field' }, h('span', {}, 'Langue / Language'), lang),
    h('p', { class: 'muted small' }, t('Les nouvelles fiches, quiz et réponses de l’IA sont préparés dans cette langue. Ce qui existe déjà n’est pas traduit.')),
    h('label', { class: 'field' }, h('span', {}, t('Thème')), theme),
    readTools()));

  // Lecture audio (v1.8) : voix de femme ou d'homme, vitesse, chapitre suivant.
  el.append(h('section', { class: 'card', id: 'set-audio' }, h('h2', {}, t('Lecture audio de la Bible')),
    h('p', { class: 'muted small' }, t('Le bouton « Écouter » d’un chapitre lit la Bible à voix haute avec la voix de ton appareil : gratuit, sans compte, souvent même sans Internet.')),
    await voicePanel({ lang: LANG })));

  // Profil de niveau biblique (v0.9.6)
  const lvl = await getLevel();
  const pick = h('div', { class: 'level-pick', role: 'radiogroup', 'aria-label': t('Mon niveau') });
  for (const L of LEVELS) {
    const inp = h('input', { type: 'radio', name: 'level', value: L.id, checked: L.id === lvl });
    const lab = h('label', { class: L.id === lvl ? 'on' : '' }, inp, h('span', {}, h('b', {}, L.name()), h('span', { class: 'muted small' }, L.desc())));
    inp.addEventListener('change', async () => {
      await setLevel(L.id);
      pick.querySelectorAll('label').forEach(x => x.classList.toggle('on', x === lab));
      toast(t('Niveau : {n}', { n: L.name() }), 'success');
    });
    pick.append(lab);
  }
  el.append(h('section', { class: 'card', id: 'set-profil' }, h('h2', {}, t('Mon profil de lecteur')),
    h('p', { class: 'muted small' }, t('Ton niveau de connaissance de la Bible. L’IA adapte son ton et la profondeur de ses explications (fiches, quiz, explications des réponses, synthèses…). Sans IA, rien ne change.')),
    pick));

  // Objectif et rappel
  const goal = h('input', { type: 'number', min: '0', max: '500', step: '5', inputmode: 'numeric', value: String(await getGoal()) });
  goal.addEventListener('change', async () => { const n = Math.max(0, Math.min(500, Math.round(+goal.value || 0))); goal.value = n; await setSetting('goal:daily', n); toast(n ? t('Petit défi du jour : ') + n + t(' par jour') : t('Pas de petit défi du jour'), 'success'); });
  const hour = h('input', { type: 'time', value: await getSetting('local:reminder:time', '19:00') });
  hour.addEventListener('change', () => setSetting('local:reminder:time', hour.value || '19:00'));
  el.append(h('section', { class: 'card', id: 'set-objectif' }, h('h2', {}, t('Mon rythme')),
    h('label', { class: 'field' }, h('span', {}, t('Mon petit défi du jour (cartes revues + questions de quiz ; 0 pour ne pas en avoir)')), goal),
    h('label', { class: 'field' }, h('span', {}, t('Heure du rappel')), hour),
    h('p', { class: 'muted small' }, t('Le rappel s’ajoute à l’agenda de ton téléphone ou ordinateur (Google Agenda, Calendrier Apple, Outlook…) : il te prévient chaque jour à l’heure choisie, même quand Lisaneo est fermé, et le lien ouvre directement la révision. Pour l’arrêter, supprime l’événement « Lisaneo : moment de révision » de ton agenda.')),
    h('button', { class: 'btn', onclick: async () => {
      const url = location.origin + location.pathname.replace(/index\.html$/, '') + '#/reviser';
      download('lisaneo-rappel.ics', reminderICS(hour.value, +goal.value, url), 'text/calendar');
      toast(t('Ouvre le fichier téléchargé pour l’ajouter à ton agenda'), 'success', 6000);
    } }, icon('download', 18), t('Ajouter le rappel à mon agenda'))));

  // IA
  const prov = h('select', {}, Object.entries(PROVIDERS).sort((a, b) => (b[0] === 'gemini') - (a[0] === 'gemini')).map(([id, p]) => h('option', { value: id }, p.name)));
  prov.value = await getSetting('local:ai:provider', 'gemini');
  const aiBox = h('div');
  const drawAI = async () => {
    const p = PROVIDERS[prov.value];
    const key = h('input', { type: 'password', autocomplete: 'off', placeholder: t('Colle ta clé API ici'), value: await getSetting('local:ai:key:' + prov.value, '') });
    const model = h('select', {}, p.models.map(m => h('option', { value: m.id }, m.label)), h('option', { value: '__custom' }, t('Autre modèle…')));
    const custom = h('input', { type: 'text', placeholder: t('Nom exact du modèle') });
    const savedModel = await getSetting('local:ai:model:' + prov.value, p.models[0].id);
    if (p.models.some(m => m.id === savedModel)) model.value = savedModel; else { model.value = '__custom'; custom.value = savedModel; }
    const customField = h('label', { class: 'field', style: { display: model.value === '__custom' ? '' : 'none' } }, h('span', {}, t('Modèle personnalisé')), custom);
    model.addEventListener('change', () => { customField.style.display = model.value === '__custom' ? '' : 'none'; });
    const saveAll = async () => {
      await setSetting('local:ai:provider', prov.value);
      await setSetting('local:ai:key:' + prov.value, key.value.trim());
      const m = model.value === '__custom' ? custom.value.trim() : model.value;
      if (m) await setSetting('local:ai:model:' + prov.value, m);
    };
    aiBox.replaceChildren(
      h('p', { class: 'muted small' }, p.keyHelp, ' ', h('a', { href: p.keyUrl, target: '_blank', rel: 'noopener' }, t('Obtenir une clé'))),
      h('label', { class: 'field' }, h('span', {}, t('Clé API')), key),
      h('label', { class: 'field' }, h('span', {}, t('Modèle')), model), customField,
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: async () => { await saveAll(); toast(t('Réglages IA enregistrés'), 'success'); } }, t('Enregistrer')),
        h('button', { class: 'btn', onclick: async e => {
          const b = e.currentTarget; await saveAll(); b.disabled = true; b.textContent = t('Test en cours…');
          try { const r = await ask(t('Réponds simplement « Connexion réussie ! » en français.'), { maxTokens: 2000 }); toast(t('IA : ') + r.slice(0, 80), 'success', 5000); }
          catch (err) { toast(err.message, 'error', 7000); }
          finally { b.disabled = false; b.textContent = t('Tester la connexion'); }
        } }, t('Tester la connexion')),
        h('button', { class: 'btn ghost', onclick: async () => { key.value = ''; await saveAll(); toast(t('Clé supprimée de cet appareil')); } }, t('Effacer la clé'))),
      h('p', { class: 'muted small', style: { marginTop: '10px' } }, t('Ta clé reste uniquement sur cet appareil (elle n’est jamais synchronisée) et n’est envoyée qu’au fournisseur choisi. Conseil : fixe un plafond de dépenses mensuel dans la console du fournisseur.')));
  };
  prov.addEventListener('change', drawAI);
  await drawAI();
  el.append(h('section', { class: 'card', id: 'set-ia' }, h('h2', {}, t('Mon compagnon IA (facultatif)')),
    h('p', { class: 'muted small' }, t('Sans clé, toutes les fonctions marchent en mode automatique. Avec une clé, les fiches, quiz, cartes et plans sont rédigés par l’IA.')),
    h('label', { class: 'field' }, h('span', {}, t('Fournisseur')), prov), aiBox));

  // Synchronisation
  const showQr = h('button', { class: 'btn', onclick: async () => {
    const link = await pairLink();
    if (!link) return toast(t('Ajoute d’abord ton jeton GitHub et synchronise une première fois.'), 'error', 5000);
    let c;
    try { c = await qrCanvas(link, t('QR code pour ajouter un appareil')); } catch { return toast(t('QR code indisponible hors ligne la première fois.'), 'error'); }
    pairBox.replaceChildren(h('div', { class: 'qr-box' }, c, h('div', {},
      h('p', { class: 'small', style: { marginTop: 0 } }, t('Scanne ce QR code avec l’autre appareil.')),
      h('p', { class: 'small ai-note card', style: { padding: '8px 10px' } }, t('Il contient ton accès de synchronisation : ne le montre qu’à tes propres appareils et ne le partage pas en photo.')),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: async () => { try { await navigator.clipboard.writeText(link); toast(t('Lien copié : ouvre-le sur l’autre appareil (par exemple en te l’envoyant à toi-même).'), 'success', 5000); } catch { toast(t('Copie impossible'), 'error'); } } }, icon('link', 16), t('Copier le lien')),
        h('button', { class: 'btn small ghost', onclick: () => pairBox.replaceChildren(showQr) }, t('Masquer'))))));
  } }, icon('qr', 18), t('Afficher le QR code'));
  const pairBox = h('div', {}, showQr);
  const token = h('input', { type: 'password', autocomplete: 'off', placeholder: t('ghp_… ou github_pat_…'), value: await getSetting('local:sync:token', '') });
  const autoSync = h('input', { type: 'checkbox' }); autoSync.checked = await getSetting('local:sync:auto', false);
  const last = await getSetting('local:sync:last', 0);
  const status = h('p', { class: 'muted small' }, last ? t('Dernière synchronisation : ') + new Date(last).toLocaleString(locale()) : t('Jamais synchronisé.'));
  // v1.6.3 : bilan de la dernière synchronisation, qui reste affiché (pour comparer tes appareils d'un coup d'œil).
  const report = h('p', { class: 'small sync-report' });
  const showReport = r => {
    if (!r || !r.at) { report.hidden = true; return; }
    report.hidden = false;
    report.replaceChildren(
      h('b', {}, t('Dernière synchronisation : ') + new Date(r.at).toLocaleString(locale())), h('br'),
      t('Reçu de tes autres appareils : {n} élément(s)', { n: r.pulled || 0 }) + ' · ' + (r.sent ? t('envoyé') : t('rien de nouveau à envoyer')), h('br'),
      t('Dans ta sauvegarde : {c} conversation(s), {d} texte(s)', { c: r.convs || 0, d: r.docs || 0 }) + ' · ' + t('espace {g}', { g: r.gist || '?' }));
  };
  const lastReport = await getSetting('local:sync:report', null);
  showReport(lastReport);
  if (lastReport && lastReport.at) status.hidden = true;
  el.append(h('section', { class: 'card', id: 'set-synchro' }, h('h2', {}, t('Synchronisation entre appareils')),
    h('p', { class: 'small' }, t('Gratuit, grâce à un « Gist » privé sur ton compte GitHub. Utilise le même jeton sur chaque appareil.')),
    h('details', {}, h('summary', { class: 'small', style: { cursor: 'pointer', fontWeight: 600 } }, t('Comment obtenir un jeton (2 minutes)')),
      h('ol', { class: 'small' },
        h('li', {}, t('Crée un compte gratuit sur github.com (si besoin).')),
        h('li', {}, t('Ouvre '), h('a', { href: 'https://github.com/settings/tokens/new?scopes=gist&description=Lisaneo%20sync', target: '_blank', rel: 'noopener' }, t('cette page')), t(' (Settings → Developer settings → Tokens (classic)).')),
        h('li', {}, t('Coche uniquement « gist », choisis « No expiration » ou une longue durée, puis « Generate token ».')),
        h('li', {}, t('Copie le jeton et colle-le ci-dessous, sur chaque appareil.')))),
    h('label', { class: 'field', style: { marginTop: '10px' } }, h('span', {}, t('Jeton GitHub (permission « gist »)')), token),
    h('label', { class: 'row small', style: { marginBottom: '12px', cursor: 'pointer' } }, autoSync, t('Synchroniser automatiquement (à l’ouverture et après chaque modification)')),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', onclick: async e => {
        const b = e.currentTarget;
        await setSetting('local:sync:token', token.value.trim()); await setSetting('local:sync:auto', autoSync.checked);
        b.disabled = true;
        try { const r = await syncSafe(); toast(t('Synchronisé ! ') + r.pulled + t(' élément(s) reçu(s).'), 'success'); status.hidden = true; showReport(r); }
        catch (err) {
          toast(err.message, 'error', 7000);
          report.hidden = false; report.replaceChildren(h('b', { class: 'sync-err' }, t('La synchronisation n’a pas abouti : ') + err.message));
        }
        finally { b.disabled = false; }
      } }, icon('sync', 18), t('Synchroniser maintenant')),
      h('button', { class: 'btn ghost', onclick: async () => { await setSetting('local:sync:token', token.value.trim()); await setSetting('local:sync:auto', autoSync.checked); refreshSyncStatus('idle'); toast(t('Enregistré')); } }, t('Enregistrer'))),
    status, report,
    h('h3', {}, t('Ajouter un appareil')),
    h('p', { class: 'small muted' }, t('Après une première synchronisation réussie ici : affiche le QR code, puis scanne-le avec l’appareil photo du téléphone ou de la tablette. Lisaneo s’y ouvre et propose d’activer la synchronisation, sans rien recopier.')),
    pairBox));

  // Sauvegarde
  const file = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    try { const n = await merge(JSON.parse(await f.text())); toast(n + t(' élément(s) importé(s)'), 'success'); }
    catch (e) { toast(t('Import impossible : ') + e.message, 'error', 6000); }
    file.value = '';
  });
  el.append(h('section', { class: 'card', id: 'set-sauvegarde' }, h('h2', {}, t('Sauvegarde')),
    h('p', { class: 'small muted' }, t('Exporte toutes tes données dans un fichier, pour les garder ou les transférer sans compte. L’import fusionne : rien n’est écrasé par une version plus ancienne.')),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: async () => download('lisaneo-sauvegarde-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(await snapshot())) }, icon('download', 18), t('Exporter')),
      h('button', { class: 'btn', onclick: () => file.click() }, icon('upload', 18), t('Importer')), file)));

  // Données
  el.append(h('section', { class: 'card', id: 'set-donnees' }, h('h2', {}, t('Données')),
    h('p', { class: 'small muted' }, t('« Vider la bibliothèque » supprime tous tes textes et leurs fiches, quiz et flashcards, y compris sur tes appareils synchronisés, mais garde tes réglages. « Tout effacer sur cet appareil » remet cet appareil à zéro sans toucher aux autres.')),
    h('div', { class: 'row' },
    h('button', { class: 'btn ghost', onclick: async () => {
      const docs = await all('docs');
      if (!docs.length) return toast(t('Ta bibliothèque est déjà vide.'));
      if (!await confirmBox(t('Vider toute la bibliothèque ({n} textes) ? Les fiches, quiz et flashcards liés seront aussi supprimés, y compris sur tes appareils synchronisés. Tes réglages sont conservés.', { n: docs.length }), t('Vider la bibliothèque'), true)) return;
      await deleteWithUndo(docs.map(d => d.id));
    } }, icon('trash', 18), t('Vider la bibliothèque')),
    h('button', { class: 'btn ghost', onclick: async () => {
      if (!await confirmBox(t('Effacer TOUTES les données de cet appareil (textes, cartes, aventure, réglages) ? Exporte d’abord une sauvegarde si besoin.'), t('Tout effacer'), true)) return;
      for (const s of STORES) for (const x of await all(s, { includeDeleted: true })) await purge(s, x.id);
      toast(t('Données effacées')); location.hash = '#/';
    } }, icon('trash', 18), t('Tout effacer sur cet appareil')))));

  el.append(h('section', { class: 'card soft' }, h('h2', {}, t('À propos')),
    h('p', {}, t('Lisaneo, version ') + APP_VERSION + t(' · application gratuite, hors ligne, sans publicité.')),
    h('p', { class: 'small muted' }, t('Textes bibliques en ligne : Louis Segond 1910, Darby, Martin 1744, King James (domaine public), fournis par le service gratuit getBible. Aucune version sous droits d’auteur n’est incluse.')),
    h('a', { class: 'btn', href: '#/guide' }, icon('help', 18), t('Ouvrir le guide'))));
}
