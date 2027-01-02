// مع URL=https://… يفحص الموقع المنشور نفسه ويقطع شبكة المتصفح بدل إطفاء الخادم.
// PWA تحت مسار فرعي كما في GitHub Pages: زيارة واحدة، ثم يُطفأ الخادم فعلًا، وتُلعب مهمات لم تُفتح من قبل. يحتاج npm run build.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname } from 'node:path';
const SUB = '/be-human-aid-game', PORT = 4555, TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const need = (ok, m) => { if (!ok) { console.log('✗', m); process.exit(1); } console.log('✓', m); };
let bytes = 0; const server = createServer(async (q, r) => { let f = new URL(q.url, 'http://x').pathname; if (!f.startsWith(SUB + '/')) { r.writeHead(404).end(); return; } f = decodeURIComponent(f.slice(SUB.length)); if (f.endsWith('/')) f += 'index.html'; try { const d = await readFile(`dist${f}`); bytes += d.length; r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(d); } catch { r.writeHead(404).end(); } });
const LIVE = process.env.URL; if (!LIVE) await new Promise((r) => server.listen(PORT, r));
const base = LIVE ? LIVE.replace(/\/?$/, '/') : `http://localhost:${PORT}${SUB}/`, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: 844, height: 390 } }), p = await c.newPage(), errs = [];
p.setDefaultTimeout(60000);
// الجودة الخفيفة: الفحص للحفظ دون شبكة لا للرسوم، وأجهزة CI ترسم بلا كرت شاشة فيتأخر الانتقال بين الصفحات
await c.addInitScript(() => { if (!localStorage.getItem('be-human-aid')) localStorage.setItem('be-human-aid', JSON.stringify({ version: 3, stars: {}, settings: { quality: 'low' } })); });
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(`${r.status()} ${r.url()}`));
await p.goto(base); need(await p.locator('h1').isVisible(), 'صفحة التعريف تحت المسار الفرعي');
await p.goto(`${base}play/?dev`); await p.waitForFunction(() => window.__aid); need(true, 'اللعبة تفتح تحت المسار الفرعي');
await p.goto(`${base}nammerha/?dev`); await p.waitForFunction(() => window.__aid && document.body.dataset.state === 'street'); need(true, '«نعمّرها» تفتح تحت المسار الفرعي');
const files = LIVE ? 0 : (await readdir('dist/assets')).length;
await p.evaluate(() => { window.__hold = true; }); await p.locator('[data-a=options]').first().click(); await p.waitForFunction(() => /✓/.test(document.querySelector('#offmsg')?.textContent ?? ''), null, { timeout: 60000 }); need(true, 'رسالة «محفوظة على جهازك» ظهرت');
const kept = await p.evaluate(async () => (await (await caches.open('aid-assets')).keys()).length); need(LIVE ? kept > 50 : kept === files, LIVE ? `الملفات محفوظة على الجهاز (${kept})` : `كل ملفات البناء محفوظة (${kept} من ${files})، والمنقول ${(bytes / 1e6).toFixed(1)}MB قبل الضغط`);
await p.click('#dlg [data-a=close]'); const cd = await c.newCDPSession(p), man = await cd.send('Page.getAppManifest'); need(!man.errors.length && /nammerha/.test(JSON.parse(man.data).start_url) && JSON.parse(man.data).icons.length === 3, 'manifest سليم'); const inst = await cd.send('Page.getInstallabilityErrors'); need(!inst.installabilityErrors.filter((e) => e.errorId !== 'in-incognito').length, `قابلة للتثبيت ${JSON.stringify(inst.installabilityErrors.map((e) => e.errorId))}`);
if (LIVE) await c.setOffline(true); else { server.closeAllConnections(); await new Promise((r) => server.close(r)); } need(!errs.length, `لا أخطاء في الزيارة الأولى ${errs.join(' | ')}`);
await p.goto(`${base}play/?dev`); await p.waitForFunction(() => window.__aid, null, { timeout: 60000 }); need(true, 'فتحت والشبكة مقطوعة');
const r = await p.evaluate(async () => { const { game: g, run } = window.__aid; window.__hold = true; await g.toPaper('mawasi-1'); const ok = g.level.id === 'mawasi-1'; await g.toPaper('jabalia-2'); g.toLoading(); g.arrange(); g.startDrive(); while (g.state !== 'report') { if (g.state === 'drive') { if (run(500) !== 'serve') return 'علقت'; } g.step(); if (g.family) g.give(g.family.want); if (g.state === 'extra') g.sendExtra(); } return ok && document.querySelector('#report .tot b').textContent; });
need(+r > 0, `مهمة لم تُفتح من قبل اكتملت دون شبكة، والنتيجة ${r}`);
await p.evaluate(() => localStorage.setItem('nammerha', JSON.stringify({ v: 2, money: 0, cur: 'jabalia', firm: [], trips: 0, kg: 0, st: {} })));
await p.goto(`${base}nammerha/?dev`); await p.waitForFunction(() => window.__aid && document.body.dataset.state === 'street'); await p.evaluate(() => { window.__hold = true; const { game: g, run } = window.__aid; g.take('rubble'); run(0.5, false); g.drop(); run(3, false); }); need(await p.evaluate(() => window.__aid.game.state === 'dig'), 'و«نعمّرها» فتحت دون شبكة، والجرّافة تحمّل');
await p.goto(base); need(await p.locator('h1').isVisible(), 'صفحة التعريف دون شبكة'); need(await p.evaluate(async () => (await Promise.all([...document.querySelectorAll('.hero img')].map((i) => i.decode().then(() => i.naturalWidth > 0)))).every(Boolean)), 'وصورتاها قبل وبعد');
const real = errs.filter((e) => !/shots\/|ERR_CONNECTION_REFUSED|ERR_INTERNET_DISCONNECTED/.test(e)); need(!real.length, `لا أخطاء ${real.join(' | ')}`); await b.close();
