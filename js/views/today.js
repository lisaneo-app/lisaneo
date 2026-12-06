// Rubrique « Accueil » (v1.5 : accueil joyeux). D'abord ce qui donne envie : une salutation, le trésor du jour,
// la lecture à reprendre, de petites découvertes. Les cartes à revoir, la série et l'objectif viennent en bas, sans pression.
import { h, icon } from '../core/ui.js';
import { t, tn } from '../core/i18n.js';
import { all, get } from '../core/store.js';
import { isDue } from '../core/srs.js';
import { getGoal, todayProgress } from '../core/goal.js';
import { activePlans } from '../core/plans.js';
import { getScore, fmtPts } from '../core/level.js';
import { bookName, BOOKS } from '../core/bible.js';
import { bookHook, bookGroup, groupVars } from '../core/books.js';
import { wordOfDay, bookOfDay } from '../core/daily.js';
import { todayCard } from './plans.js';
import { todayTreasure } from '../core/treasures.js';
import { mysteryCard, meditated } from './mysteries.js';
import { liveParcours } from './parcours.js';
import { nextStep, STEPS } from '../core/parcours.js';
import { lastPosition, lastVerse, bookBadge, chapLabel } from './bible.js';

// Pastille d'icône colorée (couleur de la rubrique indiquée, ou de la rubrique courante).
// v1.3.1 : tone = teinte propre à la fonction (voir TONES dans app.css) ; sans tone, la pastille prend la couleur de la rubrique.
export const tileIc = (name, rub, solid = true, tone = null) => h('span', { class: 'tile-ic' + (solid ? ' solid' : ''), 'data-rub': rub || null, 'data-tone': tone }, icon(name, 22));

// Carte « Mon rang » : points, rang, prochain palier et prochain badge (rubrique Mon chemin).
export function rankCard(sc, { compact = false } = {}) {
  const r = sc.rank;
  const nextBadge = sc.badges.find(b => !b.on);
  return h('a', { class: 'card rank-card' + (compact ? ' compact' : ''), href: '#/moi', 'data-rub': 'me' },
    h('div', { class: 'rank-top' },
      h('span', { class: 'rank-medal' }, icon('trophy', 24), h('b', {}, r.n)),
      h('div', { style: { flex: 1, minWidth: 0 } },
        h('div', { class: 'rank-name' }, t('Rang {n} · {name}', { n: r.n, name: r.name })),
        h('div', { class: 'muted small' }, r.next ? t('{p} points · encore {d} pour devenir {next}', { p: fmtPts(sc.points), d: fmtPts(r.next - sc.points), next: r.nextName })
          : t('{p} points · rang le plus haut atteint !', { p: fmtPts(sc.points) }))),
      h('span', { class: 'rank-badges', title: t('Badges gagnés') }, icon('star', 16), sc.earned + ' / ' + sc.badges.length)),
    h('div', { class: 'progress' }, h('i', { style: { width: r.pct + '%' } })),
    !compact && nextBadge ? h('div', { class: 'muted small', style: { marginTop: '8px' } }, t('Prochain badge : {b}', { b: nextBadge.name })) : null);
}

