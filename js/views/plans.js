// Plans de lecture de la Bible (v0.9.5) : lecture du jour, cases à cocher, retard éventuel.
import { h, icon, toast, confirmBox, spinner } from '../core/ui.js';
import { t, tn } from '../core/i18n.js';
import { getSetting } from '../core/store.js';
import { fetchChapter, bookName, defaultTranslation, TRANSLATIONS } from '../core/bible.js';
import { PLANS, planDays, dayLabel, activePlans, startPlan, stopPlan, setDayDone, meditation, getDayNote, setDayNote } from '../core/plans.js';
import { readTools } from '../core/readsize.js';

// Texte des chapitres d'un jour, lu en ligne (puis gardé hors ligne).
async function readingBox(chs, plan, day) {
  const tr = await getSetting('local:bible:tr', defaultTranslation());
  const box = h('div', { class: 'plan-read' }, spinner(t('Récupération du passage…')));
  const med = await meditationBox(plan, day);
  (async () => {
    try {
      const parts = [];
      for (const [b, c] of chs) {
        const vs = await fetchChapter(tr, b, c);
        parts.push(h('h3', {}, bookName(b - 1) + ' ' + c), h('div', { class: 'reading' }, vs.map(v => [h('span', { class: 'verse-n' }, v.v), v.t + '\n'])),
          h('a', { class: 'btn small ghost no-print', href: '#/bible/' + b + '/' + c }, icon('book', 16), t('Ouvrir dans la Bible')));
      }
      const name = (TRANSLATIONS.find(x => x.id === tr) || {}).name || '';
      box.replaceChildren(readTools(), ...parts, h('p', { class: 'muted small' }, name), med);
    } catch (e) { box.replaceChildren(h('p', { class: 'ai-note' }, e.message), med); }
  })();
  return box;
}

// Méditation guidée (v0.9.6) : prier, lire, réfléchir, vivre, prier ; avec un petit carnet du jour.
async function meditationBox(plan, day) {
  const m = meditation(day);
  const ta = h('textarea', { rows: 3, placeholder: t('Ce que je retiens aujourd’hui (facultatif)'), 'aria-label': t('Mon carnet du jour') });
  ta.value = await getDayNote(plan.id, day);
  const state = h('span', { class: 'muted small', 'aria-live': 'polite' });
  let timer;
  const save = async () => { clearTimeout(timer); await setDayNote(plan.id, day, ta.value); state.textContent = ta.value.trim() ? t('Enregistré') : ''; };
  ta.addEventListener('input', () => { state.textContent = ''; clearTimeout(timer); timer = setTimeout(save, 800); });
  ta.addEventListener('blur', save);
  return h('div', { class: 'medit' },
    h('h4', {}, '🙏 ' + t('Méditer ce passage')),
    h('ol', {},
      h('li', {}, h('b', {}, t('Prier')), ' : ', t('« Ouvre mes yeux, pour que je contemple les merveilles de ta loi ! » (Psaume 119:18)')),
      h('li', {}, h('b', {}, t('Lire')), ' : ', t('lis lentement, puis relis le verset qui te parle le plus.')),
      h('li', {}, h('b', {}, t('Réfléchir')), ' : ', h('span', { class: 'q' }, m.think)),
      h('li', {}, h('b', {}, t('Vivre')), ' : ', h('span', { class: 'q' }, m.live)),
      h('li', {}, h('b', {}, t('Prier')), ' : ', m.pray)),
    h('label', { class: 'field', style: { margin: '10px 0 0' } }, h('span', {}, t('Mon carnet du jour')), ta), state);
}

