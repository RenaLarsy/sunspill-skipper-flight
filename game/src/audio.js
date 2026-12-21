// audio.js — synthesised WebAudio: engine hum tied to throttle, ring chime,
// splash, parcel thunk and the debrief fanfare. No files, no network.
"use strict";

SS.Audio = {
  ctx: null, master: null, engineOsc: null, engineGain: null, muted: false,

  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 55;
    const sub = this.ctx.createOscillator();
    sub.type = "triangle"; sub.frequency.value = 28;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter); sub.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); sub.start();
    this.subOsc = sub;
  },

  setEngine(throttle, engineOn, speed) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 48 + throttle * 72 + speed * 0.25;
    this.engineOsc.frequency.setTargetAtTime(f, t, 0.08);
    this.subOsc.frequency.setTargetAtTime(f / 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(engineOn ? 0.05 + throttle * 0.075 : 0, t, 0.12);
  },

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },

  noise(dur, vol, lowpass) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = lowpass || 900;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  },

  ring(combo) { // chime climbs with the combo chain
    const base = 660 * Math.pow(1.059, Math.min(combo, 12));
    this.tone(base, 0.28, "sine", 0.18);
    this.tone(base * 1.5, 0.36, "sine", 0.12);
  },
  miss() { this.tone(220, 0.25, "triangle", 0.12, 160); },
  splash(hard) { this.noise(hard ? 0.7 : 0.45, hard ? 0.3 : 0.18, hard ? 600 : 1100); },
  thunk() { this.tone(120, 0.18, "sine", 0.22, 60); this.noise(0.15, 0.1, 500); },
  thermal() { this.tone(880, 0.5, "sine", 0.05, 1320); },
  fanfare() { [523, 659, 784, 1047].forEach((f, i) =>
    setTimeout(() => this.tone(f, 0.5, "triangle", 0.16), i * 140)); },
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },
};
