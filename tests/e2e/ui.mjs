// يمرّ على كل الشاشات باللغتين: نص مقصوص، خروج عن الشاشة، حروف عربية في الإنجليزية، أهداف لمس صغيرة، وفحص axe للتباين والأسماء.
// node tests/e2e/ui.mjs [ar|en|all] [عرضxارتفاع ...]   ·   SHOTS=1 يحفظ اللقطات
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
const [langs = 'all', ...sizes] = process.argv.slice(2), URL_ = process.env.URL ?? 'http://localhost:5173/play/', axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
mkdirSync('tests/e2e/shots', { recursive: true }); let bad = 0; const fail = (...a) => { bad++; console.log('✗', ...a); };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const click = (a, k) => `document.querySelector('.screen.on [data-a="${a}"]${k ? `[data-k="${k}"]` : ''}, dialog [data-a="${a}"]').click()`;
const drive = `const {game:g,run}=__aid; g.toLoading(); g.arrange(); g.startDrive();`;
const STEPS = [
  ['menu', ''], ['settings', click('settings')], ['about', `${click('close')}; ${click('about')}`], ['book', `${click('close')}; ${click('book')}`], ['garage', `__aid.game.toMenu(); ${click('garage')}`], ['garage-t', click('tab', 'trailer')], ['garage-u', click('tab', 'upgrade')],
  ['paper', `await __aid.game.toPaper('mawasi-3')`], ['tank', `await __aid.game.toPaper('jabalia-1'); __aid.game.toLoading()`], ['paper1', `await __aid.game.toPaper('rimal-1')`], ['loading', `__aid.game.toLoading()`], ['loaded', `__aid.game.arrange()`],
  ['drive', `${drive} run(9)`], ['pause', `__aid.game.togglePause()`], ['serve', `${click('close')}; const {game:g,run}=__aid; run(500); for(let i=0;i<170;i++) g.step()`],
  ['milk', `await __aid.game.toPaper('jabalia-2'); ${drive} run(600); for(let i=0;i<170;i++) g.step()`],
  ['extra', `await __aid.game.toPaper('rimal-1'); ${drive} for(const i of g.items.slice(0,5)) i.health=.2; for(let k=0;k<200000&&g.state!=='extra';k++){ if(g.state==='drive') run(500); g.step(); if(g.family) g.give(g.family.want);}`], ['report', `__aid.game.sendExtra()`],
];
const check = ({ lang, touch }) => {
  const out = [], shown = (e) => { const s = getComputedStyle(e); return s.visibility === 'visible' && s.display !== 'none' && e.getClientRects().length && +s.opacity > 0; };
  const dlg = document.querySelector('dialog[open]'), roots = dlg ? [dlg] : [...document.querySelectorAll('.screen.on, .bubble:not([hidden])')];
  const scroller = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p); if (/(auto|scroll)/.test(o.overflowX + o.overflowY)) return p; } return null; };
  for (const r of roots) for (const e of r.querySelectorAll('*')) {
    if (!shown(e) || e.closest('svg') || e.classList.contains('sr') || e.matches('option,canvas')) continue;
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()), c = e.getBoundingClientRect(), id = `${e.tagName}.${e.className} «${(e.textContent ?? '').trim().slice(0, 40)}»`;
    if (own && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') out.push(`مقصوص ${id} ${e.scrollWidth}>${e.clientWidth}`);
    if (own && !scroller(e) && (c.left < -1 || c.right > innerWidth + 1 || c.top < -1 || c.bottom > innerHeight + 1)) out.push(`خارج الشاشة ${id} ${[c.left, c.top, c.right, c.bottom].map(Math.round)}`);
    if (own && c.left < -1 || own && c.right > innerWidth + 1) if (!e.closest('.glist')) out.push(`عرض زائد ${id}`);
    if (lang === 'en' && own && /[\u0600-\u06ff]/.test([...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('')) && !e.closest('[lang=ar]')) out.push(`عربي في الإنجليزية ${id}`);
    if (lang === 'en') for (const a of ['aria-label', 'title']) if (/[\u0600-\u06ff]/.test(e.getAttribute(a) ?? '')) out.push(`عربي في ${a} ${id}`);
    if (touch && e.matches('button,select,.slip,.opt') && !e.disabled && (c.height < 43.5 || c.width < 43.5)) out.push(`هدف لمس صغير ${id} ${Math.round(c.width)}×${Math.round(c.height)}`);
    if (touch && e.matches('.pb,.round') && (c.height < 55.5 || c.width < 55.5)) out.push(`زر قيادة أصغر من 56 ${id} ${Math.round(c.width)}×${Math.round(c.height)}`);
  }
  // تداخل كتل الشاشة نفسها
  const blocks = dlg ? [] : [...document.querySelectorAll('.screen.on .guide,.screen.on .gauges,.screen.on #map,.screen.on .speed,.screen.on .topright,.screen.on .alert,.screen.on .pad,.screen.on .tray,.bubble:not([hidden])')].filter(shown).map((e) => [e.className || e.id, e.getBoundingClientRect()]);
  blocks.forEach(([n, a], i) => blocks.slice(i + 1).forEach(([m, q]) => { const w = Math.min(a.right, q.right) - Math.max(a.left, q.left), h = Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top); if (w > 3 && h > 3) out.push(`تداخل ${n} مع ${m} ${Math.round(w)}×${Math.round(h)}`); }));
  return [...new Set(out)];
};
for (const lang of langs === 'all' ? ['ar', 'en'] : [langs]) for (const size of sizes.length ? sizes : ['390x844', '844x390', '1440x900']) {
  const [w, h] = size.split('x').map(Number), touch = w < 1000, p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  p.on('pageerror', (e) => fail(size, lang, e.stack)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && fail(size, lang, m.text().slice(0, 300)));
  await p.addInitScript((l) => { localStorage.setItem('be-human-aid-lang', l); if (!localStorage.getItem('be-human-aid')) localStorage.setItem('be-human-aid', JSON.stringify({ version: 3, points: 500, stars: { 'rimal-1': { stars: 2, best: 80 }, 'rimal-2': { stars: 3, best: 91 } }, owned: { vehicles: ['tuktuk'], trailers: [] }, pick: { vehicle: 'pickup', trailer: 'open' }, settings: { quality: 'low' } })); }, lang);
  await p.goto(`${URL_}?dev`); await p.waitForFunction(() => window.__aid, null, { timeout: 120000 }); await p.evaluate(axe);
  if (touch) await p.evaluate(() => document.body.classList.add('touch'));
  for (const [name, js] of STEPS) {
    await p.evaluate(`(async()=>{ window.__hold=true; ${js} ; for(let i=0;i<3;i++) __aid.game.frame(0.016); })()`); await p.waitForTimeout(700);
    for (const x of await p.evaluate(check, { lang, touch })) fail(size, lang, name, x);
    const ax = await p.evaluate(async () => { const r = await window.axe.run(document.querySelector('dialog[open]') ?? { include: [['.screen.on']] }, { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${(n.any[0]?.message ?? '').slice(0, 130)}`).join(' | ')}`); });
    for (const x of ax) fail(size, lang, name, 'axe', x);
    if (process.env.SHOTS) await p.screenshot({ path: `tests/e2e/shots/ui-${lang}-${size}-${name}.png` });
  }
  await p.close(); console.log('انتهى', lang, size);
}
await b.close(); console.log(bad ? `${bad} ملاحظات` : '✓ كل الشاشات سليمة'); process.exit(bad ? 1 : 0);
