// WebAudio sound effects + optional spoken caller voice (Amharic / English).

import { amharicCall, englishCall, COLUMN_BY_NUM } from './data.js';

let ctx = null;
let enabled = true;
let voiceOn = false;

export function setSoundEnabled(v) { enabled = v; }
export function setVoiceEnabled(v) { voiceOn = v; }

export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone(freq, dur = 0.12, type = 'sine', gain = 0.16, delay = 0) {
  if (!enabled || !ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  click() { ensureAudio(); tone(660, 0.06, 'square', 0.06); },
  select() { ensureAudio(); tone(520, 0.07, 'sine', 0.1); tone(780, 0.08, 'sine', 0.1, 0.05); },
  deselect() { ensureAudio(); tone(420, 0.07, 'sine', 0.09); },
  call() {
    ensureAudio();
    tone(880, 0.1, 'sine', 0.14);
    tone(1320, 0.14, 'sine', 0.1, 0.06);
  },
  dab() { ensureAudio(); tone(1046, 0.07, 'triangle', 0.1); },
  error() { ensureAudio(); tone(200, 0.18, 'sawtooth', 0.12); },
  win() {
    ensureAudio();
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.28, 'triangle', 0.16, i * 0.09));
  },
  lose() { ensureAudio(); [392, 330, 262].forEach((f, i) => tone(f, 0.25, 'sine', 0.12, i * 0.12)); },
};

export function speakCall(num, lang = 'am') {
  if (!voiceOn || enabled === false) return;
  if (!('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const text = lang === 'am' ? amharicCall(num) : englishCall(num);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'am' ? 'am-ET' : 'en-US';
    u.rate = 0.92;
    u.pitch = 1;
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => x.lang && x.lang.toLowerCase().startsWith('am'));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch {
    /* voice unavailable */
  }
}

export function stopSpeak() {
  try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch { /* noop */ }
}

export function ballColorHex(num) {
  const c = COLUMN_BY_NUM[num];
  return c ? c.letter : '';
}
