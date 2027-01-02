// زائر عنده نسخة قديمة محفوظة، ثم نُشرت نسخة جديدة وهو تارك الصفحة مفتوحة: لازم يرى الجديدة. يحتاج npm run build.
// OLD=مجلد بناء قديم حقيقي (اختياري). بدونه تُصنع نسخة قديمة من dist بعنوان وبصمة مختلفين.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
let bad = 0, tmp = ''; const ok = (v, m) => { console.log(v ? '✓' : '✗', m); if (!v) bad++; }, title = (h) => h.match(/<title>(.*?)<\/title>/)[1];
let old = process.env.OLD; if (!old) { old = tmp = mkdtempSync(join(tmpdir(), 'old-')); cpSync('dist', old, { recursive: true }); writeFileSync(`${old}/index.html`, readFileSync(`${old}/index.html`, 'utf8').replace(/<title>.*?<\/title>/, '<title>قديمة</title>')); writeFileSync(`${old}/sw.js`, readFileSync(`${old}/sw.js`, 'utf8').replace(/VERSION = '\w+'/, "VERSION = 'old'")); }
let dir = old, slow = 0; const server = createServer(async (q, r) => { let f = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (f.endsWith('/')) f += 'index.html'; if (slow) await new Promise((k) => setTimeout(k, slow)); try { r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(readFileSync(dir + f)); } catch { r.writeHead(404).end(); } });
await new Promise((r) => server.listen(4556, r)); const base = 'http://localhost:4556/', b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage();
await c.addInitScript(() => localStorage.setItem('be-human-aid', JSON.stringify({ version: 3, stars: {}, settings: { quality: 'low' } })));
const head = (q) => q.evaluate(() => document.title), want = title(readFileSync('dist/index.html', 'utf8'));
await p.goto(`${base}play/`); for (let i = 0, n = -1; ; i++) { const k = await p.evaluate(async () => (navigator.serviceWorker.controller ? (await (await caches.open('aid-assets')).keys()).length : 0)); if (k > 40 && k === n) break; if (i > 40) throw new Error('لم تُحفظ النسخة القديمة'); n = k; await p.waitForTimeout(700); }
await p.goto(base); ok((await head(p)) === title(readFileSync(`${old}/index.html`, 'utf8')), 'الزائر على النسخة القديمة');
const game = await c.newPage(); await game.goto(`${base}play/`); await game.evaluate(() => { window.__mark = 1; }); dir = 'dist'; // نُشرت الجديدة، وصفحة لعبة قديمة ما زالت مفتوحة
await p.goto(`${base}?a`); const first = await head(p), t1 = Date.now(); await p.evaluate(() => { void navigator.serviceWorker.getRegistration().then((r) => r.update()); }); // المتصفح يفعلها وحده بعد الفتح، ويؤجلها تحت الاختبار الآلي
 await p.waitForFunction((w) => document.title === w, want, { timeout: 40000 }).catch(() => {}); console.log('  أول فتح:', first, `| بعد ${((Date.now() - t1) / 1000).toFixed(1)} ث:`, await head(p)); ok((await head(p)) === want, 'الصفحة الرئيسية صارت الجديدة وحدها');
await p.goto(`${base}?b`); ok((await head(p)) === want, 'وبقيت الجديدة');
const jpg = await p.evaluate(async () => (await (await fetch('./hero.jpg')).arrayBuffer()).byteLength); ok(jpg === readFileSync('dist/hero.jpg').length, 'والصورة الرئيسية من النسخة الجديدة');
ok(await game.evaluate(() => window.__mark === 1), 'وصفحة اللعب المفتوحة لم تنقطع');
slow = 15000; const t0 = Date.now(); await p.goto(base, { waitUntil: 'commit' }); ok(Date.now() - t0 > 2000 && Date.now() - t0 < 6000, `شبكة بطيئة جدًا: تفتح من المحفوظ بعد ${((Date.now() - t0) / 1000).toFixed(1)} ث`); slow = 0;
server.closeAllConnections(); server.close(); await p.goto(base); ok((await head(p)) === want, 'ودون شبكة تفتح الجديدة');
await b.close(); if (tmp) rmSync(tmp, { recursive: true }); process.exit(bad ? 1 : 0);
