// Trésor du jour (v1.3) : carte sur « Aujourd'hui » et page #/mysteres (les quatre séries, filtre par série).
import { h, icon, toast } from '../core/ui.js';
import { t, tn } from '../core/i18n.js';
import { all, logActivity } from '../core/store.js';
import { textOf, refText, mainRef, crossRefs, readHref } from '../core/mysteries.js';
import { SERIES, todayTreasure, seriesOf, ALL_TREASURES } from '../core/treasures.js';
import { tileIc } from './today.js';

// v1.1.5 : les citations bibliques (« … » ou “…”) en italique discret, pour que l'essentiel ressorte.
function quotes(str) {
  return str.split(/(«[^»]*»|“[^”]*”)/).filter(Boolean).map(p => /^[«“]/.test(p) ? h('span', { class: 'myst-cite' }, p) : p);
}

// Trésors déjà médités (journal d'activité : synchronisé entre appareils comme le reste).
export async function meditated() {
  return new Set((await all('activity')).filter(a => a.type === 'mystere').map(a => a.key));
}

// Carte d'un trésor. « full » : texte complet ; sinon le texte se déplie au clic.
export function mysteryCard(m, { done, today = false, full = true, onDone } = {}) {
  const s = seriesOf(m), x = textOf(m), i = s.items.indexOf(m), N = s.items.length, ref = mainRef(m);
  const btn = h('button', { class: 'btn small' + (done ? ' ghost' : ' primary'), type: 'button', disabled: done || null,
    onclick: async () => {
      btn.disabled = true;
      if (!(await meditated()).has(m.id)) await logActivity('mystere', { key: m.id });
      btn.replaceChildren(icon('check', 16), t('Médité'));
      btn.className = 'btn small ghost';
      toast(t('Bravo : +{p} points !', { p: 5 }), 'success');
      if (onDone) onDone();
    } }, icon('check', 16), done ? t('Médité') : t('J’ai médité ce passage'));
  const body = h('div', { class: 'myst-body' },
    h('div', { class: 'myst-sub' }, t('L’explication')),
    h('p', { class: 'reading myst-x' }, quotes(x.x)),
    h('div', { class: 'myst-q' }, h('b', {}, t('À méditer')), ' ', x.q),
    h('div', { class: 'row small myst-refs' }, h('span', { class: 'muted' }, t('Pour aller plus loin :')),
      crossRefs(m).map(r => h('a', { class: 'chip', href: readHref(r) }, refText(r)))),
    h('div', { class: 'row' },
      h('a', { class: 'btn small', href: readHref(ref) }, icon('book', 16), t('Lire le passage')),
      btn));
  const card = h('article', { class: 'card myst-card' + (today ? ' today' : '') + (done ? ' done' : ''), 'data-rub': s.rub, 'data-serie': s.id, id: 'm-' + m.id },
    h('div', { class: 'myst-head' }, tileIc(s.icon, s.rub),
      h('div', { style: { flex: 1, minWidth: 0 } },
        h('div', { class: 'kicker-s' }, today ? t('Trésor du jour') + ' · ' + t(s.name) : t(s.name),
          h('span', { class: 'muted' }, ' · ' + t('{n} sur {N}', { n: i + 1, N }))),
        h('h3', {}, x.t),
        h('div', { class: 'muted small' }, refText(ref))),
      done ? h('span', { class: 'chip accent', title: t('Médité') }, icon('check', 14)) : null));
  // Ce qui est révélé (ou ce que Jésus en tire, etc.), en évidence, avant l'explication et les versets
  if (x.rv) card.append(h('div', { class: 'myst-reveal' },
    h('div', { class: 'myst-reveal-k' }, icon('spark', 16), t(s.reveal)),
    h('p', {}, x.rv)));
  if (full) card.append(body);
  else {
    const more = h('button', { class: 'btn ghost small', type: 'button', onclick: () => { more.replaceWith(body); } }, t('Lire l’explication'), icon('next', 16));
    card.append(more);
  }
  return card;
}

// Bloc « Trésor du jour » pour la rubrique Aujourd'hui.
export async function todayMystery() {
  const m = todayTreasure();
  const done = (await meditated()).has(m.id);
  return [h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Trésor du jour')),
    h('a', { class: 'small strong', href: '#/mysteres', 'data-rub': 'bib' }, t('Tous les trésors'))),
    mysteryCard(m, { done, today: true })];
}

// Page #/mysteres[/<série>] : le trésor du jour, puis une série au choix (par défaut celle du jour).
export async function mysteriesView(el, args = []) {
  const done = await meditated();
  const tm = todayTreasure();
  const cur = SERIES.find(s => s.id === args[0]) || seriesOf(tm);
  const n = ALL_TREASURES.filter(m => done.has(m.id)).length;
  const sn = cur.items.filter(m => done.has(m.id)).length;
  el.append(h('a', { class: 'btn ghost small no-print', href: '#/bible' }, icon('back', 18), t('Bible')),
    h('h1', {}, t('Les trésors de la Bible')),
    h('p', { class: 'muted' }, t('Chaque jour, un trésor de la Bible t’est expliqué, à tour de rôle : une révélation, une Écriture citée par Jésus, une prophétie accomplie, un verset difficile.')),
    h('div', { class: 'card soft row between' }, h('span', {}, tn(n, '{n} trésor médité sur {N}', '{n} trésors médités sur {N}', { N: ALL_TREASURES.length })),
      h('div', { class: 'progress', style: { flex: '1 1 140px', margin: 0 } }, h('i', { style: { width: Math.round(n / Math.max(1, ALL_TREASURES.length) * 100) + '%' } }))),
    h('h2', { class: 'sec-h' }, t('Aujourd’hui')),
    mysteryCard(tm, { done: done.has(tm.id), today: true }),
    h('div', { class: 'row myst-filter', role: 'tablist' }, SERIES.filter(s => s.items.length).map(s => h('a', {
      class: 'chip' + (s === cur ? ' on' : ''), href: '#/mysteres/' + s.id, 'data-rub': s.rub, role: 'tab', 'aria-selected': s === cur ? 'true' : 'false'
    }, icon(s.icon, 14), t(s.plural), h('span', { class: 'muted' }, ' ' + s.items.length)))),
    h('div', { class: 'row between sec-h' }, h('h2', { style: { margin: 0 } }, t(cur.plural)),
      h('span', { class: 'muted small' }, tn(sn, '{n} médité sur {N}', '{n} médités sur {N}', { N: cur.items.length }))),
    ...cur.items.filter(m => m !== tm).map(m => mysteryCard(m, { done: done.has(m.id), full: false })));
}
