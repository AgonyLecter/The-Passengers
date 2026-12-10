// Audio procedurale con WebAudio: ronzio, passi, sparo, urla, voci
export class Audio {
  constructor() { this.ctx = null; this.vol = 0.8; this.loops = {}; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    this.master = ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(ctx.destination);
    this.comp = ctx.createDynamicsCompressor(); this.comp.connect(this.master);
    this.dry = ctx.createGain(); this.dry.connect(this.comp);
    this.verb = ctx.createConvolver(); this.verb.buffer = this.impulse(2.6, 2.2);
    this.wet = ctx.createGain(); this.wet.gain.value = 0.55; this.verb.connect(this.wet); this.wet.connect(this.comp);
    this.noiseBuf = this.makeNoise(2);
    this.startAmbience();
  }
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  impulse(sec, decay) {
    const ctx = this.ctx, len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  makeNoise(sec) { const ctx = this.ctx, b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  out(node, wet = 0.5, pan = 0) {
    let n = node;
    if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n.connect(p); n = p; }
    n.connect(this.dry); if (wet > 0) { const g = this.ctx.createGain(); g.gain.value = wet; n.connect(g); g.connect(this.verb); }
  }
  noise(dur, f, q, gain, type = 'bandpass', wet = 0.5, pan = 0, t0 = 0) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime + t0;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); this.out(g, wet, pan); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return { fl, g };
  }
  tone(freq, dur, type, gain, wet = 0.4, t0 = 0, slide, pan = 0) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime + t0;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); this.out(g, wet, pan); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  startAmbience() {
    const ctx = this.ctx;
    // ronzio dei neon
    const h = ctx.createOscillator(); h.type = 'sawtooth'; h.frequency.value = 60;
    const hf = ctx.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 120; hf.Q.value = 6;
    const hg = ctx.createGain(); hg.gain.value = 0.035; h.connect(hf); hf.connect(hg); hg.connect(this.dry); h.start();
    this.humGain = hg;
    // drone basso
    const dg = ctx.createGain(); dg.gain.value = 0.0; dg.connect(this.comp); this.drone = dg;
    [41.2, 41.7, 61.7].forEach(f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.25; o.connect(g); g.connect(dg); o.start(); });
    // aria della metro
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 300;
    const ng = ctx.createGain(); ng.gain.value = 0.05; n.connect(nf); nf.connect(ng); ng.connect(this.comp); n.start();
    this.air = ng;
  }
  setTension(x) { if (!this.ctx) return; const t = this.ctx.currentTime; this.drone.gain.setTargetAtTime(0.05 + x * 0.25, t, 0.8); }
  step(pan = 0, gain = 0.16, t0 = 0) { this.noise(0.09, 900 + Math.random() * 300, 1.2, gain, 'bandpass', 0.6, pan, t0); this.noise(0.05, 160, 1, gain * 0.8, 'lowpass', 0.3, pan, t0); }
  heel(pan, gain, t0 = 0) { this.noise(0.04, 3200, 4, gain, 'bandpass', 0.7, pan, t0); }
  gunshot() {
    if (!this.ctx) return;
    this.noise(0.6, 1200, 0.5, 1.2, 'lowpass', 0.9);
    this.tone(120, 0.35, 'sine', 1.0, 0.6, 0, 40);
    this.noise(0.15, 4000, 0.8, 0.6, 'highpass', 0.9);
    // fischio alle orecchie
    const o = this.tone(4100, 2.6, 'sine', 0.08, 0, 0.05); if (o) o.detune.value = 10;
    if (this.master) { const t = this.ctx.currentTime; this.dry.gain.setValueAtTime(0.25, t + 0.12); this.dry.gain.linearRampToValueAtTime(1, t + 2.6); }
  }
  click() { this.noise(0.03, 2500, 5, 0.3, 'bandpass', 0.3); }
  scream(gain = 0.5, pitch = 1) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(420 * pitch, t); o.frequency.linearRampToValueAtTime(900 * pitch, t + 0.3); o.frequency.linearRampToValueAtTime(300 * pitch, t + 1.2);
    const m = ctx.createOscillator(); m.frequency.value = 37; const mg = ctx.createGain(); mg.gain.value = 140; m.connect(mg); mg.connect(o.frequency);
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 1100; f1.Q.value = 3;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    o.connect(f1); f1.connect(g); this.out(g, 0.7); o.start(t); m.start(t); o.stop(t + 1.4); m.stop(t + 1.4);
    this.noise(1.2, 2000, 1, gain * 0.4, 'bandpass', 0.7);
  }
  groan(gain = 0.4) { this.tone(70, 1.6, 'sawtooth', gain, 0.8, 0, 35); this.noise(1.4, 300, 2, gain * 0.5, 'bandpass', 0.8); }
  thud(gain = 0.5, pan = 0) { this.tone(70, 0.3, 'sine', gain, 0.5, 0, 35, pan); this.noise(0.2, 200, 1, gain * 0.6, 'lowpass', 0.5, pan); }
  knock(pan) { for (let i = 0; i < 3; i++) { this.tone(110, 0.12, 'sine', 0.5, 0.6, i * 0.28, 80, pan); this.noise(0.08, 600, 2, 0.3, 'bandpass', 0.6, pan, i * 0.28); } }
  bark(pan, gain = 0.4) { for (let i = 0; i < 2; i++) { this.tone(520, 0.12, 'square', gain * 0.4, 0.6, i * 0.2, 300, pan); this.noise(0.1, 1200, 3, gain, 'bandpass', 0.6, pan, i * 0.2); } }
  hum(rev, pan, gain = 0.1) { // canticchiare (normale o al contrario)
    const mel = [523, 587, 659, 587, 523, 440, 392, 440];
    const seq = rev ? [...mel].reverse() : mel;
    seq.forEach((f, i) => { const o = this.tone(f * (rev ? 0.94 : 1), 0.32, 'triangle', gain, 0.5, i * 0.3, rev ? f * 0.8 : undefined, pan); });
  }
  cry(pan, gain = 0.25) {
    if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime;
    for (let k = 0; k < 3; k++) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(480, t + k * 0.7); o.frequency.linearRampToValueAtTime(620, t + k * 0.7 + 0.3); o.frequency.linearRampToValueAtTime(420, t + k * 0.7 + 0.6);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 4;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.001, t + k * 0.7); g.gain.exponentialRampToValueAtTime(gain, t + k * 0.7 + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + k * 0.7 + 0.62);
      o.connect(f); f.connect(g); this.out(g, 0.6, pan); o.start(t + k * 0.7); o.stop(t + k * 0.7 + 0.65);
    }
  }
  ring(pan) { for (let i = 0; i < 4; i++) { this.tone(880, 0.08, 'square', 0.08, 0.4, i * 0.12, null, pan); this.tone(660, 0.08, 'square', 0.08, 0.4, i * 0.12 + 0.06, null, pan); } }
  drip(pan) { this.tone(1800 + Math.random() * 600, 0.08, 'sine', 0.06, 0.8, 0, 900, pan); }
  heartbeat(gain = 0.5) { this.tone(55, 0.15, 'sine', gain, 0.2, 0, 40); this.tone(50, 0.15, 'sine', gain * 0.8, 0.2, 0.22, 38); }
  chime() { [659, 523, 587, 392].forEach((f, i) => this.tone(f, 0.9, 'sine', 0.12, 0.6, i * 0.32)); [659, 523, 587, 392].forEach((f, i) => this.tone(f * 2, 0.6, 'sine', 0.03, 0.6, i * 0.32)); }
  sting() { this.tone(98, 2.2, 'sawtooth', 0.3, 0.9, 0, 49); this.tone(103.8, 2.2, 'sawtooth', 0.25, 0.9); this.noise(2, 400, 0.6, 0.3, 'lowpass', 0.9); }
  splat() { this.noise(0.4, 500, 0.8, 0.5, 'lowpass', 0.4); }
  whoosh() { const r = this.noise(0.6, 300, 1, 0.3, 'bandpass', 0.5); if (r) r.fl.frequency.exponentialRampToValueAtTime(2000, this.ctx.currentTime + 0.5); }
  speak(text, lang, rate = 0.85, pitch = 0.7) {
    try {
      if (!('speechSynthesis' in window)) return;
      const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = rate; u.pitch = pitch; u.volume = 0.7 * this.vol;
      const v = speechSynthesis.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith(lang.slice(0, 2))); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) { }
  }
}
