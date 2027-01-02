/* عامل الخدمة: يُولّد مع كل بناء، و__FILES__ هي قائمة الملفات الناتجة.
   core: ما تحتاجه القائمة والمهمة الأولى، يُحفظ قبل التفعيل. rest: باقي الخطوط، تُحفظ في الخلفية ملفًا ملفًا. */
const VERSION = '__VERSION__', CORE = __CORE__, REST = __REST__;
const SHELL = `aid-shell-${VERSION}`, ASSETS = 'aid-assets', root = self.registration.scope, url = (f) => new URL(f, root).href;
const hashed = (f) => f.startsWith('assets/');
async function put(f) {
  const cache = await caches.open(hashed(f) ? ASSETS : SHELL), u = url(f);
  if (await cache.match(u)) return;
  const r = await fetch(u, hashed(f) ? undefined : { cache: 'reload' }); if (!r.ok) throw new Error(`${r.status} ${f}`);
  await cache.put(u, r);
}
self.addEventListener('install', (e) => e.waitUntil(Promise.all(CORE.map(put))));
// نسخة جديدة تنتظر إغلاق القديمة (دون skipWaiting)، فلا تختلط ملفات إصدارين في جلسة واحدة
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('aid-shell-') && k !== SHELL) await caches.delete(k);
  const keep = new Set([...CORE, ...REST].map(url)), a = await caches.open(ASSETS);
  for (const q of await a.keys()) if (!keep.has(q.url)) await a.delete(q);
  await self.clients.claim();
})()));
let saving = null;
async function saveAll() {
  const list = [...REST]; let failed = false;
  await Promise.all([0, 1, 2].map(async () => { for (let f; (f = list.shift()); ) try { await put(f); } catch { failed = true; } }));
  if (!failed) for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage({ type: 'saved' });
}
self.addEventListener('message', (e) => { if (e.data?.type === 'save-all') { saving ??= saveAll().finally(() => { saving = null; }); e.waitUntil(saving); } });
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(root)) return;
  const u = new URL(q.url), dir = q.mode === 'navigate' && u.pathname.endsWith('/') ? 'index.html' : '';
  e.respondWith((async () => (await caches.match(u.origin + u.pathname + dir)) ?? fetch(q))());
});
