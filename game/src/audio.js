// Echo Gallery sound: tiny WebAudio synth, no audio files.
// Every cue is a few oscillators through one master gain, created lazily
// on the first user gesture so browsers never block it.

let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return true;
}

export function setMuted(value) {
  muted = Boolean(value);
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
  return muted;
}

export function isMuted() {
  return muted;
}

// One note: frequency, start offset, length, waveform, peak volume.
function tone(freq, at, dur, type = 'sine', vol = 0.22) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  // A soft gallery click for buttons and frame picks.
  click() {
    tone(660, 0, 0.07, 'triangle', 0.12);
    tone(990, 0.03, 0.06, 'sine', 0.06);
  },
  // Found one: a small rising chime, higher as the combo grows.
  found(combo = 1) {
    const base = 523.25 * Math.pow(2, Math.min(combo - 1, 7) / 12);
    tone(base, 0, 0.28, 'sine', 0.24);
    tone(base * 1.5, 0.07, 0.32, 'sine', 0.2);
    tone(base * 2, 0.14, 0.4, 'triangle', 0.14);
  },
  // Wrong spot: a low wooden knock, felt more than heard.
  wrong() {
    tone(140, 0, 0.16, 'square', 0.07);
    tone(98, 0.02, 0.2, 'sine', 0.18);
  },
  // Hint: a sparkle arpeggio, like dust catching lamplight.
  hint() {
    [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, i * 0.06, 0.22, 'sine', 0.08));
  },
  // Final seconds tick.
  tick() {
    tone(1180, 0, 0.045, 'square', 0.045);
  },
  // Painting cleared: a short warm fanfare.
  cleared() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      tone(f, i * 0.11, 0.55, 'triangle', 0.2));
    tone(261.63, 0, 0.9, 'sine', 0.12);
  },
  // Lights out: two descending notes.
  failed() {
    tone(329.63, 0, 0.4, 'triangle', 0.18);
    tone(220, 0.22, 0.65, 'triangle', 0.18);
  },
  // Unlocking the next frame.
  unlock() {
    tone(783.99, 0, 0.2, 'sine', 0.16);
    tone(1174.66, 0.09, 0.34, 'sine', 0.16);
  },
};
