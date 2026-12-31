import { BRAND } from '../config/brand';
import { BALANCE, DIFFICULTY } from '../config/balance';
import { LINE_IDS, type LineId } from '../data/lines';
import STRIP from '../data/strip.json';
import type { Sound } from '../core/audio';
import { exportSave, importSave, writeSave, type Difficulty, type QualityPref, type Save } from '../core/save';
import { AID, ITEMS, type AidType, type ItemKind, type ParcelSpec, type Rule } from '../data/aid';
import { LINES, MISSION_IDS, MISSIONS, type MissionId } from '../data/strings.ar';
import { TRAILERS, UPGRADE_PRICES, UPGRADES, VEHICLES, type TrailerId, type UpgradeId, type VehicleId } from '../data/vehicles';
import { DIALOGUE, SPEAKERS, type Neighbour, type Speaker } from '../data/dialogue.ar';
import { cells, condition, crushed } from '../gameplay/cargo';
import { buy, lineOpen, lineStars, nextMission, priceOf, unlocked, type Good } from '../gameplay/progress';
import type { Family } from '../gameplay/distribution';
import type { Game, Report, State } from '../gameplay/game';
import { icon } from './icons';

const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
/** أرقام غربية داخل نص عربي حتى تُقرأ بسرعة أثناء القيادة. */
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** تمييز العدد بالعامية: عيلة، عيلتين، 3 عائلات، 12 عيلة. */
const fams = (n: number) => (n === 1 ? 'عيلة' : n === 2 ? 'عيلتين' : n < 11 ? `${n} عائلات` : `${n} عيلة`);
/** جملة الجيران حسب المعونة عند ثلاث نجوم. */
const REPORT3: Record<AidType, string> = { dry: 'العدس وصل حبّ حبّ، بكرا المجدّرة عندي.', flour: 'الطحين ناشف زي الورد، الليلة في خبز طابون.', hot: 'البخار لسا طالع! نادوا عالأولاد.', bread: 'الخبز لسا سخن، والشاي عالنار.', veg: 'بندورة بتلمع! بدها صحن سلطة.', water: 'الجالونات انعبّت، وسقينا النعنع كمان.', milk: 'العلبة الصح للعمر الصح، تسلم إيدك.', gift: 'الأولاد علّقوا الفانوس قبل ما نشكرك.' };
type Tab = 'vehicle' | 'trailer' | 'upgrade';
const PRIORITY: Record<Family['priority'], string> = { '': '', elder: 'كبير بالسن', pregnant: 'حامل', mobility: 'صعوبة حركة' };

