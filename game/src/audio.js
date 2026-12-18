// Tidebound Duel — tiny WebAudio synth. No audio files: every sound is a few
// oscillators shaped by an envelope, so the game stays fully offline.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.15, gain = 0.12, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.18, gain = 0.1, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, { type: 'triangle', dur: 0.07, gain: 0.06 }); },
  select() { tone(880, { type: 'triangle', dur: 0.09, gain: 0.07 }); },
  playCard() { tone(392, { type: 'triangle', dur: 0.14, gain: 0.1 }); tone(587, { type: 'triangle', dur: 0.16, gain: 0.09, delay: 0.06 }); },
  draw() { noiseBurst({ dur: 0.1, gain: 0.04 }); tone(523, { type: 'sine', dur: 0.1, gain: 0.05, delay: 0.03 }); },
  hit() { noiseBurst({ dur: 0.16, gain: 0.13 }); tone(160, { type: 'square', dur: 0.14, gain: 0.07, slide: -70 }); },
  faceHit() { noiseBurst({ dur: 0.22, gain: 0.15 }); tone(110, { type: 'sawtooth', dur: 0.25, gain: 0.09, slide: -50 }); },
  shieldBlock() { tone(1244, { type: 'sine', dur: 0.2, gain: 0.09 }); tone(1866, { type: 'sine', dur: 0.16, gain: 0.05, delay: 0.04 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, { type: 'sine', dur: 0.22, gain: 0.08, delay: i * 0.09 })); },
  burst() { noiseBurst({ dur: 0.3, gain: 0.16 }); tone(220, { type: 'sawtooth', dur: 0.3, gain: 0.08, slide: -140 }); },
  turn() { tone(440, { type: 'triangle', dur: 0.12, gain: 0.08 }); tone(440, { type: 'triangle', dur: 0.12, gain: 0.08, delay: 0.14 }); },
  denied() { tone(196, { type: 'square', dur: 0.14, gain: 0.06 }); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.35, gain: 0.11, delay: i * 0.14 })); },
  loss() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.4, gain: 0.1, delay: i * 0.17 })); },
};
