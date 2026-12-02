import { h, icon, toast, confirmBox, modal, fmtDate } from '../core/ui.js';
import { get, put, removeDocDeep, setSetting, getSetting } from '../core/store.js';
import { MODULES } from '../modules/index.js';
import { aiReady } from '../core/ai.js';
import { splitVerses } from '../core/bible.js';
import { wordCount, readingMinutes } from '../core/text.js';

export async function docView(el, [id, modId]) {
  const doc = await get('docs', id);
  if (!doc) {
    el.append(h('div', { class: 'card empty' }, h('h2', {}, 'Texte introuvable'), h('a', { class: 'btn', href: '#/' }, 'Retour')));
    return;
  }
  put('docs', { ...doc, lastOpened: Date.now() }, { silent: true, keepTime: true });
  const ai = await aiReady();
  const current = modId && (modId === 'lire' || MODULES.some(m => m.id === modId)) ? modId : await getSetting('local:lastModule', 'lire');
  const all = [{ id: 'lire', label: 'Lire', icon: 'book' }, ...MODULES];
  const mod = all.find(m => m.id === current) || all[0];

  el.append(
    h('div', { class: 'row', style: { marginBottom: '6px' } },
      h('a', { class: 'btn ghost small no-print', href: '#/' }, icon('back', 18), 'Bibliothèque')),
    h('h1', {}, doc.title),
    h('p', { class: 'muted small' }, [doc.kind === 'bible' ? (doc.version || 'Bible') : 'Texte', wordCount(doc.content) + ' mots', readingMinutes(doc.content) + ' min de lecture', 'ajouté le ' + fmtDate(doc.createdAt)].join(' · ')),
    h('div', { class: 'tabs', role: 'tablist' }, all.map(m => h('a', { class: 'tab' + (m.id === mod.id ? ' active' : ''), role: 'tab', href: `#/doc/${doc.id}/${m.id}`,
      onclick: () => setSetting('local:lastModule', m.id) }, icon(m.icon, 18), m.label))));

  const body = h('div');
  el.append(body);
  if (mod.id === 'lire') return readView(body, doc);
  if (mod.desc) body.append(h('p', { class: 'muted' }, mod.desc));
  await mod.render(body, { doc, ai, refresh: () => window.dispatchEvent(new HashChangeEvent('hashchange')) });
}

function readView(el, doc) {
  const lines = doc.kind === 'bible' ? splitVerses(doc.content) : null;
  const text = h('div', { class: 'reading' }, lines && lines.some(l => l.v)
    ? lines.map(l => [l.v ? h('span', { class: 'verse-n' }, l.v) : null, l.t + '\n'])
    : doc.content);
  el.append(h('div', { class: 'card' }, text),
    h('div', { class: 'row no-print' },
      h('button', { class: 'btn', onclick: () => editDoc(doc) }, icon('edit', 18), 'Modifier'),
      h('button', { class: 'btn', onclick: () => window.print() }, icon('print', 18), 'Imprimer'),
      h('button', { class: 'btn ghost', onclick: async () => {
        if (await confirmBox('Supprimer « ' + doc.title + ' » ainsi que ses fiches, quiz et flashcards ?', 'Supprimer', true)) {
          await removeDocDeep(doc.id); toast('Texte supprimé'); location.hash = '#/';
        } } }, icon('trash', 18), 'Supprimer')));
}

async function editDoc(doc) {
  const title = h('input', { type: 'text', value: doc.title });
  const content = h('textarea', { rows: 12 }); content.value = doc.content;
  const ok = await modal('Modifier le texte', h('div', {},
    h('label', { class: 'field' }, h('span', {}, 'Titre'), title),
    h('label', { class: 'field' }, h('span', {}, 'Texte'), content)),
    [{ label: 'Annuler', value: false, class: 'ghost' }, { label: 'Enregistrer', value: true, class: 'primary' }]);
  if (!ok) return;
  await put('docs', { ...doc, title: title.value.trim() || doc.title, content: content.value });
  toast('Modifications enregistrées', 'success');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
