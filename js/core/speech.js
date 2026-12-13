// Lecture audio avec la voix intégrée à l'appareil (synthèse vocale du navigateur) : gratuit, hors ligne selon les appareils.
import { t, LANG } from './i18n.js';
import { h, icon, toast } from './ui.js';
import { getSetting, setSetting } from './store.js';
import { plainText, wrapRange } from './marks.js';

// Morceaux à lire : un verset par ligne pour la Bible, sinon phrase par phrase.
export function chunks(text, byLine) {
  const out = [];
  const re = byLine ? /[^\n]+/g : /[^.!?…\n]+(?:[.!?…]+["»”)]?)?/g;
  let m;
  while ((m = re.exec(text))) {
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const w = raw.trim();
    if (/[\p{L}\p{N}]/u.test(w)) out.push({ start: m.index + lead, end: m.index + lead + w.length, t: w });
  }
  return out;
}

function unwrap(root) {
  root.querySelectorAll('.speaking').forEach(s => s.replaceWith(...s.childNodes));
  root.normalize();
}

// Langue du texte lu (pas forcément celle de l'interface : une King James dans l'interface française se lit en anglais).
const EN_W = /\b(the|and|of|that|is|to|he|unto|shall|was|for|with|his|they|you|it)\b/g;
const FR_W = /\b(le|la|les|et|de|des|que|il|est|qui|dans|une|pour|pas|vous|sur)\b/g;
export function textLang(text) {
  const s = String(text || '').slice(0, 4000).toLowerCase();
  const en = (s.match(EN_W) || []).length, fr = (s.match(FR_W) || []).length;
  return en + fr < 5 ? LANG : en > fr ? 'en' : 'fr';
}

// ---------- v1.8 : choix de la voix (la plus naturelle possible, femme ou homme) ----------
// La synthèse vocale ne dit pas si une voix est féminine ou masculine : on le devine par son nom
// (voix connues de Windows/Edge, Apple, Google, Android) ; une voix inconnue reste « indifférente ».
const FEMALE = /\b(am[ée]lie|audrey|aur[ée]lie|marie|julie|hortense|denise|[ée]lo[iï]se|vivienne|brigitte|c[ée]leste|coralie|jos[ée]phine|yvette|ariane|charline|sylvie|caroline|virginie|chantal|l[ée]a|manon|florence|female|femme|woman|samantha|karen|moira|tessa|kate|serena|martha|libby|sonia|maisie|jenny|aria|zira|hazel|susan|catherine|fiona|victoria|allison|ava|nicky|joanna|salli|kendra|kimberly|ivy|emma|amy|olivia|ana|michelle|natasha|clara)\b/i;
const MALE = /\b(thomas|henri|paul|claude|antoine|jean|j[ée]r[ôo]me|nicolas|r[ée]my|fabrice|g[ée]rard|guillaume|alain|maurice|yves|jacques|lucien|daniel|louis|mathieu|male|homme|man|alex|aaron|fred|arthur|ryan|george|guy|david|mark|james|oliver|tom|rishi|gordon|lee|brian|matthew|joey|justin|eric|christopher|andrew|brandon|roger|steffan|william)\b/i;
// Voix Android (moteur Google) : fr-fr-x-fra… ; femmes fra, frc, vlf, gba, gbc, gbg, tpc, sfg ; hommes frb, frd, gbb, gbd, rjs, iom, tpd, tpf.
const AND_F = /-x-(fra|frc|vlf|gba|gbc|gbg|tpc|sfg|iob|iog)\b/i, AND_M = /-x-(frb|frd|gbb|gbd|rjs|iom|tpd|tpf|iol)\b/i;
export function voiceGender(v) {
  const n = (v.name || '') + ' ' + (v.voiceURI || '');
  if (AND_F.test(n)) return 'f';
  if (AND_M.test(n)) return 'm';
  if (/google\s+(français|francais|fran\S*ais)/i.test(n)) return 'f'; // « Google français » (Chrome) est une voix de femme
  if (/female|femme/i.test(n)) return 'f';
  if (/\bmale\b|homme/i.test(n)) return 'm';
  const f = FEMALE.test(n), m = MALE.test(n);
  return f && !m ? 'f' : m && !f ? 'm' : '';
}
// Plus la note est haute, plus la voix est naturelle.
export function voiceScore(v, lang) {
  const n = (v.name || '') + ' ' + (v.voiceURI || '');
  let s = 0;
  if (/natural|neural|naturelle/i.test(n)) s += 40;              // Edge / Windows 11 « Online (Natural) »
  if (/premium|enhanced|am[ée]lior|siri|wavenet|studio/i.test(n)) s += 30; // Apple « améliorée », Siri
  if (/google|-x-[a-z]{3}-(network|local)/i.test(n)) s += 15;      // voix Google (Chrome, Android)
  if (/espeak|compact|robot|novelty|bad news|bells|boing|bubbles|cellos|whisper|zarvox|trinoids|albert|jester|organ|superstar|wobble/i.test(n)) s -= 60;
  const l = (v.lang || '').replace('_', '-').toLowerCase();
  if (l === (lang === 'en' ? 'en-gb' : 'fr-fr')) s += 10; else if (lang === 'en' && l === 'en-us') s += 8;
  if (/-x-[a-z]{3}-network/i.test(n)) s += 6;                     // Android : voix « réseau », plus naturelles que les « locales »
  if (v.localService) s += 3;
  if (v.default) s += 1;
  return s;
}
// Nom court et lisible d'une voix : « Microsoft Denise Online (Natural) - French (France) » → « Denise ».
export const vname = v => {
  const n = v.name || '', a = /-x-([a-z]{3})-/i.exec(n + ' ' + (v.voiceURI || ''));
  if (a && /^[a-z]{2}[-_][a-z]{2}/i.test(n)) return 'Google ' + a[1].toUpperCase(); // voix Android : « fr-fr-x-frb-network » → « Google FRB »
  return n.replace(/^(Microsoft|Google|Apple)\s+/, '').replace(/\s*(Online|[-(]).*$/, '').trim() || n;
};
const synthOk = () => !!window.speechSynthesis && typeof window.speechSynthesis.speak === 'function' && typeof SpeechSynthesisUtterance !== 'undefined';
export const ttsAvailable = synthOk;
export function voicesFor(lang) {
  if (!synthOk()) return [];
  const re = new RegExp('^' + lang, 'i');
  return window.speechSynthesis.getVoices().filter(v => re.test((v.lang || '').replace('_', '-')));
}
// Les voix arrivent parfois après le chargement (Chrome, Android) : on les attend un court instant.
export function voicesReady(ms = 1500) {
  if (!synthOk()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise(ok => {
    const done = () => { clearTimeout(tm); synth.removeEventListener && synth.removeEventListener('voiceschanged', done); ok(synth.getVoices()); };
    const tm = setTimeout(done, ms);
    synth.addEventListener && synth.addEventListener('voiceschanged', done);
  });
}
// Réglages communs (cet appareil seulement : les voix dépendent de l'appareil).
export const TTS_RATES = [['0.85', 'Lente'], ['1', 'Normale'], ['1.15', 'Rapide'], ['1.3', 'Très rapide']];
export async function ttsPrefs() {
  let rate = await getSetting('local:tts:rate', '1');
  if (!TTS_RATES.some(r => r[0] === rate)) rate = +rate < 0.95 ? '0.85' : +rate < 1.1 ? '1' : +rate < 1.25 ? '1.15' : '1.3';
  return { gender: await getSetting('local:tts:gender', 'f'), rate, voice: await getSetting('local:tts:voice', ''), next: await getSetting('local:tts:next', true) };
}
// La meilleure voix pour la langue et le genre voulus. « exact » = une voix précise choisie dans les réglages.
// Renvoie { voice, gender, missing } : missing = vrai si le genre voulu n'existe pas sur l'appareil.
export function pickVoice(lang, gender, exact = '') {
  const vs = voicesFor(lang);
  if (!vs.length) return { voice: null, gender: '', missing: !!gender };
  const ex = exact && vs.find(v => v.voiceURI === exact);
  if (ex) return { voice: ex, gender: voiceGender(ex), missing: false };
  const ranked = vs.map(v => ({ v, g: voiceGender(v), s: voiceScore(v, lang) }))
    .sort((a, b) => (b.g === gender) - (a.g === gender) || b.s - a.s);
  const best = ranked[0];
  return { voice: best.v, gender: best.g, missing: !!gender && best.g !== gender };
}
// Texte plus agréable à l'oreille : sans crochets ni signes, pauses naturelles ; versets trop longs coupés
// à la ponctuation (certaines voix s'arrêtent seules après ~15 secondes).
export function speakable(s) {
  return String(s || '')
    .replace(/[\[\]{}¶*†‡_#|<>]/g, '')
    .replace(/\s*([;:])\s*/g, '$1 ')
    .replace(/\s+([,.!?…])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
export function splitLong(s, max = 220) {
  if (s.length <= max) return [s];
  const out = [];
  let rest = s;
  while (rest.length > max) {
    const part = rest.slice(0, max);
    let cut = Math.max(part.lastIndexOf('; '), part.lastIndexOf(': '), part.lastIndexOf('. '), part.lastIndexOf('! '), part.lastIndexOf('? '));
    if (cut < max * 0.4) cut = part.lastIndexOf(', ');
    if (cut < max * 0.3) cut = part.lastIndexOf(' ');
    if (cut <= 0) cut = max - 1;
    out.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) out.push(rest);
  return out;
}
const HELP_ANDROID = 'Android : Paramètres > Accessibilité > Synthèse vocale > moteur Google > installer les données vocales (Français, voix 1 à 4).';
const HELP_IOS = 'iPhone / iPad : Réglages > Accessibilité > Contenu énoncé > Voix > Français > télécharger une voix « améliorée » (Thomas, Amélie, Audrey…).';
const HELP_WIN = 'Ordinateur : Microsoft Edge propose les voix les plus naturelles (Denise, Henri, Vivienne, Rémy…).';
export const ttsHelp = () => [t(HELP_ANDROID), t(HELP_IOS), t(HELP_WIN)];

// Une phrase prononcée : promesse résolue à la fin (ou en cas d'erreur, avec son code).
export function sayOnce(text, { lang = LANG, gender = 'f', rate = 1, exact = '' } = {}) {
  return new Promise(ok => {
    if (!synthOk()) return ok('unsupported');
    const synth = window.speechSynthesis;
    const { voice } = pickVoice(lang, gender, exact);
    const u = new SpeechSynthesisUtterance(speakable(text));
    u.lang = voice ? voice.lang : lang === 'en' ? 'en-GB' : 'fr-FR';
    if (voice) u.voice = voice;
    u.rate = rate;
    u.onend = () => ok('');
    u.onerror = e => ok(e.error || 'error');
    synth.cancel();
    synth.speak(u);
  });
}

// Panneau de réglages de la voix (dans « Réglages » et dans le lecteur audio de la Bible).
// onChange(prefs) est appelé à chaque changement.
export async function voicePanel({ lang = LANG, onChange = null, compact = false } = {}) {
  const box = h('div', { class: 'tts-panel' });
  if (!synthOk()) {
    box.append(h('p', { class: 'ai-note small' }, t('Ce navigateur ne sait pas lire à voix haute. Essaie Chrome, Edge ou Safari à jour.')));
    return box;
  }
  await voicesReady();
  const p = await ttsPrefs();
  const info = h('p', { class: 'muted small tts-info' });
  const seg = (name, opts, cur, set) => {
    const g = h('div', { class: 'share-seg tts-seg', role: 'radiogroup', 'aria-label': name });
    opts.forEach(([v, l]) => g.append(h('button', { type: 'button', role: 'radio', class: v === cur ? 'on' : '', 'aria-checked': v === cur ? 'true' : 'false', 'data-v': v,
      onclick: async e => { g.querySelectorAll('button').forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); }); await set(v); } }, l)));
    return g;
  };
  const exactSel = h('select', { 'aria-label': t('Voix précise') });
  const fillExact = () => {
    const vs = voicesFor(lang).map(v => ({ v, s: voiceScore(v, lang), g: voiceGender(v) })).sort((a, b) => b.s - a.s);
    const gl = g => g === 'f' ? t(' · femme') : g === 'm' ? t(' · homme') : '';
    exactSel.replaceChildren(h('option', { value: '' }, t('Automatique (la plus naturelle)')),
      ...vs.map(({ v, g }) => h('option', { value: v.voiceURI }, vname(v) + ' (' + v.lang + ')' + gl(g) + (v.localService ? '' : t(' · en ligne')))));
    exactSel.value = vs.some(x => x.v.voiceURI === p.voice) ? p.voice : '';
  };
  const showInfo = () => {
    const r = pickVoice(lang, p.gender, p.voice);
    if (!r.voice) { info.replaceChildren(t('Aucune voix trouvée pour cette langue : l’appareil utilisera sa voix par défaut, si elle existe.')); info.classList.add('warn'); return; }
    info.classList.toggle('warn', r.missing);
    info.replaceChildren(t('Voix utilisée : {v}', { v: vname(r.voice) + ' (' + r.voice.lang + ')' }));
    if (r.missing) info.append(h('span', { class: 'block' }, p.gender === 'm' ? t('Pas de voix d’homme reconnue sur cet appareil : la voix la plus naturelle est utilisée.') : t('Pas de voix de femme reconnue sur cet appareil : la voix la plus naturelle est utilisée.')));
  };
  const changed = async () => { showInfo(); onChange && onChange({ ...p }); };
  fillExact(); showInfo();
  window.speechSynthesis.addEventListener && window.speechSynthesis.addEventListener('voiceschanged', () => { if (box.isConnected) { fillExact(); showInfo(); } });
  exactSel.addEventListener('change', async () => { p.voice = exactSel.value; await setSetting('local:tts:voice', p.voice); changed(); });
  const test = h('button', { type: 'button', class: 'btn small', onclick: () => sayOnce(lang === 'en' ? 'The Lord is my shepherd; I shall not want.' : 'L’Éternel est mon berger : je ne manquerai de rien.', { lang, gender: p.gender, rate: +p.rate, exact: p.voice }) }, icon('volume', 16), t('Essayer la voix'));
  const nextBox = h('input', { type: 'checkbox', checked: !!p.next });
  nextBox.addEventListener('change', async () => { p.next = nextBox.checked; await setSetting('local:tts:next', p.next); changed(); });
  box.append(
    h('div', { class: 'tts-row' }, h('span', { class: 'kicker-s' }, t('Voix')),
      seg(t('Voix'), [['f', t('Voix de femme')], ['m', t('Voix d’homme')]], p.gender, async v => { p.gender = v; p.voice = ''; exactSel.value = ''; await setSetting('local:tts:gender', v); await setSetting('local:tts:voice', ''); changed(); })),
    h('div', { class: 'tts-row' }, h('span', { class: 'kicker-s' }, t('Vitesse')),
      seg(t('Vitesse'), TTS_RATES.map(([v, l]) => [v, t(l)]), p.rate, async v => { p.rate = v; await setSetting('local:tts:rate', v); changed(); })),
    h('label', { class: 'check-line tts-next' }, nextBox, h('span', {}, t('Enchaîner automatiquement le chapitre suivant'))),
    info,
    h('div', { class: 'row' }, test),
    h('details', { class: 'tts-more' }, h('summary', {}, t('Voix plus naturelles, voix précise')),
      h('label', { class: 'field' }, h('span', {}, t('Voix précise')), exactSel),
      h('p', { class: 'muted small' }, t('La voix dépend de ton appareil. Pour une voix plus naturelle, installe gratuitement une voix de qualité :')),
      h('ul', { class: 'muted small tts-help' }, ttsHelp().map(x => h('li', {}, x)))));
  if (compact) box.classList.add('compact');
  return box;
}

// ---------- v1.8 : lecteur audio d'un chapitre de la Bible ----------
// verses = [{ v, t }] ; textEl = conteneur des .vs[data-v] ; lang = 'fr' | 'en' ; label = « Psaume 23 » ;
// onEnd() = fin du chapitre (pour enchaîner le suivant). Le lecteur flotte au-dessus de la barre du bas.
export function biblePlayer({ verses, textEl, lang = 'fr', label = '', onEnd = null }) {
  const synth = synthOk() ? window.speechSynthesis : null;
  let idx = 0, part = 0, parts = [], state = 'idle', token = 0, prefs = null, keep = null;
  const playBtn = h('button', { type: 'button', class: 'tp-play', 'aria-label': t('Lecture') });
  const where = h('b', { class: 'tp-where' }), voiceL = h('span', { class: 'tp-voice' });
  const el = h('div', { class: 'tts-player no-print', role: 'region', 'aria-label': t('Lecture audio') },
    playBtn,
    h('div', { class: 'tp-info' }, where, voiceL),
    h('button', { type: 'button', class: 'tp-btn', 'aria-label': t('Verset précédent'), title: t('Verset précédent'), onclick: () => jump(-1) }, icon('skipb', 18)),
    h('button', { type: 'button', class: 'tp-btn', 'aria-label': t('Verset suivant'), title: t('Verset suivant'), onclick: () => jump(1) }, icon('skipf', 18)),
    h('button', { type: 'button', class: 'tp-btn', 'aria-label': t('Réglages de la voix'), title: t('Réglages de la voix'), onclick: () => settings() }, icon('gear', 18)),
    h('button', { type: 'button', class: 'tp-btn', 'aria-label': t('Fermer le lecteur'), title: t('Fermer le lecteur'), onclick: () => close() }, icon('x', 18)));
  playBtn.addEventListener('click', () => state === 'playing' ? pause() : resume());
  const paint = () => {
    playBtn.replaceChildren(icon(state === 'playing' ? 'pause' : 'play', 22));
    playBtn.setAttribute('aria-label', state === 'playing' ? t('Pause') : t('Lecture'));
    const v = verses[idx];
    where.textContent = label + (v ? ':' + v.v : '');
    const r = prefs && pickVoice(lang, prefs.gender, prefs.voice);
    voiceL.textContent = !r || !r.voice ? t('Voix de l’appareil') : (r.gender === 'm' ? t('Voix d’homme') : r.gender === 'f' ? t('Voix de femme') : t('Voix')) + ' · ' + vname(r.voice);
    el.classList.toggle('playing', state === 'playing');
    document.body.classList.toggle('tts-on', state !== 'idle');
  };
  const mark = () => {
    textEl.querySelectorAll('.vs.reading-now').forEach(x => x.classList.remove('reading-now'));
    const v = verses[idx]; if (!v) return;
    const s = textEl.querySelector(`.vs[data-v="${v.v}"]`);
    if (!s) return;
    s.classList.add('reading-now');
    const r = s.getBoundingClientRect(), top = (document.querySelector('.reader-bar')?.getBoundingClientRect().bottom || 70) + 8;
    const bottom = window.innerHeight - (el.getBoundingClientRect().height + (document.querySelector('.bottomnav')?.getBoundingClientRect().height || 0) + 40);
    if (r.top < top || r.bottom > bottom) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - top - 40), behavior: 'smooth' });
  };
  function speakNext() {
    const my = ++token;
    if (idx >= verses.length) { finish(); return; }
    if (part === 0) { parts = splitLong(speakable(verses[idx].t)); mark(); paint(); }
    const txt = parts[part];
    if (!txt) { idx++; part = 0; return speakNext(); }
    const u = new SpeechSynthesisUtterance(txt);
    const r = pickVoice(lang, prefs.gender, prefs.voice);
    u.lang = r.voice ? r.voice.lang : lang === 'en' ? 'en-GB' : 'fr-FR';
    if (r.voice) u.voice = r.voice;
    u.rate = +prefs.rate || 1;
    u.onend = () => {
      if (my !== token || state !== 'playing') return;
      part++; if (part >= parts.length) { idx++; part = 0; }
      // Petite respiration entre deux versets, comme un lecteur humain.
      setTimeout(() => { if (my === token && state === 'playing') speakNext(); }, part === 0 ? 260 : 90);
    };
    u.onerror = e => {
      if (my !== token || state !== 'playing' || e.error === 'interrupted' || e.error === 'canceled') return;
      state = 'paused'; paint();
      toast(t('La lecture s’est arrêtée ({e}). Vérifie qu’une voix française est installée sur l’appareil.', { e: e.error || '?' }), 'error', 5000);
    };
    keep = u; // garde une référence (sinon certains navigateurs oublient l'évènement de fin)
    synth.speak(u);
  }
  function finish() {
    state = 'idle'; token++; paint();
    textEl.querySelectorAll('.vs.reading-now').forEach(x => x.classList.remove('reading-now'));
    if (prefs && prefs.next && onEnd) onEnd(); else close();
  }
  async function start(fromVerse = null) {
    if (!synth) { notAvailable(); return; }
    prefs = await ttsPrefs();
    await voicesReady();
    if (fromVerse != null) { const k = verses.findIndex(v => v.v === fromVerse); idx = k >= 0 ? k : 0; }
    part = 0;
    if (!el.isConnected) document.body.append(el);
    state = 'playing'; paint();
    synth.cancel();
    speakNext();
  }
  // « Pause » coupe la phrase en cours ; « Lecture » reprend au début du verset (plus fiable que pause() sur Android).
  function pause() { if (state !== 'playing') return; state = 'paused'; token++; synth.cancel(); part = 0; paint(); }
  function resume() { if (state === 'playing') return; if (!prefs) return start(); state = 'playing'; paint(); synth.cancel(); part = 0; speakNext(); }
  function jump(d) {
    idx = Math.max(0, Math.min(verses.length - 1, idx + d)); part = 0;
    if (state === 'playing') { token++; synth.cancel(); speakNext(); } else { mark(); paint(); }
  }
  function close() {
    state = 'idle'; token++; if (synth) synth.cancel(); keep = null;
    textEl.querySelectorAll('.vs.reading-now').forEach(x => x.classList.remove('reading-now'));
    el.remove(); document.body.classList.remove('tts-on');
  }
  async function settings() {
    const { openSheet } = await import('./sheet.js');
    const was = state === 'playing';
    openSheet({ title: t('Lecture audio'), sub: t('Choisis la voix et la vitesse'), cls: 'bs-small', body: [await voicePanel({ lang, compact: true, onChange: np => {
      prefs = np; paint();
      if (state === 'playing') { token++; synth.cancel(); part = 0; speakNext(); }
    } })], onClose: () => { if (was && state === 'paused') resume(); } });
  }
  return { el, start, stop: close, get state() { return state; } };
}
export async function notAvailable() {
  const { openSheet } = await import('./sheet.js');
  openSheet({ title: t('Lecture audio'), cls: 'bs-small', body: [h('div', { class: 'tts-panel' },
    h('p', {}, t('Ce navigateur ne sait pas lire à voix haute. Essaie Chrome, Edge ou Safari à jour.')),
    h('ul', { class: 'muted small tts-help' }, ttsHelp().map(x => h('li', {}, x))))] });
}

export async function speechBar(getRoot, byLine) {
  const bar = h('div', { class: 'row no-print speech' });
  if (!synthOk()) {
    bar.append(h('span', { class: 'muted small' }, t('Lecture audio non disponible sur ce navigateur.')));
    bar.stop = () => {};
    return bar;
  }
  const synth = window.speechSynthesis;
  let list = [], i = 0, state = 'idle', root = null; // idle | playing | paused
  let prefs = await ttsPrefs();
  const rate = h('select', { 'aria-label': t('Vitesse de lecture') }, TTS_RATES.map(([v, l]) => h('option', { value: v }, t(l))));
  rate.value = prefs.rate;
  const genderSel = h('select', { 'aria-label': t('Voix') }, [['f', t('Voix de femme')], ['m', t('Voix d’homme')]].map(([v, l]) => h('option', { value: v }, l)));
  genderSel.value = prefs.gender === 'm' ? 'm' : 'f';
  const lang = () => { try { const r = getRoot(); return textLang(r && r.textContent); } catch { return LANG; } };
  voicesReady();
  rate.addEventListener('change', () => { prefs.rate = rate.value; setSetting('local:tts:rate', rate.value); if (state === 'playing') { synth.cancel(); speak(); } });
  genderSel.addEventListener('change', () => { prefs.gender = genderSel.value; prefs.voice = ''; setSetting('local:tts:gender', genderSel.value); setSetting('local:tts:voice', ''); if (state === 'playing') { synth.cancel(); speak(); } });
  const play = h('button', { class: 'btn small', onclick: () => state === 'playing' ? pause() : start() }, icon('volume', 16), t('Écouter'));
  const stopBtn = h('button', { class: 'btn small ghost', hidden: true, onclick: () => stop(), 'aria-label': t('Arrêter la lecture') }, icon('stop', 16), t('Arrêter'));
  const setBtn = () => {
    play.replaceChildren(...(state === 'playing' ? [icon('pause', 16), t('Pause')] : state === 'paused' ? [icon('play', 16), t('Reprendre')] : [icon('volume', 16), t('Écouter')]));
    stopBtn.hidden = state === 'idle';
  };
  let token = 0;
  function speak() {
    const my = ++token;
    if (!root || !root.isConnected) root = getRoot();
    if (i >= list.length) return stop();
    const c = list[i];
    unwrap(root);
    const spans = wrapRange(root, c.start, c.end, () => h('span', { class: 'speaking' }));
    if (spans[0]) {
      const r = spans[0].getBoundingClientRect();
      if (r.top < 70 || r.bottom > window.innerHeight - 90) spans[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    const u = new SpeechSynthesisUtterance(speakable(c.t));
    const r = pickVoice(lang(), prefs.gender, prefs.voice);
    u.lang = r.voice ? r.voice.lang : lang() === 'en' ? 'en-GB' : 'fr-FR'; u.rate = +rate.value || 1;
    if (r.voice) u.voice = r.voice;
    u.onend = () => { if (my === token && state === 'playing') { i++; speak(); } };
    u.onerror = e => { if (my === token && state === 'playing' && e.error !== 'interrupted' && e.error !== 'canceled') { toast(t('Lecture audio interrompue (') + e.error + ')', 'error'); stop(); } };
    synth.speak(u);
  }
  function start() {
    root = getRoot();
    if (state === 'idle') { list = chunks(plainText(root), byLine); i = 0; }
    if (!list.length) return toast(t('Rien à lire.'));
    state = 'playing'; setBtn();
    synth.cancel();
    speak();
  }
  // Pause = arrêt du morceau en cours ; « Reprendre » relit la phrase (plus fiable que pause() sur Android).
  function pause() { state = 'paused'; token++; synth.cancel(); setBtn(); }
  function stop() { state = 'idle'; token++; synth.cancel(); if (root) unwrap(root); i = 0; setBtn(); }
  bar.stop = stop;
  bar.append(play, stopBtn, rate, genderSel);
  return bar;
}
