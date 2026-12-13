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
import { meditated } from './mysteries.js';
import { textOf, mainRef, refText } from '../core/mysteries.js';
import { seriesOf } from '../core/treasures.js';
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
        h('div', { class: 'rank-name' }, r.name),
        h('div', { class: 'muted small' }, r.next ? t('{p} points · encore {d} pour devenir {next}', { p: fmtPts(sc.points), d: fmtPts(r.next - sc.points), next: r.nextName })
          : t('{p} points · rang le plus haut atteint !', { p: fmtPts(sc.points) }))),
      h('span', { class: 'rank-badges', title: t('Badges trouvés') }, icon('star', 16), sc.earned + ' / ' + sc.badges.length)),
    h('div', { class: 'progress' }, h('i', { style: { width: r.pct + '%' } })),
    !compact && nextBadge ? h('div', { class: 'muted small', style: { marginTop: '8px' } }, t('Prochaine découverte : {b}', { b: nextBadge.name })) : null);
}

// v1.7 : photos ensoleillées (générées pour Lisaneo, libres d'usage, gardées hors ligne dans img/).
// Couleur douce d'une photo (moyenne du haut de l'image, saturation et clarté ramenées dans une plage agréable).
export function photoTint(img) {
  try {
    const c = document.createElement('canvas'); c.width = 24; c.height = 12;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * 0.55, 0, 0, 24, 12);
    const d = x.getImageData(0, 0, 24, 12).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4; r /= n * 255; g /= n * 255; b /= n * 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    let hh = 0, ss = 0;
    if (mx !== mn) { const dd = mx - mn; ss = dd / (1 - Math.abs(2 * l - 1));
      hh = mx === r ? ((g - b) / dd + 6) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; hh *= 60; }
    return `hsl(${Math.round(hh)} ${Math.round(Math.max(0.42, Math.min(0.7, ss)) * 100)}% 62%)`;
  } catch { return null; }
}
export const photo = name => 'img/' + name + '.webp';

// Grande carte photo (accueil) : titre, petite ligne, deux ou trois actions.
function slide({ img, pos = '50% 40%', kicker, title, titleAttrs = {}, sub, href, acts = [] }) {
  return h('article', { class: 'slide' },
    h('a', { class: 'slide-link', href, 'aria-label': kicker + ' : ' + (typeof title === 'string' ? title : '') }),
    h('img', { class: 'slide-img', src: photo(img), alt: '', loading: 'lazy', decoding: 'async', style: { objectPosition: pos } }),
    h('div', { class: 'slide-veil', 'aria-hidden': 'true' }),
    h('div', { class: 'slide-in' },
      h('span', { class: 'slide-kick' }, kicker),
      h('h2', titleAttrs, title),
      sub ? h('p', {}, sub) : null,
      acts.length ? h('div', { class: 'slide-acts' }, acts.map(([ic, label, to]) => h('a', { href: to }, icon(ic, 20), h('span', {}, label)))) : null));
}

// Rangée « Reprendre » : là où tu t'étais arrêté.
const resumeRow = (href, thumb, title, sub) => h('a', { class: 'resume-row', href }, thumb, h('span', { class: 'rr-t' }, h('b', {}, title), h('span', {}, sub)), icon('next', 18));
const thumbImg = name => h('img', { class: 'rr-thumb', src: photo(name), alt: '', loading: 'lazy' });

// Vignette photo « Pour toi ».
const tile = (href, img, title, sub) => h('a', { class: 'ptile', href },
  h('img', { src: photo(img), alt: '', loading: 'lazy', decoding: 'async' }), h('span', { class: 'pt-veil', 'aria-hidden': 'true' }),
  h('span', { class: 'pt-in' }, h('b', {}, title), sub ? h('small', {}, sub) : null));

