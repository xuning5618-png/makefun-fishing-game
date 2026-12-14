// Emberlight Lake — all sound is synthesized with WebAudio. No samples, no network.
// A tiny synth: tones with envelopes, filtered noise for water, and a soft ambient bed.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientOn = false;
  }

  // Must be called from a user gesture at least once.
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.linearRampToValueAtTime(m ? 0 : 0.9, this.ctx.currentTime + 0.08);
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { vol = 0.2, from = 800, to = 300, delay = 0, q = 0.8 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0);
  }

  // ---- game events -------------------------------------------------------
  click()   { this.tone(660, 0.07, { type: 'triangle', vol: 0.12 }); }
  charge()  { this.tone(240, 0.5, { type: 'sine', vol: 0.05, slide: 320 }); }
  cast()    { this.noise(0.45, { vol: 0.16, from: 500, to: 2400, q: 1.6 }); }
  splash(big = false) {
    this.noise(big ? 0.5 : 0.3, { vol: big ? 0.3 : 0.18, from: 1400, to: 350 });
    this.tone(big ? 180 : 260, 0.18, { vol: 0.08, slide: -120 });
  }
  nibble()  { this.tone(880, 0.06, { type: 'triangle', vol: 0.07 }); }
  bite() {
    this.tone(1175, 0.12, { type: 'triangle', vol: 0.18 });
    this.tone(1568, 0.16, { type: 'triangle', vol: 0.18, delay: 0.09 });
    this.splash(false);
  }
  hook()    { this.noise(0.18, { vol: 0.2, from: 900, to: 2600, q: 2 }); this.tone(520, 0.1, { vol: 0.12, slide: 260 }); }
  bell()    { this.tone(2093, 0.5, { vol: 0.1 }); this.tone(2637, 0.38, { vol: 0.05, delay: 0.02 }); }
  reelTick(){ this.tone(1400 + Math.random() * 300, 0.03, { type: 'square', vol: 0.025 }); }
  strain()  { this.tone(90, 0.2, { type: 'sawtooth', vol: 0.05, slide: 40 }); }
  snap() {
    this.noise(0.12, { vol: 0.28, from: 3200, to: 900, q: 3 });
    this.tone(220, 0.35, { vol: 0.14, slide: -160 });
  }
  escape()  { this.splash(true); this.tone(392, 0.3, { vol: 0.1, slide: -140 }); }
  coin() {
    this.tone(1319, 0.09, { type: 'square', vol: 0.06 });
    this.tone(1760, 0.22, { type: 'square', vol: 0.06, delay: 0.07 });
  }
  buy()     { this.coin(); this.tone(1047, 0.18, { type: 'triangle', vol: 0.12, delay: 0.14 }); }
  denied()  { this.tone(196, 0.18, { type: 'triangle', vol: 0.12 }); this.tone(185, 0.22, { type: 'triangle', vol: 0.12, delay: 0.13 }); }
  catchJingle(rarity = 0) {
    const base = [523, 587, 659, 784];
    const n = 3 + rarity;
    for (let i = 0; i < n; i++)
      this.tone(base[i % 4] * (i >= 4 ? 2 : 1), 0.28, { type: 'triangle', vol: 0.16, delay: i * 0.11 });
    if (rarity >= 2) this.noise(0.7, { vol: 0.05, from: 4000, to: 6000, q: 4, delay: 0.2 });
  }
  dayEnd() {
    [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.5, { type: 'sine', vol: 0.13, delay: i * 0.16 }));
  }

  // ---- ambient bed: lapping water + occasional birdsong ------------------
  startAmbient() {
    if (!this.ctx || this.ambientOn) return;
    this.ambientOn = true;
    const len = 2 * this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {           // pinkish noise
      const white = Math.random() * 2 - 1;
      last = last * 0.97 + white * 0.03;
      d[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = this.ctx.createGain(); g.gain.value = 0.05;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.13;
    const lfoG = this.ctx.createGain(); lfoG.gain.value = 0.022;
    lfo.connect(lfoG).connect(g.gain);
    src.connect(f).connect(g).connect(this.master);
    src.start(); lfo.start();
    const chirp = () => {
      if (!this.muted && Math.random() < 0.75) {
        const f0 = 2200 + Math.random() * 1400;
        this.tone(f0, 0.09, { vol: 0.028, slide: 500 });
        this.tone(f0 * 1.12, 0.07, { vol: 0.022, slide: -300, delay: 0.13 });
      }
      this._chirpTimer = setTimeout(chirp, 3500 + Math.random() * 6000);
    };
    this._chirpTimer = setTimeout(chirp, 1800);
  }
}
