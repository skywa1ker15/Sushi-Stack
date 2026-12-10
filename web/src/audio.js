// All sound is synthesised with WebAudio: no audio files, nothing to license.
import { save } from './save.js';

let ctx = null, sfxOut = null, musicOut = null, timer = null, nextTime = 0, step = 0, world = 0;

const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MINOR = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const INSEN = [0, 1, 5, 7, 10, 12, 13, 17, 19, 22];
// One musical mood per world: key, scale, tempo, lead voice, and whether a beat plays.
const MOODS = [
  { root: 261.63, scale: MAJOR, step: 0.3, lead: 'triangle', beat: false },  // Sushi Bar
  { root: 233.08, scale: MAJOR, step: 0.34, lead: 'sine', beat: false },     // Bamboo Garden
  { root: 261.63, scale: INSEN, step: 0.32, lead: 'triangle', beat: false }, // Sakura Park
  { root: 246.94, scale: MAJOR, step: 0.36, lead: 'sine', beat: false },     // Koi Pond
  { root: 293.66, scale: INSEN, step: 0.33, lead: 'sine', beat: false },     // Snowy Fuji
  { root: 220.0, scale: MINOR, step: 0.27, lead: 'triangle', beat: true },   // Night Market
  { root: 293.66, scale: MINOR, step: 0.22, lead: 'square', beat: true },    // Neo Tokyo
  { root: 196.0, scale: MINOR, step: 0.3, lead: 'sine', beat: true },        // Starlight
  { root: 207.65, scale: INSEN, step: 0.25, lead: 'triangle', beat: true },  // Ember Volcano
  { root: 329.63, scale: MAJOR, step: 0.31, lead: 'sine', beat: false },     // Sky Palace
];
const _ = -1;
const MELODY = [4, _, 5, 4, 2, _, 1, _, 2, _, 4, 2, 1, _, 0, _, 1, _, 2, 4, 5, _, 4, _, 7, _, 5, 4, 5, _, _, _,
  4, _, 5, 7, 5, _, 4, _, 2, _, 1, 2, 4, _, _, _, 5, _, 4, 2, 1, _, 2, _, 0, _, 1, 2, 0, _, _, _];
const BASS = [0, 4, 2, 3, 0, 4, 3, 0];
const note = (m, i, oct = 1) => m.root * oct * Math.pow(2, m.scale[i] / 12);
const C = (i) => note(MOODS[0], i); // SFX always use the bright major scale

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

export function setWorld(w) { world = Math.max(0, Math.min(MOODS.length - 1, w)); }
export function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }
export function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }

function tone(out, freq, dur, { type = 'sine', vol = 0.3, when = 0, slide = 0, attack = 0.005, vibrato = 0 } = {}) {
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
  if (vibrato) {
    const l = ctx.createOscillator(), lg = ctx.createGain();
    l.frequency.value = vibrato;
    lg.gain.value = freq * 0.04;
    l.connect(lg);
    lg.connect(o.frequency);
    l.start(t);
    l.stop(t + dur + 0.02);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(out, dur, vol, { cutoff = 900, type = 'lowpass', when = 0, sweep = 0 } = {}) {
  const t = ctx.currentTime + when;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(cutoff, t);
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t);
}

function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
  const m = MOODS[world];
  while (nextTime < ctx.currentTime + 0.4) {
    const when = nextTime - ctx.currentTime;
    const n = MELODY[step % MELODY.length];
    if (n >= 0) {
      tone(musicOut, note(m, n), 0.7, { type: m.lead, vol: m.lead === 'square' ? 0.2 : 0.5, when });
      tone(musicOut, note(m, n, 2), 0.25, { type: 'sine', vol: 0.12, when });
    }
    if (step % 8 === 0) tone(musicOut, note(m, BASS[(step / 8) % BASS.length], 0.5), 1.6, { type: 'sine', vol: 0.55, when, attack: 0.02 });
    if (m.beat) {
      if (step % 4 === 0) tone(musicOut, 120, 0.16, { type: 'sine', vol: 0.7, when, slide: 42 });
      if (step % 2 === 1) noise(musicOut, 0.05, 0.25, { cutoff: 6000, type: 'highpass', when });
    } else if (step % 4 === 2) {
      tone(musicOut, note(m, 7, 2), 0.08, { type: 'sine', vol: 0.05, when });
    }
    step++;
    nextTime += m.step;
  }
}

const arp = (idx, gap, opts) => idx.forEach((i, k) => tone(sfxOut, C(i), opts.dur || 0.3, { ...opts, when: (opts.when || 0) + k * gap }));

