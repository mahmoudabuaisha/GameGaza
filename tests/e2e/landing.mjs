// صفحة التعريف باللغتين وبثلاثة قياسات: لا تمرير أفقي، ولا أخطاء، وaxe نظيف.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
mkdirSync('tests/e2e/shots', { recursive: true }); const base = process.env.URL ?? 'http://localhost:5173/', axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8'), b = await chromium.launch(); let bad = 0;
for (const lang of ['ar', 'en']) for (const [w, h] of [[390, 844], [844, 390], [1440, 900]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } }), fail = (...x) => { bad++; console.log('✗', lang, `${w}x${h}`, ...x); };
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && fail(m.text())); p.on('pageerror', (e) => fail(e.stack)); p.on('requestfailed', (r) => fail(r.url()));
  await p.goto(base); if (lang === 'en') { await Promise.all([p.waitForLoadState('load'), p.click('#lang')]); await p.waitForFunction(() => document.documentElement.lang === 'en'); }
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); await document.fonts.ready; });
  await p.click('#list [data-k=khan]'); await p.waitForFunction(() => ['#now', '#was'].every((s) => /khan/.test(document.querySelector(s).src) && document.querySelector(s).complete && document.querySelector(s).naturalWidth));
  await p.waitForFunction(() => Math.abs(document.querySelector('#herocmp input').value - 50) < 1); await p.evaluate(() => scrollTo(0, 0)); const hb = await p.locator('#herocmp').boundingBox(), at = () => p.evaluate(() => +document.querySelector('#herocmp').style.getPropertyValue('--v')); await p.mouse.click(hb.x + hb.width * 0.8, hb.y + hb.height * 0.6); if (Math.abs((await at()) - 0.8) > 0.05) fail('منزلق قبل وبعد', await at()); const was = await at(); await p.keyboard.press('ArrowLeft'); if ((await at()) >= was) fail('المنزلق بالأسهم'); await p.evaluate(() => { const r = document.querySelector('#herocmp input'); r.value = 50; r.dispatchEvent(new Event('input')); r.blur(); });
  for (const [h, n] of [['./nammerha/', 2], ['./play/', 1]]) if ((await p.locator(`a[href="${h}"]`).count()) !== n) fail('رابط', h);
  if (await p.evaluate(() => [...document.images].some((i) => !i.complete || !i.naturalWidth))) fail('صورة لم تُحمّل');
  const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) fail('تمرير أفقي', over);
  if (lang === 'en') { const t = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.closest('[lang=ar]') && !['SCRIPT'].includes(e.tagName) && [...e.childNodes].some((n) => n.nodeType === 3 && /[\u0600-\u06ff]/.test(n.data))).map((e) => e.textContent.slice(0, 50))); if (t.length) fail('عربي في الإنجليزية', t); }
  await p.evaluate(axe); for (const v of await p.evaluate(async () => (await window.axe.run()).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target + ' ' + (n.any[0]?.message ?? '').slice(0, 120)).join(' | ')}`))) fail('axe', v);
  await p.screenshot({ path: `tests/e2e/shots/land-${lang}-${w}x${h}.png`, fullPage: true }); await p.close();
}
await b.close(); console.log(bad ? `${bad} ملاحظات` : '✓ صفحة التعريف سليمة'); process.exit(bad ? 1 : 0);
