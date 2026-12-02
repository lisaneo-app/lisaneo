import { h, icon, fmtDate } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { all } from '../core/store.js';
import { isDue, mastery } from '../core/srs.js';
import { wordCount } from '../core/text.js';
import { getGoal, todayProgress } from '../core/goal.js';

export async function libraryView(el) {
  const docs = (await all('docs')).sort((a, b) => (b.lastOpened || b.updatedAt) - (a.lastOpened || a.updatedAt));
  const cards = await all('cards');
  const due = cards.filter(c => isDue(c)).length;
  const hour = new Date().getHours();
  const hello = hour < 12 ? t('Bonjour') : hour < 18 ? t('Bon après-midi') : t('Bonsoir');

  const [goal, prog] = await Promise.all([getGoal(), todayProgress()]);
  const goalBox = goal && docs.length ? h('a', { class: 'goal', href: due ? '#/reviser' : '#/progres', title: t('Objectif du jour : cartes révisées et questions de quiz') },
    h('div', { class: 'row between small', style: { flexWrap: 'nowrap' } }, h('span', {}, prog.total >= goal ? t('🎉 Objectif du jour atteint !') : t('Objectif du jour')),
      h('b', {}, Math.min(prog.total, 999) + ' / ' + goal)),
    h('div', { class: 'progress light' }, h('i', { style: { width: Math.min(100, prog.total / goal * 100) + '%' } }))) : null;
  el.append(h('section', { class: 'hero' },
    h('h1', {}, docs.length ? t('{h} !', { h: hello }) : t('Bienvenue sur Lisaneo !')),
    h('p', {}, due ? t(due > 1 ? '{n} cartes à réviser aujourd’hui.' : '{n} carte à réviser aujourd’hui.', { n: due }) : docs.length ? t('Aucune révision en attente. Choisissez un texte à approfondir.') : t('Commencez par ajouter un texte : un passage biblique, un cours, un article…')),
    h('div', { class: 'row' },
      due ? h('a', { class: 'btn', href: '#/reviser' }, icon('cards'), t('Réviser maintenant')) : null,
      h('a', { class: 'btn', href: '#/ajouter' }, icon('plus'), t('Ajouter un texte'))), goalBox));

  if (window.__ETUDE_PREVIEW) el.append(h('div', { class: 'card ai-note' }, h('p', { style: { margin: 0 } },
    t('Aperçu de démonstration : ici, la Bible en ligne, l\u2019IA, la synchronisation, l\u2019impression et l\u2019installation sont bloquées par la page d\u2019aperçu. Essayez le texte d\u2019exemple ou collez un texte : tout le reste fonctionne. Toutes les fonctions marchent une fois l\u2019application hébergée (voir le Guide).'))));
  if (!docs.length) {
    el.append(h('div', { class: 'card empty' }, icon('book', 44),
      h('h2', {}, t('Votre bibliothèque est vide')),
      h('p', {}, t('Ajoutez un passage de la Bible (Segond 1910, Darby, Martin) ou collez n’importe quel texte.')),
      h('a', { class: 'btn primary', href: '#/ajouter/demo' }, t('Essayer avec un texte d’exemple'))));
    return;
  }

  const search = h('input', { type: 'search', placeholder: t('Rechercher un texte…'), 'aria-label': t('Rechercher') });
  const list = h('div', { class: 'grid' });
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    list.replaceChildren(...docs.filter(d => !q || (d.title + ' ' + (d.tags || []).join(' ')).toLowerCase().includes(q)).map(d => {
      const dc = cards.filter(c => c.docId === d.id);
      const learned = dc.filter(c => mastery(c) === 2).length;
      const pct = dc.length ? Math.round(learned / dc.length * 100) : 0;
      return h('div', { class: 'card doc-item', tabindex: '0', role: 'link', onclick: () => location.hash = '#/doc/' + d.id,
        onkeydown: e => { if (e.key === 'Enter') location.hash = '#/doc/' + d.id; } },
        h('div', { class: 'ic' + (d.kind === 'bible' ? ' bible' : '') }, icon(d.kind === 'bible' ? 'book' : 'doc')),
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('h3', {}, d.title),
          h('div', { class: 'muted small' }, (d.kind === 'bible' ? (d.version || t('Bible')) + ' · ' : '') + wordCount(d.content) + t(' mots · ') + fmtDate(d.createdAt)),
          dc.length ? h('div', { style: { marginTop: '8px' } }, h('div', { class: 'progress', title: pct + t(' % acquis') }, h('i', { style: { width: pct + '%' } })),
            h('div', { class: 'muted small' }, t('{n} cartes · {p} % acquises', { n: dc.length, p: pct }))) : null));
    }));
  };
  search.addEventListener('input', draw);
  el.append(h('div', { class: 'row between', style: { margin: '8px 0 12px' } }, h('h2', { style: { margin: 0 } }, t('Ma bibliothèque')),
      h('div', { class: 'row' }, h('span', { class: 'muted small' }, docs.length + t(' texte(s)')),
        h('a', { class: 'btn small', href: '#/recherche' }, icon('search', 16), t('Rechercher un mot')))),
    docs.length > 4 ? h('div', { style: { marginBottom: '12px' } }, search) : '', list);
  draw();
}