const SFX = {
  click() { tone(sfxOut, 700, 0.06, { type: 'triangle', vol: 0.2, slide: 980 }); },
  open() { tone(sfxOut, 420, 0.12, { type: 'sine', vol: 0.2, slide: 760 }); },
  start() { arp([2, 4, 7], 0.08, { type: 'triangle', vol: 0.25, dur: 0.25 }); },
  // a soft bubble "pop" as each new piece appears
  pop() { tone(sfxOut, 520, 0.09, { type: 'sine', vol: 0.16, slide: 1040 }); },
  drop() { noise(sfxOut, 0.16, 0.14, { cutoff: 2400, type: 'bandpass', sweep: 500 }); tone(sfxOut, 640, 0.14, { type: 'sine', vol: 0.1, slide: 300 }); },
  // squishy landing: low thump plus an upward "boing"
  land() { tone(sfxOut, 170, 0.14, { type: 'sine', vol: 0.45, slide: 60 }); tone(sfxOut, 260, 0.16, { type: 'sine', vol: 0.2, slide: 420, when: 0.03 }); noise(sfxOut, 0.07, 0.18); },
  close() { SFX.land(); tone(sfxOut, 330, 0.3, { type: 'triangle', vol: 0.16, vibrato: 16, when: 0.05 }); },
  perfect(combo = 1) {
    const i = Math.min(MAJOR.length - 1, 1 + combo);
    tone(sfxOut, 170, 0.14, { type: 'sine', vol: 0.4, slide: 60 });
    tone(sfxOut, C(i), 0.5, { type: 'triangle', vol: 0.34 });
    tone(sfxOut, C(i) * 2, 0.4, { type: 'sine', vol: 0.18, when: 0.05 });
    tone(sfxOut, C(Math.min(9, i + 2)) * 2, 0.3, { type: 'sine', vol: 0.1, when: 0.1 });
    if (combo >= 3) tone(sfxOut, C(Math.min(9, i + 4)) * 2, 0.25, { type: 'sine', vol: 0.08, when: 0.15 });
  },
  fever() { arp([5, 6, 7, 8, 9], 0.06, { type: 'square', vol: 0.1, dur: 0.22 }); arp([5, 7, 9], 0.06, { type: 'triangle', vol: 0.2, dur: 0.5, when: 0.3 }); },
  // a sad little wobble
  miss() { tone(sfxOut, 420, 0.45, { type: 'triangle', vol: 0.3, slide: 110, vibrato: 11 }); noise(sfxOut, 0.2, 0.25, { cutoff: 500, when: 0.05 }); },
  warn() { tone(sfxOut, 196, 0.12, { type: 'square', vol: 0.1 }); tone(sfxOut, 196, 0.12, { type: 'square', vol: 0.1, when: 0.18 }); },
  coin() { tone(sfxOut, 987.77, 0.08, { type: 'square', vol: 0.12 }); tone(sfxOut, 1318.51, 0.25, { type: 'square', vol: 0.12, when: 0.07 }); },
  buy() { SFX.coin(); arp([5, 7, 9], 0.07, { type: 'triangle', vol: 0.22, dur: 0.3, when: 0.2 }); },
  life() { arp([5, 7, 8], 0.07, { type: 'triangle', vol: 0.25, dur: 0.2 }); },
  star(i = 0) { tone(sfxOut, C(7 + Math.min(2, i)), 0.35, { type: 'triangle', vol: 0.3 }); tone(sfxOut, C(7 + Math.min(2, i)) * 2, 0.2, { type: 'sine', vol: 0.1, when: 0.04 }); },
  milestone() { arp([4, 5, 7, 9], 0.07, { type: 'triangle', vol: 0.25, dur: 0.3 }); },
  firework() { noise(sfxOut, 0.35, 0.16, { cutoff: 5000, type: 'bandpass', sweep: 900 }); tone(sfxOut, 1400, 0.2, { type: 'sine', vol: 0.06, slide: 700 }); },
  win() { arp([5, 6, 7, 8, 9], 0.1, { type: 'triangle', vol: 0.3, dur: 0.4 }); tone(sfxOut, C(5) / 2, 0.9, { type: 'sine', vol: 0.3, when: 0.4 }); },
  lose() { arp([4, 3, 1, 0], 0.16, { type: 'triangle', vol: 0.28, dur: 0.4 }); },
  // boosters
  boost() { tone(sfxOut, 300, 0.25, { type: 'sine', vol: 0.25, slide: 1200 }); arp([7, 9], 0.08, { type: 'triangle', vol: 0.2, dur: 0.25, when: 0.12 }); },
  slow() { tone(sfxOut, 880, 0.6, { type: 'sine', vol: 0.22, slide: 220, vibrato: 5 }); },
  shield() { tone(sfxOut, 1200, 0.3, { type: 'triangle', vol: 0.25, slide: 500 }); noise(sfxOut, 0.25, 0.2, { cutoff: 3500, type: 'highpass', sweep: 800 }); arp([5, 9], 0.09, { type: 'sine', vol: 0.2, dur: 0.3, when: 0.1 }); },
  magnet() { tone(sfxOut, 200, 0.18, { type: 'square', vol: 0.08, slide: 600 }); },
  gust() { noise(sfxOut, 0.5, 0.1, { cutoff: 700, type: 'bandpass', sweep: 2200 }); },
  // lucky wheel
  tick() { tone(sfxOut, 1500, 0.03, { type: 'square', vol: 0.07 }); },
  prize() { arp([4, 7, 9, 7, 9], 0.09, { type: 'triangle', vol: 0.28, dur: 0.35 }); tone(sfxOut, C(9) * 2, 0.7, { type: 'sine', vol: 0.16, when: 0.45 }); noise(sfxOut, 0.4, 0.1, { cutoff: 6000, type: 'highpass', when: 0.45 }); },
  achieve() { arp([2, 4, 7, 9], 0.06, { type: 'square', vol: 0.08, dur: 0.2 }); arp([7, 9], 0.12, { type: 'triangle', vol: 0.24, dur: 0.5, when: 0.26 }); },
  // a big rising sweep when a long combo lands
  super() { tone(sfxOut, 220, 0.5, { type: 'sawtooth', vol: 0.07, slide: 1760 }); arp([5, 7, 9], 0.05, { type: 'triangle', vol: 0.2, dur: 0.4, when: 0.2 }); },
  unlock() { arp([7, 8, 9], 0.08, { type: 'square', vol: 0.1, dur: 0.3 }); tone(sfxOut, C(9) * 2, 0.5, { type: 'triangle', vol: 0.2, when: 0.26 }); },
};

export function sfx(name, arg) {
  if (!ctx || ctx.state !== 'running' || !save.settings.sfx) return;
  SFX[name](arg);
}