// Carte « Lecture du jour » (accueil et page des plans).
export function todayCard(a, redraw, { home = false } = {}) {
  const days = planDays(a.plan);
  const head = h('div', { class: 'row between', style: { flexWrap: 'nowrap', alignItems: 'flex-start' } },
    h('div', { style: { minWidth: 0 } },
      h('div', { class: 'muted small' }, a.plan.name()),
      a.finished ? h('h3', { style: { margin: '2px 0' } }, t('🎉 Plan terminé !'))
        : h('h3', { style: { margin: '2px 0' } }, t('Jour {d} : {r}', { d: a.next + 1, r: dayLabel(days[a.next]) })),
      a.late ? h('div', { class: 'chip', style: { marginTop: '4px' } }, tn(a.late, '{n} lecture en réserve, à ton rythme', '{n} lectures en réserve, à ton rythme')) : null),
    h('b', { class: 'plan-pct' }, a.pct + ' %'));
  const bar = h('div', { class: 'progress' }, h('i', { style: { width: a.pct + '%' } }));
  const slot = h('div');
  const read = h('button', { class: 'btn small', onclick: async () => {
    if (slot.firstChild) { slot.replaceChildren(); read.setAttribute('aria-expanded', 'false'); return; }
    read.setAttribute('aria-expanded', 'true'); slot.replaceChildren(await readingBox(days[a.next], a.plan, a.next));
  } }, icon('book', 16), t('Lire'));
  const doneBtn = h('button', { class: 'btn small primary', onclick: async () => {
    await setDayDone(a.plan.id, a.next, true);
    toast(t('Lecture enregistrée. Bravo !'), 'success'); redraw();
  } }, icon('check', 16), t('J’ai lu'));
  return h('div', { class: 'card plan-today' }, head, bar,
    a.finished ? null : h('div', { class: 'row', style: { marginTop: '10px' } }, read, doneBtn,
      home ? h('a', { class: 'btn small ghost', href: '#/plans' }, t('Tous les jours')) : null), slot);
}

export async function plansView(el) {
  const draw = async () => {
    const act = await activePlans();
    const on = new Set(act.map(a => a.plan.id));
    const blocks = [h('div', { class: 'photo-band' }, h('img', { src: 'img/grand-pere-fille.webp', alt: '', loading: 'lazy', style: { objectPosition: '50% 30%' } })), h('h1', {}, t('Plans de lecture')),
      h('p', { class: 'muted' }, t('Lis la Bible à ton rythme : chaque jour, quelques chapitres, suivis d’une courte méditation guidée (réfléchir, vivre, prier) et d’un carnet personnel. Coche « J’ai lu » ; chaque lecture compte dans ta série de jours d’étude.'))];
    for (const a of act) {
      const days = planDays(a.plan);
      const list = h('div', { class: 'plan-days' }, days.map((chs, i) => h('label', { class: 'plan-day' + (a.done.has(i) ? ' on' : '') },
        h('input', { type: 'checkbox', checked: a.done.has(i), onchange: async e => { await setDayDone(a.plan.id, i, e.target.checked); draw(); } }),
        h('span', { class: 'muted small' }, t('Jour {d}', { d: i + 1 })), h('span', {}, dayLabel(chs)))));
      blocks.push(todayCard(a, draw), h('details', { class: 'card plan-list' },
        h('summary', {}, t('Tous les jours du plan ({n} / {d} lus)', { n: a.done.size, d: a.plan.days })), list,
        h('button', { class: 'btn small ghost danger', style: { marginTop: '10px' }, onclick: async () => {
          if (!await confirmBox(t('Arrêter ce plan ? Les jours cochés seront effacés (tes lectures restent comptées dans ton aventure).'), t('Arrêter le plan'), true)) return;
          await stopPlan(a.plan.id); draw();
        } }, icon('x', 16), t('Arrêter ce plan'))));
    }
    const free = PLANS.filter(p => !on.has(p.id));
    if (free.length) blocks.push(h('h2', {}, act.length ? t('Commencer un autre plan') : t('Choisir un plan')),
      h('div', { class: 'grid plans-grid' }, free.map(p => {
        const n = planDays(p).reduce((s, d) => s + d.length, 0);
        return h('div', { class: 'card plan-item' }, h('div', { class: 'ic' }, icon('calendar')),
          h('div', { style: { flex: 1, minWidth: 0 } }, h('h3', { style: { margin: '0 0 2px' } }, p.name()),
            h('div', { class: 'muted small' }, t('{c} chapitres · {d} jours · environ {m} par jour', { c: n, d: p.days, m: Math.round(n / p.days * 10) / 10 }))),
          h('button', { class: 'btn small primary', onclick: async () => { await startPlan(p.id); toast(t('Plan commencé : bonne lecture !'), 'success'); draw(); } }, t('Commencer')));
      })));
    el.replaceChildren(...blocks);
  };
  await draw();
}
