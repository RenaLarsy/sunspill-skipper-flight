// Synthesised sound, no files: engine hum follows throttle, wind follows
// speed, a chime for deliveries, a splash for touchdown. M mutes.
export class SoundBank {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    this.ctx = new AudioContext();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    this.engineOsc.connect(lp).connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
  }
  update(throttle, speed, engineOn) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const target = this.muted || !engineOn ? 0 : 0.015 + throttle * 0.05;
    this.engineGain.gain.setTargetAtTime(target, t, 0.1);
    this.engineOsc.frequency.setTargetAtTime(55 + throttle * 95 + speed * 0.4, t, 0.1);
  }
  chime(good = true) {
    if (!this.ctx || this.muted) return;
    const notes = good ? [784, 988, 1319] : [392, 330];
    notes.forEach((f, i) => this.tone(f, i * 0.09, 0.22, 'sine', 0.12));
  }
  splash() { this.noise(0.35, 700, 0.16); }
  thud() { this.noise(0.2, 160, 0.25); this.tone(70, 0, 0.25, 'sine', 0.2); }
  tone(freq, delay, dur, type, vol) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t0); o.stop(t0 + dur);
  }
  noise(dur, cutoff, vol) {
    if (!this.ctx || this.muted) return;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(this.ctx.destination); src.start();
  }
}