// « Continuer ma lecture » : le dernier chapitre ouvert dans la Bible, avec le verset où l'on s'est arrêté.
async function readingCard(plans, redraw) {
  const pos = await lastPosition();
  const card = h('div', { class: 'card reading-card', 'data-rub': 'bib' });
  if (pos) {
    const v = await lastVerse(pos);
    const cached = await get('kv', `local:bible:${pos.tr}:${pos.b}:${pos.c}`).catch(() => null);
    const verse = cached && Array.isArray(cached.value) ? (cached.value.find(x => x.v === v) || cached.value[0]) : null;
    card.append(...[h('div', { class: 'rc-top' }, bookBadge(pos.b - 1),
      h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 'kicker-s' }, t('Continuer ma lecture')), h('h3', {}, chapLabel(pos.b, pos.c)),
        h('div', { class: 'muted small' }, v && v > 1 ? t('Tu t’es arrêté au verset {v}', { v }) : bookHook(pos.b - 1)))),
      verse ? h('a', { class: 'quote', href: '#/bible/' + pos.b + '/' + pos.c }, h('sup', {}, verse.v), verse.t) : null,
      h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/bible/' + pos.b + '/' + pos.c }, icon('book', 18), t('Reprendre la lecture')),
        h('a', { class: 'btn', href: '#/bible/livres' }, icon('search', 18), t('Autre livre')))].filter(Boolean));
  } else {
    card.append(h('div', { class: 'rc-top' }, h('span', { class: 'tile-ic solid', 'data-tone': 'indigo' }, icon('book', 22)),
      h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 'kicker-s' }, t('Ouvrir la Bible')), h('h3', {}, t('Que veux-tu lire aujourd’hui ?')),
        h('div', { class: 'muted small' }, t('Les 66 livres, en un geste.')))),
      h('div', { class: 'row', style: { marginTop: '12px' } }, h('a', { class: 'btn primary', href: '#/bible/livres' }, icon('book', 18), t('Choisir un livre')),
        h('a', { class: 'btn', href: '#/bible/19/23' }, t('Psaume 23'))));
  }
  // Plans de lecture en cours : la lecture du jour, à ton rythme.
  for (const a of plans) { const c = todayCard(a, redraw, { home: true }); c.classList.add('plan-in'); card.append(c); }
  return card;
}

const disc = (href, tone, ic, title, big, sub, extra = {}) => h('a', { class: 'card disc', href, 'data-tone': tone, ...extra },
  h('span', { class: 'tile-ic solid', 'data-tone': tone }, icon(ic, 22)), h('b', {}, title), big || null, h('span', { class: 'muted small' }, sub));

