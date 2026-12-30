import { BRAND } from '../config/brand';
import { DIFFICULTY } from '../config/balance';
import type { Sound } from '../core/audio';
import { writeSave, type Difficulty, type QualityPref, type Save } from '../core/save';
import { ITEMS, PARCELS, type ItemKind, type ParcelKind } from '../data/aid';
import { SPEAKERS, type Speaker } from '../data/dialogue.ar';
import { cells, condition, crushed } from '../gameplay/cargo';
import type { Family } from '../gameplay/distribution';
import type { Game, Report, State } from '../gameplay/game';
import { icon } from './icons';

const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
/** أرقام غربية داخل نص عربي حتى تُقرأ بسرعة أثناء القيادة. */
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const MISSION = {
  title: 'أول توصيلة', line: 'خط الرمال', to: ['حارة البيّارة', 'حارة الميناء القديم'], aid: 'سلة غذائية جافة: رز، زيت، معلبات', note: 'صبح مشمس، والشارع مليان حفر',
};
const PRIORITY: Record<Family['priority'], string> = { '': '', elder: 'كبير بالسن', pregnant: 'حامل', mobility: 'صعوبة حركة' };

export class UI {
  dragging = false; inZone = false;
  private root: HTMLElement; private game: Game | null = null; private sayT = 0; private who: Speaker | null = null; private map!: CanvasRenderingContext2D; private mapT = 0; private mapW = 0; private lastGuide = ''; private loadBuilt = false; private countT = 0;
  constructor(root: HTMLElement, private save: Save, private sound: Sound) {
    this.root = root;
    root.innerHTML = `
<section class="screen load" data-s="boot"><div class="bootbox"><h1>${BRAND.game}</h1><p id="bootmsg">بنحمّل المقطورة…</p><div class="tapebar" role="progressbar" aria-label="التحميل"><i id="bootbar"></i></div></div></section>
<section class="screen menu" data-s="menu"><div class="side">
  <h1>${BRAND.game}</h1><p class="lead">سوق المقطورة، حافظ على الحمولة، وسلّم كل عيلة نصيبها.</p>
  <button class="tape" data-a="paper">يلا نشتغل</button>
  <div class="row"><button class="slip" data-a="settings">الإعدادات</button><button class="slip" data-a="about">عن اللعبة</button></div>
  <p class="best" id="best"></p></div></section>
<section class="screen paper" data-s="paper"><div class="ncr"><article class="sheet" aria-labelledby="mt">
  <header><div><h2 id="mt">ورقة مهمة</h2><p>مخزن ${BRAND.org}، ورقة رقم 1</p></div></header>
  <dl><div><dt>المهمة</dt><dd>${MISSION.title}، ${MISSION.line}</dd></div><div><dt>الوجهة</dt><dd>${MISSION.to.join('، وبعدها ')}</dd></div><div><dt>العائلات</dt><dd>12 عيلة</dd></div><div><dt>المعونة</dt><dd>${MISSION.aid}</dd></div><div><dt>الظرف</dt><dd>${MISSION.note}</dd></div></dl>
  <ol class="steps"><li>رتّب الحمولة</li><li>سوق بالراحة</li><li>وزّع حسب البطاقة</li></ol>
  <p class="fict">المخزن ونقاط التوزيع من خيال اللعبة، ومش مواقع حقيقية.</p>
  <div class="stamp" aria-hidden="true">صادر<br>من المخزن</div></article></div>
  <div class="actions"><button class="tape" data-a="loading">استلم وحمّل</button><button class="slip" data-a="menu">رجوع</button></div></section>
<section class="screen loading" data-s="loading"><div class="tray"><header><h2>حمّل المقطورة</h2><p id="loadhelp"></p></header>
  <div class="goods" id="goods" role="group" aria-label="الأصناف"></div>
  <div class="balance"><div class="scale" role="img" id="scaleimg"><div class="deck" id="deck"></div><i class="com" id="com"></i><b>قدّام</b><b>ورا</b></div><ul id="advice" aria-live="polite"></ul></div>
  <div class="row"><button class="slip" data-a="auto">رتّبها عني</button><button class="slip" data-a="rotate" id="rot">${icon.rotate}<span>لفّ الشوال</span></button></div>
  <button class="tape" data-a="drive" id="go" disabled>يلا نطلع</button></div></section>
<section class="screen hud" data-s="drive"><div class="topright"><button class="round" data-a="pause" aria-label="إيقاف مؤقت">${icon.pause}</button><button class="round" data-a="camera" aria-label="غيّر الكاميرا">${icon.camera}</button></div>
  <div class="guide"><span id="garrow">${icon.straight}</span><div><strong id="gdist"></strong><span id="gname"></span></div></div>
  <div class="gauges"><div class="g" id="g-cargo"><span>${icon.box}</span><div><i></i></div><b></b><span class="sr">سلامة الحمولة</span></div><div class="g" id="g-trust"><span>${icon.trust}</span><div><i></i></div><b></b><span class="sr">ثقة الأهالي</span></div></div>
  <canvas id="map" width="300" height="300" role="img" aria-label="خريطة الطريق"></canvas>
  <div class="speed"><b id="spd">0</b><span>كم/س</span></div>
  <p class="alert" id="alert" role="status"></p>
  <div class="pads" dir="ltr" id="pads"><div class="pad steer"><button class="pb wide" data-btn="reverse" aria-label="رجوع">${icon.reverse}</button><button class="pb" data-btn="left" aria-label="يسار">${icon.left}</button><button class="pb" data-btn="right" aria-label="يمين">${icon.right}</button></div><div class="pad go"><button class="pb sm" data-btn="horn" aria-label="زمور">${icon.horn}</button><button class="pb" data-btn="brake" aria-label="فرامل">${icon.brake}</button><button class="pb gas" data-btn="gas" aria-label="بنزين">${icon.gas}</button></div></div></section>
<section class="screen serve" data-s="serve"><div class="tray"><div class="cardwrap" id="card" aria-live="polite"></div><div class="parcels" id="parcels" role="group" aria-label="اختار الطرد"></div></div></section>
<section class="screen report" data-s="report"><div class="ncr"><article class="sheet" id="report"></article></div><div class="actions"><button class="tape" data-a="paper">عيد المشوار</button><button class="slip" data-a="menu">القائمة</button><span id="links"></span></div></section>
<div class="bubble" id="bubble" hidden><b></b><p></p></div>
<dialog id="dlg"></dialog>`;
    root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b) this.act(b.dataset.a!, b); });
    this.map = $<HTMLCanvasElement>('#map').getContext('2d')!;
    const pr = $('#parcels'); pr.innerHTML = (Object.keys(PARCELS) as ParcelKind[]).map((k, i) => `<button class="parcel p-${k}" data-a="give" data-k="${k}"><span class="pic">${this.parcelPic(k)}</span><span><b>${PARCELS[k].name}</b><small>${PARCELS[k].hint}</small></span><kbd>${i + 1}</kbd></button>`).join('');
    addEventListener('keydown', (e) => { if (this.game?.state === 'serve' && /^Digit[1-4]$/.test(e.code)) this.game.give((Object.keys(PARCELS) as ParcelKind[])[+e.code[5]! - 1]!); });
    const touch = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) touch(); addEventListener('touchstart', touch, { once: true, passive: true });
    document.body.classList.toggle('swap', save.settings.swap);
    if (BRAND.donate || BRAND.site) $('#links').innerHTML = [BRAND.site && `<a class="slip" href="${BRAND.site}" rel="noopener">موقع ${BRAND.org}</a>`, BRAND.donate && `<a class="slip" href="${BRAND.donate}" rel="noopener">تبرّع</a>`].filter(Boolean).join('');
    const dlg = $<HTMLDialogElement>('#dlg'); dlg.addEventListener('close', () => { if (this.game?.paused) this.game.togglePause(); });
  }
  private parcelPic(k: ParcelKind) {
    const big = k === 'large', x = big ? 6 : 12, w = big ? 44 : 32, h = big ? 34 : 25, y = 46 - h, c = 28;
    const mark = k === 'infant' ? `<path d="M${c - 5} ${y + 7}h10v3l3 4v13h-16v-13l3-4z" fill="#fff"/><path d="M${c - 8} ${y + 18}h16v5h-16z" fill="#7fb4d8"/>` : k === 'diabetic' ? `<path d="M${c} ${y + 5}s8 8 8 13a8 8 0 0 1-16 0c0-5 8-13 8-13z" fill="#fff"/><path d="M${c - 4} ${y + 18}h8M${c} ${y + 14}v8" stroke="#b8264f" stroke-width="2.600"/>` : `<rect x="${c - 8}" y="${y + 9}" width="16" height="11" fill="#fff"/><rect x="${c - 5}" y="${y + 12}" width="10" height="2.500" fill="#0f6d67"/>`;
    return `<svg viewBox="0 0 56 52" aria-hidden="true"><path d="M${x} ${y}h${w}v${h}h-${w}z" fill="#c4965f"/><path d="M${x} ${y}h${w}v6h-${w}z" fill="#a97c48"/><path d="M${c - 4} ${y}h8v${h}h-8z" fill="#e6d2a8"/>${mark}</svg>`;
  }
  attach(g: Game) { this.game = g; this.input(g); }
  private input(g: Game) { g.input.bind($('#pads')); }
  progress(p: number, msg?: string) { $('#bootbar').style.transform = `scaleX(${p})`; if (msg) $('#bootmsg').textContent = msg; }

  act(a: string, el?: HTMLElement) {
    const g = this.game; if (!g) return; this.sound.start();
    if (a !== 'give' && a !== 'auto') this.sound.tap();
    if (a === 'paper') g.toPaper(); else if (a === 'loading') g.toLoading(); else if (a === 'menu') { $<HTMLDialogElement>('#dlg').close(); g.toMenu(); } else if (a === 'auto') g.arrange(); else if (a === 'rotate') g.rotate(); else if (a === 'drive') g.startDrive(); else if (a === 'pause') g.togglePause(); else if (a === 'camera') g.toggleCamera();
    else if (a === 'give') g.give(el!.dataset.k as ParcelKind); else if (a === 'settings') this.settings(); else if (a === 'about') this.about(); else if (a === 'close') $<HTMLDialogElement>('#dlg').close();
    else if (a === 'recover') { $<HTMLDialogElement>('#dlg').close(); g.recover(); } else if (a === 'restart') { $<HTMLDialogElement>('#dlg').close(); g.toPaper(); }
  }
  show(s: State, g: Game) {
    document.body.dataset.state = s; this.root.querySelectorAll<HTMLElement>('.screen').forEach((e) => { const on = e.dataset.s === s; e.classList.toggle('on', on); e.inert = !on; });
    $('#bubble').hidden = true; this.sayT = 0;
    if (s === 'menu') { const b = this.save.stars[g.level.id]; $('#best').textContent = b ? `أحسن نتيجة إلك: ${b.best} من 100، ومعك ${this.save.points} نقطة أثر` : ''; }
    if (s === 'loading') { this.loadBuilt = false; this.loading(g); }
    if (s === 'drive') { this.lastGuide = ''; this.countT = 0; }
    const f = this.root.querySelector<HTMLElement>('.screen.on .tape:not([disabled])'); if (s !== 'drive' && s !== 'serve') f?.focus({ preventScroll: true });
  }
  // ---- التحميل
  loading(g: Game) {
    const kinds = [...new Set(g.items.map((i) => i.kind))], box = $('#goods');
    if (!this.loadBuilt) {
      this.loadBuilt = true;
      box.innerHTML = kinds.map((k) => `<button class="good" data-k="${k}"><span class="gp gp-${k}"></span><span class="gt"><b>${ITEMS[k].name}</b><small>${ITEMS[k].note}</small></span><i></i></button>`).join('');
      box.querySelectorAll<HTMLElement>('.good').forEach((b) => { const k = b.dataset.k as ItemKind; b.addEventListener('pointerdown', (e) => { g.select(k); if (g.selected?.kind === k) { this.dragging = true; b.releasePointerCapture?.(e.pointerId); } }); b.addEventListener('click', (e) => { if (e.detail === 0) g.select(k); this.dragging = false; }); });
    }
    for (const b of box.querySelectorAll<HTMLButtonElement>('.good')) { const k = b.dataset.k as ItemKind, left = g.items.filter((i) => i.kind === k && !i.placed).length; $('i', b).textContent = left ? `${left}` : '✓'; b.classList.toggle('sel', g.selected?.kind === k); b.setAttribute('aria-pressed', String(g.selected?.kind === k)); b.disabled = !left; b.setAttribute('aria-label', `${ITEMS[k].name}، ضايل ${left}`); }
    $('#deck').innerHTML = Array.from({ length: 15 }, (_, i) => { const x = i % 3, y = Math.floor(i / 3), st = g.items.filter((q) => q.placed && cells(q).some(([a, b]) => a === x && b === y)), top = st.sort((a, b) => b.z - a.z)[0]; return `<span class="${top ? `t-${top.kind}` : ''}">${st.length > 1 ? st.length : ''}</span>`; }).join('');
    const l = g.loadInfo, c = $('#com'), any = l.mass > 0; c.style.opacity = any ? '1' : '0'; c.style.left = `${50 - l.side * 46}%`; c.style.top = `${50 - l.front * 44}%`;
    const tips: [boolean, string][] = []; const bad = g.items.filter((i) => i.placed && crushed(g.items, i)).length;
    if (any) {
      if (bad) tips.push([false, 'في زيت تحت إشي ثقيل']);
      if (Math.abs(l.side) > 0.16) tips.push([false, l.side > 0 ? 'الحمولة مايلة شمال' : 'الحمولة مايلة يمين']);
      if (l.front < -0.12) tips.push([false, 'الوزن ورا، جرّه لقدّام']);
      if (l.cg > 1.32) tips.push([false, 'الثقيل عالي، بيزيد خطر الانقلاب']);
      if (!tips.length) tips.push([true, 'الوزن موزّع مزبوط']);
    }
    $('#advice').innerHTML = tips.map(([ok, t]) => `<li class="${ok ? 'ok' : 'warn'}">${ok ? '✓' : '!'} ${t}</li>`).join('') || '<li>النقطة الحمرا هي مركز الوزن</li>';
    $('#loadhelp').textContent = g.allPlaced ? 'كله محمّل. انقر على أي كرتونة إذا بدك تنقلها.' : g.selected ? `وين نحط ${ITEMS[g.selected.kind].name}؟ انقر على المقطورة أو اسحب.` : 'اختار صنف، وبعدين انقر على المقطورة.';
    $<HTMLButtonElement>('#go').disabled = !g.allPlaced; $<HTMLButtonElement>('#rot').disabled = g.selected?.kind !== 'rice'; $('#rot').setAttribute('aria-pressed', String(g.rot));
  }
  // ---- التوزيع
  card(f: Family | null, i: number, n: number) {
    const c = $('#card'); document.body.classList.remove('stamped'); $('#parcels').querySelectorAll('.parcel').forEach((p) => p.classList.remove('yes', 'no')); this.lockParcels(!f);
    if (!f) { c.innerHTML = '<div class="fam wait"><p>سمر بتفتح دفتر البطاقات…</p></div>'; return; }
    const people = Array.from({ length: Math.min(f.size, 10) }, () => icon.person).join('');
    c.innerHTML = `<div class="fam"><header><h2>${f.name}</h2><span>${i} من ${n}</span></header><div class="ppl" aria-label="${f.size} أفراد"><b>${f.size}</b><span>عدد الأفراد</span><div>${people}</div></div><ul class="tags">${f.infant ? `<li>${icon.baby}عندهم رضيع</li>` : ''}${f.diabetic ? `<li>${icon.sugar}مريض سكري</li>` : ''}${f.priority ? `<li class="pri">${icon.cane}أولوية: ${PRIORITY[f.priority]}</li>` : ''}${!f.infant && !f.diabetic && !f.priority ? '<li class="none">ما في ملاحظات</li>' : ''}</ul><div class="ct"><i></i></div><div class="seal" aria-hidden="true">تم التسليم</div></div>`;
  }
  private lockParcels(v: boolean) { $('#parcels').querySelectorAll<HTMLButtonElement>('.parcel').forEach((b) => (b.disabled = v)); }
  cardTime(k: number) { const i = this.root.querySelector<HTMLElement>('.ct i'); if (i) { i.parentElement!.style.visibility = k < 0 ? 'hidden' : 'visible'; i.style.transform = `scaleX(${Math.max(0, k)})`; } }
  stamp(ok: boolean, k: ParcelKind, want: ParcelKind) { this.lockParcels(true); const p = $('#parcels'); $(`.p-${want}`, p).classList.add('yes'); if (!ok) $(`.p-${k}`, p).classList.add('no'); $('.seal').textContent = ok ? 'تم التسليم' : 'بدّلناها'; document.body.classList.add('stamped'); }
  // ---- أثناء القيادة
  flash(k: 'cargo' | 'trust') { const e = $(`#g-${k}`); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); }
  say(who: Speaker, text: string) { const b = $('#bubble'); $('b', b).textContent = SPEAKERS[who]; $('p', b).textContent = text; b.hidden = false; this.who = who; this.sayT = 1.6 + text.length * 0.055; this.placeBubble(); }
  private placeBubble() {
    const b = $('#bubble'), p = this.who && this.game?.headOf(this.who); b.classList.toggle('dock', !p);
    if (!p) { b.style.transform = ''; return; }
    const w = b.offsetWidth, h = b.offsetHeight, drive = document.body.dataset.state === 'drive', port = innerWidth < innerHeight;
    // أثناء القيادة تجلس الفقاعة بجانب أبو العبد حتى لا تحجب الطريق
    b.classList.toggle('beside', drive);
    let x = p.x - w / 2, y = p.y - h - 12;
    if (drive) { x = port ? (innerWidth - w) / 2 : p.x + 70; y = port ? 276 : p.y - h / 2 + 20; }
    const tray = this.root.querySelector<HTMLElement>('.screen.on .tray')?.getBoundingClientRect(), right = tray && !port ? tray.left : innerWidth; if (tray && port) y = Math.min(y, tray.top - h - 24);
    b.style.transform = `translate(${Math.round(Math.min(right - w - 10, Math.max(10, x)))}px, ${Math.round(Math.max(12, y))}px)`;
  }
  frame(g: Game, dt: number) {
    if (this.sayT > 0) { if (!g.paused) this.sayT -= dt; if (this.sayT <= 0) $('#bubble').hidden = true; else this.placeBubble(); }
    if (g.state !== 'drive') return;
    this.countT -= dt; if (this.countT > 0) return; this.countT = 0.1;
    const set = (id: string, v: number) => { const e = $(id); $('i', e).style.transform = `scaleX(${v / 100})`; $('b', e).textContent = `${Math.round(v)}`; e.classList.toggle('low', v < 60); };
    set('#g-cargo', condition(g.items) * 100); set('#g-trust', g.trust); $('#spd').textContent = String(Math.round(Math.abs(g.body.v) * 3.6));
    const t = g.nav.nextTurn(g.navS), d = g.distance, near = d < 26, a = near ? 'park' : t && t.dist < 90 ? (t.dir > 0 ? 'turnL' : 'turnR') : 'straight';
    const txt = near ? 'اوقف جوّا الأصفر' : a === 'turnR' ? `يمين بعد ${Math.round(t!.dist / 5) * 5} م` : a === 'turnL' ? `يسار بعد ${Math.round(t!.dist / 5) * 5} م` : 'خليك دغري';
    if (this.lastGuide !== a) { this.lastGuide = a; $('#garrow').innerHTML = icon[a as 'park']; } $('#gdist').textContent = txt; $('#gname').textContent = near ? g.level.stops[g.leg]!.name : `${g.level.stops[g.leg]!.name}، ${Math.round(d / 10) * 10} م`;
    const al = g.autoBrake ? 'في ناس قدّامك، فرملنا لحالنا' : this.inZone && Math.abs(g.body.v) > 0.6 ? 'هون! دوس فرامل' : g.body.jack ? 'المقطورة انثنت، اطلع لقدّام' : g.body.tip > 0.72 ? 'خفّف، المقطورة بتميل' : g.nav.length - g.navS > 30 && g.seconds < 9 && Math.abs(g.body.v) < 0.5 ? (document.body.classList.contains('touch') ? 'اضغط زر البنزين لتبدأ' : 'اضغط السهم ↑ لتبدأ، والأسهم للّف') : '';
    const e = $('#alert'); if (e.textContent !== al) e.textContent = al;
    if ((this.mapT = (this.mapT + 1) % 2) === 0) this.drawMap(g);
  }
  private drawMap(g: Game) {
    const c = this.map, m = g.minimap, px = Math.round(c.canvas.clientWidth * Math.min(2, devicePixelRatio)); if (px && px !== this.mapW) { c.canvas.width = c.canvas.height = this.mapW = px; }
    const S = c.canvas.width, k = S / 230, b = m.body; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.fillStyle = 'rgba(18,38,42,.82)'; c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, 7); c.fill(); c.save(); c.clip();
    c.translate(S / 2, S * 0.62); c.rotate(b.h + Math.PI); c.scale(k, k); c.translate(-b.x, -b.z); c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = '#7f9797'; for (const e of m.roads.edges) { c.lineWidth = e.hw * 1.7; c.beginPath(); e.pts.forEach((p) => c.lineTo(p[0], p[1])); c.stroke(); }
    c.strokeStyle = '#ffd76a'; c.lineWidth = 6; c.beginPath(); m.nav.pts.forEach((p) => c.lineTo(p[0], p[1])); c.stroke();
    if (m.site) { c.fillStyle = '#fff'; c.beginPath(); c.arc(m.site.pose.x, m.site.pose.z, 10, 0, 7); c.fill(); c.fillStyle = '#b8264f'; c.beginPath(); c.arc(m.site.pose.x, m.site.pose.z, 6.5, 0, 7); c.fill(); }
    c.restore(); c.save(); c.translate(S / 2, S * 0.62); c.scale(k, k); c.fillStyle = '#fff'; c.strokeStyle = '#12262a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  // ---- التقرير
  report(r: Report) {
    const d = [['سلامة الحمولة', r.cargo, 40], ['دقة التوزيع', r.accuracy, 30], ['ثقة الأهالي', r.trust, 20], ['الوقت', r.time, 10]] as const;
    const t = Object.entries({ 3: 'ولا أروع! الحارة كلها بتحكي عن سواقتك.', 2: 'شغل نظيف، والكل أخذ نصيبه.', 1: 'وصلت، والمرة الجاي بتكون أهدى.', 0: 'العائلات أخذت حصتها. جرّب مرة ثانية بهداوة.' }).find(([k]) => +k === r.stars)![1];
    const quote = r.stars === 3 ? ['أبو نبيل', 'العدس وصل حبّ حبّ، بكرا المجدّرة عندي.'] : r.stars === 2 ? ['أم سعيد', 'الترتيب حلو، ما حدا وقف زيادة عن حدا.'] : ['أبو نبيل', 'المهم وصلتوا بالسلامة، والباقي بيتصلّح.'];
    $('#report').innerHTML = `<header><div><h2>تقرير الميدان</h2><p>${MISSION.line}، ${MISSION.title}</p></div><p class="tot"><b>${r.total}</b><span>من 100</span></p></header>
<div class="stars" role="img" aria-label="${r.stars} من 3 نجوم">${[1, 2, 3].map((i) => `<span class="${i <= r.stars ? 'on' : ''}" style="--i:${i}">${icon.star}</span>`).join('')}</div><p class="verdict">${t}</p>
<table><caption class="sr">تفصيل النتيجة</caption>${d.map(([n, v, m]) => `<tr><th scope="row">${n}</th><td class="bar"><i style="--v:${v / m}"></i></td><td>${v} من ${m}</td></tr>`).join('')}</table>
<ul class="facts"><li>${r.served} عيلة استلمت، و${r.correct} منها من أول مرة</li><li>${r.spoiled ? `${r.spoiled} أصناف تلفت، وعوّضناها برحلة تكميلية` : 'ولا صنف تلف'}</li><li>الوقت ${mmss(r.seconds)}، و+${r.points} نقطة أثر</li></ul>
<blockquote><p>«${quote[1]}»</p><cite>${quote[0]}، من أهل الحارة</cite></blockquote>`;
  }
  // ---- النوافذ
  private open(html: string) { const d = $<HTMLDialogElement>('#dlg'); d.innerHTML = html; if (!d.open) d.showModal(); return d; }
  pause(on: boolean) { const d = $<HTMLDialogElement>('#dlg'); if (!on) { if (d.open) d.close(); return; } this.open(`<h2>وقفة شاي</h2><div class="stack"><button class="tape" data-a="close">كمّل المشوار</button><button class="slip" data-a="recover">رجّعني عالطريق</button><button class="slip" data-a="restart">ابدأ من الأول</button><button class="slip" data-a="menu">القائمة الرئيسية</button></div><div class="mini">${this.toggles()}</div>`); this.wire(d); }
  private toggles() { const s = this.save.settings; return `<label><input type="checkbox" data-k="music" ${s.music ? 'checked' : ''}><span>موسيقى</span></label><label><input type="checkbox" data-k="sfx" ${s.sfx ? 'checked' : ''}><span>مؤثرات</span></label>`; }
  private wire(d: HTMLElement) {
    d.onchange = (e) => {
      const t = e.target as HTMLInputElement, s = this.save.settings, k = t.dataset.k ?? t.name;
      if (k === 'music') s.music = this.sound.musicOn = t.checked; if (k === 'sfx') s.sfx = this.sound.sfxOn = t.checked; if (k === 'swap') { s.swap = t.checked; document.body.classList.toggle('swap', s.swap); }
      if (k === 'difficulty') s.difficulty = t.value as Difficulty; if (k === 'quality') { s.quality = t.value as QualityPref; writeSave(this.save); location.reload(); }
      this.sound.apply(); writeSave(this.save);
    };
  }
  private settings() {
    const s = this.save.settings, r = <T extends string>(name: string, cur: T, o: [T, string, string?][]) => o.map(([v, t, n]) => `<label class="opt"><input type="radio" name="${name}" value="${v}" ${v === cur ? 'checked' : ''}><span><b>${t}</b>${n ? `<small>${n}</small>` : ''}</span></label>`).join('');
    const d = this.open(`<h2>الإعدادات</h2><fieldset><legend>الصعوبة</legend>${r('difficulty', s.difficulty, (Object.keys(DIFFICULTY) as Difficulty[]).map((k) => [k, DIFFICULTY[k].name, DIFFICULTY[k].note]))}</fieldset><fieldset class="four"><legend>جودة الصورة</legend>${r('quality', s.quality, [['auto', 'تلقائي'], ['low', 'خفيفة'], ['medium', 'وسط'], ['high', 'عالية']])}</fieldset><fieldset><legend>الصوت والتحكم</legend><div class="mini">${this.toggles()}<label><input type="checkbox" data-k="swap" ${s.swap ? 'checked' : ''}><span>بدّل جهة الأزرار</span></label></div></fieldset><button class="tape" data-a="close">تمام</button>`); this.wire(d);
  }
  private about() { this.open(`<h2>عن اللعبة</h2><p>لعبة عن فريق ميداني بيوصّل المعونة لأهل الحارة، باسم ${BRAND.org}. الناس والعائلات فيها من الخيال.</p><p><b>المخزن ونقاط التوزيع مش مواقع حقيقية.</b> لا تعتمد عليها للوصول لأي مساعدة.</p><p>شكل الشوارع من <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© المساهمون في OpenStreetMap</a>، والمباني والمحلات من تأليف اللعبة.</p><p class="keys"><b>على الكمبيوتر:</b> الأسهم أو WASD للسواقة، Space فرامل، H زمور، C كاميرا، R رجوع للطريق، Esc إيقاف.</p><button class="tape" data-a="close">رجوع</button>`); }
  fatal(kind: 'nogl' | 'lost' | 'load') { const m = { nogl: ['المتصفح ما بيدعم الرسم ثلاثي الأبعاد', 'فعّل WebGL أو جرّب متصفح أحدث، مثل Chrome أو Safari.'], lost: ['الصورة انقطعت', 'الجهاز أوقف الرسم مؤقتًا. حاول مرة ثانية، وإذا تكرّرت اختار جودة خفيفة.'], load: ['ما كمّل التحميل', 'تأكّد من الشبكة وحاول مرة ثانية.'] }[kind]; document.body.dataset.state = 'fatal'; const f = document.createElement('div'); f.className = 'fatal'; f.setAttribute('role', 'alert'); f.innerHTML = `<h2>${m[0]}</h2><p>${m[1]}</p><button class="tape">حاول مرة ثانية</button>`; f.querySelector('button')!.onclick = () => location.reload(); document.body.append(f); f.querySelector('button')!.focus(); }
}
