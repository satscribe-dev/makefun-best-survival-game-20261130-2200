// HEARTHWOOD — audio: a pocket synthesizer, no sound files at all.
// Every effect is one oscillator through a gain envelope, made on the spot
// with the Web Audio API. Nothing here is needed for the game to run.
let ctx = null;

function ac() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ac();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  } catch {
    // Audio is decoration: a failure here never stops the game.
  }
}

export const sfx = {
  pickup() { tone(660, 0.09, 'sine', 0.12, 880); },
  chop() { tone(180, 0.07, 'square', 0.08, 120); },
  craft() { tone(523, 0.12, 'triangle', 0.12); setTimeout(() => tone(784, 0.14, 'triangle', 0.10), 90); },
  hit() { tone(140, 0.12, 'sawtooth', 0.14, 70); },
  hurt() { tone(220, 0.18, 'sawtooth', 0.12, 110); },
  level() { tone(523, 0.1, 'triangle', 0.12); setTimeout(() => tone(659, 0.1, 'triangle', 0.12), 100); setTimeout(() => tone(784, 0.16, 'triangle', 0.12), 200); },
  eat() { tone(440, 0.08, 'sine', 0.10, 550); },
  quest() { tone(392, 0.12, 'triangle', 0.12); setTimeout(() => tone(523, 0.2, 'triangle', 0.12), 110); },
};