export async function todayView(el) {
  const [docs, cards, goal, prog, plans, sc, paths, done] = await Promise.all([all('docs'), all('cards'), getGoal(), todayProgress(), activePlans(), getScore(), liveParcours(), meditated()]);
  const ids = new Set(docs.map(d => d.id));
  const due = cards.filter(c => ids.has(c.docId) && isDue(c)).length;
  const reading = plans.filter(a => !a.finished);
  const st = sc.streak;
  const hour = new Date().getHours();
  const hello = hour < 5 ? t('Bonsoir') : hour < 12 ? t('Bonjour') : hour < 18 ? t('Bon après-midi') : t('Bonsoir');
  const redraw = () => { el.replaceChildren(); todayView(el); };

  if (window.__ETUDE_PREVIEW) el.append(h('div', { class: 'card ai-note' }, h('p', { style: { margin: 0 } },
    t('Aperçu de démonstration : ici, la Bible en ligne, l’IA, la synchronisation, l’impression et l’installation sont bloquées par la page d’aperçu. Essaie le texte d’exemple ou colle un texte : tout le reste fonctionne. Toutes les fonctions marchent une fois l’application hébergée (voir le Guide).'))));

  // Salutation (bandeau compact).
  el.append(h('section', { class: 'hero hello' },
    h('span', { class: 'kicker' }, icon(hour >= 18 || hour < 5 ? 'moon' : 'sun', 16), new Date().toLocaleDateString(document.documentElement.lang === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })),
    h('h1', {}, docs.length || st.streak ? t('{h}, quelle joie de te revoir !', { h: hello }) : t('Bienvenue sur Lisaneo !')),
    h('p', {}, docs.length || st.streak ? t('Un trésor t’attend aujourd’hui. Prends ton temps, savoure.') : t('Ouvre la Bible, découvre le trésor du jour, ou ajoute ton propre texte.')),
    !docs.length ? h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/bible/livres' }, icon('book'), t('Ouvrir la Bible')),
      h('a', { class: 'btn glass', href: '#/ajouter' }, icon('plus'), t('Ajouter un texte'))) : null,
    h('span', { class: 'hello-sparks', 'aria-hidden': 'true' }, icon('spark', 22), icon('spark', 12), icon('spark', 9))));

  // Trésor du jour (en premier) et lecture à reprendre.
  const tm = todayTreasure();
  const grid = h('div', { class: 'today-grid' });
  const left = h('div', { class: 'stack-col' }), right = h('div', { class: 'stack-col' });
  grid.append(left, right);
  el.append(grid);
  left.append(h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Trésor du jour')),
      h('a', { class: 'small strong', href: '#/mysteres', 'data-rub': 'tra' }, t('Tous les trésors'))),
    mysteryCard(tm, { done: done.has(tm.id), today: true, full: false }));
  right.append(h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Ma lecture'))), await readingCard(reading, redraw));

  // Découvrir : de petites joies à ouvrir.
  const w = wordOfDay();
  const bk = bookOfDay();
  const path = paths.find(p => nextStep(p));
  el.append(h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Découvrir')), h('span', { class: 'muted small' }, t('Des petites joies à ouvrir'))),
    h('div', { class: 'discover' },
      disc('#/mot/' + w.key, 'indigo', 'alpha', t('Mot du jour'), h('span', { class: 'big', lang: w.he ? 'he' : 'grc', dir: w.he ? 'rtl' : null }, w.orig), w.tr + ' · ' + w.gloss),
      disc('#/bible/livres/' + (bk + 1), 'ambre', 'book', t('Un livre à découvrir'), h('span', { class: 'big book-big', style: groupVars(bookGroup(bk)) }, bookName(bk)), bookHook(bk) + ' · ' + tn(BOOKS[bk][2], '{n} chapitre', '{n} chapitres')),
      disc('#/question', 'violet', 'chat', t('Une question ?'), null, t('Pose-la : l’IA répond avec ses références.')),
      path ? disc('#/parcours/' + path.docId, 'framboise', 'route', t('Mon parcours'), null, (path.title || t('Texte')) + ' · ' + t('étape {n} sur {m}', { n: STEPS.indexOf(nextStep(path)) + 1, m: STEPS.length }))
        : disc('#/parcours', 'framboise', 'route', t('Un parcours guidé'), null, t('Lire, observer, comprendre, pas à pas.'))));

  // Quand tu veux : sans pression.
  const rows = [];
  const row = (href, ic, tone, title, sub) => h('a', { class: 'g-row', href }, h('span', { class: 'tile-ic', 'data-tone': tone }, icon(ic, 18)),
    h('span', { class: 'g-t' }, h('b', {}, title), h('span', {}, sub)), icon('next', 18));
  if (due) rows.push(row('#/reviser', 'cards', 'rose', t('Quelques cartes t’attendent quand tu veux'), t('Environ {m} min, ou juste 5 pour commencer', { m: Math.max(1, Math.round(due * 0.3)) })));
  if (st.streak) rows.push(row('#/moi', 'leaf', 'prune', tn(st.streak, '{n} jour avec la Parole', '{n} jours de suite avec la Parole'), st.today ? t('Belle régularité, continue en douceur') : t('Un petit moment aujourd’hui la prolonge')));
  if (goal) rows.push(row('#/progres', 'heart', 'ciel', t('Mon intention du jour'), prog.total >= goal ? t('Accomplie, bravo !') : t('{n} sur {g} déjà vécus', { n: Math.min(prog.total, 999), g: goal })));
  const lastText = docs.filter(d => d.kind !== 'bible').sort((a, b) => (b.lastOpened || b.updatedAt) - (a.lastOpened || a.updatedAt))[0];
  if (lastText) rows.push(row('#/doc/' + lastText.id, 'compass', 'sarcelle', t('Reprendre « {t} »', { t: lastText.title }), t('Dans Explorer, ma bibliothèque')));
  if (rows.length) el.append(h('div', { class: 'sec-h row between' }, h('h2', { style: { margin: 0 } }, t('Quand tu veux')), h('span', { class: 'muted small' }, t('Sans pression'))),
    h('div', { class: 'card gentle' }, rows));
}
