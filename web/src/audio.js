// All sound is synthesised with WebAudio: no audio files, nothing to license.
import { save } from './save.js';

let ctx = null, sfxOut = null, musicOut = null, timer = null, nextTime = 0, step = 0;

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
const _ = -1;
const MELODY = [4, _, 5, 4, 2, _, 1, _, 2, _, 4, 2, 1, _, 0, _, 1, _, 2, 4, 5, _, 4, _, 7, _, 5, 4, 5, _, _, _,
  4, _, 5, 7, 5, _, 4, _, 2, _, 1, 2, 4, _, _, _, 5, _, 4, 2, 1, _, 2, _, 0, _, 1, 2, 0, _, _, _];
const BASS = [130.81, 110.0, 87.31, 98.0, 130.81, 110.0, 98.0, 130.81];
const STEP = 0.3;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    sfxOut = ctx.createGain();
    sfxOut.gain.value = 0.9;
    sfxOut.connect(ctx.destination);
    musicOut = ctx.createGain();
    musicOut.connect(ctx.destination);
    applySettings();
    nextTime = ctx.currentTime + 0.1;
    timer = setInterval(schedule, 120);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function applySettings() {
  if (!ctx) return;
  musicOut.gain.value = save.settings.music ? 0.16 : 0;
}

export function suspend() {
  if (ctx && ctx.state === 'running') ctx.suspend();
}

export function resume() {
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone(out, freq, dur, { type = 'sine', vol = 0.3, when = 0, slide = 0, attack = 0.005 } = {}) {
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol, cutoff, when = 0) {
  const t = ctx.currentTime + when;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(sfxOut);
  src.start(t);
}

function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
  while (nextTime < ctx.currentTime + 0.4) {
    const when = nextTime - ctx.currentTime;
    const m = MELODY[step % MELODY.length];
    if (m >= 0) {
      tone(musicOut, SCALE[m], 0.7, { type: 'triangle', vol: 0.5, when });
      tone(musicOut, SCALE[m] * 2, 0.25, { type: 'sine', vol: 0.12, when });
    }
    if (step % 8 === 0) tone(musicOut, BASS[(step / 8) % BASS.length], 1.6, { type: 'sine', vol: 0.55, when, attack: 0.02 });
    if (step % 4 === 2) tone(musicOut, 1567.98, 0.08, { type: 'sine', vol: 0.05, when });
    step++;
    nextTime += STEP;
  }
}

const SFX = {
  click() { tone(sfxOut, 660, 0.07, { type: 'triangle', vol: 0.2 }); },
  drop() { tone(sfxOut, 300, 0.1, { type: 'sine', vol: 0.12, slide: 180 }); },
  land() { tone(sfxOut, 170, 0.16, { type: 'sine', vol: 0.5, slide: 55 }); noise(0.09, 0.25, 900); },
  perfect(combo = 1) {
    const f = SCALE[Math.min(SCALE.length - 1, 2 + combo)];
    tone(sfxOut, 170, 0.16, { type: 'sine', vol: 0.4, slide: 55 });
    tone(sfxOut, f, 0.5, { type: 'triangle', vol: 0.35 });
    tone(sfxOut, f * 2, 0.4, { type: 'sine', vol: 0.18, when: 0.05 });
    tone(sfxOut, f * 3, 0.25, { type: 'sine', vol: 0.07, when: 0.09 });
  },
  miss() { tone(sfxOut, 320, 0.4, { type: 'sawtooth', vol: 0.22, slide: 70 }); noise(0.25, 0.3, 500, 0.05); },
  coin() { tone(sfxOut, 987.77, 0.08, { type: 'square', vol: 0.12 }); tone(sfxOut, 1318.51, 0.25, { type: 'square', vol: 0.12, when: 0.07 }); },
  life() { [523.25, 659.25, 783.99].forEach((f, i) => tone(sfxOut, f, 0.2, { type: 'triangle', vol: 0.25, when: i * 0.07 })); },
  star(i = 0) { tone(sfxOut, [783.99, 987.77, 1174.66][i] || 1174.66, 0.35, { type: 'triangle', vol: 0.3 }); },
  win() { [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => tone(sfxOut, f, 0.4, { type: 'triangle', vol: 0.3, when: i * 0.11 })); },
  lose() { [392, 329.63, 261.63, 196].forEach((f, i) => tone(sfxOut, f, 0.4, { type: 'triangle', vol: 0.28, when: i * 0.16 })); },
  unlock() { [659.25, 880, 1046.5, 1318.51].forEach((f, i) => tone(sfxOut, f, 0.3, { type: 'square', vol: 0.1, when: i * 0.08 })); },
};

export function sfx(name, arg) {
  if (!ctx || ctx.state !== 'running' || !save.settings.sfx) return;
  SFX[name](arg);
}
