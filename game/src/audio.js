// Synthesised sound for Ember Banner: no audio files, just oscillators
// and filtered noise shaped into bowstrings, steel, ember crackle and a
// low mist-drone. Starts on first user gesture; M mutes.

let ctx = null;
let master = null;
let muted = false;
let droneNodes = null;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startDrone();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ freq = 440, end = null, type = 'sine', dur = 0.15, gain = 0.2, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.2, gain = 0.2, delay = 0, low = 400, high = 4000 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = (low + high) / 2;
  filter.Q.value = 0.7;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// A quiet two-note drone under everything: the mist has a pitch.
function startDrone() {
  if (!ctx || droneNodes) return;
  const g = ctx.createGain();
  g.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  const a = ctx.createOscillator();
  a.type = 'triangle';
  a.frequency.value = 98; // G2
  const b = ctx.createOscillator();
  b.type = 'sine';
  b.frequency.value = 146.83; // D3
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 60;
  lfo.connect(lfoGain).connect(filter.frequency);
  a.connect(filter);
  b.connect(filter);
  filter.connect(g).connect(master);
  a.start();
  b.start();
  lfo.start();
  droneNodes = { a, b, g };
}

export const sfx = {
  select() { tone({ freq: 660, end: 880, type: 'triangle', dur: 0.08, gain: 0.08 }); },
  step() { noise({ dur: 0.07, gain: 0.05, low: 200, high: 900 }); },
  bow() { noise({ dur: 0.16, gain: 0.14, low: 1200, high: 5000 }); tone({ freq: 220, end: 110, type: 'triangle', dur: 0.12, gain: 0.06 }); },
  swing() { noise({ dur: 0.14, gain: 0.12, low: 600, high: 3000 }); },
  hit() { tone({ freq: 160, end: 60, type: 'square', dur: 0.16, gain: 0.16 }); noise({ dur: 0.12, gain: 0.14, low: 300, high: 1600 }); },
  crit() { tone({ freq: 880, end: 1760, type: 'sawtooth', dur: 0.22, gain: 0.1 }); noise({ dur: 0.2, gain: 0.16, low: 500, high: 4000 }); },
  miss() { noise({ dur: 0.18, gain: 0.07, low: 1800, high: 6000 }); },
  death() { tone({ freq: 320, end: 40, type: 'sawtooth', dur: 0.5, gain: 0.12 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.35, gain: 0.1, delay: i * 0.09 })); },
  nova() { noise({ dur: 0.55, gain: 0.3, low: 80, high: 900 }); tone({ freq: 90, end: 38, type: 'sine', dur: 0.55, gain: 0.3 }); },
  shield() { tone({ freq: 392, type: 'triangle', dur: 0.25, gain: 0.12 }); tone({ freq: 587, type: 'triangle', dur: 0.3, gain: 0.08, delay: 0.06 }); },
  smoke() { noise({ dur: 0.3, gain: 0.1, low: 400, high: 1400 }); },
  pin() { tone({ freq: 1200, end: 300, type: 'square', dur: 0.1, gain: 0.08 }); },
  level() { [440, 554, 659, 880].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.3, gain: 0.12, delay: i * 0.08 })); },
  turn() { tone({ freq: 262, type: 'triangle', dur: 0.2, gain: 0.1 }); tone({ freq: 392, type: 'triangle', dur: 0.28, gain: 0.1, delay: 0.1 }); },
  enemyTurn() { tone({ freq: 196, end: 147, type: 'sawtooth', dur: 0.35, gain: 0.07 }); },
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.5, gain: 0.13, delay: i * 0.13 })); },
  defeat() { [392, 370, 349, 262].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.55, gain: 0.12, delay: i * 0.18 })); },
  deny() { tone({ freq: 180, end: 140, type: 'square', dur: 0.12, gain: 0.07 }); },
};
