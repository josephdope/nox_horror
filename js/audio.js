// Procedural Web Audio Horror Engine — Zero External Assets

export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.droneNodes = [];
    this.noiseBuffer = null;
    this.muted = false;
    this.initialized = false;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.72;

    // Gentle compressor so jump scares hit hard without harsh digital clipping
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 8;
    comp.attack.value = 0.003;
    comp.release.value = 0.18;

    this.master.connect(comp);
    comp.connect(this.ctx.destination);

    // Pre-generate 2 seconds of white noise buffer
    const sr = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this._startAmbientDrone();
    this.initialized = true;
  }

  _startAmbientDrone() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Sub-bass facility hum
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 41.2;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 42.1; // eerie beating detune

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 115;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 2.0);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    osc1.start();
    osc2.start();

    // Air filtration hiss
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    nSrc.loop = true;
    const nFilter = this.ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = 340;
    nFilter.Q.value = 2.5;
    const nGain = this.ctx.createGain();
    nGain.gain.value = 0.025;
    nSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.master);
    nSrc.start();

    this.droneNodes = [osc1, osc2, nSrc];
  }

  _makeDistortionCurve(amount = 80) {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  _panner(panVal = 0) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, panVal));
    p.connect(this.master);
    return p;
  }

  playFlashlightClick(on) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 1400 : 950, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.035);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playHeartbeat(intensity = 0.5) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const beat = (delay, vol, pitch) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, now + delay);
      osc.frequency.exponentialRampToValueAtTime(28, now + delay + 0.14);
      g.gain.setValueAtTime(vol * intensity, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.16);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + delay);
      osc.stop(now + delay + 0.18);
    };
    beat(0, 0.34, 72);
    beat(0.16, 0.22, 58);
  }

  playPlayerStep(sprinting, crouching) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = sprinting ? 650 : crouching ? 220 : 400;
    const g = this.ctx.createGain();
    const vol = sprinting ? 0.14 : crouching ? 0.03 : 0.08;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.09);
  }

  playSpatialFootstep(pan, dist, type) {
    if (!this.ctx || dist > 22) return;
    const now = this.ctx.currentTime;
    const att = Math.max(0, 1 - dist / 22);
    const vol = att * att * 0.45;
    if (vol < 0.01) return;

    const out = this._panner(pan);

    if (type === 'caustic') {
      // Heavy booming lab-boot stomp
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(95, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.18);
      g.gain.setValueAtTime(vol * 1.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (type === 'revenant') {
      // Sharp metallic claw-clack
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(780 + Math.random() * 240, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
      g.gain.setValueAtTime(vol * 0.65, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.08);
    } else {
      // Bloodhound tactical stomp
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 280;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol * 0.9, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(f);
      f.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + 0.12);
    }
  }

  playGasHiss(pan = 0, dist = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const att = Math.max(0.15, 1 - dist / 24);
    const out = this._panner(pan);

    // Pneumatic pop
    const pop = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(220, now);
    pop.frequency.exponentialRampToValueAtTime(45, now + 0.12);
    pg.gain.setValueAtTime(0.55 * att, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    pop.connect(pg);
    pg.connect(out);
    pop.start(now);
    pop.stop(now + 0.15);

    // Pressurized toxic hiss
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(2400, now);
    f.frequency.linearRampToValueAtTime(950, now + 1.4);
    f.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45 * att, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    src.connect(f);
    f.connect(g);
    g.connect(out);
    src.start(now);
    src.stop(now + 1.55);
  }

  playSonarPulse() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Iconic Bloodhound deep ominous radar sweep
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.45);
    osc.frequency.exponentialRampToValueAtTime(52, now + 1.6);

    osc2.frequency.setValueAtTime(136, now);
    osc2.frequency.exponentialRampToValueAtTime(420, now + 0.45);
    osc2.frequency.exponentialRampToValueAtTime(90, now + 1.6);

    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1200, now);
    f.frequency.exponentialRampToValueAtTime(240, now + 1.6);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.65);

    osc.connect(f);
    osc2.connect(f);
    f.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.7);
    osc2.stop(now + 1.7);
  }

  playElectricZap(pan = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this._panner(pan);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.setValueAtTime(860, now + 0.04);
    osc.frequency.setValueAtTime(220, now + 0.08);
    osc.frequency.setValueAtTime(1400, now + 0.14);

    const ws = this.ctx.createWaveShaper();
    ws.curve = this._makeDistortionCurve(120);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(ws);
    ws.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playSilenceHit() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Revenant Silence digital screech
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.55);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.48, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playBinOpen() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.linearRampToValueAtTime(420, now + 0.22);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playPickup(major = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = major ? [523, 659, 880] : [480, 720];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.2, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.22);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.24);
    });
  }

  playDecoyPing() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 1120;
      g.gain.setValueAtTime(0.16, now + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.08);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.09);
    }
  }

  playWhisperBehind(pan = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this._panner(pan);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1400, now);
    f.frequency.linearRampToValueAtTime(2200, now + 0.35);
    f.frequency.linearRampToValueAtTime(800, now + 0.75);
    f.Q.value = 6.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    src.connect(f);
    f.connect(g);
    g.connect(out);
    src.start(now);
    src.stop(now + 0.82);
  }

  // High-impact multi-layered jump scare stinger!
  playJumpScare(type = 'revenant', lethal = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = lethal ? 1.25 : 0.72;
    const vol = lethal ? 0.92 : 0.72;

    // 1. Sub-bass impact slam
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.45);
    subG.gain.setValueAtTime(vol, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sub.connect(subG);
    subG.connect(this.master);
    sub.start(now);
    sub.stop(now + dur + 0.05);

    // 2. Dissonant shrieking cluster tailored to the Legend
    const freqs =
      type === 'caustic'
        ? [110, 156, 233, 466]
        : type === 'bloodhound'
        ? [130, 195, 311, 622]
        : type === 'wattson'
        ? [340, 685, 1180, 1940]
        : [260, 389, 740, 1320]; // revenant metallic shriek

    const ws = this.ctx.createWaveShaper();
    ws.curve = this._makeDistortionCurve(150);
    const clusterG = this.ctx.createGain();
    clusterG.gain.setValueAtTime(vol * 0.55, now);
    clusterG.gain.exponentialRampToValueAtTime(0.001, now + dur);
    ws.connect(clusterG);
    clusterG.connect(this.master);

    freqs.forEach((f, idx) => {
      const o = this.ctx.createOscillator();
      o.type = idx % 2 === 0 ? 'sawtooth' : 'square';
      o.frequency.setValueAtTime(f, now);
      o.frequency.exponentialRampToValueAtTime(f * (idx % 2 === 0 ? 1.45 : 0.62), now + dur * 0.85);
      o.connect(ws);
      o.start(now);
      o.stop(now + dur + 0.05);
    });

    // 3. Harsh noise blast
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.setValueAtTime(type === 'wattson' ? 2800 : 1400, now);
    nf.Q.value = 0.8;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(vol * 0.7, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.8);
    nSrc.connect(nf);
    nf.connect(ng);
    ng.connect(this.master);
    nSrc.start(now);
    nSrc.stop(now + dur);
  }
}
