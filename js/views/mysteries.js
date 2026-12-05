// Mystère du jour (v1.1) : carte sur « Aujourd'hui » et page #/mysteres (tous les mystères, de la Genèse à l'Apocalypse).
import { h, icon, toast } from '../core/ui.js';
import { t, tn } from '../core/i18n.js';
import { all, logActivity } from '../core/store.js';
import { MYSTERIES, todayIndex, textOf, refText, mainRef, crossRefs, readHref } from '../core/mysteries.js';
import { tileIc } from './today.js';

// v1.1.5 : les citations bibliques (« … » ou “…”) en italique discret, pour que la révélation ressorte.
function quotes(str) {
  return str.split(/(«[^»]*»|“[^”]*”)/).filter(Boolean).map(p => /^[«“]/.test(p) ? h('span', { class: 'myst-cite' }, p) : p);
}

// Mystères déjà médités (journal d'activité : synchronisé entre appareils comme le reste).
export async function meditated() {
  return new Set((await all('activity')).filter(a => a.type === 'mystere').map(a => a.key));
}

// Carte d'un mystère. « full » : texte complet ; sinon le texte se déplie au clic.
export function mysteryCard(m, { done, today = false, full = true, onDone } = {}) {
  const x = textOf(m), i = MYSTERIES.indexOf(m), ref = mainRef(m);
  const btn = h('button', { class: 'btn small' + (done ? ' ghost' : ' primary'), type: 'button', disabled: done || null,
    onclick: async () => {
      btn.disabled = true;
      if (!(await meditated()).has(m.id)) await logActivity('mystere', { key: m.id });
      btn.replaceChildren(icon('check', 16), t('Médité'));
      btn.className = 'btn small ghost';
      toast(t('Bravo : +{p} points !', { p: 5 }), 'success');
      if (onDone) onDone();
    } }, icon('check', 16), done ? t('Médité') : t('J’ai médité ce mystère'));
  const body = h('div', { class: 'myst-body' },
    h('div', { class: 'myst-sub' }, t('L’explication')),
    h('p', { class: 'reading myst-x' }, quotes(x.x)),
    h('div', { class: 'myst-q' }, h('b', {}, t('À méditer')), ' ', x.q),
    h('div', { class: 'row small myst-refs' }, h('span', { class: 'muted' }, t('Pour aller plus loin :')),
      crossRefs(m).map(r => h('a', { class: 'chip', href: readHref(r) }, refText(r)))),
    h('div', { class: 'row' },
      h('a', { class: 'btn small', href: readHref(ref) }, icon('book', 16), t('Lire le passage')),
      btn));
  const card = h('article', { class: 'card myst-card' + (today ? ' today' : '') + (done ? ' done' : ''), 'data-rub': 'bib', id: 'm-' + m.id },
    h('div', { class: 'myst-head' }, tileIc('key', 'bib'),
      h('div', { style: { flex: 1, minWidth: 0 } },
        h('div', { class: 'kicker-s' }, today ? t('Mystère du jour') : t('Mystère {n} sur {N}', { n: i + 1, N: MYSTERIES.length }),
          today ? h('span', { class: 'muted' }, ' · ' + t('{n} sur {N}', { n: i + 1, N: MYSTERIES.length })) : null),
        h('h3', {}, x.t),
        h('div', { class: 'muted small' }, refText(ref))),
      done ? h('span', { class: 'chip accent', title: t('Médité') }, icon('check', 14)) : null));
  // v1.1.5 : ce qui est révélé, en évidence, avant l'explication et les versets
  if (x.rv) card.append(h('div', { class: 'myst-reveal' },
    h('div', { class: 'myst-reveal-k' }, icon('spark', 16), t('Ce qui est révélé')),
    h('p', {}, x.rv)));
  if (full) card.append(body);
  else {
    const more = h('button', { class: 'btn ghost small', type: 'button', onclick: () => { more.replaceWith(body); } }, t('Lire l’explication'), icon('next', 16));
    card.append(more);
  }
  return card;
}

// Bloc « Mystère du jour » pour la rubrique Aujourd'hui.
export async function todayMystery() {
  const m = MYSTERIES[todayIndex()];
  const done = (await meditated()).has(m.id);
  return [h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Mystère du jour')),
    h('a', { class: 'small strong', href: '#/mysteres', 'data-rub': 'bib' }, t('Tous les mystères'))),
    mysteryCard(m, { done, today: true })];
}

// Page #/mysteres : le parcours complet, avec le mystère du jour mis en avant.
export async function mysteriesView(el) {
  const done = await meditated();
  const ti = todayIndex();
  const n = MYSTERIES.filter(m => done.has(m.id)).length;
  el.append(h('a', { class: 'btn ghost small no-print', href: '#/bible' }, icon('back', 18), t('Bible')),
    h('h1', {}, t('Les mystères de la Bible')),
    h('p', { class: 'muted' }, t('Dans la Bible, un mystère est un dessein de Dieu longtemps caché, puis révélé (Romains 16:25-26). Chaque jour, un mystère t’est expliqué, de la Genèse à l’Apocalypse.')),
    h('div', { class: 'card soft row between' }, h('span', {}, tn(n, '{n} mystère médité sur {N}', '{n} mystères médités sur {N}', { N: MYSTERIES.length })),
      h('div', { class: 'progress', style: { flex: '1 1 140px', margin: 0 } }, h('i', { style: { width: Math.round(n / MYSTERIES.length * 100) + '%' } }))),
    h('h2', { class: 'sec-h' }, t('Aujourd’hui')),
    mysteryCard(MYSTERIES[ti], { done: done.has(MYSTERIES[ti].id), today: true }),
    h('h2', { class: 'sec-h' }, t('Tout le parcours')),
    ...MYSTERIES.map((m, i) => i === ti ? null : mysteryCard(m, { done: done.has(m.id), full: false })));
}