export class UI {
  dragging = false; inZone = false; private tab: Tab = 'vehicle'; private eye: { vehicle: VehicleId; trailer: TrailerId } = { vehicle: 'pickup', trailer: 'open' };
  private root: HTMLElement; private game: Game | null = null; private sayT = 0; private who: Speaker | null = null; private map!: CanvasRenderingContext2D; private mapT = 0; private mapW = 0; private lastGuide = ''; private loadBuilt = false; private countT = 0;
  constructor(root: HTMLElement, private save: Save, private sound: Sound) {
    this.root = root;
    root.innerHTML = `
<section class="screen load" data-s="boot"><div class="bootbox"><h1>${BRAND.game}</h1><p id="bootmsg">بنحمّل المقطورة…</p><div class="tapebar" role="progressbar" aria-label="التحميل"><i id="bootbar"></i></div></div></section>
<section class="screen menu" data-s="menu"><div class="side">
  <h1>${BRAND.game}</h1><p class="lead">سوق المقطورة، حافظ على الحمولة، وسلّم كل عيلة نصيبها.</p>
  <button class="tape" data-a="paper">يلا نشتغل</button>
  <div class="row"><button class="slip" data-a="book">خريطة القطاع</button><button class="slip" data-a="garage">الكراج</button></div>
  <div class="row"><button class="slip" data-a="settings">الإعدادات</button><button class="slip" data-a="about">عن اللعبة</button></div>
  <p class="best" id="best"></p></div></section>
<section class="screen paper" data-s="paper"><div class="ncr"><article class="sheet" id="paper" aria-labelledby="mt"></article></div>
  <div class="actions"><button class="tape" data-a="loading">استلم وحمّل</button><button class="slip" data-a="book">الخريطة</button></div></section>
<section class="screen paper" data-s="book"><div class="ncr"><article class="sheet" id="book"></article></div><div class="actions"><button class="slip" data-a="menu">رجوع</button></div></section>
<section class="screen garage" data-s="garage"><div class="tray" id="garage"></div></section>
<section class="screen paper" data-s="extra"><div class="ncr"><article class="sheet" id="extra"></article></div><div class="actions"><button class="tape" data-a="extra">وصّلها بنفسك</button><button class="slip" data-a="send">خلّي حمّودة يوصلها</button></div></section>
<section class="screen loading" data-s="loading"><div class="tray"><header><h2>حمّل المقطورة</h2><p id="loadhelp"></p></header>
  <div class="goods" id="goods" role="group" aria-label="الأصناف"></div>
  <div class="balance"><div class="scale" role="img" id="scaleimg"><div class="deck" id="deck"></div><i class="com" id="com"></i><b>قدّام</b><b>ورا</b></div><ul id="advice" aria-live="polite"></ul></div>
  <div class="row"><button class="slip" data-a="auto" id="auto">رتّبها عني</button><button class="slip" data-a="rotate" id="rot">${icon.rotate}<span>لفّه</span></button></div>
  <button class="tape" data-a="drive" id="go" disabled>يلا نطلع</button></div></section>
<section class="screen hud" data-s="drive"><div class="topright"><button class="round" data-a="pause" aria-label="إيقاف مؤقت">${icon.pause}</button><button class="round" data-a="camera" aria-label="غيّر الكاميرا">${icon.camera}</button></div>
  <div class="guide"><span id="garrow">${icon.straight}</span><div><strong id="gdist"></strong><span id="gname"></span></div></div>
  <div class="gauges"><div class="g" id="g-cargo"><span>${icon.box}</span><div><i></i></div><b></b><span class="sr">سلامة الحمولة</span></div><div class="g" id="g-trust"><span>${icon.trust}</span><div><i></i></div><b></b><span class="sr">ثقة الأهالي</span></div>
  <div class="g" id="g-heat" hidden><span>${icon.heat}</span><div><i></i></div><b></b><span class="sr">حرارة الوجبات</span></div><div class="g" id="g-calm" hidden><span>${icon.wave}</span><div><i></i></div><b></b><span class="sr">هدوء الميّ في الخزان</span></div><div class="g" id="g-energy" hidden><span>${icon.energy}</span><div><i></i></div><b></b><span class="sr">نشاط نعناع</span></div></div>
  <canvas id="map" width="300" height="300" role="img" aria-label="خريطة الطريق"></canvas>
  <div class="speed"><b id="spd">0</b><span>كم/س</span></div>
  <p class="alert" id="alert" role="status"></p>
  <div class="pads" dir="ltr" id="pads"><div class="pad steer"><button class="pb wide" data-btn="reverse" aria-label="رجوع">${icon.reverse}</button><button class="pb" data-btn="left" aria-label="يسار">${icon.left}</button><button class="pb" data-btn="right" aria-label="يمين">${icon.right}</button></div><div class="pad go"><button class="pb sm" data-btn="horn" aria-label="زمور">${icon.horn}</button><button class="pb" data-btn="brake" aria-label="فرامل">${icon.brake}</button><button class="pb gas" data-btn="gas" aria-label="بنزين">${icon.gas}</button></div></div></section>
<section class="screen serve" data-s="serve"><div class="tray"><div class="cardwrap" id="card" aria-live="polite"></div><div class="parcels" id="parcels" role="group" aria-label="اختار الطرد"></div></div></section>
<section class="screen report" data-s="report"><div class="ncr"><article class="sheet" id="report"></article></div><div class="actions"><button class="tape" data-a="next">المهمة الجاية</button><button class="slip" data-a="again">عيد المشوار</button><button class="slip" data-a="menu">القائمة</button><span id="links"></span></div></section>
<div class="bubble" id="bubble" hidden><b></b><p></p></div>
<dialog id="dlg"></dialog>`;
    root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b) this.act(b.dataset.a!, b); });
    this.map = $<HTMLCanvasElement>('#map').getContext('2d')!;
    addEventListener('keydown', (e) => { const g = this.game; if (g?.state === 'serve' && /^Digit[1-4]$/.test(e.code)) g.give(AID[g.level.aid].parcels[+e.code[5]! - 1]!.rule); });
    const touch = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) touch(); addEventListener('touchstart', touch, { once: true, passive: true });
    document.body.classList.toggle('swap', save.settings.swap);
    if (BRAND.donate || BRAND.site) $('#links').innerHTML = [BRAND.site && `<a class="slip" href="${BRAND.site}" rel="noopener">موقع ${BRAND.org}</a>`, BRAND.donate && `<a class="slip" href="${BRAND.donate}" rel="noopener">تبرّع</a>`].filter(Boolean).join('');
    const dlg = $<HTMLDialogElement>('#dlg'); dlg.addEventListener('close', () => { if (this.game?.paused) this.game.togglePause(); });
  }
  private parcelPic(k: Rule, i: number) {
    const big = k === 'large', x = big ? 6 : 12, w = big ? 44 : 32, h = big ? 34 : 25, y = 46 - h, c = 28, line = 'fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"';
    const bottle = `<path d="M${c - 5} ${y + 7}h10v3l3 4v13h-16v-13l3-4z" fill="#fff"/><path d="M${c - 8} ${y + 18}h16v5h-16z" fill="#7fb4d8"/>`;
    const mark = k === 'infant' ? bottle : k === 'young' || k === 'older' ? `${bottle}<text x="${c}" y="${y + 20}" text-anchor="middle" font-size="13" font-weight="700" fill="#12262a">${i + 1}</text>`
      : k === 'diabetic' ? `<path d="M${c} ${y + 5}s8 8 8 13a8 8 0 0 1-16 0c0-5 8-13 8-13z" fill="#fff"/><path d="M${c - 4} ${y + 18}h8M${c} ${y + 14}v8" stroke="#b8264f" stroke-width="2.600"/>`
      : k === 'elder' ? `<path ${line} d="M${c - 3} ${y + 23}V${y + 10}a4 4 0 0 1 8 0v2"/>` : k === 'mobility' ? `<path ${line} d="M${c - 9} ${y + 14}l9-7 9 7v9h-18zM${c - 2} ${y + 23}v-6h4v6"/>` : k === 'pregnant' ? `<path d="M${c} ${y + 23}s-9-5-9-11a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 6-9 11-9 11z" fill="#fff"/>`
      : `<rect x="${c - 8}" y="${y + 9}" width="16" height="11" fill="#fff"/><rect x="${c - 5}" y="${y + 12}" width="10" height="2.500" fill="#0f6d67"/>`;
    return `<svg viewBox="0 0 56 52" aria-hidden="true"><path d="M${x} ${y}h${w}v${h}h-${w}z" fill="#c4965f"/><path d="M${x} ${y}h${w}v6h-${w}z" fill="#a97c48"/><path d="M${c - 4} ${y}h8v${h}h-8z" fill="#e6d2a8"/>${mark}</svg>`;
  }
  private parcels(aid: AidType) { $('#parcels').innerHTML = (AID[aid].parcels as readonly ParcelSpec[]).map((q, i) => `<button class="parcel p-${q.rule}" data-a="give" data-k="${q.rule}"><span class="pic">${this.parcelPic(q.rule, i)}</span><span><b>${q.name}</b><small>${q.hint}</small></span><kbd>${i + 1}</kbd></button>`).join(''); }
  attach(g: Game) { this.game = g; g.input.bind($('#pads')); }
  progress(p: number, msg?: string) { $('#bootbar').style.transform = `scaleX(${p})`; if (msg) $('#bootmsg').textContent = msg; }

  /** شاشة انتظار أثناء بناء مهمة ثانية. */
  wait(on: boolean) { if (on) { document.body.dataset.state = 'boot'; this.root.querySelectorAll<HTMLElement>('.screen').forEach((e) => e.classList.toggle('on', e.dataset.s === 'boot')); this.progress(0.4, 'بنجهّز المهمة…'); } else this.progress(1); }

  act(a: string, el?: HTMLElement) {
    const g = this.game; if (!g) return; this.sound.start();
    if (a !== 'give' && a !== 'auto') this.sound.tap();
    const shut = () => $<HTMLDialogElement>('#dlg').close();
    if (a === 'paper') void g.toPaper(nextMission(this.save)); else if (a === 'next') { const n = nextMission(this.save); if (n in this.save.stars || !unlocked(n, this.save)) { this.line = g.level.line; g.toBook(); } else void g.toPaper(n); } else if (a === 'again') void g.toPaper(); else if (a === 'mission') void g.toPaper(el!.dataset.k as MissionId); else if (a === 'book') { this.line = g.level.line; g.toBook(); } else if (a === 'line') { this.line = el!.dataset.k as LineId; this.book(); this.refocus(`#book .lrow[data-k="${this.line}"]`); } else if (a === 'garage') g.toGarage(); else if (a === 'extra') g.startExtra(); else if (a === 'send') g.sendExtra(); else if (a === 'tab') { this.tab = el!.dataset.k as Tab; g.front = this.tab === 'vehicle'; this.garage(); } else if (a === 'look') this.lookAt(g, el!.dataset.k!); else if (a === 'take') this.take(g); else if (a === 'upgrade') this.purchase(g, { type: 'upgrade', id: el!.dataset.k as UpgradeId }); else if (a === 'export') this.download(); else if (a === 'replace') this.replace(); else if (a === 'loading') g.toLoading(); else if (a === 'menu') { shut(); g.toMenu(); } else if (a === 'auto') g.arrange(); else if (a === 'rotate') g.rotate(); else if (a === 'drive') g.startDrive(); else if (a === 'pause') g.togglePause(); else if (a === 'camera') g.toggleCamera();
    else if (a === 'give') g.give(el!.dataset.k as Rule); else if (a === 'settings') this.settings(); else if (a === 'about') this.about(); else if (a === 'close') shut();
    else if (a === 'recover') { shut(); g.recover(); } else if (a === 'restart') { shut(); void g.toPaper(); }
  }
  show(s: State, g: Game) {
    document.body.dataset.state = s; this.root.querySelectorAll<HTMLElement>('.screen').forEach((e) => { const on = e.dataset.s === s; e.classList.toggle('on', on); e.inert = !on; });
    $('#bubble').hidden = true; this.sayT = 0;
    if (s === 'menu') { const n = Object.values(this.save.stars).reduce((a, q) => a + q.stars, 0); $('#best').textContent = Object.keys(this.save.stars).length ? `معك ${this.save.points} نقطة أثر و${n === 1 ? 'نجمة' : n === 2 ? 'نجمتين' : n < 11 ? `${n} نجوم` : `${n} نجمة`}` : ''; }
    if (s === 'paper') this.paper(g); if (s === 'book') this.book(); if (s === 'extra') this.extra(g); if (s === 'serve') this.parcels(g.level.aid);
    if (s === 'garage') { this.tab = 'vehicle'; g.front = true; this.eye = { ...this.save.pick }; this.garage(); }
    if (s === 'loading') { this.loadBuilt = false; this.loading(g); }
    if (s === 'drive') { this.lastGuide = ''; this.countT = 0; $('#g-heat').hidden = g.level.aid !== 'hot' || g.extra; $('#g-calm').hidden = !g.isTank; $('#g-energy').hidden = g.V.perk !== 'animal'; $('#g-cargo').hidden = g.extra; const shown = this.root.querySelectorAll('.gauges .g:not([hidden])').length; this.root.style.setProperty('--gauges', String(Math.max(0, shown - 2))); }
    const f = this.root.querySelector<HTMLElement>('.screen.on .tape:not([disabled])'); if (s !== 'drive' && s !== 'serve') f?.focus({ preventScroll: true });
  }
  // ---- دفتر المهمات وورقة المهمة
  private book() {
    this.line ??= this.game!.level.line; const S = this.save, cur = this.line;
    const stars = (id: MissionId) => { const r = S.stars[id]; return `<span class="ms" role="img" aria-label="${r ? `${r.stars} من 3 نجوم` : 'لسا ما انلعبت'}">${[1, 2, 3].map((i) => `<i class="${r && i <= r.stars ? 'on' : ''}">${icon.star}</i>`).join('')}</span>`; };
    const row = (id: MissionId) => { const m = MISSIONS[id], open = unlocked(id, S), quick = id.startsWith('quick-'); return `<li><button class="mrow" data-a="mission" data-k="${id}" ${open ? '' : 'disabled'}><span><b>${m.title}</b><small>${quick ? '<em>سريعة</em> ' : ''}${open ? m.note : quick ? 'بتفتح بعد أول توصيلة بالخط' : lineOpen(m.line, S) ? 'خلّص اللي قبلها' : 'الخط لسا مسكّر'}</small></span>${open ? stars(id) : icon.lock}</button></li>`; };
    const lines = LINE_IDS.map((l, i) => {
      const open = lineOpen(l, S), on = l === cur, prev = LINE_IDS[i - 1], n = lineStars(l, S);
      return `<li class="${on ? 'on' : ''}"><button class="lrow" data-a="line" data-k="${l}" aria-expanded="${on}"><i class="no">${i + 1}</i><span><b>${LINES[l].name}</b><small>${open || !prev ? LINES[l].note : `بيفتح بـ ${BALANCE.unlockLine} نجوم من ${LINES[prev].name}، ومعك ${lineStars(prev, S)}`}</small></span>${open ? `<span class="tally"><b>${n}</b> من 9 ${icon.star}</span>` : icon.lock}</button>${on ? `<ul class="mlist">${MISSION_IDS.filter((m) => MISSIONS[m].line === l).map(row).join('')}</ul>` : ''}</li>`;
    }).join('');
    $('#book').innerHTML = `<header><div><h2>خريطة القطاع</h2><p>كل المخازن ونقاط التوزيع من خيال اللعبة</p></div></header><div class="strip">${this.strip(cur)}<ol class="lines">${lines}</ol></div>`;
    $('#book .lines .on').scrollIntoView({ block: 'nearest' });
  }
  /** خريطة القطاع: حدود مبسّطة ودبوس لكل خط، والدبابيس مزاحة عن موقعها حتى لا تتراكب في الشمال. */
  private strip(cur: LineId) {
    const pts: string[] = []; for (let i = 0; i < STRIP.outline.length; i += 2) pts.push(`${STRIP.outline[i]},${STRIP.outline[i + 1]}`);
    const pin: Record<LineId, [number, number]> = { rimal: [160, 118], shati: [168, 66], nasr: [216, 26], shujaiya: [326, 146], jabalia: [318, 76], nuseirat: [122, 158], zawaida: [214, 246], deir: [72, 196], khan: [152, 338], mawasi: [24, 244] };
    const one = (l: LineId, i: number) => { const [x, y] = STRIP.at[l] as [number, number], [px, py] = pin[l], open = lineOpen(l, this.save); return `<g class="pin ${l === cur ? 'on' : ''} ${open ? '' : 'shut'}" data-a="line" data-k="${l}"><path d="M${x} ${y}L${px} ${py}"/><circle class="dot" cx="${x}" cy="${y}" r="5"/><circle class="badge" cx="${px}" cy="${py}" r="19"/><text x="${px}" y="${py + 7}">${i + 1}</text></g>`; };
    const order = [...LINE_IDS].sort((a, b) => Number(a === cur) - Number(b === cur));
    return `<svg class="gmap" viewBox="0 0 362 447" role="img" aria-label="خريطة قطاع غزة، والخط المختار ${LINES[cur].name}"><path class="land" d="M${pts.join('L')}Z"/><g class="waves" aria-hidden="true"><path d="M24 90q9-8 18 0t18 0 18 0M60 34q9-8 18 0t18 0M16 160q9-8 18 0t18 0"/></g><text class="sea" x="78" y="116">البحر المتوسط</text>${order.map((l) => one(l, LINE_IDS.indexOf(l))).join('')}</svg>`;
  }
  private paper(g: Game) {
    const L = g.level, m = MISSIONS[L.id as MissionId], A = AID[L.aid], opt = (id: string, name: string, cur: string, more = '') => `<option value="${id}" ${id === cur ? 'selected' : ''}>${name}${more}</option>`;
    $('#paper').innerHTML = `<header><div><h2 id="mt">${m.title}</h2><p>${LINES[L.line].name}، من مخزن ${BRAND.org}</p></div></header>
  <dl><div><dt>الوجهة</dt><dd>${L.stops.map((q) => q.name).join('، وبعدها ')}</dd></div><div><dt>العائلات</dt><dd>${fams(L.families)}</dd></div><div><dt>المعونة</dt><dd>${A.name}<small>${A.effect}</small></dd></div><div><dt>الظرف</dt><dd>${m.note}${this.hazards(L)}</dd></div>
  <div><dt><label for="pv">المركبة</label></dt><dd><select id="pv">${this.save.owned.vehicles.map((v) => opt(v, VEHICLES[v].name, g.vehicleId)).join('')}</select></dd></div><div><dt><label for="pt">المقطورة</label></dt><dd><select id="pt">${g.trailers.map((t) => opt(t, TRAILERS[t].name, g.trailerId, this.save.owned.trailers.includes(t) ? '' : ' (إعارة)')).join('')}</select></dd></div></dl>
  <p class="fit" id="fit" aria-live="polite"></p><p class="fict">المخزن ونقاط التوزيع من خيال اللعبة، ومش مواقع حقيقية.</p><div class="stamp" aria-hidden="true">صادر<br>من المخزن</div>`;
    const fit = () => { const over = g.weight > g.V.cap, good = g.T.best.includes(L.aid); $('#fit').innerHTML = `<span class="${over ? 'warn' : 'ok'}">${over ? '!' : '✓'} الوزن ${g.weight} كيلو، والمركبة مرتاحة لحد ${g.V.cap}</span><span class="${good ? 'ok' : 'warn'}">${good ? '✓ المقطورة مناسبة' : '! في مقطورة أنسب لهالمعونة'}</span>`; };
    $<HTMLSelectElement>('#pv').onchange = (e) => { const v = (e.target as HTMLSelectElement).value as VehicleId; this.save.pick.vehicle = v; writeSave(this.save); g.equip(v, g.trailerId); g.resetRun(); fit(); };
    $<HTMLSelectElement>('#pt').onchange = (e) => { g.equip(g.vehicleId, (e.target as HTMLSelectElement).value as TrailerId); g.resetRun(); fit(); }; fit();
  }
  /** ملصقات الظرف الخاص: مطر، ليل، طين، طريق مغلق، قافلة. */
  private hazards(L: Game['level']) {
    const t = [L.weather === 'rain' && 'مطر: الفرامل أبطأ', L.timeOfDay === 'night' && 'سواقة ليلية', L.mud > 0 && 'طين عالطريق', L.closed.length > 0 && 'شارع مسكّر', L.convoy && 'قافلة من مركبتين', L.stops.length > 2 && `${L.stops.length} محطات`].filter(Boolean);
    return t.length ? `<span class="hz">${t.map((x) => `<i>${x}</i>`).join('')}</span>` : '';
  }
  private extra(g: Game) {
    $('#extra').innerHTML = `<header><div><h2>رحلة تكميلية</h2><p>ورقة تعويض من المخزن</p></div></header><p class="lead2">هاي الأصناف تعبت بالطريق، وجهّزنا بدلها. نصيب العائلات محفوظ.</p><ul class="lost">${g.losses.map(([k, n]) => `<li><span class="gp gp-${k}"></span><b>${ITEMS[k].name}</b><i>${n}</i></li>`).join('')}</ul><p>المشوار قصير، وبيبدأ من نقطة تعبئة قريبة. إذا راح حمّودة لحاله بياخد وقت أطول.</p>`;
  }
  // ---- الكراج
  private garage() {
    const S = this.save, tabs: [Tab, string][] = [['vehicle', 'المركبات'], ['trailer', 'المقطورات'], ['upgrade', 'الترقيات']], bar = (n: string, v: number) => `<div class="st"><span>${n}</span><i style="--v:${Math.min(1, Math.max(0.06, v))}"></i></div>`;
    let body = '', act = '';
    if (this.tab === 'upgrade') body = `<ul class="ups">${(Object.keys(UPGRADES) as UpgradeId[]).map((k) => { const n = S.upgrades[k], p = UPGRADE_PRICES[n]; return `<li><span><b>${UPGRADES[k].name}</b><small>${UPGRADES[k].note}</small><span class="pips" role="img" aria-label="المستوى ${n} من 3">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span></span>${p === undefined ? '<em>مكتملة</em>' : `<button class="slip" data-a="upgrade" data-k="${k}" ${S.points < p ? 'disabled' : ''} aria-label="رقّي ${UPGRADES[k].name} بـ ${p} نقطة">${p} نقطة</button>`}</li>`; }).join('')}</ul>`;
    else {
      const T = this.tab, all = T === 'vehicle' ? VEHICLES : TRAILERS, own: string[] = T === 'vehicle' ? S.owned.vehicles : S.owned.trailers, cur = this.eye[T], price = priceOf({ type: T, id: cur } as Good, S);
      body = `<div class="glist" role="group" aria-label="${T === 'vehicle' ? 'المركبات' : 'المقطورات'}">${Object.entries(all).map(([k, v]) => `<button data-a="look" data-k="${k}" aria-pressed="${k === cur}"><b>${v.name}</b><small>${own.includes(k) ? (S.pick[T] === k ? 'عالشغل هلأ' : 'معك') : `${v.price} نقطة`}</small></button>`).join('')}</div>`;
      if (T === 'vehicle') { const v = VEHICLES[this.eye.vehicle]; body += `<div class="spec"><p>${v.note}</p>${bar('السرعة', v.maxSpeed / 17)}${bar('السحب', v.engine / 13800)}${bar('الثبات', (v.stability - 0.5) / 0.75)}${bar('الحمولة', v.cap / 1500)}${bar('ضيق اللفّة', 1.35 - v.wheelbase / Math.tan(v.maxSteer) / 5.2)}</div>`; }
      else { const t = TRAILERS[this.eye.trailer]; body += `<div class="spec"><p>${t.note}</p><p class="bests">أحسن إشي لـ: ${t.best.map((a) => AID[a].name).join('، ')}</p></div>`; }
      const active = S.pick[T] === cur; act = `<button class="tape" data-a="take" ${active || (price !== null && price > S.points) ? 'disabled' : ''}>${active ? 'عالشغل هلأ' : price === null ? 'جهّز للشغل' : price > S.points ? `ناقصك ${price - S.points} نقطة` : `افتح بـ ${price} نقطة`}</button>`;
    }
    $('#garage').innerHTML = `<header><h2>الكراج</h2><p class="pts"><b>${S.points}</b> نقطة أثر</p></header><div class="tabs" role="group" aria-label="أقسام الكراج">${tabs.map(([k, n]) => `<button data-a="tab" data-k="${k}" aria-pressed="${k === this.tab}">${n}</button>`).join('')}</div>${body}<div class="act">${act}<button class="slip" data-a="menu">رجوع</button></div>`;
    if (!act) $('#garage .act').style.gridTemplateColumns = '1fr';
    $('#garage .glist [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  private refocus(sel: string) { document.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true }); }
  private lookAt(g: Game, k: string) { if (this.tab === 'vehicle') this.eye.vehicle = k as VehicleId; else this.eye.trailer = k as TrailerId; g.preview(this.eye.vehicle, this.eye.trailer); this.garage(); this.refocus(`#garage [data-k="${k}"][data-a=look]`); }
  private take(g: Game) { if (this.tab === 'upgrade') return; const T = this.tab, good = { type: T, id: this.eye[T] } as Good; if (priceOf(good, this.save) !== null) { this.purchase(g, good); return; } Object.assign(this.save.pick, { [T]: this.eye[T] }); writeSave(this.save); this.garage(); }
  private purchase(g: Game, good: Good) { if (!buy(good, this.save)) { this.sound.bad(); return; } writeSave(this.save); this.sound.stamp(); this.sound.good(); g.preview(this.eye.vehicle, this.eye.trailer); this.garage(); this.refocus(good.type === 'upgrade' ? `#garage [data-k="${good.id}"]` : '#garage [aria-pressed=true]'); }

  // ---- التحميل
  loading(g: Game) {
    const long = g.items.some((i) => ITEMS[i.kind].len > 1); $('#rot').hidden = !long || g.isTank; $('#auto').hidden = g.isTank; $('#scaleimg').hidden = g.isTank;
    if (g.isTank) { this.tank(g); return; }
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
      if (bad) tips.push([false, 'في إشي هش تحت إشي أثقل منه']);
      if (Math.abs(l.side) > 0.16) tips.push([false, l.side > 0 ? 'الحمولة مايلة شمال' : 'الحمولة مايلة يمين']);
      if (l.front < -0.12) tips.push([false, 'الوزن ورا، جرّه لقدّام']);
      if (l.cg > 1.32) tips.push([false, 'الثقيل عالي، بيزيد خطر الانقلاب']);
      if (g.weight > g.V.cap) tips.push([false, `الوزن ${g.weight} كيلو، والمركبة مرتاحة لحد ${g.V.cap}`]);
      if (!tips.length) tips.push([true, 'الوزن موزّع مزبوط']);
    }
    $('#advice').innerHTML = tips.map(([ok, t]) => `<li class="${ok ? 'ok' : 'warn'}">${ok ? '✓' : '!'} ${t}</li>`).join('') || '<li>النقطة الحمرا هي مركز الوزن</li>';
    $('#loadhelp').textContent = g.allPlaced ? 'كله محمّل. انقر على أي إشي إذا بدك تنقلها.' : g.selected ? `وين نحط ${ITEMS[g.selected.kind].name}؟ انقر على المقطورة أو اسحب.` : 'اختار صنف، وبعدين انقر على المقطورة.';
    $<HTMLButtonElement>('#go').disabled = !g.allPlaced; $<HTMLButtonElement>('#rot').disabled = !g.selected || ITEMS[g.selected.kind].len < 2; $('#rot').setAttribute('aria-pressed', String(g.rot));
  }
  private tank(g: Game) {
    if (!this.loadBuilt) { this.loadBuilt = true; $('#goods').innerHTML = `<label class="fill"><b>قديش نعبّي الخزان؟</b><input type="range" id="fill" min="60" max="100" step="5" value="${Math.round(g.fill * 100)}"><output id="fillv"></output></label>`; $<HTMLInputElement>('#fill').oninput = (e) => g.setFill(+(e.target as HTMLInputElement).value / 100); }
    const l = g.loadInfo, calm = 1 - (l.fluid ?? 0), over = g.weight > g.V.cap; $('#fillv').textContent = `${Math.round(g.fill * 100)}%، يعني ${g.weight} لتر`; $('#loadhelp').textContent = 'أقل تعبئة بتكفّي كل العائلات. المليان راكز بس أثقل.';
    $('#advice').innerHTML = `<li class="${calm > 0.6 ? 'ok' : 'warn'}">${calm > 0.6 ? '✓ الميّ راكزة جوّا الخزان' : '! في فراغ، والميّ رح تترجرج باللفّات'}</li><li class="${over ? 'warn' : 'ok'}">${over ? `! أثقل من راحة المركبة (${g.V.cap} كيلو)` : '✓ الوزن مناسب للمركبة'}</li>`; $<HTMLButtonElement>('#go').disabled = false;
  }
  // ---- التوزيع
  card(f: Family | null, i: number, n: number) {
    const c = $('#card'); document.body.classList.remove('stamped'); $('#parcels').querySelectorAll('.parcel').forEach((p) => p.classList.remove('yes', 'no')); this.lockParcels(!f);
    if (!f) { c.innerHTML = '<div class="fam wait"><p>سمر بتفتح دفتر البطاقات…</p></div>'; return; }
    const people = Array.from({ length: Math.min(f.size, 10) }, () => icon.person).join('');
    c.innerHTML = `<div class="fam"><header><h2>${f.name}</h2><span>${i} من ${n}</span></header><div class="ppl" aria-label="${f.size} أفراد"><b>${f.size}</b><span>عدد الأفراد</span><div>${people}</div></div><ul class="tags">${f.infant ? `<li>${icon.baby}${this.game!.level.aid === 'milk' ? `رضيع عمره ${f.infant < 3 ? (f.infant === 1 ? 'شهر' : 'شهرين') : f.infant < 11 ? `${f.infant} شهور` : `${f.infant} شهر`}` : 'عندهم رضيع'}</li>` : ''}${f.diabetic ? `<li>${icon.sugar}مريض سكري</li>` : ''}${f.priority ? `<li class="pri">${icon.cane}أولوية: ${PRIORITY[f.priority]}</li>` : ''}${!f.infant && !f.diabetic && !f.priority ? '<li class="none">ما في ملاحظات</li>' : ''}</ul><div class="ct"><i></i></div><div class="seal" aria-hidden="true">تم التسليم</div></div>`;
  }
  private lockParcels(v: boolean) { $('#parcels').querySelectorAll<HTMLButtonElement>('.parcel').forEach((b) => (b.disabled = v)); }
  cardTime(k: number) { const i = this.root.querySelector<HTMLElement>('.ct i'); if (i) { i.parentElement!.style.visibility = k < 0 ? 'hidden' : 'visible'; i.style.transform = `scaleX(${Math.max(0, k)})`; } }
  stamp(ok: boolean, k: Rule, want: Rule) { this.lockParcels(true); const p = $('#parcels'); $(`.p-${want}`, p).classList.add('yes'); if (!ok) $(`.p-${k}`, p).classList.add('no'); $('.seal').textContent = ok ? 'تم التسليم' : 'بدّلناها'; document.body.classList.add('stamped'); }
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
    set('#g-cargo', condition(g.items) * 100); set('#g-trust', g.trust); if (g.level.aid === 'hot') set('#g-heat', g.heat); if (g.isTank) set('#g-calm', 100 - Math.abs(g.body.slosh) * 100); if (g.V.perk === 'animal') set('#g-energy', g.energy); $('#spd').textContent = String(Math.round(Math.abs(g.body.v) * 3.6));
    const t = g.nav.nextTurn(g.navS), d = g.distance, near = d < 26, a = near ? 'park' : t && t.dist < 90 ? (t.dir > 0 ? 'turnL' : 'turnR') : 'straight';
    const txt = near ? 'اوقف جوّا الأصفر' : a === 'turnR' ? `يمين بعد ${Math.round(t!.dist / 5) * 5} م` : a === 'turnL' ? `يسار بعد ${Math.round(t!.dist / 5) * 5} م` : 'خليك دغري';
    if (this.lastGuide !== a) { this.lastGuide = a; $('#garrow').innerHTML = icon[a as 'park']; } $('#gdist').textContent = txt; $('#gname').textContent = near ? g.level.stops[g.leg]!.name : `${g.level.stops[g.leg]!.name}، ${Math.round(d / 10) * 10} م`;
    const al = g.autoBrake ? 'في ناس قدّامك، فرملنا لحالنا' : this.inZone && Math.abs(g.body.v) > 0.6 ? 'هون! دوس فرامل' : g.V.perk === 'animal' && g.energy < 20 ? 'نعناع تعبان، اوقف شوي يرتاح' : g.body.jack ? 'المقطورة انثنت، اطلع لقدّام' : g.body.tip > 0.72 ? 'خفّف، المقطورة بتميل' : g.nav.length - g.navS > 30 && g.seconds < 9 && Math.abs(g.body.v) < 0.5 ? (document.body.classList.contains('touch') ? 'اضغط زر البنزين لتبدأ' : 'اضغط السهم ↑ لتبدأ، والأسهم للّف') : '';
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
    const L = this.game!.level, who = L.stops[L.stops.length - 1]!.speaker as Neighbour, own = DIALOGUE[who], quote = [SPEAKERS[who], r.stars === 3 ? REPORT3[L.aid] : r.stars === 2 ? own[(r.total + r.correct) % own.length]! : 'المهم وصلتوا بالسلامة، والباقي بيتصلّح.'];
    const fin = L.id === 'mawasi-3' && r.stars ? '<p class="fin">وصلت المعونة لآخر خيمة. عشر خطوط من البحر للرمل، والفريق كله بيقولك: يعطيك العافية يا كابتن.</p>' : '';
    const i = LINE_IDS.indexOf(L.line), nxt = LINE_IDS[i + 1], opened = nxt && r.opened ? `<p class="opened">${icon.star}<span>انفتح خط ${LINES[nxt].name}</span></p>` : '';
    $('#report').innerHTML = `<header><div><h2>تقرير الميدان</h2><p>خط ${LINES[L.line].name}، ${MISSIONS[this.game!.level.id as MissionId].title}</p></div><p class="tot"><b>${r.total}</b><span>من 100</span></p></header>
<div class="stars" role="img" aria-label="${r.stars} من 3 نجوم">${[1, 2, 3].map((i) => `<span class="${i <= r.stars ? 'on' : ''}" style="--i:${i}">${icon.star}</span>`).join('')}</div><p class="verdict">${t}</p>${fin}${opened}
<table><caption class="sr">تفصيل النتيجة</caption>${d.map(([n, v, m]) => `<tr><th scope="row">${n}</th><td class="bar"><i style="--v:${v / m}"></i></td><td>${v} من ${m}</td></tr>`).join('')}</table>
<ul class="facts"><li>${r.served === 1 ? 'عيلة وحدة استلمت' : `${fams(r.served)} استلمت`}، والصح من أول مرة ${r.correct}</li><li>${r.spoiled ? `${r.spoiled} أصناف تلفت، وعوّضناها برحلة تكميلية` : 'ولا صنف تلف'}</li><li>الوقت ${mmss(r.seconds)}، و+${r.earned} نقطة أثر</li></ul>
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
      if (k === 'driver') { s.driver = t.value as 'man' | 'woman'; this.game?.refreshRig(); } if (k === 'difficulty') s.difficulty = t.value as Difficulty; if (k === 'quality') { s.quality = t.value as QualityPref; writeSave(this.save); location.reload(); }
      this.sound.apply(); writeSave(this.save);
    };
  }
  private settings() {
    const s = this.save.settings, r = <T extends string>(name: string, cur: T, o: [T, string, string?][]) => o.map(([v, t, n]) => `<label class="opt"><input type="radio" name="${name}" value="${v}" ${v === cur ? 'checked' : ''}><span><b>${t}</b>${n ? `<small>${n}</small>` : ''}</span></label>`).join('');
    const d = this.open(`<h2>الإعدادات</h2><fieldset><legend>الصعوبة</legend>${r('difficulty', s.difficulty, (Object.keys(DIFFICULTY) as Difficulty[]).map((k) => [k, DIFFICULTY[k].name, DIFFICULTY[k].note]))}</fieldset><fieldset class="four"><legend>جودة الصورة</legend>${r('quality', s.quality, [['auto', 'تلقائي'], ['low', 'خفيفة'], ['medium', 'وسط'], ['high', 'عالية']])}</fieldset><fieldset><legend>الصوت والتحكم</legend><div class="mini">${this.toggles()}<label><input type="checkbox" data-k="swap" ${s.swap ? 'checked' : ''}><span>بدّل جهة الأزرار</span></label></div></fieldset><fieldset class="two"><legend>مين بيسوق؟</legend>${r('driver', s.driver, [['man', 'سائق'], ['woman', 'سائقة']])}</fieldset><fieldset><legend>نسخة من تقدّمك</legend><div class="row"><button class="slip" data-a="export">نزّل نسخة</button><label class="slip" for="imp">رجّع نسخة</label><input class="sr" id="imp" type="file" accept=".json,application/json"></div><p class="note" id="impmsg" role="status">الحفظ على جهازك بس، وما بنبعته لحدا.</p></fieldset><button class="tape" data-a="close">تمام</button>`); this.wire(d);
    $<HTMLInputElement>('#imp').onchange = async (e) => { e.stopPropagation(); const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; const got = f.size < 200000 ? importSave(await f.text()) : null, m = $('#impmsg'); this.incoming = got; m.innerHTML = got ? `هاي النسخة فيها ${got.points} نقطة و${Object.keys(got.stars).length} مهمات. تقدّمك الحالي بينمسح. <button class="slip" data-a="replace">استبدل تقدّمي</button>` : 'هاد الملف مش نسخة من هاللعبة. اختار الملف اللي نزّلته من هون.'; };
  }
  private incoming: Save | null = null; private line: LineId | null = null;
  private download() { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([exportSave(this.save)], { type: 'application/json' })); a.href = u; a.download = 'aid-game-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  private replace() { if (!this.incoming) return; writeSave(this.incoming); location.reload(); }
  private about() { this.open(`<h2>عن اللعبة</h2><p>لعبة عن فريق ميداني بيوصّل المعونة لأهل الحارة، باسم ${BRAND.org}. الناس والعائلات فيها من الخيال.</p><p><b>المخزن ونقاط التوزيع مش مواقع حقيقية.</b> لا تعتمد عليها للوصول لأي مساعدة.</p><p>شكل الشوارع من <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© المساهمون في OpenStreetMap</a>، والمباني والمحلات من تأليف اللعبة.</p><p class="keys"><b>على الكمبيوتر:</b> الأسهم أو WASD للسواقة، Space فرامل، H زمور، C كاميرا، R رجوع للطريق، Esc إيقاف.</p><button class="tape" data-a="close">رجوع</button>`); }
  /** لم تصل بيانات المهمة: العالم الحالي سليم، فيرجع اللاعب للدفتر. */
  offline() { this.open('<h2>ما وصلت المهمة</h2><p>الشبكة ضعيفة أو مقطوعة. المهمات اللي لعبتها قبل بتضل شغّالة، وجرّب هاي كمان شوي.</p><button class="tape" data-a="close">تمام</button>'); }
  fatal(kind: 'nogl' | 'lost' | 'load') { const m = { nogl: ['المتصفح ما بيدعم الرسم ثلاثي الأبعاد', 'فعّل WebGL أو جرّب متصفح أحدث، مثل Chrome أو Safari.'], lost: ['الصورة انقطعت', 'الجهاز أوقف الرسم مؤقتًا. حاول مرة ثانية، وإذا تكرّرت اختار جودة خفيفة.'], load: ['ما كمّل التحميل', 'تأكّد من الشبكة وحاول مرة ثانية.'] }[kind]; document.body.dataset.state = 'fatal'; const f = document.createElement('div'); f.className = 'fatal'; f.setAttribute('role', 'alert'); f.innerHTML = `<h2>${m[0]}</h2><p>${m[1]}</p><button class="tape">حاول مرة ثانية</button>`; f.querySelector('button')!.onclick = () => location.reload(); document.body.append(f); f.querySelector('button')!.focus(); }
}