export async function todayView(el) {
  const [docs, cards, goal, prog, plans, sc, paths, done] = await Promise.all([all('docs'), all('cards'), getGoal(), todayProgress(), activePlans(), getScore(), liveParcours(), meditated()]);
  const ids = new Set(docs.map(d => d.id));
  const due = cards.filter(c => ids.has(c.docId) && isDue(c)).length;
  const reading = plans.filter(a => !a.finished);
  const st = sc.streak;
  const hour = new Date().getHours();
  const hello = hour < 5 ? t('Bonsoir') : hour < 12 ? t('Bonjour') : hour < 18 ? t('Bon après-midi') : t('Bonsoir');
  const redraw = () => { el.replaceChildren(); todayView(el); };
  el.classList.add('home-v17');
  el.dataset.navTitle = t('Accueil');

  if (window.__ETUDE_PREVIEW) el.append(h('div', { class: 'card ai-note' }, h('p', { style: { margin: 0 } },
    t('Aperçu de démonstration : ici, la Bible en ligne, l’IA, la synchronisation, l’impression et l’installation sont bloquées par la page d’aperçu. Essaie le texte d’exemple ou colle un texte : tout le reste fonctionne. Toutes les fonctions marchent une fois l’application hébergée (voir le Guide).'))));

  // Salutation : simple, sans bandeau.
  const date = new Date().toLocaleDateString(document.documentElement.lang === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  el.append(h('header', { class: 'hello2' }, h('h1', {}, t('{h} !', { h: hello })),
    h('p', {}, date + ' · ' + (docs.length || st.streak ? t('quelle joie de te revoir') : t('bienvenue sur Lisaneo')))));

  // Le jour en images : trésor, mot, parcours, compagnon (à faire défiler).
  const tm = todayTreasure(), x = textOf(tm), w = wordOfDay();
  const path = paths.find(p => nextStep(p));
  const slides = [
    slide({ img: 'lavande-soleil', pos: '50% 18%', kicker: t('Trésor du jour') + ' · ' + t(seriesOf(tm).name), title: x.t, sub: refText(mainRef(tm)) + (done.has(tm.id) ? ' · ' + t('Médité') : ''), href: '#/mysteres',
      acts: [['book', t('Découvrir'), '#/mysteres'], ['share', t('Partager'), '#/partage/t/' + tm.id], ['gift', t('Tous les trésors'), '#/mysteres']] }),
    slide({ img: 'carnet-plume', pos: '50% 50%', kicker: t('Mot du jour'), title: [h('span', { class: 'orig', lang: w.he ? 'he' : 'grc', dir: w.he ? 'rtl' : null }, w.orig), ' ', w.tr],
      sub: w.gloss, href: '#/mot/' + w.key, acts: [['alpha', t('Découvrir le mot'), '#/mot/' + w.key], ['search', t('Mes mots'), '#/mot']] }),
    path ? slide({ img: 'sentier-soleil', kicker: t('Mon parcours'), title: path.title || t('Texte'), sub: t('étape {n} sur {m}', { n: STEPS.indexOf(nextStep(path)) + 1, m: STEPS.length }), href: '#/parcours/' + path.docId,
      acts: [['route', t('Continuer'), '#/parcours/' + path.docId]] })
      : slide({ img: 'sentier-soleil', kicker: t('Parcours de découverte'), title: t('Lire, observer, comprendre'), sub: t('Pas à pas, sur un passage ou ton propre texte.'), href: '#/parcours',
      acts: [['route', t('Commencer'), '#/parcours']] }),
    slide({ img: 'femme-fenetre', pos: '30% 30%', kicker: t('Ton compagnon'), title: t('Une question ?'), sub: t('Discute avec ton compagnon, à tout moment.'), href: '#/question',
      acts: [['chat', t('Discuter'), '#/question']] })
  ];
  const track = h('div', { class: 'slides', tabindex: '0', 'aria-label': t('Le jour en images') }, slides);
  const dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, slides.map((_, i) => h('i', { class: i ? '' : 'on' })));
  // v1.8 : le haut de l'accueil prend en léger dégradé la couleur de la carte affichée.
  const tints = slides.map(() => null);
  let cur = 0;
  const applyTint = () => { if (tints[cur] && el.isConnected) document.body.style.setProperty('--tint', tints[cur]); };
  slides.forEach((s, k) => { const im = s.querySelector('.slide-img'); if (!im) return;
    const go = () => { tints[k] = photoTint(im); if (k === cur) applyTint(); };
    if (im.complete && im.naturalWidth) go(); else { im.loading = 'eager'; im.addEventListener('load', go, { once: true }); } });
  document.body.classList.add('home-tint');
  window.addEventListener('hashchange', () => { document.body.classList.remove('home-tint'); }, { once: true });
  track.addEventListener('scroll', () => {
    const i = Math.round(track.scrollLeft / Math.max(1, slides[0].offsetWidth + 12));
    dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === i));
    if (i !== cur && i >= 0 && i < slides.length) { cur = i; applyTint(); }
  }, { passive: true });
  el.append(track, dots);

  // Reprendre : là où tu t'étais arrêté.
  const rows = [];
  const pos = await lastPosition();
  if (pos) {
    const v = await lastVerse(pos);
    rows.push(resumeRow('#/bible/' + pos.b + '/' + pos.c, bookBadge(pos.b - 1, 'rr-badge'), chapLabel(pos.b, pos.c),
      v && v > 1 ? t('Tu t’es arrêté au verset {v}', { v }) : bookHook(pos.b - 1)));
  } else rows.push(resumeRow('#/bible/livres', thumbImg('ciel-verset'), t('Que veux-tu lire aujourd’hui ?'), t('Les 66 livres, en un geste.')));
  const lastText = docs.filter(d => d.kind !== 'bible').sort((a, b) => (b.lastOpened || b.updatedAt || 0) - (a.lastOpened || a.updatedAt || 0))[0];
  if (lastText) rows.push(resumeRow('#/doc/' + lastText.id, thumbImg('carnet-plume'), lastText.title, t('Dans Explorer, ma bibliothèque')));
  const rc = h('div', { class: 'card resume-card' }, rows);
  for (const a of reading) { const c = todayCard(a, redraw, { home: true }); c.classList.add('plan-in'); rc.append(c); }
  el.append(h('h2', { class: 'sec2' }, t('Reprendre')), rc);

  // Pour toi : de petites joies à ouvrir.
  const bk = bookOfDay();
  el.append(h('div', { class: 'sec2 row between' }, h('h2', {}, t('Pour toi')), h('a', { class: 'small strong', href: '#/bible' }, t('Tout voir'))),
    h('div', { class: 'ptiles' },
      tile('#/bible/livres/' + (bk + 1), 'cerisier-verset', t('Un livre à découvrir'), bookName(bk)),
      tile('#/reviser', 'cartes-pastel', t('Retenir'), due ? tn(due, '{n} carte t’attend', '{n} cartes t’attendent') : t('Cartes et défis')),
      tile('#/plans', 'plage-story', t('Plans de lecture'), t('Un peu chaque jour')),
      tile('#/mysteres', 'ciel-verset', t('Les trésors de la Bible'), tn(done.size, '{n} médité', '{n} médités'))));

  // Quand tu veux : sans pression.
  const soft = [];
  const row = (href, ic, tone, title, sub) => h('a', { class: 'g-row', href }, h('span', { class: 'tile-ic', 'data-tone': tone }, icon(ic, 18)),
    h('span', { class: 'g-t' }, h('b', {}, title), h('span', {}, sub)), icon('next', 18));
  if (st.streak) soft.push(row('#/moi', 'leaf', 'prune', tn(st.streak, '{n} jour avec la Parole', '{n} jours de suite avec la Parole'), st.today ? t('Belle régularité, continue en douceur') : t('Un petit moment aujourd’hui la prolonge')));
  if (goal) soft.push(row('#/progres', 'heart', 'ciel', t('Mon petit défi du jour'), prog.total >= goal ? t('Accomplie, bravo !') : t('{n} sur {g} déjà vécus', { n: Math.min(prog.total, 999), g: goal })));
  if (!docs.length) soft.push(row('#/ajouter', 'plus', 'sarcelle', t('Ajouter un texte'), t('Un passage, un cours, un article…')));
  if (soft.length) el.append(h('div', { class: 'sec2 row between' }, h('h2', {}, t('Quand tu veux')), h('span', { class: 'muted small' }, t('Sans pression'))),
    h('div', { class: 'card gentle' }, soft));
}
