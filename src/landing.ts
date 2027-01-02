import '@fontsource/rakkas/arabic-400.css';
import '@fontsource/rakkas/latin-400.css';
import '@fontsource-variable/readex-pro/wght.css';
import './ui/styles/landing.css';
import './ui/styles/stripmap.css';
import { TEXT } from './build/text';
import { applyLang, lang, switchLang, t } from './core/lang';
import { LINE_IDS, type LineId } from './data/lines';
import { LINES } from './data/strings';
import { stripMap } from './ui/stripmap';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
applyLang();
if (lang === 'en') {
  document.title = 'Nammerha: bring Gaza’s streets back, one by one';
  document.querySelectorAll<HTMLElement>('[data-en]').forEach((e) => (e.innerHTML = e.dataset.en!));
  document.querySelectorAll<HTMLImageElement>('[data-en-alt]').forEach((e) => (e.alt = e.dataset.enAlt!));
  document.querySelectorAll<HTMLElement>('[data-en-label]').forEach((e) => e.setAttribute('aria-label', e.dataset.enLabel!));
}
document.documentElement.style.visibility = '';
const b = $('#lang'); b.textContent = t('English', 'عربي'); b.lang = t('en', 'ar'); b.onclick = switchLang;

// ---- منزلق قبل وبعد: الصورة القديمة فوق الجديدة، ومقصوصة عند الخط
const set = (box: HTMLElement, v: number) => box.style.setProperty('--v', String(v / 100));
document.querySelectorAll<HTMLElement>('.ba').forEach((box) => { const r = box.querySelector('input')!; r.value = '50'; r.oninput = () => set(box, +r.value); set(box, 50); });
// حركة واحدة عند الفتح: الركام يغطي الصورة، ثم ينزاح. تقف فورًا إذا لمسها الزائر
const hero = $('#herocmp'), slide = hero.querySelector('input')!;
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
  set(hero, 100); slide.value = '100'; let stop = false; slide.addEventListener('pointerdown', () => (stop = true)); slide.addEventListener('keydown', () => (stop = true));
  const pics = [...hero.querySelectorAll('img')].map((i) => i.decode().catch(() => undefined));
  void Promise.all(pics).then(() => { const t0 = performance.now() + 700; const go = (now: number) => { if (stop) return; const k = Math.min(1, Math.max(0, (now - t0) / 1500)), v = 100 - 50 * (1 - (1 - k) ** 3); set(hero, v); slide.value = String(v); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); });
}

// ---- الشوارع
$('#list').innerHTML = LINE_IDS.map((l, i) => `<li><button data-k="${l}"><i>${i + 1}</i><span>${LINES[l].name}</span></button></li>`).join('');
const now = $<HTMLImageElement>('#now'), was = $<HTMLImageElement>('#was');
function show(l: LineId) {
  const n = LINES[l].name, T = TEXT[l];
  $('#map').innerHTML = stripMap(l, () => true, t(`خريطة قطاع غزة، والشارع المختار في ${n}`, `Map of the Gaza Strip, selected street in ${n}`), t('البحر المتوسط', 'Mediterranean'));
  if (!now.src.endsWith(`/${l}-after.jpg`)) { now.src = `./shots/${l}-after.jpg`; was.src = `./shots/${l}-before.jpg`; }
  now.alt = t(`شارع ${n} بعد العمار، وفيه ${T.house.name}`, `The ${n} street rebuilt, with ${T.house.name}`); was.alt = t(`شارع ${n} قبل العمار، وفيه كومين ركام`, `The ${n} street before, with two heaps of rubble`);
  $('#cap').innerHTML = `<b>${n}</b> <span>${T.note}.</span> <span>${t('بتعمّر فيه', 'You build')}: ${T.house.name}${t('، و', ', ')}${T.plot.name}. ${t('والمشوار الغريب', 'The odd job')}: ${T.odd.name}.</span>`;
  document.querySelectorAll<HTMLElement>('#list button').forEach((q) => q.setAttribute('aria-pressed', String(q.dataset.k === l)));
}
document.querySelector('.lines')!.addEventListener('click', (e) => { const k = (e.target as Element).closest<HTMLElement>('[data-k]')?.getAttribute('data-k'); if (k) show(k as LineId); });
show('shati');

// ---- المشاوير الغريبة، بكلام أصحابها من اللعبة نفسها
const ODD: [LineId, string, string][] = [
  ['khan', 'sheep', t('خروفين واقفين بالمقطورة', 'Two sheep standing in the trailer')], ['rimal', 'cake', t('كعكة عرس من ثلاث طوابق لحالها بالمقطورة', 'A three-tier wedding cake alone in the trailer')],
  ['nasr', 'pigeons', t('أربع أقفاص حمام بالمقطورة', 'Four pigeon cages in the trailer')], ['nuseirat', 'melon', t('بطيخ مدحرج بالمقطورة', 'Loose watermelons in the trailer')],
];
$('#odds').innerHTML = ODD.map(([l, f, alt]) => { const q = TEXT[l].odd; return `<li><img loading="lazy" src="./shots/${f}.jpg" width="960" height="720" alt="${alt}"><div><h3>${q.name}</h3><blockquote>${q.say}</blockquote><p>${q.who}${t('، ', ', ')}${LINES[l].name}</p></div></li>`; }).join('');

// نسخة محفوظة من زيارة سابقة: نسأل عن الأحدث الآن بدل انتظار المتصفح
if ('serviceWorker' in navigator) void navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => undefined);
