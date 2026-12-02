import { h, icon, toast, modal, confirmBox } from '../core/ui.js';
import { t, locale } from '../core/i18n.js';
import { all, put, remove } from '../core/store.js';
import { newCard, isDue, mastery } from '../core/srs.js';
import { keySentences, keywords, cloze, extractJSON } from '../core/text.js';
import { splitVerses } from '../core/bible.js';
import { aiButton, runAI, docContext } from './common.js';
import { reviewSession } from './reviewer.js';

function autoCards(doc, existing) {
  const have = new Set(existing.map(c => c.front));
  const out = [];
  const add = (f, b) => { if (!have.has(f)) { have.add(f); out.push(newCard(doc.id, f, b)); } };
  if (doc.kind === 'bible') {
    const vs = splitVerses(doc.content).filter(v => v.v);
    const base = doc.ref ? doc.ref.split(':')[0] : doc.title;
    for (const v of vs.slice(0, 40)) add(base + ':' + v.v + '\n' + t('Récitez ce verset.'), v.t);
  }
  const kws = keywords(doc.content, 30);
  for (const s of keySentences(doc.content, 12)) {
    const c = cloze(s, kws);
    if (c) add(t('Complétez :') + '\n' + c.question, c.answer + '\n\n' + t('« {s} »', { s }));
  }
  return out;
}

const aiPrompt = doc => docContext(doc) + '\n\n' + t(`Crée entre 10 et 20 flashcards en français pour mémoriser et comprendre ce texte (notions, personnages, faits, sens, {p0}définitions).
Recto : une question courte et précise. Verso : la réponse concise (une à trois phrases).
Réponds uniquement avec ce JSON : {"cards":[{"front":"question","back":"réponse"}]}`, { p0: doc.kind === 'bible' ? t('versets importants avec leur référence, ') : '' });

export default {
  id: 'flashcards', label: t('Flashcards'), icon: 'cards',
  desc: t('Cartes recto-verso avec répétition espacée : chaque carte revient juste avant que vous ne l’oubliiez.'),
  async render(el, { doc, ai }) {
    const box = h('div');
    const draw = async () => {
      const cards = (await all('cards')).filter(c => c.docId === doc.id).sort((a, b) => a.due - b.due);
      const due = cards.filter(c => isDue(c));
      const learned = cards.filter(c => mastery(c) === 2).length;
      box.replaceChildren(
        h('div', { class: 'grid stats', style: { marginBottom: '14px' } },
          h('div', { class: 'card stat' }, h('b', {}, cards.length), h('span', { class: 'muted small' }, t('cartes'))),
          h('div', { class: 'card stat' }, h('b', {}, due.length), h('span', { class: 'muted small' }, t('à réviser'))),
          h('div', { class: 'card stat' }, h('b', {}, learned), h('span', { class: 'muted small' }, t('acquises')))),
        h('div', { class: 'row', style: { marginBottom: '14px' } },
          h('button', { class: 'btn primary', disabled: !cards.length, onclick: () => reviewSession(box, due.length ? due : cards.slice(0, 20), { onDone: draw }) },
            icon('cards', 18), due.length ? t('Réviser ({n})', { n: due.length }) : t('Réviser quand même')),
          h('button', { class: 'btn', onclick: async () => {
            const nc = autoCards(doc, cards);
            for (const c of nc) await put('cards', c);
            toast(nc.length ? nc.length + t(' carte(s) créée(s)') : t('Aucune nouvelle carte à créer'), nc.length ? 'success' : 'info'); draw();
          } }, t('Créer des cartes (sans IA)')),
          aiButton(ai, t('Cartes avec l’IA'), async () => {
            const txt = await runAI(box, aiPrompt(doc));
            if (!txt) return;
            try {
              const list = (extractJSON(txt).cards || []).filter(c => c && c.front && c.back);
              if (!list.length) throw new Error(t('aucune carte'));
              const have = new Set(cards.map(c => c.front));
              let n = 0;
              for (const c of list) if (!have.has(String(c.front))) { await put('cards', newCard(doc.id, String(c.front), String(c.back))); n++; }
              toast(n + t(' carte(s) ajoutée(s)'), 'success'); draw();
            } catch (e) { toast(t('Réponse de l’IA illisible (') + e.message + t('). Réessayez.'), 'error'); }
          }),
          h('button', { class: 'btn ghost', onclick: () => editCard(doc, null, draw) }, icon('plus', 18), t('Carte manuelle'))),
        cards.length ? h('div', { class: 'card' }, h('h3', {}, t('Toutes les cartes')),
          ...cards.map(c => h('div', { class: 'row between', style: { borderTop: '1px solid var(--border)', padding: '10px 0', flexWrap: 'nowrap' } },
            h('div', { style: { minWidth: 0, flex: 1 } }, h('div', { style: { fontWeight: 600, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }, c.front.split('\n').slice(0, 2).join(' ')),
              h('div', { class: 'muted small' }, [t('Nouvelle'), t('En cours'), t('Acquise')][mastery(c)] + ' · ' + (isDue(c) ? t('à réviser') : t('prochaine : ') + new Date(c.due).toLocaleDateString(locale())))),
            h('button', { class: 'btn icon ghost', title: t('Modifier'), 'aria-label': t('Modifier'), onclick: () => editCard(doc, c, draw) }, icon('edit', 18)),
            h('button', { class: 'btn icon ghost', title: t('Supprimer'), 'aria-label': t('Supprimer'), onclick: async () => { if (await confirmBox(t('Supprimer cette carte ?'), t('Supprimer'), true)) { await remove('cards', c.id); draw(); } } }, icon('trash', 18)))))
          : h('div', { class: 'card empty' }, icon('cards', 40), h('p', {}, t('Pas encore de cartes pour ce texte.'))));
    };
    el.append(box);
    draw();
  }
};

async function editCard(doc, card, after) {
  const f = h('textarea', { rows: 3 }); f.value = card ? card.front : '';
  const b = h('textarea', { rows: 4 }); b.value = card ? card.back : '';
  const ok = await modal(card ? t('Modifier la carte') : t('Nouvelle carte'), h('div', {},
    h('label', { class: 'field' }, h('span', {}, t('Recto (question)')), f),
    h('label', { class: 'field' }, h('span', {}, t('Verso (réponse)')), b)),
    [{ label: t('Annuler'), value: false, class: 'ghost' }, { label: t('Enregistrer'), value: true, class: 'primary' }]);
  if (!ok) return;
  if (!f.value.trim() || !b.value.trim()) return toast(t('Le recto et le verso sont obligatoires.'), 'error');
  await put('cards', card ? { ...card, front: f.value.trim(), back: b.value.trim() } : newCard(doc.id, f.value.trim(), b.value.trim()));
  after();
}
