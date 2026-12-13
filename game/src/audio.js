// Tiny WebAudio synth: stitch pluck, seam hum, pull thud, sever snip.
// No audio files, no network. Starts on first user gesture.
let ctx = null;
export function ensureAudio() {
  if (!ctx && typeof window !== 'undefined' && window.AudioContext) {
    ctx = new window.AudioContext();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
function tone(freq, dur, type = 'sine', gain = 0.06, slide = 0) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
  amp.gain.setValueAtTime(gain, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + dur);
}
export const sfx = {
  stitch: () => { tone(880, 0.12, 'triangle', 0.07, 440); },
  strike: () => { tone(220, 0.14, 'square', 0.05, -120); },
  seam: () => { tone(520, 0.2, 'sine', 0.06, 260); tone(780, 0.24, 'sine', 0.04, 180); },
  pull: () => { tone(140, 0.25, 'sawtooth', 0.05, -60); },
  sever: () => { tone(1400, 0.08, 'square', 0.05, -900); },
  heal: () => { tone(660, 0.25, 'sine', 0.05, 220); },
  win: () => { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.06), i * 130)); },
  lose: () => { tone(300, 0.5, 'sine', 0.06, -160); },
};
