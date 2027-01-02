import { BRAND } from '../config/brand';
import { BALANCE, DIFFICULTY } from '../config/balance';
import { LINE_IDS, type LineId } from '../data/lines';
import type { Sound } from '../core/audio';
import { moveFocus } from '../core/pad';
import { exportSave, importSave, MEDALS, writeSave, type Difficulty, type Medal, type QualityPref, type Save } from '../core/save';
import { AID, ITEMS, type AidType, type ItemKind, type ParcelSpec, type Rule } from '../data/aid';
import { lang, switchLang, t as tr } from '../core/lang';
import { LINES, MISSION_IDS, MISSIONS, type MissionId } from '../data/strings';
import { TRAILERS, UPGRADE_PRICES, UPGRADES, VEHICLES, type TrailerId, type UpgradeId, type VehicleId } from '../data/vehicles';
import { DIALOGUE, SPEAKERS, type Neighbour, type Speaker } from '../data/dialogue';
import { cells, condition, crushed } from '../gameplay/cargo';
import { buy, lineOpen, lineStars, nextMission, priceOf, unlocked, type Good } from '../gameplay/progress';
import type { Family } from '../gameplay/distribution';
import type { Game, Report, State } from '../gameplay/game';
import { icon } from './icons';
import { DIARY } from '../data/diary';
import { stripMap } from './stripmap';

const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
/** أرقام غربية داخل نص عربي حتى تُقرأ بسرعة أثناء القيادة. */
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** تمييز العدد بالعامية: عيلة، عيلتين، 3 عائلات، 12 عيلة. */
const fams = (n: number) => tr(n === 1 ? 'عيلة' : n === 2 ? 'عيلتين' : n < 11 ? `${n} عائلات` : `${n} عيلة`, n === 1 ? '1 family' : `${n} families`);
const starsText = (n: number) => tr(n === 1 ? 'نجمة' : n === 2 ? 'نجمتين' : n < 11 ? `${n} نجوم` : `${n} نجمة`, n === 1 ? '1 star' : `${n} stars`);
const months = (n: number) => tr(n === 1 ? 'شهر' : n === 2 ? 'شهرين' : n < 11 ? `${n} شهور` : `${n} شهر`, n === 1 ? '1 month' : `${n} months`);
/** جملة فيها أسماء متغيرة: الفاصلة تتبع اللغة. */
const comma = tr('، ', ', ');
/** جملة الجيران حسب المعونة عند ثلاث نجوم. */
const REPORT3: Record<AidType, string> = { dry: tr('العدس وصل حبّ حبّ، بكرا المجدّرة عندي.', 'Every lentil in one piece. Mujaddara at mine tomorrow.'), flour: tr('الطحين ناشف زي الورد، الليلة في خبز طابون.', 'The flour is bone dry. Taboon bread tonight.'), hot: tr('البخار لسا طالع! نادوا عالأولاد.', 'It\'s still steaming! Call the kids.'), bread: tr('الخبز لسا سخن، والشاي عالنار.', 'The bread is warm and the tea is on.'), veg: tr('بندورة بتلمع! بدها صحن سلطة.', 'Look at those tomatoes shine! They want a salad.'), water: tr('الجالونات انعبّت، وسقينا النعنع كمان.', 'The jerrycans are full, and we watered the mint too.'), milk: tr('العلبة الصح للعمر الصح، تسلم إيدك.', 'The right tin for the right age. Bless your hands.'), winter: tr('الحرامات ناشفة، والليلة الكل دافي.', 'The blankets are dry. Everyone sleeps warm tonight.'), school: tr('الأولاد كتبوا أسماءهم عالدفاتر قبل ما نشرب الشاي.', 'The kids had their names on the notebooks before the tea was poured.'), gift: tr('الأولاد علّقوا الفانوس قبل ما نشكرك.', 'The kids hung the lantern before we could say thanks.') };
/** سفاري 15.0 إلى 15.3 بلا `<dialog>`: نفس السلوك بأقل ما يلزم، والتركيز يبقى داخل النافذة. */
function dialogShim(d: HTMLDialogElement) {
  if (typeof d.showModal === 'function') return;
  d.classList.add('shim'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
  const ui = d.parentElement!, rest = () => [...ui.children].filter((e) => e !== d) as HTMLElement[];
  Object.defineProperty(d, 'open', { get: () => d.hasAttribute('open') });
  d.showModal = () => { d.setAttribute('open', ''); rest().forEach((e) => e.setAttribute('aria-hidden', 'true')); d.querySelector<HTMLElement>('button,input,a')?.focus(); };
  d.close = () => { if (!d.hasAttribute('open')) return; d.removeAttribute('open'); rest().forEach((e) => e.removeAttribute('aria-hidden')); d.dispatchEvent(new Event('close')); };
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); d.close(); } if (e.key !== 'Tab') return;
    const f = [...d.querySelectorAll<HTMLElement>('button:not([disabled]),input,a[href]')], i = f.indexOf(document.activeElement as HTMLElement), n = (i + (e.shiftKey ? -1 : 1) + f.length) % f.length; e.preventDefault(); f[n]?.focus();
  });
}
const MEDAL: Record<Medal, [string, string]> = {
  clean: [tr('حمولة زي ما هي', 'Load intact'), tr('سلامة الحمولة 95 أو أكثر', 'Load condition 95 or better')],
  sure: [tr('كل طرد لصاحبه', 'Every parcel right'), tr('ولا غلطة بالبطاقات', 'No mistakes with the cards')],
  kind: [tr('جار مرتاح', 'Easy neighbour'), tr('ثقة 97 أو أكثر، وما خوّفت حدا', 'Trust 97 or better, nobody startled')],
};
type Tab = 'vehicle' | 'trailer' | 'upgrade';
const PRIORITY: Record<Family['priority'], string> = { '': '', elder: tr('كبير بالسن', 'older person'), pregnant: tr('حامل', 'pregnant'), mobility: tr('صعوبة حركة', 'limited mobility') };

