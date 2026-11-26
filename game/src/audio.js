// audio.js — synth WebAudio: dengung mesin, angin, lonceng cincin, bunyi landing.
// Semua suara digenerate (oscillator + noise), tanpa file audio.
// AudioContext dibuat saat gestur pertama (klik/tombol), sesuai aturan browser.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windSrc = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      return false;
    }
    // Mesin: dua oscillator (saw + square detune) → lowpass.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = 28;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    engineOsc.connect(lp);
    osc2.connect(lp);
    lp.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    osc2.start();
    // Angin: noise buffer → bandpass → gain.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSrc.start();
    started = true;
    return true;
  }

  function blip(freq, dur, type = 'sine', vol = 0.18) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  return {
    // Dipanggil dari gestur (klik / keydown pertama).
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    get isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = muted ? 0 : engineGain.gain.value;
      return muted;
    },
    // Dipanggil tiap frame dengan state pesawat.
    update(plane) {
      if (!ctx || !started || muted) return;
      const t = ctx.currentTime;
      const thr = plane.throttle / 100;
      const target = plane.onGround ? thr * 0.02 : 0.03 + thr * 0.06;
      engineGain.gain.setTargetAtTime(target, t, 0.1);
      if (engineOsc) engineOsc.frequency.setTargetAtTime(48 + thr * 60 + plane.speed * 0.15, t, 0.1);
      const wind = Math.min(1, plane.speed / 160) * (plane.onGround ? 0.2 : 1);
      windGain.gain.setTargetAtTime(wind * 0.05, t, 0.15);
      if (windFilter) windFilter.frequency.setTargetAtTime(500 + plane.speed * 4, t, 0.15);
    },
    ring() {
      blip(880, 0.35);
      setTimeout(() => blip(1318, 0.4), 90);
    },
    takeoff() {
      blip(392, 0.25, 'triangle', 0.12);
    },
    touchdown() {
      blip(196, 0.5, 'triangle', 0.2);
      setTimeout(() => blip(523, 0.5), 140);
      setTimeout(() => blip(784, 0.6), 280);
    },
    crash() {
      blip(90, 0.8, 'sawtooth', 0.25);
    },
    click() {
      blip(660, 0.08, 'square', 0.08);
    },
  };
}
