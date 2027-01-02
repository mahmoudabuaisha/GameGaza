import { clamp, damp } from './math';
/** كل الأصوات مولّدة بـ Web Audio، ولا يوجد أي ملف صوتي. تبدأ بعد أول لمسة. */
export class Sound {
  private ctx: AudioContext | null = null;
  private sfx!: GainNode; private mus!: GainNode;
  private eng!: { o1: OscillatorNode; o2: OscillatorNode; lfo: OscillatorNode; f: BiquadFilterNode; g: GainNode };
  private road!: { f: BiquadFilterNode; g: GainNode }; private wind!: GainNode;
  private hornG!: GainNode; private amb!: { sea: GainNode; seaF: BiquadFilterNode; rain: GainNode; rainLo: GainNode; crowd: GainNode; crowdF: BiquadFilterNode; crickets: GainNode }; private noise!: AudioBuffer;
  private rpm = 0; private next = 0; private beat = 0; private timer = 0;
  sfxOn = true; musicOn = true; sfxVol = 0.8; musicVol = 0.8; private ducked = false;
  start() {
    if (this.ctx) { this.wake(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC()), out = c.createDynamicsCompressor(); out.connect(c.destination);
    this.sfx = c.createGain(); this.mus = c.createGain(); this.sfx.connect(out); this.mus.connect(out); this.space(c);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = b * 1.6; }
    // المحرك: سن منشار ومربع مع رجفة ديزل
    const o1 = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; lfo.type = 'triangle'; lg.gain.value = 0.35; f.type = 'lowpass'; f.Q.value = 1.4; g.gain.value = 0;
    const trem = c.createGain(); trem.gain.value = 0.75; lfo.connect(lg); lg.connect(trem.gain); o1.connect(f); o2.connect(f); f.connect(trem); trem.connect(g); g.connect(this.sfx); o1.start(); o2.start(); lfo.start();
    this.eng = { o1, o2, lfo, f, g };
    const loop = (type: BiquadFilterType, fq: number, q: number) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = fq; fl.Q.value = q; const gn = c.createGain(); gn.gain.value = 0; s.connect(fl); fl.connect(gn); gn.connect(this.sfx); s.start(); return { f: fl, g: gn }; };
    this.road = loop('bandpass', 500, 0.6); this.wind = loop('lowpass', 260, 0.3).g; this.wind.gain.value = 0.05;
    // أصوات المكان: بحر، ومطر، وهمهمة سوق، وصراصير ليل
    if (c.createStereoPanner) this.seaPan = c.createStereoPanner(); const sea = loop('lowpass', 520, 0.4), rain = loop('highpass', 2600, 0.2), rainLo = loop('lowpass', 420, 0.3), crowd = loop('bandpass', 620, 2.2), ck = c.createGain(), ct = c.createGain(), cl = c.createOscillator(), co = c.createOscillator(), cg = c.createGain();
    co.frequency.value = 4300; co.type = 'triangle'; cl.type = 'square'; cl.frequency.value = 13; cg.gain.value = 0.5; ct.gain.value = 0.5; cl.connect(cg); cg.connect(ct.gain); co.connect(ct); ct.connect(ck); ck.gain.value = 0; ck.connect(this.sfx); co.start(); cl.start();
    if (this.seaPan) { sea.g.disconnect(); sea.g.connect(this.seaPan); this.seaPan.connect(this.sfx); }
    // صرير الفرامل وزحف العجلات
    this.squeal = loop('bandpass', 2350, 9).g; this.scrub = loop('bandpass', 900, 1.1).g;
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
  // ================= الصوت المكاني
  private seaPan: StereoPannerNode | null = null; private squeal!: GainNode; private scrub!: GainNode; private echo!: ConvolverNode; private echoG!: GainNode; private bus!: GainNode;
  private motors: { o: OscillatorNode; f: BiquadFilterNode; g: GainNode; p: PannerNode }[] = [];
  /** ناقل للأصوات الموضوعة في المكان، يمر جزء منه في صدى مولّد: ضربات أولى من الجدران ثم ذيل قصير. */
  private space(c: AudioContext) {
    this.bus = c.createGain(); this.bus.connect(this.sfx); this.echo = c.createConvolver(); this.echoG = c.createGain(); this.echoG.gain.value = 0; this.sfx.connect(this.echo); this.echo.connect(this.echoG);
    const n = Math.floor(c.sampleRate * 0.9), ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.5 - t * 0.38); d[i] = lp * (1 - t) ** 3.2 * 0.5; } for (const [ms, a] of [[17 + ch * 4, 0.5], [31 - ch * 5, 0.38], [53 + ch * 7, 0.25]] as const) d[Math.floor((ms / 1000) * c.sampleRate)]! += a; } this.echo.buffer = ir;
    this.echoG.connect(c.destination);
    for (let i = 0; i < 4; i++) { const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), p = this.at(0, 0); o.type = 'sawtooth'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(p); o.start(); this.motors.push({ o, f, g, p }); }
  }
  private at(x: number, z: number, y = 1) { const p = this.ctx!.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 5; p.rolloffFactor = 1.5; p.maxDistance = 90; this.move(p, x, y, z); p.connect(this.bus); return p; }
  private move(p: PannerNode, x: number, y: number, z: number) { if (p.positionX) { const t = this.ctx!.currentTime; p.positionX.setTargetAtTime(x, t, 0.04); p.positionY.setTargetAtTime(y, t, 0.04); p.positionZ.setTargetAtTime(z, t, 0.04); } else p.setPosition(x, y, z); }
  /** أذن اللاعب عند الكاميرا. walls: من 0 مكان مفتوح إلى 1 زقاق بين مبانٍ. */
  listen(x: number, y: number, z: number, dx: number, dz: number, walls: number) {
    if (!this.ctx) return; const l = this.ctx.listener, t = this.ctx.currentTime;
    if (l.positionX) { l.positionX.setTargetAtTime(x, t, 0.03); l.positionY.setTargetAtTime(y, t, 0.03); l.positionZ.setTargetAtTime(z, t, 0.03); l.forwardX.setTargetAtTime(dx, t, 0.03); l.forwardZ.setTargetAtTime(dz, t, 0.03); l.forwardY.setTargetAtTime(0, t, 0.03); } else { l.setPosition(x, y, z); l.setOrientation(dx, 0, dz, 0, 1, 0); }
    this.echoG.gain.setTargetAtTime(this.sfxOn && !this.ducked ? walls * 0.3 : 0, t, 0.4); this.seaPan?.pan.setTargetAtTime(clamp(dz * 0.8, -0.8, 0.8), t, 0.3); // البحر غربًا دائمًا
  }
  /** أقرب أربع مركبات. shut: خلف مبنى فيصير الصوت مكتومًا. */
  cars(list: { x: number; z: number; v: number; low: number; shut: boolean }[]) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.motors.forEach((m, i) => { const c = list[i]; m.g.gain.setTargetAtTime(c && c.low ? (c.shut ? 0.1 : 0.2) + c.v * 0.012 : 0, t, 0.12); if (!c || !c.low) return; m.o.frequency.setTargetAtTime((24 + c.v * 5.5) * c.low, t, 0.08); m.f.frequency.setTargetAtTime(c.shut ? 170 : 420 + c.v * 45, t, 0.1); this.move(m.p, c.x, 0.7, c.z); });
  }
  /** زمور سيارة ثانية من مكانها: نبرات مختلفة، وأحيانًا زمّورين. */
  honk(x: number, z: number, kind: string) {
    if (!this.ctx) return; const t = this.ctx.currentTime, f = kind === 'tuktuk' ? 620 : kind === 'van' ? 330 : 430, p = this.at(x, z), n = Math.random() < 0.5 ? 2 : 1; for (let i = 0; i < n; i++) for (const k of [1, 1.26]) this.tone(f * k, n > 1 ? 0.13 : 0.34, 0.24, 'square', t + i * 0.2, f * k, p); setTimeout(() => p.disconnect(), 900);
  }
  step(x: number, z: number, soft: boolean) { if (!this.ctx) return; const p = this.at(x, z, 0); this.hit(soft ? 480 : 1500, soft ? 0.09 : 0.05, 0.34, 'bandpass', 0, p); setTimeout(() => p.disconnect(), 300); }
  /** الفرامل: صرير خفيف قبل الوقوف، واحتكاك العجل عند الفرملة القوية. */
  brakes(v: number, slow: number, skid: boolean) { if (!this.ctx) return; const t = this.ctx.currentTime; this.squeal.gain.setTargetAtTime(slow > 1.2 && v > 0.4 && v < 4.5 ? 0.05 * (1 - v / 5) : 0, t, 0.05); this.scrub.gain.setTargetAtTime(skid ? clamp(v / 12, 0.12, 0.5) : 0, t, 0.04); }
  /** زنبركات وخشب المقطورة، وقرقعة الأصناف. */
  creak(k: number) { if (!this.ctx) return; const f = 190 + Math.random() * 130; this.tone(f, 0.16, 0.05 * k, 'sawtooth', 0, f * 1.35); }
  rattle(k: number, n: number) { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < Math.min(5, 1 + n / 4); i++) this.hit(900 + Math.random() * 1900, 0.05, 0.16 * k, 'bandpass', t + 0.04 + Math.random() * 0.2); }
  /** كثافة الموسيقى بين 0 و1، تتبع ما يحدث في اللعب. */
  heat = 1; private warm = 1;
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
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime; this.sfx.gain.setTargetAtTime(this.sfxOn && !this.ducked ? this.sfxVol : 0, t, 0.08); this.mus.gain.setTargetAtTime(this.musicOn ? (this.ducked ? 0.15 : 0.325) * this.musicVol : 0, t, 0.2); }
  /** نبرة المحرك حسب المركبة؛ صفر يعني حوافر الحمار بدل المحرك. */
  pitch = 1; private hoof = 0; private gear = 1; private cut = 0;
  engine(v: number, gas: number, soft: number, on: boolean, dt: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, sp = Math.abs(v), tops = [0, 3.6, 7, 11, 17], up = this.gear < 4 && sp > tops[this.gear]!, down = this.gear > 1 && sp < tops[this.gear - 1]! * 0.78;
    // علبة غيارات: عند التبديل ينقطع السحب لحظة وتنزل اللفات
    if (up || down) { this.gear += up ? 1 : -1; this.cut = 0.22; if (on && this.pitch) this.hit(300, 0.06, 0.22); } this.cut = Math.max(0, this.cut - dt); if (this.cut) gas = 0; const gear = clamp(sp / tops[this.gear]!, 0, 1);
    this.rpm = damp(this.rpm, on ? 0.2 + gear * 0.62 + gas * 0.16 : 0, 5, dt);
    if (!this.pitch && on) { this.hoof += sp * dt; if (this.hoof > 0.62) { this.hoof = 0; this.hit(950 + Math.random() * 300, 0.05, 0.3, 'bandpass'); this.tone(210, 0.05, 0.12, 'sine', 0, 120); } }
    const f = (26 + this.rpm * 74) * (this.pitch || 1), loud = this.pitch ? 1 : 0;
    this.eng.o1.frequency.setTargetAtTime(f, t, 0.03); this.eng.o2.frequency.setTargetAtTime(f * 0.502, t, 0.03); this.eng.lfo.frequency.setTargetAtTime(f / 4, t, 0.05); this.eng.f.frequency.setTargetAtTime(150 + this.rpm * 560 + gas * 180, t, 0.05); this.eng.g.gain.setTargetAtTime(on ? (0.09 + gas * 0.07) * loud : 0, t, 0.06);
    this.road.g.gain.setTargetAtTime(clamp(sp / 15, 0, 1) * (0.1 + soft * 0.22), t, 0.08); this.road.f.frequency.setTargetAtTime(soft > 0.2 ? 1500 : 420 + sp * 22, t, 0.1);
  }
  horn(on: boolean) { if (this.ctx) this.hornG.gain.setTargetAtTime(on ? 0.13 : 0, this.ctx.currentTime, 0.012); }
  private hit(freq: number, dur: number, vol: number, type: BiquadFilterType = 'lowpass', at = 0, bus: AudioNode = this.sfx) { const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = Math.max(c.currentTime, at); s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = 1.2; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur); }
  private tone(freq: number, dur: number, vol: number, type: OscillatorType = 'triangle', at = 0, to = freq, bus: AudioNode = this.sfx) { const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), t = Math.max(c.currentTime, at); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02); }
  bump(f: number) { if (!this.ctx) return; this.hit(240, 0.22, 0.5 * f); this.tone(95, 0.18, 0.4 * f, 'sine', 0, 42); this.hit(1900, 0.09, 0.14 * f, 'bandpass', this.ctx.currentTime + 0.05); }
  crash() { if (!this.ctx) return; this.hit(700, 0.35, 0.7); this.hit(2800, 0.2, 0.3, 'bandpass'); this.tone(130, 0.25, 0.4, 'square', 0, 50); }
  splash(f: number) { if (!this.ctx) return; this.hit(1500, 0.4, 0.45 * f, 'bandpass'); this.hit(4200, 0.28, 0.25 * f, 'highpass', this.ctx.currentTime + 0.04); }
  /** أصوات الحمولات الغريبة. */
  chime(n: number) { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < n; i++) { this.tone(523, 0.9, 0.2, 'sine', t + i * 0.42); this.tone(1318, 0.5, 0.07, 'sine', t + i * 0.42); } }
  baa() { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < 9; i++) this.tone(330 + (i % 2) * 46 - i * 5, 0.09, 0.13, 'sawtooth', t + i * 0.062, 300 - i * 4); }
  flutter() { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < 9; i++) this.hit(900 + (i % 2) * 500, 0.05, 0.3, 'bandpass', t + i * 0.055); }
  buzz() { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < 5; i++) this.tone(190 + i * 13, 0.5, 0.06, 'sawtooth', t + i * 0.07, 230 - i * 8); }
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
      const i = this.beat, t = this.next + (i % 2 ? 0.018 : 0), k = drum[i % 8], bar = Math.floor(i / 8) % 16; if (i % 8 === 0) this.warm = damp(this.warm, this.heat, 1.4, 1); const w = this.warm;
      if (this.musicOn) {
        if (k === 'D') { const a = 0.35 + w * 0.65; this.tone(98, 0.24, 0.5 * a, 'sine', t, 58, this.mus); this.hit(180, 0.08, 0.3 * a, 'lowpass', t, this.mus); }
        if (k === 'T' && w > 0.2) this.hit(1700, 0.07, 0.34 * w, 'bandpass', t, this.mus);
        if (i % 2 && w > 0.5) this.hit(5200, 0.03, 0.1 * w, 'highpass', t, this.mus);
        const n = tune[i % 32]!; if (w > 0.8 && bar % 4 === 3 && i % 8 > 4) this.hit(1300 + (i % 8) * 160, 0.05, 0.2, 'bandpass', t, this.mus); // تعبئة طبلة
        if (n >= 0 && bar > 1 && (w > 0.7 ? bar % 8 < 6 : bar % 8 < 3)) { const f = D * 2 ** (hij[n]! / 12); this.tone(f * 2, 0.42, 0.2, 'triangle', t, f * 2, this.mus); this.tone(f, 0.5, 0.18, 'sawtooth', t, f, this.mus); }
        if (i % 8 === 0) this.tone(D / 2, E * 7, 0.2, 'triangle', t, D / 2, this.mus);
      }
      this.next += E; this.beat++;
    }
  }
}
