import '@fontsource/rakkas/arabic-400.css';
import '@fontsource/rakkas/latin-400.css';
import '@fontsource-variable/readex-pro/wght.css';
import './ui/styles/landing.css';
import './ui/styles/stripmap.css';
import { BRAND } from './config/brand';
import { applyLang, lang, switchLang, t } from './core/lang';
import { LINE_IDS, type LineId } from './data/lines';
import { LINES } from './data/strings';
import { DIARY } from './data/diary';
import { stripMap } from './ui/stripmap';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
applyLang();
if (lang === 'en') {
  document.title = 'The Aid Has Arrived: a Be Human game';
  document.querySelectorAll<HTMLElement>('[data-en]').forEach((e) => (e.innerHTML = e.dataset.en!));
  document.querySelectorAll<HTMLImageElement>('[data-en-alt]').forEach((e) => (e.alt = e.dataset.enAlt!));
}
document.documentElement.style.visibility = '';
const b = $('#lang'); b.textContent = t('English', 'عربي'); b.lang = t('en', 'ar'); b.onclick = switchLang;

let cur: LineId = 'shati';
$('#list').innerHTML = LINE_IDS.map((l, i) => `<li><button data-k="${l}"><i>${i + 1}</i><span>${LINES[l].name}</span></button></li>`).join('');
const pic = $<HTMLImageElement>('#pic');
function show(l: LineId) {
  cur = l; const L = LINES[l];
  $('#map').innerHTML = stripMap(l, () => true, t(`خريطة قطاع غزة، والخط المختار ${L.name}`, `Map of the Gaza Strip, selected line: ${L.name}`), t('البحر المتوسط', 'Mediterranean'));
  if (!pic.src.endsWith(`/${l}.jpg`)) pic.src = `./shots/${l}.jpg`;
  pic.alt = t(`مشهد من خط ${L.name}`, `A scene from the ${L.name} line`); $('#cap').innerHTML = `<b>${L.name}</b> ${L.note}`;
  document.querySelectorAll<HTMLElement>('#list button').forEach((q) => q.setAttribute('aria-pressed', String(q.dataset.k === l)));
}
document.querySelector('.lines')!.addEventListener('click', (e) => { const k = (e.target as Element).closest<HTMLElement>('[data-k]')?.getAttribute('data-k'); if (k) show(k as LineId); });
show(cur);
$('#days').innerHTML = DIARY.filter((d) => ['tents', 'water', 'school', 'gas'].includes(d.id)).map((d) => `<div><dt>${d.fig}</dt><dd>${d.text} <a href="${d.url}" target="_blank" rel="noopener noreferrer">${d.source}</a></dd></div>`).join('');

// روابط المؤسسة تظهر عند تعبئتها في brand.ts فقط
const links = [[BRAND.site, t('موقع بي هيومان', 'Be Human website')], [BRAND.donate, t('تبرّع', 'Donate')], ...BRAND.social.map((q) => [q.url, q.name])].filter(([u]) => u);
if (links.length) { const p = $('#links'); p.hidden = false; for (const [u, n] of links) { const a = document.createElement('a'); a.href = u!; a.textContent = n!; a.rel = 'noopener'; p.append(a); } }
