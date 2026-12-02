// Outils partagés par les modules d'étude.
import { t, locale } from '../core/i18n.js';
import { h, icon, toast, spinner, modal } from '../core/ui.js';
import { get, put } from '../core/store.js';
import { ask } from '../core/ai.js';

export async function loadOutput(docId, module) {
  const r = await get('outputs', docId + ':' + module);
  return r ? r.data : null;
}
export async function saveOutput(docId, module, data) {
  return put('outputs', { id: docId + ':' + module, docId, module, data });
}

// Bouton IA : actif seulement si une clé est configurée.
export function aiButton(ai, label, onClick) {
  if (!ai) return h('a', { class: 'btn ghost', href: '#/reglages', title: t('Ajoutez une clé API dans les réglages') }, icon('spark', 18), label + t(' (IA à configurer)'));
  return h('button', { class: 'btn ai', onclick: onClick }, icon('spark', 18), label);
}

// Lance une demande IA avec indicateur d'attente ; renvoie le texte ou null en cas d'erreur.
export async function runAI(target, prompt, label = t('L’IA prépare votre contenu…')) {
  const wait = spinner(label + t(' (cela peut prendre jusqu’à une minute)'));
  target.prepend(wait);
  document.querySelectorAll('.btn.ai').forEach(b => b.disabled = true);
  try { return await ask(prompt); }
  catch (e) { toast(e.message, 'error', 6000); return null; }
  finally { wait.remove(); document.querySelectorAll('.btn.ai').forEach(b => b.disabled = false); }
}

export function docContext(doc) {
  return t('Titre : {title}', { title: doc.title }) + '\n' + (doc.kind === 'bible' ? t('Type : passage biblique ({v})', { v: doc.version || t('version non précisée') }) : t('Type : texte d’étude')) + '\n\n<texte>\n' + doc.content + '\n</texte>';
}

// Mise en forme légère : « ## Titre », « - point », « **gras** », lignes simples = paragraphes.
export function renderSheet(text) {
  const root = h('div', { class: 'sheet' });
  let ul = null;
  const inline = s => s.split(/(\*\*[^*]+\*\*)/g).map(part => /^\*\*[^*]+\*\*$/.test(part) ? h('strong', {}, part.slice(2, -2)) : part);
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) { ul = null; continue; }
    if (/^#{1,3}\s/.test(line)) { ul = null; root.append(h(line.startsWith('# ') ? 'h2' : 'h3', {}, inline(line.replace(/^#+\s*/, '')))); continue; }
    if (/^[-*•]\s/.test(line)) { if (!ul) { ul = h('ul'); root.append(ul); } ul.append(h('li', {}, inline(line.replace(/^[-*•]\s*/, '')))); continue; }
    ul = null; root.append(h('p', {}, inline(line)));
  }
  return root;
}

export async function editText(title, text, help) {
  const ta = h('textarea', { rows: 16 }); ta.value = text || '';
  const ok = await modal(title, h('div', {}, help ? h('p', { class: 'muted small' }, help) : null, ta),
    [{ label: t('Annuler'), value: false, class: 'ghost' }, { label: t('Enregistrer'), value: true, class: 'primary' }]);
  return ok ? ta.value : null;
}

// Fabrique de modules « fiche » (synthèse, prédication, animation) : texte structuré, généré sans ou avec IA, modifiable.
export function sheetModule({ id, label, iconName, desc, auto, aiPrompt, options }) {
  return {
    id, label, icon: iconName, desc,
    async render(el, { doc, ai }) {
      let data = await loadOutput(doc.id, id);
      const opts = options ? options(data && data.opts) : null;
      const view = h('div');
      const draw = () => {
        view.replaceChildren();
        if (!data || !data.text) {
          view.append(h('div', { class: 'card empty' }, icon(iconName, 40), h('p', {}, t('Rien n’a encore été préparé pour ce texte.'))));
          return;
        }
        view.append(h('div', { class: 'card' + (data.source === 'ai' ? ' ai-note' : '') },
          h('div', { class: 'row between' }, h('span', { class: 'chip ' + (data.source === 'ai' ? 'warm' : '') }, data.source === 'ai' ? t('Généré avec l’IA') : data.source === 'manuel' ? t('Modifié par vous') : t('Généré automatiquement')),
            h('span', { class: 'muted small' }, new Date(data.at).toLocaleString(locale()))),
          renderSheet(data.text)),
          h('div', { class: 'row no-print' },
            h('button', { class: 'btn', onclick: async () => {
              const txt = await editText(t('Modifier'), data.text, t('Mise en forme : « ## Titre » pour un titre, « - » pour une puce, **mot** pour du gras.'));
              if (txt !== null) { data = { ...data, text: txt, source: 'manuel', at: Date.now() }; await saveOutput(doc.id, id, data); draw(); toast(t('Enregistré'), 'success'); }
            } }, icon('edit', 18), t('Modifier')),
            h('button', { class: 'btn', onclick: () => window.print() }, icon('print', 18), t('Imprimer / PDF')),
            h('button', { class: 'btn', onclick: () => navigator.clipboard?.writeText(data.text).then(() => toast(t('Copié')), () => toast(t('Copie impossible'), 'error')) }, t('Copier'))));
      };
      const actions = h('div', { class: 'row no-print', style: { marginBottom: '14px' } },
        h('button', { class: 'btn primary', onclick: async () => {
          if (data && data.text && !(await confirmReplace())) return;
          data = { text: auto(doc, opts && opts.values()), source: 'auto', at: Date.now(), opts: opts && opts.values() };
          await saveOutput(doc.id, id, data); draw();
        } }, data && data.text ? t('Regénérer (sans IA)') : t('Générer (sans IA)')),
        aiButton(ai, data && data.source === 'ai' ? t('Regénérer avec l’IA') : t('Générer avec l’IA'), async () => {
          if (data && data.text && !(await confirmReplace())) return;
          const txt = await runAI(view, aiPrompt(doc, opts && opts.values()));
          if (txt) { data = { text: txt.replace(/^```\w*\n?|```$/g, '').trim(), source: 'ai', at: Date.now(), opts: opts && opts.values() }; await saveOutput(doc.id, id, data); draw(); }
        }));
      el.append(opts ? opts.el : '', actions, view);
      draw();
    }
  };
}

async function confirmReplace() {
  const { confirmBox } = await import('../core/ui.js');
  return confirmBox(t('Remplacer le contenu actuel (y compris vos modifications) ?'), t('Remplacer'));
}