export class UI {
  dragging = false; inZone = false; protected tab: Tab = 'vehicle'; protected eye: { vehicle: VehicleId; trailer: TrailerId } = { vehicle: 'pickup', trailer: 'open' };
  protected root: HTMLElement; protected game: Game | null = null; protected sayT = 0; protected who: Speaker | null = null; protected map!: CanvasRenderingContext2D; protected mapT = 0; protected mapW = 0; protected lastGuide = ''; protected loadBuilt = false; protected countT = 0;
  constructor(root: HTMLElement, protected save: Save, protected sound: Sound) {
    this.root = root;
    root.innerHTML = `
<section class="screen load" data-s="boot"><div class="bootbox"><h1>${BRAND.game}</h1><p id="bootmsg">${tr('بنحمّل المقطورة…', 'Loading the trailer…')}</p><div class="tapebar" role="progressbar" aria-label="${tr('التحميل', 'Loading')}"><i id="bootbar"></i></div></div></section>
<section class="screen menu" data-s="menu"><div class="side">
  <h1>${BRAND.game}</h1><p class="lead">${tr('سوق المقطورة، حافظ على الحمولة، وسلّم كل عيلة نصيبها.', 'Drive the trailer, look after the load, and hand every family their share.')}</p>
  <button class="tape" data-a="paper">${tr('يلا نشتغل', 'Let\'s get to work')}</button>
  <div class="row"><button class="slip" data-a="book">${tr('خريطة القطاع', 'Strip map')}</button><button class="slip" data-a="garage">${tr('الكراج', 'Garage')}</button></div>
  <button class="slip diary" data-a="diary">${icon.diary}<span>${tr('دفتر الأيام الصعبة', 'The hard days diary')}</span></button>
  <div class="row"><button class="slip" data-a="settings">${tr('الإعدادات', 'Settings')}</button><button class="slip" data-a="about">${tr('عن اللعبة', 'About')}</button><button class="slip" data-a="lang" lang="${tr('en', 'ar')}">${tr('English', 'عربي')}</button></div>
  <a class="slip fresh" href="../nammerha/">${tr('جرّب لعبتنا الجديدة: نعمّرها', 'Try our new game: Nammerha')}</a>
  <p class="best" id="best"></p></div></section>
<section class="screen paper" data-s="paper"><div class="ncr"><article class="sheet" id="paper" aria-labelledby="mt"></article></div>
  <div class="actions"><button class="tape" data-a="loading">${tr('استلم وحمّل', 'Sign and load')}</button><button class="slip" data-a="book">${tr('الخريطة', 'Map')}</button></div></section>
<section class="screen paper" data-s="book"><div class="ncr"><article class="sheet" id="book"></article></div><div class="actions"><button class="slip" data-a="menu">${tr('رجوع', 'Back')}</button></div></section>
<section class="screen paper" data-s="diary"><div class="ncr"><article class="sheet" id="diary"></article></div><div class="actions"><button class="slip" data-a="menu">${tr('رجوع', 'Back')}</button></div></section>
<section class="screen garage" data-s="garage"><div class="tray" id="garage"></div></section>
<section class="screen paper" data-s="extra"><div class="ncr"><article class="sheet" id="extra" tabindex="0" role="region" aria-label="${tr('رحلة تكميلية', 'Extra trip')}"></article></div><div class="actions"><button class="tape" data-a="extra">${tr('وصّلها بنفسك', 'Deliver it yourself')}</button><button class="slip" data-a="send">${tr('خلّي حمّودة يوصلها', 'Let Hamouda take it')}</button></div></section>
<section class="screen loading" data-s="loading"><div class="tray"><header><h2>${tr('حمّل المقطورة', 'Load the trailer')}</h2><p id="loadhelp"></p></header>
  <div class="goods" id="goods" role="group" aria-label="${tr('الأصناف', 'Items')}"></div>
  <div class="balance"><div class="scale" role="img" id="scaleimg"><div class="deck" id="deck"></div><i class="com" id="com"></i></div><ul id="advice" aria-live="polite"></ul></div>
  <div class="row"><button class="slip" data-a="auto" id="auto">${tr('رتّبها عني', 'Stack it for me')}</button><button class="slip" data-a="rotate" id="rot">${icon.rotate}<span>${tr('لفّه', 'Turn it')}</span></button></div>
  <button class="tape" data-a="drive" id="go" disabled>${tr('يلا نطلع', 'Hit the road')}</button></div></section>
<section class="screen hud" data-s="drive"><div class="topright"><button class="round" data-a="pause" aria-label="${tr('إيقاف مؤقت', 'Pause')}">${icon.pause}</button><button class="round" data-a="camera" aria-label="${tr('غيّر الكاميرا', 'Change camera')}">${icon.camera}</button></div>
  <div class="guide"><span id="garrow">${icon.straight}</span><div><strong id="gdist"></strong><span id="gname"></span></div></div>
  <div class="gauges"><div class="g" id="g-cargo"><span>${icon.box}</span><div><i></i></div><b></b><span class="sr">${tr('سلامة الحمولة', 'Load condition')}</span></div><div class="g" id="g-trust"><span>${icon.trust}</span><div><i></i></div><b></b><span class="sr">${tr('ثقة الأهالي', 'Neighbours\' trust')}</span></div>
  <div class="g" id="g-heat" hidden><span>${icon.heat}</span><div><i></i></div><b></b><span class="sr">${tr('حرارة الوجبات', 'Meal heat')}</span></div><div class="g" id="g-calm" hidden><span>${icon.wave}</span><div><i></i></div><b></b><span class="sr">${tr('هدوء الميّ في الخزان', 'Water steadiness')}</span></div><div class="g" id="g-energy" hidden><span>${icon.energy}</span><div><i></i></div><b></b><span class="sr">${tr('نشاط نعناع', 'Nanaa\'s energy')}</span></div><div class="g" id="g-fuel" hidden><span>${icon.fuel}</span><div><i></i></div><b></b><span class="sr">${tr('السولار', 'Diesel')}</span></div></div>
  <canvas id="map" width="300" height="300" role="img" aria-label="${tr('خريطة الطريق', 'Route map')}"></canvas>
  <div class="speed"><b id="spd">0</b><span>${tr('كم/س', 'km/h')}</span></div>
  <p class="alert" id="alert" role="status"></p>
  <div class="pads" dir="ltr" id="pads"><div class="pad steer"><button class="pb wide" data-btn="reverse" aria-label="${tr('رجوع', 'Reverse')}">${icon.reverse}</button><button class="pb" data-btn="left" aria-label="${tr('يسار', 'Left')}">${icon.left}</button><button class="pb" data-btn="right" aria-label="${tr('يمين', 'Right')}">${icon.right}</button></div><div class="pad go"><button class="pb sm" data-btn="horn" aria-label="${tr('زمور', 'Horn')}">${icon.horn}</button><button class="pb" data-btn="brake" aria-label="${tr('فرامل', 'Brake')}">${icon.brake}</button><button class="pb gas" data-btn="gas" aria-label="${tr('بنزين', 'Gas')}">${icon.gas}</button></div></div></section>
<section class="screen serve" data-s="serve"><div class="tray"><div class="cardwrap" id="card" aria-live="polite"></div><div class="parcels" id="parcels" role="group" aria-label="${tr('اختار الطرد', 'Choose the parcel')}"></div></div></section>
<section class="screen report" data-s="report"><div class="ncr"><article class="sheet" id="report" tabindex="0" role="region" aria-label="${tr('تقرير الميدان', 'Field report')}"></article></div><div class="actions"><button class="tape" data-a="next">${tr('المهمة الجاية', 'Next mission')}</button><button class="slip" data-a="again">${tr('عيد المشوار', 'Replay')}</button><button class="slip" data-a="menu">${tr('القائمة', 'Menu')}</button><span id="links"></span></div></section>
<div class="bubble" id="bubble" hidden><b></b><p></p></div>
<dialog id="dlg"></dialog>`;
    root.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b) this.act(b.dataset.a!, b); });
    this.map = $<HTMLCanvasElement>('#map').getContext('2d')!;
    addEventListener('keydown', (e) => { const g = this.game; if (g?.state === 'serve' && /^Digit[1-4]$/.test(e.code)) g.give(AID[g.level.aid].parcels[+e.code[5]! - 1]!.rule); });
    const touch = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) touch(); addEventListener('touchstart', touch, { once: true, passive: true });
    document.body.classList.toggle('swap', save.settings.swap);
    if (BRAND.donate || BRAND.site) $('#links').innerHTML = [BRAND.site && `<a class="slip" href="${BRAND.site}" target="_blank" rel="noopener">${tr('موقع', 'Website:')} ${BRAND.org}</a>`, BRAND.donate && `<a class="slip" href="${BRAND.donate}" target="_blank" rel="noopener">${tr('تبرّع', 'Donate')}</a>`].filter(Boolean).join('');
    const dlg = $<HTMLDialogElement>('#dlg'); dialogShim(dlg); dlg.addEventListener('close', () => { if (this.back?.isConnected && this.back.getClientRects().length) this.back.focus({ preventScroll: true }); this.back = null; if (this.game?.paused) this.game.togglePause(); });
  }
  protected parcelPic(k: Rule, i: number) {
    const big = k === 'large', x = big ? 6 : 12, w = big ? 44 : 32, h = big ? 34 : 25, y = 46 - h, c = 28, line = 'fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"';
    const bottle = `<path d="M${c - 5} ${y + 7}h10v3l3 4v13h-16v-13l3-4z" fill="#fff"/><path d="M${c - 8} ${y + 18}h16v5h-16z" fill="#7fb4d8"/>`;
    const mark = k === 'infant' ? bottle : k === 'young' || k === 'older' ? `${bottle}<text x="${c}" y="${y + 20}" text-anchor="middle" font-size="13" font-weight="700" fill="#12262a">${i + 1}</text>`
      : k === 'diabetic' ? `<path d="M${c} ${y + 5}s8 8 8 13a8 8 0 0 1-16 0c0-5 8-13 8-13z" fill="#fff"/><path d="M${c - 4} ${y + 18}h8M${c} ${y + 14}v8" stroke="#b8264f" stroke-width="2.600"/>`
      : k === 'elder' ? `<path ${line} d="M${c - 3} ${y + 23}V${y + 10}a4 4 0 0 1 8 0v2"/>` : k === 'mobility' ? `<path ${line} d="M${c - 9} ${y + 14}l9-7 9 7v9h-18zM${c - 2} ${y + 23}v-6h4v6"/>` : k === 'pregnant' ? `<path d="M${c} ${y + 23}s-9-5-9-11a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 6-9 11-9 11z" fill="#fff"/>`
      : `<rect x="${c - 8}" y="${y + 9}" width="16" height="11" fill="#fff"/><rect x="${c - 5}" y="${y + 12}" width="10" height="2.500" fill="#0f6d67"/>`;
    return `<svg viewBox="0 0 56 52" aria-hidden="true"><path d="M${x} ${y}h${w}v${h}h-${w}z" fill="#c4965f"/><path d="M${x} ${y}h${w}v6h-${w}z" fill="#a97c48"/><path d="M${c - 4} ${y}h8v${h}h-8z" fill="#e6d2a8"/>${mark}</svg>`;
  }
  protected parcels(aid: AidType) { $('#parcels').innerHTML = (AID[aid].parcels as readonly ParcelSpec[]).map((q, i) => `<button class="parcel p-${q.rule}" data-a="give" data-k="${q.rule}"><span class="pic">${this.parcelPic(q.rule, i)}</span><span><b>${q.name}</b><small>${q.hint}</small></span><kbd>${i + 1}</kbd></button>`).join(''); }
  attach(g: Game) { this.game = g; g.input.bind($('#pads')); }
  progress(p: number, msg?: string) { $('#bootbar').style.transform = `scaleX(${p})`; if (msg) $('#bootmsg').textContent = msg; }

  /** شاشة انتظار أثناء بناء مهمة ثانية. */
  wait(on: boolean) { if (on) { document.body.dataset.state = 'boot'; this.root.querySelectorAll<HTMLElement>('.screen').forEach((e) => e.classList.toggle('on', e.dataset.s === 'boot')); this.progress(0.4, tr('بنجهّز المهمة…', 'Getting the mission ready…')); } else this.progress(1); }

  act(a: string, el?: HTMLElement) {
    const g = this.game; if (!g) return; this.sound.start();
    if (a !== 'give' && a !== 'auto') this.sound.tap();
    const shut = () => $<HTMLDialogElement>('#dlg').close();
    if (a === 'paper') void g.toPaper(nextMission(this.save)); else if (a === 'next') { const n = nextMission(this.save); if (n in this.save.stars || !unlocked(n, this.save)) { this.line = g.level.line; g.toBook(); } else void g.toPaper(n); } else if (a === 'again') void g.toPaper(); else if (a === 'mission') void g.toPaper(el!.dataset.k as MissionId); else if (a === 'book') { this.line = g.level.line; g.toBook(); } else if (a === 'line') { this.line = el!.dataset.k as LineId; this.book(); this.refocus(`#book .lrow[data-k="${this.line}"]`); } else if (a === 'diary') g.toDiary(); else if (a === 'page') { const o = this.page === el!.dataset.k; this.page = o ? '' : el!.dataset.k!; this.diary(); const q = `#diary [data-k="${el!.dataset.k}"]`; $(q).closest('li')!.scrollIntoView({ block: 'nearest' }); this.refocus(q); } else if (a === 'garage') g.toGarage(); else if (a === 'extra') g.startExtra(); else if (a === 'send') g.sendExtra(); else if (a === 'tab') { this.tab = el!.dataset.k as Tab; g.front = this.tab === 'vehicle'; this.garage(); } else if (a === 'look') this.lookAt(g, el!.dataset.k!); else if (a === 'take') this.take(g); else if (a === 'upgrade') this.purchase(g, { type: 'upgrade', id: el!.dataset.k as UpgradeId }); else if (a === 'export') this.download(); else if (a === 'lang') switchLang(); else if (a === 'install') void this.install(); else if (a === 'replace') this.replace(); else if (a === 'loading') g.toLoading(); else if (a === 'menu') { shut(); g.toMenu(); } else if (a === 'auto') g.arrange(); else if (a === 'rotate') g.rotate(); else if (a === 'drive') g.startDrive(); else if (a === 'pause') g.togglePause(); else if (a === 'camera') g.toggleCamera();
    else if (a === 'give') g.give(el!.dataset.k as Rule); else if (a === 'settings') this.settings(); else if (a === 'about') this.about(); else if (a === 'close') shut();
    else if (a === 'recover') { shut(); g.recover(); } else if (a === 'restart') { shut(); void g.toPaper(); }
  }
  show(s: State, g: Game) {
    document.body.dataset.state = s; this.root.querySelectorAll<HTMLElement>('.screen').forEach((e) => { const on = e.dataset.s === s; e.classList.toggle('on', on); e.inert = !on; });
    $('#bubble').hidden = true; this.sayT = 0;
    if (s === 'menu') { const n = Object.values(this.save.stars).reduce((a, q) => a + q.stars, 0); $('#best').textContent = Object.keys(this.save.stars).length ? tr(`معك ${this.save.points} نقطة أثر و${starsText(n)}`, `You have ${this.save.points} impact points and ${starsText(n)}`) : ''; }
    if (s === 'paper') this.paper(g); if (s === 'book') this.book(); if (s === 'diary') this.diary(); if (s === 'extra') this.extra(g); if (s === 'serve') this.parcels(g.level.aid);
    if (s === 'garage') { this.tab = 'vehicle'; g.front = true; this.eye = { ...this.save.pick }; this.garage(); }
    if (s === 'loading') { this.loadBuilt = false; this.loading(g); }
    if (s === 'drive') { this.lastGuide = ''; this.countT = 0; $('#g-heat').hidden = g.level.aid !== 'hot' || g.extra; $('#g-calm').hidden = !g.isTank; $('#g-energy').hidden = g.V.perk !== 'animal'; $('#g-fuel').hidden = !g.level.fuel || g.extra; $('#g-cargo').hidden = g.extra; const shown = this.root.querySelectorAll('.gauges .g:not([hidden])').length; this.root.style.setProperty('--gauges', String(Math.max(0, shown - 2))); }
    const f = this.root.querySelector<HTMLElement>('.screen.on .tape:not([disabled])'); if (s !== 'drive' && s !== 'serve') f?.focus({ preventScroll: true });
  }
  // ---- دفتر المهمات وورقة المهمة
  protected book() {
    this.line ??= this.game!.level.line; const S = this.save, cur = this.line;
    const stars = (id: MissionId) => { const r = S.stars[id]; return `<span class="ms" role="img" aria-label="${r ? tr(`${r.stars} من 3 نجوم`, `${r.stars} of 3 stars`) : tr('لسا ما انلعبت', 'not played yet')}">${[1, 2, 3].map((i) => `<i class="${r && i <= r.stars ? 'on' : ''}">${icon.star}</i>`).join('')}</span>`; };
    const row = (id: MissionId) => { const m = MISSIONS[id], open = unlocked(id, S), quick = id.startsWith('quick-'), hard = id.startsWith('hard-'); return `<li><button class="mrow" data-a="mission" data-k="${id}" ${open ? '' : 'disabled'}><span><b>${m.title}</b><small>${quick ? `<em>${tr('سريعة', 'Quick')}</em> ` : hard ? `<em>${tr('أيام صعبة', 'Hard days')}</em> ` : ''}${open ? m.note : quick ? tr('بتفتح بعد أول توصيلة بالخط', 'Opens after your first delivery on this line') : hard ? tr('بتفتح بعد أول توصيلة بالرمال', 'Opens after your first delivery in Al-Rimal') : lineOpen(m.line, S) ? tr('خلّص اللي قبلها', 'Finish the one before it') : tr('الخط لسا مسكّر', 'This line is still closed')}</small></span>${open ? stars(id) : icon.lock}</button></li>`; };
    const lines = LINE_IDS.map((l, i) => {
      const open = lineOpen(l, S), on = l === cur, prev = LINE_IDS[i - 1], n = lineStars(l, S);
      return `<li class="${on ? 'on' : ''}"><button class="lrow" data-a="line" data-k="${l}" aria-expanded="${on}"><i class="no">${i + 1}</i><span><b>${LINES[l].name}</b><small>${open || !prev ? LINES[l].note : tr(`بيفتح بـ ${BALANCE.unlockLine} نجوم من ${LINES[prev].name}، ومعك ${lineStars(prev, S)}`, `Opens with ${BALANCE.unlockLine} stars from ${LINES[prev].name}. You have ${lineStars(prev, S)}`)}</small></span>${open ? `<span class="tally"><b>${n}</b> ${tr('من 9', 'of 9')} ${icon.star}</span>` : icon.lock}</button>${on ? `<ul class="mlist">${MISSION_IDS.filter((m) => MISSIONS[m].line === l).map(row).join('')}</ul>` : ''}</li>`;
    }).join('');
    $('#book').innerHTML = `<header><div><h2>${tr('خريطة القطاع', 'Strip map')}</h2><p>${tr('كل المخازن ونقاط التوزيع من خيال اللعبة', 'Every depot and delivery point here is invented')}</p></div></header><div class="strip">${this.strip(cur)}<ol class="lines">${lines}</ol></div>`;
    $('#book .lines .on').scrollIntoView({ block: 'nearest' });
  }
  /** دفتر الأيام: كل صفحة أزمة موثّقة بتاريخها ومصدرها، وبعضها مهمة تُلعب. */
  protected page = '';
  protected diary() {
    const open = 'rimal-1' in this.save.stars;
    $('#diary').innerHTML = `<header><div><h2>${tr('دفتر الأيام الصعبة', 'The hard days diary')}</h2><p>${tr('إشي مرّ عالناس فعلًا، بتاريخه ومصدره. العائلات والمواقع باللعبة من الخيال.', 'What people really lived through, dated and sourced. The families and places in the game are invented.')}</p></div></header><ol class="days">${DIARY.map((d) => {
      const on = d.id === this.page, r = d.mission && this.save.stars[d.mission];
      return `<li class="${on ? 'on' : ''}"><button data-a="page" data-k="${d.id}" aria-expanded="${on}"><b>${d.title}</b><span>${d.fig}</span></button>${on ? `<div class="day"><p>${d.text}</p><p class="life">${d.life}</p><p class="src"><a href="${d.url}" target="_blank" rel="noopener noreferrer">${d.source}</a></p>${d.mission ? `<button class="slip go" data-a="mission" data-k="${d.mission}" ${open ? '' : 'disabled'}>${open ? `${tr('العب:', 'Play:')} ${MISSIONS[d.mission].title}${r ? ` (${starsText(r.stars)})` : ''}` : tr('المهمة بتفتح بعد أول توصيلة بالرمال', 'The mission opens after your first delivery in Al-Rimal')}</button>` : ''}</div>` : ''}</li>`; }).join('')}</ol>`;
  }
  protected strip(cur: LineId) { return stripMap(cur, (l) => lineOpen(l, this.save), `${tr('خريطة قطاع غزة، والخط المختار', 'Map of the Gaza Strip, selected line:')} ${LINES[cur].name}`, tr('البحر المتوسط', 'Mediterranean')); }
  protected paper(g: Game) {
    const L = g.level, m = MISSIONS[L.id as MissionId], A = AID[L.aid], opt = (id: string, name: string, cur: string, more = '') => `<option value="${id}" ${id === cur ? 'selected' : ''}>${name}${more}</option>`;
    $('#paper').innerHTML = `<header><div><h2 id="mt">${m.title}</h2><p>${LINES[L.line].name}${comma}${tr('من مخزن', 'from the depot of')} ${BRAND.org}</p></div></header>
  <dl><div><dt>${tr('الوجهة', 'To')}</dt><dd>${L.stops.map((q) => q.name).join(tr('، وبعدها ', ', then '))}</dd></div><div><dt>${tr('العائلات', 'Families')}</dt><dd>${fams(L.families)}</dd></div><div><dt>${tr('المعونة', 'Aid')}</dt><dd>${A.name}<small>${A.effect}</small></dd></div><div><dt>${tr('الظرف', 'Conditions')}</dt><dd>${m.note}${this.hazards(L)}</dd></div>
  <div><dt><label for="pv">${tr('المركبة', 'Vehicle')}</label></dt><dd><select id="pv">${this.save.owned.vehicles.map((v) => opt(v, VEHICLES[v].name, g.vehicleId)).join('')}</select></dd></div><div><dt><label for="pt">${tr('المقطورة', 'Trailer')}</label></dt><dd><select id="pt">${g.trailers.map((t) => opt(t, TRAILERS[t].name, g.trailerId, this.save.owned.trailers.includes(t) ? '' : tr(' (إعارة)', ' (on loan)'))).join('')}</select></dd></div></dl>
  <div class="aims"><b>${tr('لمسات الكابتن', 'Captain\'s touches')}</b><ul>${MEDALS.map((k) => { const on = this.save.medals[L.id]?.includes(k); return `<li class="${on ? 'on' : ''}">${on ? icon.star : '<i></i>'}<span><b>${MEDAL[k][0]}</b><small>${MEDAL[k][1]}</small></span></li>`; }).join('')}</ul></div>${g.help ? `<p class="helped">${tr('أبو العبد معك بهالمحاولة: الحمولة بتتحمّل أكثر والوقت أوسع شوي.', 'Abu Al-Abed is helping this time: the load forgives more and the clock is a little longer.')}</p>` : ''}
  <p class="fit" id="fit" aria-live="polite"></p><p class="fict">${tr('المخزن ونقاط التوزيع من خيال اللعبة، ومش مواقع حقيقية.', 'The depot and delivery points are invented for the game. They are not real sites.')}</p><div class="stamp" aria-hidden="true">${tr('صادر<br>من المخزن', 'Released<br>by depot')}</div>`;
    const fit = () => { const over = g.weight > g.V.cap, wet = L.weather === 'rain' && g.trailerId === 'tarp', good = wet || g.T.best.includes(L.aid); $('#fit').innerHTML = `<span class="${over ? 'warn' : 'ok'}">${over ? '!' : '✓'} ${tr(`الوزن ${g.weight} كيلو، والمركبة مرتاحة لحد ${g.V.cap}`, `Load ${g.weight} kg, comfortable up to ${g.V.cap}`)}</span><span class="${good ? 'ok' : 'warn'}">${good ? wet ? tr('✓ الشادر بيحمي من المطر', '✓ The tarp keeps the rain off') : tr('✓ المقطورة مناسبة', '✓ Good trailer for this') : tr('! في مقطورة أنسب لهالمعونة', '! Another trailer suits this aid better')}</span>`; };
    $<HTMLSelectElement>('#pv').onchange = (e) => { const v = (e.target as HTMLSelectElement).value as VehicleId; this.save.pick.vehicle = v; writeSave(this.save); g.equip(v, g.trailerId); g.resetRun(); fit(); };
    $<HTMLSelectElement>('#pt').onchange = (e) => { g.equip(g.vehicleId, (e.target as HTMLSelectElement).value as TrailerId); g.resetRun(); fit(); }; fit();
  }
  /** ملصقات الظرف الخاص: مطر، ليل، طين، طريق مغلق، قافلة. */
  protected hazards(L: Game['level']) {
    const t = [L.weather === 'rain' && tr('مطر: الفرامل أبطأ', 'Rain: brakes are slower'), L.timeOfDay === 'night' && tr('سواقة ليلية', 'Night driving'), L.mud > 0 && tr('طين عالطريق', 'Mud on the road'), L.closed.length > 0 && tr('شارع مسكّر', 'Road closed'), L.fuel && tr('السولار محسوب', 'Diesel is rationed'), L.signal && tr('الاتصالات بتقطع', 'Signal drops out'), L.moving && tr('نازحين عالطريق', 'Families on the move'), L.convoy && tr('قافلة من مركبتين', 'Convoy of two'), L.stops.length > 2 && tr(`${L.stops.length} محطات`, `${L.stops.length} stops`)].filter(Boolean);
    return t.length ? `<span class="hz">${t.map((x) => `<i>${x}</i>`).join('')}</span>` : '';
  }
  protected extra(g: Game) {
    $('#extra').innerHTML = `<header><div><h2>${tr('رحلة تكميلية', 'Follow-up trip')}</h2><p>${tr('ورقة تعويض من المخزن', 'Replacement slip from the depot')}</p></div></header><p class="lead2">${tr('هاي الأصناف تعبت بالطريق، وجهّزنا بدلها. نصيب العائلات محفوظ.', 'These items had a rough ride, so we packed replacements. Every family still gets their full share.')}</p><ul class="lost">${g.losses.map(([k, n]) => `<li><span class="gp gp-${k}"></span><b>${ITEMS[k].name}</b><i>${n}</i></li>`).join('')}</ul><p>${tr('المشوار قصير، وبيبدأ من نقطة تعبئة قريبة. إذا راح حمّودة لحاله بياخد وقت أطول.', 'It is a short run from a nearby loading point. If Hamouda goes on his own it takes longer.')}</p>`;
  }
  // ---- الكراج
  protected garage() {
    const S = this.save, tabs: [Tab, string][] = [['vehicle', tr('المركبات', 'Vehicles')], ['trailer', tr('المقطورات', 'Trailers')], ['upgrade', tr('الترقيات', 'Upgrades')]], bar = (n: string, v: number) => `<div class="st"><span>${n}</span><i style="--v:${Math.min(1, Math.max(0.06, v))}"></i></div>`;
    let body = '', act = '';
    if (this.tab === 'upgrade') body = `<ul class="ups">${(Object.keys(UPGRADES) as UpgradeId[]).map((k) => { const n = S.upgrades[k], p = UPGRADE_PRICES[n]; return `<li><span><b>${UPGRADES[k].name}</b><small>${UPGRADES[k].note}</small><span class="pips" role="img" aria-label="${tr(`المستوى ${n} من 3`, `Level ${n} of 3`)}">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span></span>${p === undefined ? `<em>${tr('مكتملة', 'Complete')}</em>` : `<button class="slip" data-a="upgrade" data-k="${k}" ${S.points < p ? 'disabled' : ''} aria-label="${tr(`رقّي ${UPGRADES[k].name} بـ ${p} نقطة`, `Upgrade ${UPGRADES[k].name} for ${p} points`)}">${tr(`${p} نقطة`, `${p} points`)}</button>`}</li>`; }).join('')}</ul>`;
    else {
      const T = this.tab, all = T === 'vehicle' ? VEHICLES : TRAILERS, own: string[] = T === 'vehicle' ? S.owned.vehicles : S.owned.trailers, cur = this.eye[T], price = priceOf({ type: T, id: cur } as Good, S);
      body = `<div class="glist" role="group" aria-label="${T === 'vehicle' ? tr('المركبات', 'Vehicles') : tr('المقطورات', 'Trailers')}">${Object.entries(all).map(([k, v]) => `<button data-a="look" data-k="${k}" aria-pressed="${k === cur}"><b>${v.name}</b><small>${own.includes(k) ? (S.pick[T] === k ? tr('عالشغل هلأ', 'In use now') : tr('معك', 'Yours')) : tr(`${v.price} نقطة`, `${v.price} points`)}</small></button>`).join('')}</div>`;
      if (T === 'vehicle') { const v = VEHICLES[this.eye.vehicle]; body += `<div class="spec"><p>${v.note}</p>${bar(tr('السرعة', 'Speed'), v.maxSpeed / 17)}${bar(tr('السحب', 'Pull'), v.engine / 13800)}${bar(tr('الثبات', 'Stability'), (v.stability - 0.5) / 0.75)}${bar(tr('الحمولة', 'Capacity'), v.cap / 1500)}${bar(tr('ضيق اللفّة', 'Tight turns'), 1.35 - v.wheelbase / Math.tan(v.maxSteer) / 5.2)}</div>`; }
      else { const t = TRAILERS[this.eye.trailer]; body += `<div class="spec"><p>${t.note}</p><p class="bests">${tr('أحسن إشي لـ:', 'Best for:')} ${t.best.map((a) => AID[a].name).join(comma)}</p></div>`; }
      const active = S.pick[T] === cur; act = `<button class="tape" data-a="take" ${active || (price !== null && price > S.points) ? 'disabled' : ''}>${active ? tr('عالشغل هلأ', 'In use now') : price === null ? tr('جهّز للشغل', 'Put to work') : price > S.points ? tr(`ناقصك ${price - S.points} نقطة`, `${price - S.points} points short`) : tr(`افتح بـ ${price} نقطة`, `Unlock for ${price} points`)}</button>`;
    }
    $('#garage').innerHTML = `<header><h2>${tr('الكراج', 'Garage')}</h2><p class="pts"><b>${S.points}</b> ${tr('نقطة أثر', 'impact points')}</p></header><div class="tabs" role="group" aria-label="${tr('أقسام الكراج', 'Garage sections')}">${tabs.map(([k, n]) => `<button data-a="tab" data-k="${k}" aria-pressed="${k === this.tab}">${n}</button>`).join('')}</div>${body}<div class="act">${act}<button class="slip" data-a="menu">${tr('رجوع', 'Back')}</button></div>`;
    if (!act) $('#garage .act').style.gridTemplateColumns = '1fr';
    $('#garage .glist [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  protected refocus(sel: string) { document.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true }); }
  protected lookAt(g: Game, k: string) { if (this.tab === 'vehicle') this.eye.vehicle = k as VehicleId; else this.eye.trailer = k as TrailerId; g.preview(this.eye.vehicle, this.eye.trailer); this.garage(); this.refocus(`#garage [data-k="${k}"][data-a=look]`); }
  protected take(g: Game) { if (this.tab === 'upgrade') return; const T = this.tab, good = { type: T, id: this.eye[T] } as Good; if (priceOf(good, this.save) !== null) { this.purchase(g, good); return; } Object.assign(this.save.pick, { [T]: this.eye[T] }); writeSave(this.save); this.garage(); }
  protected purchase(g: Game, good: Good) { if (!buy(good, this.save)) { this.sound.bad(); return; } writeSave(this.save); this.sound.stamp(); this.sound.good(); g.preview(this.eye.vehicle, this.eye.trailer); this.garage(); this.refocus(good.type === 'upgrade' ? `#garage [data-k="${good.id}"]` : '#garage [aria-pressed=true]'); }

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
    for (const b of box.querySelectorAll<HTMLButtonElement>('.good')) { const k = b.dataset.k as ItemKind, left = g.items.filter((i) => i.kind === k && !i.placed).length; $('i', b).textContent = left ? `${left}` : '✓'; b.classList.toggle('sel', g.selected?.kind === k); b.setAttribute('aria-pressed', String(g.selected?.kind === k)); b.disabled = !left; b.setAttribute('aria-label', tr(`${ITEMS[k].name}، ضايل ${left}`, `${ITEMS[k].name}, ${left} left`)); }
    $('#deck').innerHTML = Array.from({ length: 15 }, (_, i) => { const x = i % 3, y = Math.floor(i / 3), st = g.items.filter((q) => q.placed && cells(q).some(([a, b]) => a === x && b === y)), top = st.sort((a, b) => b.z - a.z)[0]; return `<span class="${top ? `t-${top.kind}` : ''}">${st.length > 1 ? st.length : ''}</span>`; }).join('');
    $('#scaleimg').setAttribute('aria-label', tr(`المقطورة من فوق: ${g.items.filter((q) => q.placed).length} من ${g.items.length} محمّلة`, `Trailer from above: ${g.items.filter((q) => q.placed).length} of ${g.items.length} loaded`));
    const l = g.loadInfo, c = $('#com'), any = l.mass > 0; c.style.opacity = any ? '1' : '0'; c.style.left = `${50 - l.side * 46}%`; c.style.top = `${50 - l.front * 44}%`;
    const tips: [boolean, string][] = []; const bad = g.items.filter((i) => i.placed && crushed(g.items, i)).length;
    if (any) {
      if (bad) tips.push([false, tr('في إشي هش تحت إشي أثقل منه', 'Something fragile is under something heavier')]);
      if (Math.abs(l.side) > 0.16) tips.push([false, l.side > 0 ? tr('الحمولة مايلة شمال', 'The load leans left') : tr('الحمولة مايلة يمين', 'The load leans right')]);
      if (l.front < -0.12) tips.push([false, tr('الوزن ورا، جرّه لقدّام', 'Weight is at the back, move it forward')]);
      if (l.cg > 1.32) tips.push([false, tr('الثقيل عالي، بيزيد خطر الانقلاب', 'Heavy items are high up, so it could tip')]);
      if (g.weight > g.V.cap) tips.push([false, tr(`الوزن ${g.weight} كيلو، والمركبة مرتاحة لحد ${g.V.cap}`, `Load ${g.weight} kg, comfortable up to ${g.V.cap}`)]);
      if (!tips.length) tips.push([true, tr('الوزن موزّع مزبوط', 'The weight is well spread')]);
    }
    $('#advice').innerHTML = tips.map(([ok, t]) => `<li class="${ok ? 'ok' : 'warn'}">${ok ? '✓' : '!'} ${t}</li>`).join('') || `<li>${tr('النقطة الحمرا هي مركز الوزن', 'The red dot is the centre of weight')}</li>`;
    $('#loadhelp').textContent = g.allPlaced ? tr('كله محمّل. انقر على أي إشي إذا بدك تنقلها.', 'All loaded. Tap any item to move it.') : g.selected ? tr(`وين نحط ${ITEMS[g.selected.kind].name}؟ انقر على المقطورة أو اسحب.`, `${ITEMS[g.selected.kind].name}: tap or drag to a spot on the trailer.`) : tr('اختار صنف، وبعدين انقر على المقطورة.', 'Pick an item, then tap the trailer.');
    $<HTMLButtonElement>('#go').disabled = !g.allPlaced; $<HTMLButtonElement>('#rot').disabled = !g.selected || ITEMS[g.selected.kind].len < 2; $('#rot').setAttribute('aria-pressed', String(g.rot));
  }
  protected tank(g: Game) {
    if (!this.loadBuilt) { this.loadBuilt = true; $('#goods').innerHTML = `<label class="fill"><b>${tr('قديش نعبّي الخزان؟', 'How full should the tank be?')}</b><input type="range" id="fill" min="60" max="100" step="5" value="${Math.round(g.fill * 100)}"><output id="fillv"></output></label>`; $<HTMLInputElement>('#fill').oninput = (e) => g.setFill(+(e.target as HTMLInputElement).value / 100); }
    const l = g.loadInfo, calm = 1 - (l.fluid ?? 0), over = g.weight > g.V.cap; $('#fillv').textContent = tr(`${Math.round(g.fill * 100)}%، يعني ${g.weight} لتر`, `${Math.round(g.fill * 100)}%, which is ${g.weight} litres`); $('#loadhelp').textContent = tr('أقل تعبئة بتكفّي كل العائلات. المليان راكز بس أثقل.', 'Even the lowest fill is enough for every family. Full is steadier but heavier.');
    $('#advice').innerHTML = `<li class="${calm > 0.6 ? 'ok' : 'warn'}">${calm > 0.6 ? tr('✓ الميّ راكزة جوّا الخزان', '✓ The water sits steady') : tr('! في فراغ، والميّ رح تترجرج باللفّات', '! There is a gap, so the water will slosh on bends')}</li><li class="${over ? 'warn' : 'ok'}">${over ? tr(`! أثقل من راحة المركبة (${g.V.cap} كيلو)`, `! More than the vehicle likes (${g.V.cap} kg)`) : tr('✓ الوزن مناسب للمركبة', '✓ The weight suits the vehicle')}</li>`; $<HTMLButtonElement>('#go').disabled = false;
  }
  // ---- التوزيع
  card(f: Family | null, i: number, n: number) {
    const c = $('#card'); document.body.classList.remove('stamped'); $('#parcels').querySelectorAll('.parcel').forEach((p) => p.classList.remove('yes', 'no')); this.lockParcels(!f);
    if (!f) { c.innerHTML = `<div class="fam wait"><p>${tr('سمر بتفتح دفتر البطاقات…', 'Samar is opening the card book…')}</p></div>`; return; }
    const people = Array.from({ length: Math.min(f.size, 10) }, () => icon.person).join('');
    c.innerHTML = `<div class="fam"><header><h2>${f.name}</h2><span>${tr(`${i} من ${n}`, `${i} of ${n}`)}</span></header><div class="ppl" role="img" aria-label="${tr(`${f.size} أفراد`, `${f.size} people`)}"><b>${f.size}</b><span>${tr('عدد الأفراد', 'people at home')}</span><div>${people}</div></div><ul class="tags">${f.infant ? `<li>${icon.baby}${this.game!.level.aid === 'milk' ? tr(`رضيع عمره ${months(f.infant)}`, `Baby, ${months(f.infant)} old`) : tr('عندهم رضيع', 'Has a baby')}</li>` : ''}${f.diabetic ? `<li>${icon.sugar}${tr('مريض سكري', 'Has a diabetic')}</li>` : ''}${f.priority ? `<li class="pri">${icon.cane}${tr('أولوية:', 'Priority:')} ${PRIORITY[f.priority]}</li>` : ''}${!f.infant && !f.diabetic && !f.priority ? `<li class="none">${tr('ما في ملاحظات', 'No notes')}</li>` : ''}</ul><p class="story">${f.story}</p><div class="ct"><i></i></div><div class="seal" aria-hidden="true">${tr('تم التسليم', 'Delivered')}</div></div>`;
  }
  protected lockParcels(v: boolean) { $('#parcels').querySelectorAll<HTMLButtonElement>('.parcel').forEach((b) => (b.disabled = v)); }
  cardTime(k: number) { const i = this.root.querySelector<HTMLElement>('.ct i'); if (i) { i.parentElement!.style.visibility = k < 0 ? 'hidden' : 'visible'; i.style.transform = `scaleX(${Math.max(0, k)})`; } }
  stamp(ok: boolean, k: Rule, want: Rule) { this.lockParcels(true); const p = $('#parcels'); $(`.p-${want}`, p).classList.add('yes'); if (!ok) $(`.p-${k}`, p).classList.add('no'); $('.seal').textContent = ok ? tr('تم التسليم', 'Delivered') : tr('بدّلناها', 'Swapped'); document.body.classList.add('stamped'); }
  // ---- أثناء القيادة
  flash(k: 'cargo' | 'trust') { const e = $(`#g-${k}`); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); }
  say(who: Speaker, text: string) { const b = $('#bubble'); $('b', b).textContent = SPEAKERS[who]; $('p', b).textContent = text; b.hidden = false; this.who = who; this.sayT = 1.6 + text.length * 0.055; this.placeBubble(); }
  protected placeBubble() {
    const b = $('#bubble'), p = this.who && this.game?.headOf(this.who); b.classList.toggle('dock', !p);
    if (!p) { b.style.transform = ''; return; }
    const w = b.offsetWidth, h = b.offsetHeight, drive = document.body.dataset.state === 'drive', port = innerWidth < innerHeight;
    // أثناء القيادة تجلس الفقاعة بجانب أبو العبد حتى لا تحجب الطريق
    b.classList.toggle('beside', drive);
    let x = p.x - w / 2, y = p.y - h - 12;
    if (drive) { x = port ? (innerWidth - w) / 2 : p.x + 70; y = port ? 276 : p.y - h / 2 + 20; }
    const tray = this.root.querySelector<HTMLElement>('.screen.on .tray')?.getBoundingClientRect(), ltr = lang === 'en', right = tray && !port && !ltr ? tray.left : innerWidth, left = tray && !port && ltr ? tray.right : 0, gauges = drive && !port ? 176 : 0; if (tray && port) y = Math.min(y, tray.top - h - 24);
    b.style.transform = `translate(${Math.round(Math.min(right - w - 10 - gauges, Math.max(left + 10, x)))}px, ${Math.round(Math.max(12, y))}px)`;
  }
  frame(g: Game, dt: number) {
    if (this.sayT > 0) { if (!g.paused) this.sayT -= dt; if (this.sayT <= 0) $('#bubble').hidden = true; else this.placeBubble(); }
    if (g.state !== 'drive') return;
    this.countT -= dt; if (this.countT > 0) return; this.countT = 0.1;
    const set = (id: string, v: number) => { const e = $(id); $('i', e).style.transform = `scaleX(${v / 100})`; $('b', e).textContent = `${Math.round(v)}`; e.classList.toggle('low', v < 60); };
    set('#g-cargo', condition(g.items) * 100); set('#g-trust', g.trust); if (g.level.aid === 'hot') set('#g-heat', g.heat); if (g.isTank) set('#g-calm', 100 - Math.abs(g.body.slosh) * 100); if (g.V.perk === 'animal') set('#g-energy', g.energy); if (g.level.fuel) set('#g-fuel', g.fuel); $('#spd').textContent = String(Math.round(Math.abs(g.body.v) * 3.6));
    const t = g.nav.nextTurn(g.navS), d = g.distance, near = d < 26, cut = g.noSignal && d > 60, a = cut && !(t && t.dist < 60) ? 'nosignal' : near ? 'park' : t && t.dist < 90 ? (t.dir > 0 ? 'turnL' : 'turnR') : 'straight';
    const txt = cut ? (a === 'nosignal' ? tr('الشبكة مقطوعة', 'No signal') : a === 'turnR' ? tr('يمين، بيقول أبو العبد', 'Right, says Abu Al-Abed') : tr('يسار، بيقول أبو العبد', 'Left, says Abu Al-Abed')) : near ? tr('اوقف جوّا الأصفر', 'Stop inside the yellow') : a === 'turnR' ? tr(`يمين بعد ${Math.round(t!.dist / 5) * 5} م`, `Right in ${Math.round(t!.dist / 5) * 5} m`) : a === 'turnL' ? tr(`يسار بعد ${Math.round(t!.dist / 5) * 5} م`, `Left in ${Math.round(t!.dist / 5) * 5} m`) : tr('خليك دغري', 'Straight on');
    if (this.lastGuide !== a) { this.lastGuide = a; $('#garrow').innerHTML = icon[a as 'park']; } $('#gdist').textContent = txt; $('#gname').textContent = a === 'nosignal' ? tr('خليك دغري لحد ما يحكيلك', 'Straight on until he tells you') : near ? g.level.stops[g.leg]!.name : `${g.level.stops[g.leg]!.name}${comma}${Math.round(d / 10) * 10} ${tr('م', 'm')}`;
    const al = g.autoBrake ? tr('في ناس قدّامك، فرملنا لحالنا', 'People ahead, so we braked') : this.inZone && Math.abs(g.body.v) > 0.6 ? tr('هون! دوس فرامل', 'Here! Hit the brakes') : g.V.perk === 'animal' && g.energy < 20 ? tr('نعناع تعبان، اوقف شوي يرتاح', 'Nanaa is tired. Stop and let him rest') : g.body.jack ? tr('المقطورة انثنت، اطلع لقدّام', 'The trailer jackknifed. Pull forward') : g.body.tip > 0.72 ? tr('خفّف، المقطورة بتميل', 'Slow down, the trailer is leaning') : g.level.fuel && g.fuel > 0 && g.fuel < 45 && Math.abs(g.body.v) > 8 ? tr('هدّي، السولار بيخلص', 'Ease off, the diesel is running out') : g.lesson < 0 && g.nav.length - g.navS > 30 && g.seconds < 9 && Math.abs(g.body.v) < 0.5 ? (document.body.classList.contains('touch') ? tr('اضغط زر البنزين لتبدأ', 'Press the gas button to start') : tr('اضغط السهم ↑ لتبدأ، والأسهم للّف', 'Press ↑ to start, arrows to steer')) : '';
    const say = al || (g.lesson >= 0 ? this.lesson(g.lesson, g.input.pad.used) : ''), e = $('#alert'); if (e.textContent !== say) e.textContent = say; e.classList.toggle('teach', !al && !!say);
    if ((this.mapT = (this.mapT + 1) % 2) === 0) this.drawMap(g);
  }
  /** نص درس القيادة حسب الجهاز: لمس، أو لوحة مفاتيح، أو يد تحكم. */
  protected lesson(i: number, pad: boolean) {
    const touch = document.body.classList.contains('touch'), k = (p: string, t: string, c: string) => (pad ? p : touch ? t : c);
    return [
      tr(`دوس بنزين: ${k('RT', 'الزر الكبير', 'السهم لفوق')}`, `Gas: ${k('RT', 'the big button', 'up arrow')}`),
      tr(`لفّ المقود: ${k('العصا اليسار', 'السهمين', 'السهم يمين أو يسار')}`, `Steer: ${k('left stick', 'the two arrows', 'left and right arrows')}`),
      tr(`جرّب الفرامل: ${k('LT', 'زر الفرامل', 'المسطرة')}`, `Try the brakes: ${k('LT', 'the brake button', 'space bar')}`),
      tr(`سلّم عالناس بالزمور: ${k('X', 'زر الزمور', 'حرف H')}`, `Say hello with the horn: ${k('X', 'the horn button', 'H')}`),
      tr('اتبع الأسهم الصفرا، وخفّف قبل الحفر', 'Follow the yellow arrows and slow for potholes'),
    ][i] ?? '';
  }
  /** يد التحكم: تنقل واختيار في القوائم، وأزرار سريعة أثناء القيادة. */
  pad(dt: number) {
    const g = this.game; if (!g) return; const d = $<HTMLDialogElement>('#dlg');
    g.input.pad.poll(dt, {
      press: (i) => {
        const drive = g.state === 'drive' && !g.paused && !d.open; this.sound.start();
        if (drive) { if (i === 3) g.input.onAction('camera'); if (i === 9) g.input.onAction('pause'); if (i === 8) g.input.onAction('reset'); return; }
        if (i === 0) (document.activeElement as HTMLElement | null)?.click(); if (i === 1) { if (d.open) d.close(); else this.root.querySelector<HTMLElement>('.screen.on [data-a=menu]')?.click(); } if (i === 9 && g.paused) g.togglePause();
      },
      move: (m) => { if (g.state === 'drive' && !d.open) return; const scr = d.open ? d : this.root.querySelector<HTMLElement>('.screen.on'); if (scr) moveFocus(scr, m); },
    });
  }
  protected drawMap(g: Game) {
    const c = this.map, m = g.minimap, px = Math.round(c.canvas.clientWidth * Math.min(2, devicePixelRatio)); if (px && px !== this.mapW) { c.canvas.width = c.canvas.height = this.mapW = px; }
    const S = c.canvas.width, k = S / 230, b = m.body; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.fillStyle = 'rgba(18,38,42,.82)'; c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, 7); c.fill(); c.save(); c.clip();
    c.translate(S / 2, S * 0.62); c.rotate(b.h + Math.PI); c.scale(k, k); c.translate(-b.x, -b.z); c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = '#7f9797'; for (const e of m.roads.edges) { c.lineWidth = e.hw * 1.7; c.beginPath(); e.pts.forEach((p) => c.lineTo(p[0], p[1])); c.stroke(); }
    if (g.noSignal && g.distance > 60) { c.restore(); c.fillStyle = 'rgba(18,38,42,.9)'; c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, 7); c.fill(); c.strokeStyle = '#e8efe9'; c.lineWidth = S * 0.035; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(S * (0.32 + i * 0.12), S * 0.64); c.lineTo(S * (0.32 + i * 0.12), S * (0.58 - i * 0.075)); c.stroke(); } c.strokeStyle = '#ff9d8a'; c.beginPath(); c.moveTo(S * 0.27, S * 0.3); c.lineTo(S * 0.73, S * 0.7); c.stroke(); return; }
    c.strokeStyle = '#ffd76a'; c.lineWidth = 6; c.beginPath(); m.nav.pts.forEach((p) => c.lineTo(p[0], p[1])); c.stroke();
    if (m.site) { c.fillStyle = '#fff'; c.beginPath(); c.arc(m.site.pose.x, m.site.pose.z, 10, 0, 7); c.fill(); c.fillStyle = '#b8264f'; c.beginPath(); c.arc(m.site.pose.x, m.site.pose.z, 6.5, 0, 7); c.fill(); }
    c.restore(); c.save(); c.translate(S / 2, S * 0.62); c.scale(k, k); c.fillStyle = '#fff'; c.strokeStyle = '#12262a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  // ---- التقرير
  report(r: Report) {
    const d = [[tr('سلامة الحمولة', 'Load condition'), r.cargo, 40], [tr('دقة التوزيع', 'Right parcels'), r.accuracy, 30], [tr('ثقة الأهالي', 'Neighbours\' trust'), r.trust, 20], [tr('الوقت', 'Time'), r.time, 10]] as const;
    const t = Object.entries({ 3: tr('ولا أروع! الحارة كلها بتحكي عن سواقتك.', 'Superb! The whole street is talking about your driving.'), 2: tr('شغل نظيف، والكل أخذ نصيبه.', 'Clean work, and everyone got their share.'), 1: tr('وصلت، والمرة الجاي بتكون أهدى.', 'Delivered. Next time will be smoother.'), 0: tr('العائلات أخذت حصتها. جرّب مرة ثانية بهداوة.', 'The families got their share. Try again, more gently.') }).find(([k]) => +k === r.stars)![1];
    const L = this.game!.level, who = L.stops[L.stops.length - 1]!.speaker as Neighbour, own = DIALOGUE[who], quote = [SPEAKERS[who], r.stars === 3 ? REPORT3[L.aid] : r.stars === 2 ? own[(r.total + r.correct) % own.length]! : tr('المهم وصلتوا بالسلامة، والباقي بيتصلّح.', 'You got here safely, and the rest can be mended.')];
    const fin = L.id === 'mawasi-3' && r.stars ? `<p class="fin">${tr('وصلت المعونة لآخر خيمة. عشر خطوط من البحر للرمل، والفريق كله بيقولك: يعطيك العافية يا كابتن.', 'The aid has reached the last tent. Ten lines from sea to sand, and the whole crew says: good health to you, captain.')}</p>` : '';
    const i = LINE_IDS.indexOf(L.line), nxt = LINE_IDS[i + 1], opened = nxt && r.opened ? `<p class="opened">${icon.star}<span>${tr(`انفتح خط ${LINES[nxt].name}`, `${LINES[nxt].name} is now open`)}</span></p>` : '';
    $('#report').innerHTML = `<header><div><h2>${tr('تقرير الميدان', 'Field report')}</h2><p>${tr('خط ', '')}${LINES[L.line].name}${comma}${MISSIONS[this.game!.level.id as MissionId].title}</p></div><p class="tot"><b>${r.total}</b><span>${tr('من 100', 'out of 100')}</span></p></header>
<div class="stars" role="img" aria-label="${tr(`${r.stars} من 3 نجوم`, `${r.stars} of 3 stars`)}">${[1, 2, 3].map((i) => `<span class="${i <= r.stars ? 'on' : ''}" style="--i:${i}">${icon.star}</span>`).join('')}</div><p class="verdict">${t}</p>${fin}${opened}
<table><caption class="sr">${tr('تفصيل النتيجة', 'Score breakdown')}</caption>${d.map(([n, v, m]) => `<tr><th scope="row">${n}</th><td class="bar"><i style="--v:${v / m}"></i></td><td>${tr(`${v} من ${m}`, `${v} of ${m}`)}</td></tr>`).join('')}</table>
${r.medals.length ? `<ul class="won">${r.medals.map((k) => `<li>${icon.star}<span>${MEDAL[k][0]}</span>${r.fresh.includes(k) ? `<em>+${BALANCE.medal}</em>` : ''}</li>`).join('')}</ul>` : ''}
<ul class="facts"><li>${tr(`${r.served === 1 ? 'عيلة وحدة' : fams(r.served)} استلمت، والصح من أول مرة ${r.correct}`, `${fams(r.served)} served, ${r.correct} right first time`)}</li><li>${r.spoiled ? tr(`${r.spoiled} أصناف تلفت، وعوّضناها برحلة تكميلية`, `${r.spoiled} items spoiled, replaced by a follow-up trip`) : tr('ولا صنف تلف', 'Nothing spoiled')}</li><li>${tr(`الوقت ${mmss(r.seconds)}، و+${r.earned} نقطة أثر`, `Time ${mmss(r.seconds)}, +${r.earned} impact points`)}</li></ul>
<blockquote><p>${tr('«', '“')}${quote[1]}${tr('»', '”')}</p><cite>${quote[0]}${tr('، من أهل الحارة', ', a neighbour')}</cite></blockquote>`;
  }
  // ---- النوافذ
  protected open(html: string) { const d = $<HTMLDialogElement>('#dlg'); d.innerHTML = html; if (!d.open) { this.back = document.activeElement as HTMLElement | null; d.showModal(); } return d; }
  pause(on: boolean) { const d = $<HTMLDialogElement>('#dlg'); if (!on) { if (d.open) d.close(); return; } this.open(`<h2>${tr('وقفة شاي', 'Tea break')}</h2><div class="stack"><button class="tape" data-a="close">${tr('كمّل المشوار', 'Keep driving')}</button><button class="slip" data-a="recover">${tr('رجّعني عالطريق', 'Put me back on the road')}</button><button class="slip" data-a="restart">${tr('ابدأ من الأول', 'Start over')}</button><button class="slip" data-a="menu">${tr('القائمة الرئيسية', 'Main menu')}</button></div><div class="mini">${this.toggles()}</div>`); this.wire(d); }
  protected toggles() { const s = this.save.settings; return `<label><input type="checkbox" data-k="music" ${s.music ? 'checked' : ''}><span>${tr('موسيقى', 'Music')}</span></label><label><input type="checkbox" data-k="sfx" ${s.sfx ? 'checked' : ''}><span>${tr('مؤثرات', 'Sound effects')}</span></label>`; }
  protected sliders() { const s = this.save.settings, q = (k: string, n: string, v: number, a: number, z: number) => `<label class="sl"><span>${n}</span><input type="range" data-k="${k}" min="${a}" max="${z}" step="10" value="${Math.round(v * 100)}"></label>`; return `<div class="sls">${q('musicVol', tr('علوّ الموسيقى', 'Music volume'), s.musicVol, 0, 100)}${q('sfxVol', tr('علوّ المؤثرات', 'Effects volume'), s.sfxVol, 0, 100)}${q('steer', tr('حساسية المقود', 'Steering sensitivity'), s.steer, 60, 140)}</div>`; }
  protected wire(d: HTMLElement) {
    d.onchange = (e) => {
      const t = e.target as HTMLInputElement, s = this.save.settings, k = t.dataset.k ?? t.name;
      if (k === 'music') s.music = this.sound.musicOn = t.checked; if (k === 'sfx') s.sfx = this.sound.sfxOn = t.checked; if (k === 'swap') { s.swap = t.checked; document.body.classList.toggle('swap', s.swap); }
      if (k === 'musicVol') s.musicVol = this.sound.musicVol = +t.value / 100; if (k === 'sfxVol') s.sfxVol = this.sound.sfxVol = +t.value / 100; if (k === 'steer') { s.steer = +t.value / 100; if (this.game) this.game.input.sense = s.steer; } if (k === 'shake') s.shake = t.checked; if (k === 'haptics') s.haptics = t.checked;
      if (k === 'driver') { s.driver = t.value as 'man' | 'woman'; this.game?.refreshRig(); } if (k === 'difficulty') s.difficulty = t.value as Difficulty; if (k === 'quality') { s.quality = t.value as QualityPref; writeSave(this.save); location.reload(); }
      this.sound.apply(); writeSave(this.save);
    };
  }
  protected settings() {
    const s = this.save.settings, r = <T extends string>(name: string, cur: T, o: [T, string, string?][]) => o.map(([v, t, n]) => `<label class="opt"><input type="radio" name="${name}" value="${v}" ${v === cur ? 'checked' : ''}><span><b>${t}</b>${n ? `<small>${n}</small>` : ''}</span></label>`).join('');
    const d = this.open(`<h2>${tr('الإعدادات', 'Settings')}</h2><fieldset><legend>${tr('الصعوبة', 'Difficulty')}</legend>${r('difficulty', s.difficulty, (Object.keys(DIFFICULTY) as Difficulty[]).map((k) => [k, DIFFICULTY[k].name, DIFFICULTY[k].note]))}</fieldset><fieldset class="five"><legend>${tr('جودة الصورة', 'Picture quality')}</legend>${r('quality', s.quality, [['auto', tr('تلقائي', 'Auto')], ['low', tr('خفيفة', 'Light')], ['medium', tr('وسط', 'Medium')], ['high', tr('عالية', 'High')], ['ultra', tr('فائقة', 'Ultra')]])}</fieldset><fieldset><legend>${tr('الصوت والتحكم', 'Sound and controls')}</legend><div class="mini">${this.toggles()}<label><input type="checkbox" data-k="swap" ${s.swap ? 'checked' : ''}><span>${tr('بدّل جهة الأزرار', 'Swap button sides')}</span></label><label><input type="checkbox" data-k="shake" ${s.shake ? 'checked' : ''}><span>${tr('حركة الكاميرا', 'Camera motion')}</span></label><label><input type="checkbox" data-k="haptics" ${s.haptics ? 'checked' : ''}><span>${tr('اهتزاز', 'Vibration')}</span></label></div>${this.sliders()}</fieldset><fieldset class="two"><legend>${tr('مين بيسوق؟', 'Who is driving?')}</legend>${r('driver', s.driver, [['man', tr('سائق', 'Man')], ['woman', tr('سائقة', 'Woman')]])}</fieldset><fieldset><legend>${tr('نسخة من تقدّمك', 'A copy of your progress')}</legend><div class="row"><button class="slip" data-a="export">${tr('نزّل نسخة', 'Download a copy')}</button><label class="slip" for="imp">${tr('رجّع نسخة', 'Restore a copy')}</label><input class="sr" id="imp" type="file" accept=".json,application/json"></div><p class="note" id="impmsg" role="status">${tr('الحفظ على جهازك بس، وما بنبعته لحدا.', 'Saved on your device only. We never send it anywhere.')}</p></fieldset><button class="tape" data-a="close">${tr('تمام', 'Done')}</button>`); this.wire(d);
    $<HTMLInputElement>('#imp').onchange = async (e) => { e.stopPropagation(); const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; const got = f.size < 200000 ? importSave(await f.text()) : null, m = $('#impmsg'); this.incoming = got; m.innerHTML = got ? tr(`هاي النسخة فيها ${got.points} نقطة و${Object.keys(got.stars).length} مهمات. تقدّمك الحالي بينمسح. <button class="slip" data-a="replace">استبدل تقدّمي</button>`, `This copy has ${got.points} points and ${Object.keys(got.stars).length} missions. Your current progress will be erased. <button class="slip" data-a="replace">Replace my progress</button>`) : tr('هاد الملف مش نسخة من هاللعبة. اختار الملف اللي نزّلته من هون.', 'That file is not a copy from this game. Pick the file you downloaded from here.'); };
  }
  protected back: HTMLElement | null = null; protected incoming: Save | null = null; protected line: LineId | null = null;
  protected download() { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([exportSave(this.save)], { type: 'application/json' })); a.href = u; a.download = 'aid-game-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  protected replace() { if (!this.incoming) return; writeSave(this.incoming); location.reload(); }
  protected about() {
    const osm = `<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${tr('© المساهمون في OpenStreetMap', '© OpenStreetMap contributors')}</a>`, links = [BRAND.site && [BRAND.site, tr('الموقع', 'Website')], BRAND.donate && [BRAND.donate, tr('تبرّع', 'Donate')], ...BRAND.social.map((q) => [q.url, q.name])].filter(Boolean) as [string, string][];
    this.open(tr(
      `<h2>عن اللعبة</h2><p>لعبة عن فريق ميداني بيوصّل المعونة لأهل الحارة، باسم ${BRAND.org}. الناس والعائلات فيها من الخيال.</p><p><b>المخزن ونقاط التوزيع مش مواقع حقيقية.</b> لا تعتمد عليها للوصول لأي مساعدة.</p><p>شكل الشوارع من ${osm}، والمباني والمحلات من تأليف اللعبة. صورة الخريطة فيها بيانات Copernicus Sentinel 2026 معدّلة، والخامات والسما من ambientCG (CC0).</p><p>أرقام «دفتر الأيام الصعبة» حقيقية، ومصدر كل رقم تحته.</p><p class="keys"><b>على الكمبيوتر:</b> الأسهم أو WASD للسواقة، Space فرامل، H زمور، C كاميرا، B نظرة لورا، R رجوع للطريق، Esc إيقاف.</p><p class="keys"><b>يد التحكم:</b> العصا اليسار للمقود، RT بنزين، LT فرامل ورجوع، X زمور، Y كاميرا، LB نظرة لورا، Start إيقاف.</p>`,
      `<h2>About the game</h2><p>A game about a field crew bringing aid to the neighbourhood, in the name of ${BRAND.org}. The people and families in it are fictional.</p><p><b>The depot and delivery points are not real places.</b> Do not rely on them to find help.</p><p>Street shapes come from ${osm}. Buildings and shops are made up for the game. The map image contains modified Copernicus Sentinel data 2026. Textures and skies are from ambientCG (CC0).</p><p>Figures in the hard days diary are real, each with its source below it.</p><p class="keys"><b>On a computer:</b> arrows or WASD to drive, Space to brake, H horn, C camera, B look back, R back to the road, Esc to pause.</p><p class="keys"><b>Gamepad:</b> left stick to steer, RT gas, LT brake and reverse, X horn, Y camera, LB look back, Start to pause.</p>`)
      + `${links.length ? `<div class="row links">${links.map(([u, n]) => `<a class="slip" href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>` : ''}<p class="note" id="offmsg" role="status">${this.offlineText()}</p>${this.prompt ? `<button class="slip wide" data-a="install">${tr('ثبّت اللعبة على جهازك', 'Install on this device')}</button>` : ''}<button class="tape" data-a="close" autofocus>${tr('رجوع', 'Back')}</button>`);
  }
  // ---- العمل دون إنترنت والتثبيت
  protected saved: 'no' | 'busy' | 'yes' = 'no'; protected prompt: { prompt(): Promise<unknown> } | null = null;
  protected offlineText() { return { no: '', busy: tr('بنحفظ باقي المهمات على جهازك…', 'Saving the other missions to your device…'), yes: tr('✓ اللعبة محفوظة على جهازك، وبتشتغل بدون نت.', '✓ The game is saved on your device and works offline.') }[this.saved]; }
  offlineState(s: 'busy' | 'yes') { this.saved = s; const e = document.querySelector('#offmsg'); if (e) e.textContent = this.offlineText(); }
  installable(p: { prompt(): Promise<unknown> } | null) { this.prompt = p; }
  protected async install() { const p = this.prompt; this.prompt = null; $<HTMLDialogElement>('#dlg').close(); await p?.prompt(); }
  /** لم تصل بيانات المهمة: العالم الحالي سليم، فيرجع اللاعب للدفتر. */
  offline() { this.open(`<h2>${tr('ما وصلت المهمة', 'The mission did not arrive')}</h2><p>${tr('الشبكة ضعيفة أو مقطوعة. المهمات اللي لعبتها قبل بتضل شغّالة، وجرّب هاي كمان شوي.', 'The connection is weak or down. Missions you have already opened still work. Try this one again shortly.')}</p><button class="tape" data-a="close">${tr('تمام', 'Done')}</button>`); }
  fatal(kind: 'nogl' | 'lost' | 'load') {
    const m = { nogl: [tr('المتصفح ما بيدعم الرسم ثلاثي الأبعاد', 'This browser cannot draw 3D'), tr('فعّل WebGL أو جرّب متصفح أحدث، مثل Chrome أو Safari.', 'Turn on WebGL, or try a newer browser such as Chrome or Safari.')], lost: [tr('الصورة انقطعت', 'The picture dropped out'), tr('الجهاز أوقف الرسم مؤقتًا، وتقدّمك محفوظ. حاول مرة ثانية، وإذا تكرّرت اختار جودة خفيفة.', 'Your device paused drawing. Your progress is saved. Try again, and if it keeps happening choose light quality.')], load: [tr('ما كمّل التحميل', 'Loading did not finish'), tr('تأكّد من الشبكة وحاول مرة ثانية.', 'Check your connection and try again.')] }[kind];
    if (document.querySelector('.fatal')) return; document.body.dataset.state = 'fatal'; const d = $<HTMLDialogElement>('#dlg'); if (d.open) d.close(); this.root.inert = true;
    const f = document.createElement('div'); f.className = 'fatal'; f.setAttribute('role', 'alert');
    f.innerHTML = `<h2>${m[0]}</h2><p>${m[1]}</p><button class="tape" data-r="same">${tr('حاول مرة ثانية', 'Try again')}</button>${kind === 'lost' ? `<button class="slip" data-r="low">${tr('كمّل بجودة خفيفة', 'Continue in light quality')}</button>` : ''}`;
    f.onclick = (e) => { const r = (e.target as HTMLElement).closest<HTMLElement>('[data-r]')?.dataset.r; if (!r) return; if (r === 'low') { this.save.settings.quality = 'low'; writeSave(this.save); } location.reload(); };
    document.body.append(f); f.querySelector('button')!.focus();
  }
}
