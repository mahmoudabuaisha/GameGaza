import type { Sound } from '../core/audio';
import { lang, switchLang, t as tr } from '../core/lang';
import type { Save } from '../core/save';
import { ITEMS } from '../data/aid';
import { GRID } from '../gameplay/cargo';
import type { Game, State } from '../gameplay/game';
import { icon } from '../ui/icons';
import { UI } from '../ui/ui';
import type { Haul } from './haul';
import { allDone, AWNINGS, canBuy, JOB_IDS, JOBS, open, progress, REPAIR, repairCost, SCOOPS, TOUCH_IDS, TOUCHES, type JobId, type TouchId } from './rules';
import { JOB_TEXT, NAME, TOUCH_TEXT } from './text';

const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const cash = (n: number) => tr(`${n} شيكل`, `${n} shekels`);
const COLORS = [tr('أحمر', 'Red'), tr('أزرق', 'Blue'), tr('أخضر', 'Green'), tr('أصفر', 'Yellow')];

/** واجهة «نعمّرها»: لوح خشب عليه الطلبيات. تأخذ من الواجهة الأم القيادة والتحميل والإيقاف والأعطال. */
export class HaraUI extends UI {
  private tab2: 'jobs' | 'street' = 'jobs'; private h!: Haul;
  constructor(root: HTMLElement, save: Save, sound: Sound) {
    super(root, save, sound); document.body.classList.add('nm');
    for (const s of ['menu', 'book', 'diary', 'garage', 'paper', 'extra', 'serve', 'report']) root.querySelector(`[data-s=${s}]`)?.remove();
    $('[data-s=boot] h1').textContent = NAME;
    $('#bubble').insertAdjacentHTML('beforebegin', `
<section class="screen street" data-s="street"><div class="board" id="board"></div></section>
<section class="screen dig" data-s="dig"><div class="tray"><header><h2>${tr('حمّل الركام', 'Load the rubble')}</h2><p id="dighelp"></p></header>
  <div class="rail" aria-hidden="true"><i id="digdot"></i>${'<span></span>'.repeat(GRID.l)}<b>${tr('قدّام', 'Front')}</b><b>${tr('ورا', 'Back')}</b></div>
  <div class="balance"><div class="scale" role="img" id="digscale"><div class="deck" id="digdeck"></div><i class="com" id="digcom"></i></div><div class="kg"><strong id="digkg"></strong><meter id="digmeter" min="0" low="0" aria-label="${tr('وزن الحمولة', 'Load weight')}"></meter><p id="digadv" aria-live="polite"></p></div></div>
  <button class="tape" data-a="drop" id="dropb">${tr('نزّل', 'Drop')}</button><button class="slip" data-a="haul" id="haulb">${tr('يلا عالساحة', 'Off to the yard')}</button></div></section>
<section class="screen reveal" data-s="reveal"><button class="slip" data-a="skip">${tr('تخطّي', 'Skip')}</button><div class="grow" aria-hidden="true"><i id="growbar"></i></div></section>
<section class="screen paid" data-s="report"><article class="bill" id="bill"></article></section>`);
    addEventListener('keydown', (e) => { if (!this.h || this.h.state !== 'dig' || this.h.paused || $<HTMLDialogElement>('#dlg').open) return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) this.act('drop'); } });
  }
  override attach(g: Game) { super.attach(g); this.h = g as Haul; }
  override wait(on: boolean) { super.wait(on); if (on) this.progress(0.4, tr('بنرتّب الشارع…', 'Getting the street ready…')); }

  override act(a: string, el?: HTMLElement) {
    const g = this.h; if (!g) return; const k = el?.dataset.k ?? '', dlg = $<HTMLDialogElement>('#dlg'); this.sound.start(); if (!['drop', 'auto'].includes(a)) this.sound.tap();
    if (a === 'job') { g.gaze(k as JobId); this.board(); this.refocus(`#board [data-a=job][data-k=${k}]`); } else if (a === 'take') g.take(k as JobId); else if (a === 'tab2') { this.tab2 = k as 'jobs'; this.board(); this.refocus(`#board [data-k=${k}]`); }
    else if (a === 'buy') { g.buyTouch(k as TouchId); this.refocus('#board .tabs [aria-pressed=true]'); } else if (a === 'fix') { g.fixAll(); this.refocus('#board .tabs [aria-pressed=true]'); } else if (a === 'paint') { g.paint(+k); this.refocus(`#board [data-a=paint][data-k="${k}"]`); }
    else if (a === 'drop') g.drop(); else if (a === 'haul') g.startDrive(); else if (a === 'skip') g.skip(); else if (a === 'street') { if (dlg.open) dlg.close(); g.toStreet(); } else if (a === 'redo' ) { dlg.close(); g.again(); }
    else if (a === 'compare') this.compare(); else if (a === 'save') void this.savePic(); else if (a === 'night') void g.evening(!g.hara.evening); else if (a === 'options') this.options(); else if (a === 'lang') switchLang();
    else if (a === 'wipe') this.open(`<h2>${tr('تبدأ من الأول؟', 'Start over?')}</h2><p>${tr('الشارع بيرجع ركام، والمصاري بتصير صفر.', 'The street goes back to rubble and your money to zero.')}</p><div class="stack"><button class="tape" data-a="wipe2">${tr('ابدأ من الأول', 'Start over')}</button><button class="slip" data-a="close">${tr('خلّيه زي ما هو', 'Keep it as it is')}</button></div>`); else if (a === 'wipe2') { dlg.close(); void g.restart(); }
    else super.act(a, el);
  }
  override show(s: State, g: Game) {
    super.show(s, g); const h = g as Haul; if (s === 'street') { this.board(); this.first('#board'); } if (s === 'dig') { this.dig(h); this.first('[data-s=dig]'); }
  }
  private first(sel: string) { $(sel).querySelector<HTMLElement>('.tape:not([disabled])')?.focus({ preventScroll: true }); }

  // ---- لوح الطلبيات
  private board() {
    const g = this.h, H = g.hara, pr = progress(H), fix = repairCost(H), end = allDone(H), box = $('#board'), y = box.querySelector('.list')?.scrollTop ?? 0;
    const ticket = (j: JobId) => {
      const T = JOB_TEXT[j], on = g.focus === j, done = H.done[j], can = open(H, j), pay = j === 'rubble' ? H.left * JOBS.rubble.pay : JOBS[j].pay;
      const swatch = j === 'bakery' ? `<div class="paint" role="group" aria-label="${tr('لون المظلة', 'Awning colour')}"><span>${tr('لون المظلة', 'Awning colour')}</span>${AWNINGS.map((c, i) => `<button data-a="paint" data-k="${i}" aria-pressed="${H.awning === i}" aria-label="${COLORS[i]}" style="--c:#${c.toString(16).padStart(6, '0')}"></button>`).join('')}</div>` : '';
      return `<li class="ticket${on ? ' open' : ''}${done ? ' done' : ''}"><button class="thead" data-a="job" data-k="${j}" aria-expanded="${on}"><b>${T.name}</b><span>${done ? tr('خلصت', 'Done') : can ? cash(pay) : tr('بعد الركام', 'After the rubble')}</span></button>${on ? `<div class="tbody"><blockquote><p>${T.say}</p><cite>${T.who}</cite></blockquote>${done ? '' : `<p class="how">${T.where}. ${T.tip}</p>${j === 'rubble' && H.left < SCOOPS ? `<p class="how">${tr(`ضايل ${H.left} نقلات من ${SCOOPS}.`, `${H.left} of ${SCOOPS} scoops left.`)}</p>` : ''}`}${swatch}${can ? `<button class="tape" data-a="take" data-k="${j}">${tr('خذ الطلبية', 'Take the job')}</button>` : ''}</div>` : ''}</li>`;
    };
    const touch = (id: TouchId) => { const [n, d] = TOUCH_TEXT[id], has = H.touches.includes(id), need = !H.done.rubble ? tr('بعد الركام', 'After the rubble') : id === 'mural' && !H.done.play ? tr('بعد الملعب', 'After the playground') : id === 'tea' && !H.done.bakery ? tr('بعد المخبز', 'After the bakery') : ''; return `<li class="touch-row${has ? ' has' : ''}"><div><b>${n}</b><small>${d}</small></div>${has ? `<em>${icon.check}<span class="sr">${tr('موجودة', 'Owned')}</span></em>` : `<button class="slip" data-a="buy" data-k="${id}" ${canBuy(H, id) ? '' : 'disabled'} aria-label="${n}، ${need || cash(TOUCHES[id])}">${need || cash(TOUCHES[id])}</button>`}</li>`; };
    box.innerHTML = `<header><h1>${NAME}</h1><p class="money"><b>${H.money}</b> ${tr('شيكل', 'shekels')}</p><button class="slip opts" data-a="options">${tr('خيارات', 'Options')}</button></header>
<div class="back" role="progressbar" aria-valuenow="${pr}" aria-valuemin="0" aria-valuemax="100" aria-label="${tr('الحارة رجعت', 'The street is back')}"><i style="--v:${pr / 100}"></i><span>${pr === 100 ? tr('الحارة رجعت كلها!', 'The street is fully back!') : tr(`الحارة رجعت ${pr}٪`, `The street is ${pr}% back`)}</span></div>
<div class="tabs"><button data-a="tab2" data-k="jobs" aria-pressed="${this.tab2 === 'jobs'}">${tr('الطلبيات', 'Jobs')}</button><button data-a="tab2" data-k="street" aria-pressed="${this.tab2 === 'street'}">${tr('لمسات الشارع', 'Street touches')}</button></div>
<div class="list">${this.tab2 === 'jobs' ? `<ul>${[...JOB_IDS].sort((a, b) => Number(H.done[a]) - Number(H.done[b])).map(ticket).join('')}</ul>` : `<ul>${fix ? `<li class="touch-row"><div><b>${tr('صلّح المكسور', 'Repair what broke')}</b><small>${tr(`الشباك ${REPAIR.window}، والشتلة ${REPAIR.tree}`, `${REPAIR.window} a window, ${REPAIR.tree} a sapling`)}</small></div><button class="slip" data-a="fix" ${H.money < fix ? 'disabled' : ''}>${cash(fix)}</button></li>` : ''}${TOUCH_IDS.map(touch).join('')}</ul>`}<p class="fict">${tr('الشارع ومواقعه وناسه من الخيال.', 'This street, its places and its people are fictional.')}</p></div>
<footer>${end ? `<button class="tape" data-a="night">${H.evening ? tr('ارجع للنهار', 'Back to daytime') : tr('سهرة الحارة', 'Evening on the street')}</button>` : ''}<div class="row">${H.done.bakery || H.done.play ? `<button class="slip" data-a="compare">${tr('قبل وبعد', 'Before and after')}</button>` : ''}</div></footer>`;
    $('.list', box).scrollTop = y;
  }

  // ---- الجرّافة
  dig(g: Haul) {
    const n = g.scooped, l = g.loadInfo, cap = g.V.cap, c = $('#digcom'), over = g.weight > cap, high = g.items.some((i) => i.placed && i.z > 1);
    $('#dighelp').textContent = g.hara.left - n ? tr(`ضايل بالأرض ${g.hara.left - n} نقلات. كل نقلة بـ${JOBS.rubble.pay} شيكل.`, `${g.hara.left - n} scoops on the ground, ${JOBS.rubble.pay} shekels each.`) : tr('الأرض نظفت! كله عالمقطورة.', 'The ground is clear! It is all on the trailer.');
    $('#digdeck').innerHTML = Array.from({ length: GRID.w * GRID.l }, (_, i) => { const q = g.items.filter((o) => o.placed && o.x === i % GRID.w && o.y === Math.floor(i / GRID.w)).length; return `<span class="${q ? `h${q}` : ''}">${q > 1 ? q : ''}</span>`; }).join('');
    $('#digscale').setAttribute('aria-label', tr(`المقطورة من فوق، ${n} نقلات`, `Trailer from above, ${n} scoops`)); c.style.opacity = n ? '1' : '0'; c.style.left = `${50 - l.side * 46}%`; c.style.top = `${50 - l.front * 44}%`;
    $('#digkg').textContent = tr(`${g.weight} كيلو من ${cap}`, `${g.weight} of ${cap} kg`); const m = $<HTMLMeterElement>('#digmeter'); m.max = Math.max(cap * 1.3, g.weight); m.high = cap; m.optimum = 0; m.value = g.weight;
    $('#digadv').textContent = !n ? tr('النقطة الحمرا هي مركز الوزن.', 'The red dot is the centre of weight.') : over ? tr('فوق طاقة المركبة: أبطأ وفراملها أطول.', 'Over the limit: slower, with longer braking.') : l.front < -0.12 ? tr('الوزن ورا، نزّل لقدّام.', 'Weight is at the back. Drop further forward.') : high ? tr('الحمل عالي، خفّف باللفّات.', 'The load is high. Slow down for bends.') : tr('الوزن موزّع مليح.', 'The weight is well spread.');
    $<HTMLButtonElement>('#dropb').disabled = n >= g.items.length; $<HTMLButtonElement>('#haulb').disabled = !n; if (n >= g.items.length) $('#haulb').focus({ preventScroll: true });
  }

  // ---- الأجرة
  paid(g: Haul) {
    const b = g.bill!, T = JOB_TEXT[b.job], H = g.hara, lost = b.broken.map(({ kind, n }) => `<li>${ITEMS[kind].name}${n > 1 ? ` ×${n}` : ''}</li>`).join('');
    const title = b.job === 'rubble' ? (b.left ? tr('رحلة وخلصت', 'One trip down') : tr('الأرض رجعت أرض', 'The ground is ground again')) : b.job === 'bakery' ? tr('المخبز فتح!', 'The bakery is open!') : tr('الملعب جاهز!', 'The playground is ready!');
    const note = b.job === 'rubble' ? (b.left ? tr(`ضايل ${b.left} نقلات بالشارع.`, `${b.left} scoops still in the street.`) : tr('اختار شو نبني أول: المخبز ولا الملعب.', 'Choose what we build first: the bakery or the playground.')) + (b.fell ? tr(` وقع ${b.fell} بالطريق ولمّيناهم، بنص الأجرة.`, ` ${b.fell} fell on the way and we picked them up, at half pay.`) : '') : lost ? tr('وصل مكسور، وركّبنا بداله اللي متوفر:', 'Arrived broken, so we made do:') : tr('كل إشي وصل سليم. شغل معلّمين.', 'Everything arrived in one piece. Proper work.');
    $('#bill').innerHTML = `<h2>${title}</h2><p>${note}</p>${lost ? `<ul class="lost2">${lost}</ul>` : ''}<dl><div><dt>${T.name}</dt><dd>${cash(b.pay)}</dd></div>${b.job === 'rubble' ? '' : `<div><dt>${tr('سلامة الحمولة', 'Load condition')}</dt><dd>${Math.round(b.share * 100)}٪</dd></div>`}${b.tip ? `<div><dt>${tr('بقشيش: سواقة هادية', 'Tip for gentle driving')}</dt><dd>${cash(b.tip)}</dd></div>` : ''}<div class="sum"><dt>${tr('معك الآن', 'You now have')}</dt><dd>${cash(H.money)}</dd></div></dl><div class="row"><button class="tape" data-a="street">${tr('رجعنا عالشارع', 'Back to the street')}</button>${b.job === 'rubble' ? '' : `<button class="slip" data-a="compare">${tr('قبل وبعد', 'Before and after')}</button>`}</div>`;
    this.first('#bill');
  }

  // ---- قبل وبعد
  private after = '';
  private compare() {
    const g = this.h; this.after = g.shot(); const d = this.open(`<h2>${tr('قبل وبعد', 'Before and after')}</h2><div class="ba" style="--x:50%"><img alt="${tr('الشارع بعد الشغل', 'The street after the work')}" src="${this.after}"><img class="was" alt="${tr('الشارع قبل الشغل', 'The street before the work')}" src="${g.hara.before}"><i></i><span>${tr('قبل', 'Before')}</span><span>${tr('بعد', 'After')}</span><input type="range" min="0" max="100" value="50" aria-label="${tr('اسحب للمقارنة', 'Drag to compare')}"></div><div class="row"><button class="tape" data-a="save">${tr('نزّل الصورة', 'Save the picture')}</button><button class="slip" data-a="close">${tr('سكّر', 'Close')}</button></div>`);
    d.classList.add('wide'); const box = $('.ba', d); $<HTMLInputElement>('input', box).oninput = (e) => box.style.setProperty('--x', `${(e.target as HTMLInputElement).value}%`); d.addEventListener('close', () => d.classList.remove('wide'), { once: true });
  }
  private async savePic() {
    const img = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; }, [a, b] = await Promise.all([img(this.h.hara.before), img(this.after)]), c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = 1080; c.height = 1350; x.fillStyle = '#1f4e9c'; x.fillRect(0, 0, 1080, 1350); x.direction = lang === 'en' ? 'ltr' : 'rtl'; x.textAlign = 'center';
    for (const [i, p] of [a, b].entries()) { const y = 24 + i * 592; x.drawImage(p, 54, 0, 852, 540, 24, y, 1032, 580); x.fillStyle = '#ffc52e'; x.fillRect(lang === 'en' ? 24 : 896, y, 160, 74); x.fillStyle = '#1b2733'; x.font = '50px Rakkas'; x.fillText(i ? tr('بعد', 'After') : tr('قبل', 'Before'), lang === 'en' ? 104 : 976, y + 54); }
    x.fillStyle = '#fff'; x.font = '84px Rakkas'; x.fillText(NAME, 540, 1302); const l = document.createElement('a'); l.download = 'nammerha.jpg'; l.href = c.toDataURL('image/jpeg', 0.9); l.click();
  }

  private options() { const d = this.open(`<h2>${tr('خيارات', 'Options')}</h2><div class="mini">${this.toggles()}<label><input type="checkbox" data-k="swap" ${this.save.settings.swap ? 'checked' : ''}><span>${tr('بدّل جهة الأزرار', 'Swap button sides')}</span></label></div>${this.sliders()}<p class="note">${tr('خريطة الشوارع: © المساهمون في OpenStreetMap', 'Street map: © OpenStreetMap contributors')}</p><div class="stack"><button class="tape" data-a="close">${tr('تمام', 'Done')}</button><button class="slip" data-a="lang">${lang === 'en' ? 'العربية' : 'English'}</button><button class="slip" data-a="wipe">${tr('ابدأ الحارة من الأول', 'Start the street over')}</button></div>`); this.wire(d); }
  override pause(on: boolean) {
    const d = $<HTMLDialogElement>('#dlg'); if (!on) { if (d.open) d.close(); return; }
    this.open(`<h2>${tr('وقفة شاي', 'Tea break')}</h2><div class="stack"><button class="tape" data-a="close">${tr('كمّل', 'Keep going')}</button>${this.h.state === 'drive' ? `<button class="slip" data-a="recover">${tr('رجّعني عالطريق', 'Put me back on the road')}</button>` : ''}<button class="slip" data-a="redo">${tr('عيد الطلبية من الأول', 'Restart this job')}</button><button class="slip" data-a="street">${tr('ارجع عالشارع', 'Back to the street')}</button></div><div class="mini">${this.toggles()}</div>`); this.wire(d);
  }
  override frame(g: Game, dt: number) { super.frame(g, dt); const h = g as Haul; if (h.state === 'dig') $('#digdot').style.setProperty('--r', String(h.swing.drop > 0 ? h.row : h.swing.row)); if (h.state === 'reveal') $('#growbar').style.transform = `scaleX(${h.reveal})`; }
}
