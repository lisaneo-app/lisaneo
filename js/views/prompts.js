// Requêtes d'étude (v0.9.6) : onglet « Requêtes IA » des passages bibliques et page #/requetes.
import { h, icon, toast } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { all } from '../core/store.js';
import { aiReady } from '../core/ai.js';
import { PROMPTS, copyText } from '../core/prompts.js';
import { loadOutput, saveOutput, runAI, docContext, renderSheet } from '../modules/common.js';

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }); ta.value = text; document.body.append(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {} ta.remove(); return ok;
  }
}

// Panneau des 5 requêtes. getCtx() renvoie { ref, doc } au moment du clic.
export async function promptsPanel(el, getCtx, ai) {
  const intro = h('div', { class: 'card soft' },
    h('p', { style: { marginTop: 0 } }, t('Cinq requêtes d’étude prêtes à l’emploi, avec votre passage déjà inséré.')),
    h('ul', { class: 'small', style: { margin: 0 } },
      h('li', {}, h('b', {}, t('Copier la requête')), ' : ', t('à coller dans une IA gratuite (ChatGPT, Gemini…), sans clé.')),
      h('li', {}, h('b', {}, t('Demander à l’IA de Lisaneo')), ' : ', t('si une clé est configurée ; la réponse est gardée avec le texte.'))),
    h('p', { class: 'muted small', style: { marginBottom: 0 } }, t('Chaque requête demande des versets tirés uniquement de Bibles protestantes, sans invention, dans une approche historique et littéraire fidèle à la tradition évangélique. Vérifiez toujours les réponses avec la Bible.')));
  el.append(intro);
  for (const p of PROMPTS) {
    const out = h('div');
    const preview = h('p', { class: 'prompt-text' });
    const refresh = () => { const { ref, doc } = getCtx(); preview.textContent = '« ' + p.text(ref || '…', doc) + ' »'; };
    refresh();
    const showSaved = async () => {
      const { doc } = getCtx();
      const saved = doc && doc.id ? (await loadOutput(doc.id, 'requetes')) || {} : {};
      out.replaceChildren(saved[p.id] && saved[p.id].text ? h('div', { class: 'ai-explain prompt-answer' }, h('span', { class: 'lbl' }, '✦ ' + t('Réponse de l’IA (à vérifier)')), renderSheet(saved[p.id].text)) : '');
    };
    const card = h('div', { class: 'card prompt-card', 'data-id': p.id },
      h('div', { class: 'row', style: { flexWrap: 'nowrap', alignItems: 'flex-start' } }, h('div', { class: 'ic' }, icon(p.icon)),
        h('div', { style: { minWidth: 0 } }, h('h3', { style: { margin: '0 0 2px' } }, p.title()), h('div', { class: 'muted small' }, p.use()))),
      preview,
      h('div', { class: 'row' },
        h('button', { class: 'btn small primary', type: 'button', onclick: async () => {
          const { ref, doc } = getCtx();
          if (!ref) return toast(t('Indiquez d’abord le passage.'), 'error');
          toast(await copy(copyText(p, ref, doc)) ? t('Requête copiée : collez-la dans ChatGPT ou Gemini.') : t('Copie impossible'), 'success', 4000);
        } }, icon('copy', 16), t('Copier la requête')),
        h('a', { class: 'btn small ghost', href: 'https://chatgpt.com/', target: '_blank', rel: 'noopener' }, 'ChatGPT ↗'),
        h('a', { class: 'btn small ghost', href: 'https://gemini.google.com/', target: '_blank', rel: 'noopener' }, 'Gemini ↗'),
        ai ? h('button', { class: 'btn small ai', type: 'button', onclick: async () => {
          const { ref, doc } = getCtx();
          if (!ref) return toast(t('Indiquez d’abord le passage.'), 'error');
          const prompt = (doc && doc.content ? docContext(doc) + '\n\n' : '') + p.text(ref, doc);
          const txt = await runAI(out, prompt, t('L’IA étudie le passage…'));
          if (!txt) return;
          const text = txt.replace(/^```\w*\n?|```$/g, '').trim();
          if (doc && doc.id) { const saved = (await loadOutput(doc.id, 'requetes')) || {}; saved[p.id] = { text, at: Date.now(), ref }; await saveOutput(doc.id, 'requetes', saved); await showSaved(); }
          else out.replaceChildren(h('div', { class: 'ai-explain prompt-answer' }, h('span', { class: 'lbl' }, '✦ ' + t('Réponse de l’IA (à vérifier)')), renderSheet(text)));
        } }, icon('spark', 16), t('Demander à l’IA de Lisaneo')) : null),
      out);
    card.refresh = async () => { refresh(); await showSaved(); };
    el.append(card);
    await showSaved();
  }
}

// Page #/requetes : passage choisi dans la bibliothèque ou tapé.
export async function promptsView(el) {
  const ai = await aiReady();
  const docs = (await all('docs')).filter(d => d.kind === 'bible').sort((a, b) => (b.lastOpened || b.createdAt || 0) - (a.lastOpened || a.createdAt || 0));
  const pick = h('select', {}, h('option', { value: '' }, t('— Taper un passage —')), docs.map(d => h('option', { value: d.id }, d.title)));
  const ref = h('input', { type: 'text', placeholder: t('Par exemple : Jean 4:1-26'), 'aria-label': t('Passage') });
  let doc = null;
  const cards = h('div');
  const update = () => cards.querySelectorAll('.prompt-card').forEach(c => c.refresh && c.refresh());
  pick.addEventListener('change', () => { doc = docs.find(d => d.id === pick.value) || null; if (doc) ref.value = doc.title; update(); });
  ref.addEventListener('input', () => { if (doc && ref.value !== doc.title) { doc = null; pick.value = ''; } update(); });
  el.append(h('a', { class: 'btn ghost small no-print', href: '#/' }, icon('back', 18), t('Accueil')),
    h('h1', {}, t('Requêtes d’étude')),
    h('div', { class: 'card' },
      docs.length ? h('label', { class: 'field' }, h('span', {}, t('Un passage de ma bibliothèque')), pick) : null,
      h('label', { class: 'field', style: { marginBottom: 0 } }, h('span', {}, t('Passage')), ref)),
    cards);
  await promptsPanel(cards, () => ({ ref: ref.value.trim(), doc }), ai);
}
