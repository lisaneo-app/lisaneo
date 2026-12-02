// Lecture audio avec la voix intégrée à l'appareil (synthèse vocale du navigateur) : gratuit, hors ligne selon les appareils.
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
    const t = raw.trim();
    if (/[\p{L}\p{N}]/u.test(t)) out.push({ start: m.index + lead, end: m.index + lead + t.length, t });
  }
  return out;
}

function unwrap(root) {
  root.querySelectorAll('.speaking').forEach(s => s.replaceWith(...s.childNodes));
  root.normalize();
}

export async function speechBar(getRoot, byLine) {
  const bar = h('div', { class: 'row no-print speech' });
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    bar.append(h('span', { class: 'muted small' }, 'Lecture audio non disponible sur ce navigateur.'));
    bar.stop = () => {};
    return bar;
  }
  const synth = window.speechSynthesis;
  let list = [], i = 0, state = 'idle', root = null; // idle | playing | paused
  const rate = h('select', { 'aria-label': 'Vitesse de lecture' }, [['0.8', 'Lent'], ['1', 'Normal'], ['1.2', 'Rapide'], ['1.5', 'Très rapide']].map(([v, l]) => h('option', { value: v }, l)));
  rate.value = await getSetting('local:tts:rate', '1');
  const voiceSel = h('select', { 'aria-label': 'Voix' });
  const savedVoice = await getSetting('local:tts:voice', '');
  const fillVoices = () => {
    const vs = synth.getVoices().filter(v => /^fr/i.test(v.lang));
    voiceSel.replaceChildren(h('option', { value: '' }, 'Voix française par défaut'), ...vs.map(v => h('option', { value: v.voiceURI }, v.name.replace(/^(Microsoft|Google)\s*/, '') + (v.localService ? '' : ' (en ligne)'))));
    voiceSel.value = vs.some(v => v.voiceURI === savedVoice) ? savedVoice : '';
    voiceSel.hidden = vs.length < 2;
  };
  fillVoices();
  synth.addEventListener && synth.addEventListener('voiceschanged', fillVoices);
  rate.addEventListener('change', () => { setSetting('local:tts:rate', rate.value); if (state === 'playing') { synth.cancel(); speak(); } });
  voiceSel.addEventListener('change', () => { setSetting('local:tts:voice', voiceSel.value); if (state === 'playing') { synth.cancel(); speak(); } });

  const play = h('button', { class: 'btn small', onclick: () => state === 'playing' ? pause() : start() }, icon('volume', 16), 'Écouter');
  const stopBtn = h('button', { class: 'btn small ghost', hidden: true, onclick: () => stop(), 'aria-label': 'Arrêter la lecture' }, icon('stop', 16), 'Arrêter');
  const setBtn = () => {
    play.replaceChildren(...(state === 'playing' ? [icon('pause', 16), 'Pause'] : state === 'paused' ? [icon('play', 16), 'Reprendre'] : [icon('volume', 16), 'Écouter']));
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
    u.lang = 'fr-FR'; u.rate = +rate.value || 1;
    const v = synth.getVoices().find(v => v.voiceURI === voiceSel.value);
    if (v) u.voice = v;
    u.onend = () => { if (my === token && state === 'playing') { i++; speak(); } };
    u.onerror = e => { if (my === token && state === 'playing' && e.error !== 'interrupted' && e.error !== 'canceled') { toast('Lecture audio interrompue (' + e.error + ')', 'error'); stop(); } };
    synth.speak(u);
  }
  function start() {
    root = getRoot();
    if (state === 'idle') { list = chunks(plainText(root), byLine); i = 0; }
    if (!list.length) return toast('Rien à lire.');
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
