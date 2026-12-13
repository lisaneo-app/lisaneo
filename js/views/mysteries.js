// Trésor du jour (v1.3) : carte sur « Aujourd'hui » et écran #/mysteres.
// v1.8.1 : plus de liste des trésors. Seul le trésor du jour est visible (les quatre séries alternent, le cycle de 364 jours reboucle) ;
// rien ne permet de lire les trésors à venir.
import { parentLink } from '../core/nav.js';
import { h, icon, toast } from '../core/ui.js';
import { t } from '../core/i18n.js';
import { all, logActivity } from '../core/store.js';
import { textOf, refText, mainRef, crossRefs, readHref } from '../core/mysteries.js';
import { todayTreasure, seriesOf } from '../core/treasures.js';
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
  const s = seriesOf(m), x = textOf(m), ref = mainRef(m);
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
  // v1.8.1 : partager directement, en bas de l'explication (seulement le trésor du jour)
  if (today) body.append(h('a', { class: 'btn primary myst-share', href: '#/partage/t/' + m.id }, icon('share', 18), t('Partager ce trésor')));
  const card = h('article', { class: 'card myst-card' + (today ? ' today' : '') + (done ? ' done' : ''), 'data-rub': s.rub, 'data-serie': s.id, id: 'm-' + m.id },
    h('div', { class: 'myst-head' }, tileIc(s.icon, s.rub),
      h('div', { style: { flex: 1, minWidth: 0 } },
        h('div', { class: 'kicker-s' }, today ? t('Trésor du jour') + ' · ' + t(s.name) : t(s.name)),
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
  return [h('div', { class: 'sec-h' }, h('h2', { style: { margin: 0 } }, t('Trésor du jour'))),
    mysteryCard(m, { done, today: true })];
}

// Écran #/mysteres (aussi les anciens liens #/mysteres/<série>) : uniquement le trésor du jour.
export async function mysteriesView(el) {
  const tm = todayTreasure();
  el.append(parentLink('#/', t('Accueil')),
    h('h1', {}, t('Trésor du jour')),
    h('p', { class: 'muted' }, t('Chaque jour, un nouveau trésor de la Bible t’est expliqué, à tour de rôle : une révélation, une Écriture citée par Jésus, une prophétie accomplie, un verset difficile. Reviens demain pour découvrir le suivant.')),
    mysteryCard(tm, { done: (await meditated()).has(tm.id), today: true }));
}
