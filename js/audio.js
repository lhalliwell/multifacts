/**
 * Gentle, cozy Web Audio API sound effects (zero external audio files needed).
 * Automatically unlocks on first iOS tap and respects the mute toggle.
 */

let ctx = null;
let enabled = true;

export function setSoundEnabled(val) {
  enabled = Boolean(val);
}

export function isSoundEnabled() {
  return enabled;
}

function getCtx() {
  if (!enabled) return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function tone(freq, duration, { type = 'sine', volume = 0.14, delay = 0, slideTo = null } = {}) {
  const c = getCtx();
  if (!c) return;

  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playTap() {
  tone(520, 0.045, { type: 'triangle', volume: 0.06, slideTo: 460 });
}

export function playBackspace() {
  tone(320, 0.055, { type: 'triangle', volume: 0.06, slideTo: 240 });
}

export function playCorrect(streak = 1) {
  // Subtle pitch climb with streak (capped so it stays sweet)
  const boost = Math.min(streak - 1, 8) * 28;
  tone(523.25 + boost, 0.11, { type: 'triangle', volume: 0.14, delay: 0 });
  tone(659.25 + boost, 0.18, { type: 'sine', volume: 0.15, delay: 0.07 });
}

export function playGentleMiss() {
  // Soft, non-scary wooden boop
  tone(310, 0.12, { type: 'sine', volume: 0.1, delay: 0, slideTo: 260 });
  tone(250, 0.16, { type: 'sine', volume: 0.09, delay: 0.09, slideTo: 225 });
}

export function playCelebration() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => {
    tone(n, 0.22, { type: 'triangle', volume: 0.14, delay: i * 0.085 });
  });
}

export function playUnwrap() {
  const notes = [587.33, 739.99, 880, 1174.66];
  notes.forEach((n, i) => {
    tone(n, 0.25, { type: 'sine', volume: 0.15, delay: i * 0.075 });
  });
}
