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

export async function speechBar(getRoot, byLine) {
  const bar = h('div', { class: 'row no-print speech' });
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    bar.append(h('span', { class: 'muted small' }, t('Lecture audio non disponible sur ce navigateur.')));
    bar.stop = () => {};
    return bar;
  }
  const synth = window.speechSynthesis;
  let list = [], i = 0, state = 'idle', root = null; // idle | playing | paused
  const rate = h('select', { 'aria-label': t('Vitesse de lecture') }, [['0.8', t('Lent')], ['1', t('Normal')], ['1.2', t('Rapide')], ['1.5', t('Très rapide')]].map(([v, l]) => h('option', { value: v }, l)));
  rate.value = await getSetting('local:tts:rate', '1');
  const voiceSel = h('select', { 'aria-label': t('Voix') });
  const savedVoice = await getSetting('local:tts:voice', '');
  const lang = () => { try { const r = getRoot(); return textLang(r && r.textContent); } catch { return LANG; } };
  const fillVoices = () => {
    const re = new RegExp('^' + lang(), 'i');
    const vs = synth.getVoices().filter(v => re.test(v.lang));
    voiceSel.replaceChildren(h('option', { value: '' }, t('Voix par défaut')), ...vs.map(v => h('option', { value: v.voiceURI }, v.name.replace(/^(Microsoft|Google)\s*/, '') + (v.localService ? '' : t(' (en ligne)')))));
    voiceSel.value = vs.some(v => v.voiceURI === savedVoice) ? savedVoice : '';
    voiceSel.hidden = vs.length < 2;
  };
  fillVoices();
  synth.addEventListener && synth.addEventListener('voiceschanged', fillVoices);
  rate.addEventListener('change', () => { setSetting('local:tts:rate', rate.value); if (state === 'playing') { synth.cancel(); speak(); } });
  voiceSel.addEventListener('change', () => { setSetting('local:tts:voice', voiceSel.value); if (state === 'playing') { synth.cancel(); speak(); } });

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
    const u = new SpeechSynthesisUtterance(c.t);
    u.lang = lang() === 'en' ? 'en-GB' : 'fr-FR'; u.rate = +rate.value || 1;
    const v = synth.getVoices().find(v => v.voiceURI === voiceSel.value);
    if (v) u.voice = v;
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
  bar.append(play, stopBtn, rate, voiceSel);
  return bar;
}
