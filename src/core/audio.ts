import { clamp, damp } from './math';
/** كل الأصوات مولّدة بـ Web Audio، ولا يوجد أي ملف صوتي. تبدأ بعد أول لمسة. */
export class Sound {
  private ctx: AudioContext | null = null;
  private sfx!: GainNode; private mus!: GainNode;
  private eng!: { o1: OscillatorNode; o2: OscillatorNode; lfo: OscillatorNode; f: BiquadFilterNode; g: GainNode };
  private road!: { f: BiquadFilterNode; g: GainNode }; private wind!: GainNode;
  private hornG!: GainNode; private amb!: { sea: GainNode; seaF: BiquadFilterNode; rain: GainNode; rainLo: GainNode; crowd: GainNode; crowdF: BiquadFilterNode; crickets: GainNode }; private noise!: AudioBuffer;
  private rpm = 0; private next = 0; private beat = 0; private timer = 0;
  sfxOn = true; musicOn = true; private ducked = false;
  start() {
    if (this.ctx) { this.wake(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC()), out = c.createDynamicsCompressor(); out.connect(c.destination);
    this.sfx = c.createGain(); this.mus = c.createGain(); this.sfx.connect(out); this.mus.connect(out);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = b * 1.6; }
    // المحرك: سن منشار ومربع مع رجفة ديزل
    const o1 = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; lfo.type = 'triangle'; lg.gain.value = 0.35; f.type = 'lowpass'; f.Q.value = 1.4; g.gain.value = 0;
    const trem = c.createGain(); trem.gain.value = 0.75; lfo.connect(lg); lg.connect(trem.gain); o1.connect(f); o2.connect(f); f.connect(trem); trem.connect(g); g.connect(this.sfx); o1.start(); o2.start(); lfo.start();
    this.eng = { o1, o2, lfo, f, g };
    const loop = (type: BiquadFilterType, fq: number, q: number) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = fq; fl.Q.value = q; const gn = c.createGain(); gn.gain.value = 0; s.connect(fl); fl.connect(gn); gn.connect(this.sfx); s.start(); return { f: fl, g: gn }; };
    this.road = loop('bandpass', 500, 0.6); this.wind = loop('lowpass', 260, 0.3).g; this.wind.gain.value = 0.05;
    // أصوات المكان: بحر، ومطر، وهمهمة سوق، وصراصير ليل
    const sea = loop('lowpass', 520, 0.4), rain = loop('highpass', 2600, 0.2), rainLo = loop('lowpass', 420, 0.3), crowd = loop('bandpass', 620, 2.2), ck = c.createGain(), ct = c.createGain(), cl = c.createOscillator(), co = c.createOscillator(), cg = c.createGain();
    co.frequency.value = 4300; co.type = 'triangle'; cl.type = 'square'; cl.frequency.value = 13; cg.gain.value = 0.5; ct.gain.value = 0.5; cl.connect(cg); cg.connect(ct.gain); co.connect(ct); ct.connect(ck); ck.gain.value = 0; ck.connect(this.sfx); co.start(); cl.start();
    this.amb = { sea: sea.g, seaF: sea.f, rain: rain.g, rainLo: rainLo.g, crowd: crowd.g, crowdF: crowd.f, crickets: ck };
    this.hornG = c.createGain(); this.hornG.gain.value = 0; for (const h of [392, 494]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = h; const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 1500; o.connect(hf); hf.connect(this.hornG); o.start(); } this.hornG.connect(this.sfx);
    this.next = c.currentTime + 0.2; this.apply(); this.timer = window.setInterval(() => this.schedule(), 90);
  }
  /** آيفون يوقف الصوت بعد مكالمة أو قفل الشاشة، ولا يعيده إلا من لمسة. */
  wake = () => { if (this.ctx && this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {}); };
  guard() {
    for (const n of ['touchend', 'pointerup', 'keydown'] as const) addEventListener(n, this.wake, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend().catch(() => {}); else this.wake(); });
  }
  private hum = 'city'; private wet = false; private dark = false;
  /** يضبط أجواء الخط؛ البقية تتبع بُعد اللاعب عن البحر. */
  place(hum: string, wet: boolean, dark: boolean) { this.hum = hum; this.wet = wet; this.dark = dark; }
  ambience(shore: number) {
    if (!this.ctx) return; const t = this.ctx.currentTime, k = (n: GainNode, v: number, s = 0.6) => n.gain.setTargetAtTime(v, t, s), near = Math.max(0, Math.min(1, 1.15 - shore / 420)), wave = 0.55 + 0.45 * Math.sin(t * 0.62) * Math.sin(t * 0.27 + 1);
    k(this.amb.sea, near * near * 0.34 * wave, 0.5); this.amb.seaF.frequency.setTargetAtTime(340 + wave * 420, t, 0.5); k(this.amb.rain, this.wet ? 0.05 : 0); k(this.amb.rainLo, this.wet ? 0.12 : 0);
    const busy = this.dark ? 0.3 : 1; k(this.amb.crowd, (this.hum === 'market' ? 0.12 : this.hum === 'city' ? 0.035 : 0.012) * busy * (0.6 + 0.4 * Math.sin(t * 2.3) * Math.sin(t * 3.7)), 0.15); this.amb.crowdF.frequency.setTargetAtTime(560 + 210 * Math.sin(t * 5.1) * Math.sin(t * 1.9), t, 0.08);
    k(this.amb.crickets, this.dark && !this.wet ? 0.012 * (Math.sin(t * 1.7) > -0.2 ? 1 : 0) : 0, 0.05);
    if (this.hum === 'farm' && !this.dark && Math.random() < 0.05) { const f = 2300 + Math.random() * 1500; for (let i = 0; i < 3; i++) this.tone(f, 0.08, 0.03, 'sine', t + i * 0.12, f * 1.25); }
    if (this.hum === 'sea' && near > 0.4 && !this.dark && Math.random() < 0.012) this.tone(1500, 0.34, 0.03, 'sawtooth', t, 950);
  }
  stop() { if (this.timer) clearInterval(this.timer); void this.ctx?.close(); this.ctx = null; }
  suspend(v: boolean) { this.ducked = v; this.apply(); }
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime; this.sfx.gain.setTargetAtTime(this.sfxOn && !this.ducked ? 0.8 : 0, t, 0.08); this.mus.gain.setTargetAtTime(this.musicOn ? (this.ducked ? 0.12 : 0.26) : 0, t, 0.2); }
  /** نبرة المحرك حسب المركبة؛ صفر يعني حوافر الحمار بدل المحرك. */
  pitch = 1; private step = 0;
  engine(v: number, gas: number, soft: number, on: boolean, dt: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, sp = Math.abs(v), gear = sp < 4 ? sp / 4 : sp < 9 ? 0.45 + ((sp - 4) / 5) * 0.55 : 0.55 + ((sp - 9) / 7) * 0.45;
    this.rpm = damp(this.rpm, on ? 0.2 + gear * 0.62 + gas * 0.16 : 0, 5, dt);
    if (!this.pitch && on) { this.step += sp * dt; if (this.step > 0.62) { this.step = 0; this.hit(950 + Math.random() * 300, 0.05, 0.3, 'bandpass'); this.tone(210, 0.05, 0.12, 'sine', 0, 120); } }
    const f = (26 + this.rpm * 74) * (this.pitch || 1), loud = this.pitch ? 1 : 0;
    this.eng.o1.frequency.setTargetAtTime(f, t, 0.03); this.eng.o2.frequency.setTargetAtTime(f * 0.502, t, 0.03); this.eng.lfo.frequency.setTargetAtTime(f / 4, t, 0.05); this.eng.f.frequency.setTargetAtTime(150 + this.rpm * 560 + gas * 180, t, 0.05); this.eng.g.gain.setTargetAtTime(on ? (0.09 + gas * 0.07) * loud : 0, t, 0.06);
    this.road.g.gain.setTargetAtTime(clamp(sp / 15, 0, 1) * (0.1 + soft * 0.22), t, 0.08); this.road.f.frequency.setTargetAtTime(soft > 0.2 ? 1500 : 420 + sp * 22, t, 0.1);
  }
  horn(on: boolean) { if (this.ctx) this.hornG.gain.setTargetAtTime(on ? 0.13 : 0, this.ctx.currentTime, 0.012); }
  private hit(freq: number, dur: number, vol: number, type: BiquadFilterType = 'lowpass', at = 0, bus = this.sfx) { const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = Math.max(c.currentTime, at); s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = 1.2; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur); }
  private tone(freq: number, dur: number, vol: number, type: OscillatorType = 'triangle', at = 0, to = freq, bus = this.sfx) { const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), t = Math.max(c.currentTime, at); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02); }
  bump(f: number) { if (!this.ctx) return; this.hit(240, 0.22, 0.5 * f); this.tone(95, 0.18, 0.4 * f, 'sine', 0, 42); this.hit(1900, 0.09, 0.14 * f, 'bandpass', this.ctx.currentTime + 0.05); }
  crash() { if (!this.ctx) return; this.hit(700, 0.35, 0.7); this.hit(2800, 0.2, 0.3, 'bandpass'); this.tone(130, 0.25, 0.4, 'square', 0, 50); }
  splash(f: number) { if (!this.ctx) return; this.hit(1500, 0.4, 0.45 * f, 'bandpass'); this.hit(4200, 0.28, 0.25 * f, 'highpass', this.ctx.currentTime + 0.04); }
  put(heavy: boolean) { if (!this.ctx) return; this.hit(heavy ? 200 : 520, heavy ? 0.2 : 0.12, 0.5); this.tone(heavy ? 88 : 150, 0.12, 0.3, 'sine', 0, 55); }
  tap() { if (this.ctx) this.hit(2400, 0.035, 0.18, 'bandpass'); }
  stamp() { if (!this.ctx) return; this.hit(320, 0.12, 0.7); this.tone(120, 0.1, 0.4, 'sine', 0, 60); }
  good() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(587, 0.22, 0.16, 'triangle', t); this.tone(880, 0.3, 0.16, 'triangle', t + 0.09); }
  bad() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(294, 0.2, 0.16, 'triangle', t); this.tone(247, 0.3, 0.16, 'triangle', t + 0.12); }
  win() { if (!this.ctx) return; const t = this.ctx.currentTime; [587, 740, 880, 1175].forEach((f, i) => this.tone(f, 0.45, 0.17, 'triangle', t + i * 0.12)); }
  // ---- إيقاع مقسوم خفيف ونقر وتر على مقام حجاز، بلحن مؤلف للعبة
  private schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    const E = 60 / 104 / 2, drum = 'DT.TD.T.', D = 146.83, hij = [0, 1, 4, 5, 7, 8, 10, 12];
    const tune = [0, -1, 2, 3, 4, -1, 3, 2, 1, -1, 2, 1, 0, -1, -1, -1, 4, -1, 5, 4, 3, -1, 2, -1, 3, 2, 1, 2, 0, -1, -1, -1];
    while (this.next < c.currentTime + 0.35) {
      const i = this.beat, t = this.next + (i % 2 ? 0.018 : 0), k = drum[i % 8], bar = Math.floor(i / 8) % 16;
      if (this.musicOn) {
        if (k === 'D') { this.tone(98, 0.24, 0.5, 'sine', t, 58, this.mus); this.hit(180, 0.08, 0.3, 'lowpass', t, this.mus); }
        if (k === 'T') this.hit(1700, 0.07, 0.34, 'bandpass', t, this.mus);
        if (i % 2) this.hit(5200, 0.03, 0.1, 'highpass', t, this.mus);
        const n = tune[i % 32]!; if (n >= 0 && bar > 1 && bar % 8 < 6) { const f = D * 2 ** (hij[n]! / 12); this.tone(f * 2, 0.42, 0.2, 'triangle', t, f * 2, this.mus); this.tone(f, 0.5, 0.18, 'sawtooth', t, f, this.mus); }
        if (i % 8 === 0) this.tone(D / 2, E * 7, 0.2, 'triangle', t, D / 2, this.mus);
      }
      this.next += E; this.beat++;
    }
  }
}
