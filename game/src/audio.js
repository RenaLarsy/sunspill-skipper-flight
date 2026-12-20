// audio.js — engine hum, wind rush, thermal chime, splash. All synthesized.

export class SkipperAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
  }

  ensureStarted() {
    if (this.ctx || typeof window === "undefined") return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = "sawtooth";
    const sub = ctx.createOscillator(); sub.type = "square";
    const subGain = ctx.createGain(); subGain.gain.value = 0.5;
    this.engineOsc.connect(filter); sub.connect(subGain); subGain.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(ctx.destination);
    this.engineOsc.start(); sub.start();
    this.subOsc = sub;
    // Wind: filtered noise, louder with speed and in thermals.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass"; band.frequency.value = 900; band.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(band); band.connect(this.windGain); this.windGain.connect(ctx.destination);
    noise.start();
  }

  update(plane, lift) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = plane.engineOn ? 55 + plane.throttle * 95 : 0;
    this.engineOsc.frequency.setTargetAtTime(Math.max(30, rpm), t, 0.08);
    this.subOsc.frequency.setTargetAtTime(Math.max(15, rpm / 2), t, 0.08);
    this.engineGain.gain.setTargetAtTime(plane.engineOn ? 0.028 + plane.throttle * 0.05 : 0, t, 0.12);
    const wind = Math.min(0.09, plane.speed / 900 + Math.max(0, lift) * 0.008);
    this.windGain.gain.setTargetAtTime(wind, t, 0.2);
  }

  blip(freq, dur, type, gain) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }

  ring() { this.blip(880, 0.22, "sine", 0.09); setTimeout(() => this.blip(1318, 0.3, "sine", 0.08), 90); }
  photo() { this.blip(1560, 0.07, "square", 0.05); }
  thermalChime() { this.blip(1174, 0.35, "triangle", 0.06); }
  splash(big) { this.blip(big ? 90 : 160, big ? 0.6 : 0.3, "triangle", big ? 0.16 : 0.09); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.4, "triangle", 0.09), i * 130)); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx && this.muted) {
      this.engineGain.gain.value = 0;
      this.windGain.gain.value = 0;
    }
    return this.muted;
  }
}
