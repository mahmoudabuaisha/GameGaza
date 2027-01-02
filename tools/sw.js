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
self.addEventListener('install', (e) => e.waitUntil(Promise.all(CORE.map(put)).then(() => self.skipWaiting())));
// النسخة الجديدة تتسلّم فورًا: على الجوال قد لا تُغلق الصفحات أبدًا، فيبقى اللاعب على القديمة.
// ملفات assets القديمة تبقى ما دامت هناك لعبة مفتوحة، لأن جلستها قد تطلب خطًا لم تحمّله بعد.
const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true }), isHome = (c) => new URL(c.url).pathname === new URL(root).pathname;
async function prune() { const keep = new Set([...CORE, ...REST].map(url)), a = await caches.open(ASSETS); for (const q of await a.keys()) if (!keep.has(q.url)) await a.delete(q); }
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  let stale = false; for (const k of await caches.keys()) if (k.startsWith('aid-shell-') && k !== SHELL) { stale = true; await caches.delete(k); }
  await self.clients.claim();
  const open = await windows(); if (open.every(isHome)) await prune();
  // الصفحة الرئيسية المعروضة من نسخة قديمة تُفتح من جديد. صفحات اللعب لا تُمس حتى لا تنقطع مهمة
  if (stale) for (const c of open) if (isHome(c)) c.navigate(c.url).catch(() => {});
})()));
let saving = null;
async function saveAll() {
  const list = [...REST]; let failed = false;
  await Promise.all([0, 1, 2].map(async () => { for (let f; (f = list.shift()); ) try { await put(f); } catch { failed = true; } }));
  const open = await windows(); if (open.filter((c) => !isHome(c)).length < 2) await prune();
  if (!failed) for (const c of open) c.postMessage({ type: 'saved' });
}
self.addEventListener('message', (e) => { if (e.data?.type === 'save-all') { saving ??= saveAll().finally(() => { saving = null; }); e.waitUntil(saving); } });
// assets بأسماء فيها بصمة فلا تتغير: المحفوظ أولًا. الباقي (الصفحات والصور) من الشبكة أولًا حتى يصل الجديد،
// والمحفوظ إذا انقطعت الشبكة أو تأخرت. الصور مهلتها أقصر لأنها كثيرة.
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(root)) return;
  const u = new URL(q.url), page = q.mode === 'navigate', key = u.origin + u.pathname + (page && u.pathname.endsWith('/') ? 'index.html' : '');
  if (u.pathname.startsWith(new URL('assets/', root).pathname)) { e.respondWith((async () => (await caches.match(key)) ?? fetch(q))()); return; }
  e.respondWith((async () => {
    const kept = await caches.match(key); if (!kept) return fetch(q); if (!self.navigator.onLine) return kept;
    const net = fetch(page ? u.href : q, { cache: 'no-cache' }).then((r) => (r.ok && !r.redirected ? r : kept), () => kept);
    return Promise.race([net, new Promise((r) => { setTimeout(r, page ? 3000 : 1500, kept); })]);
  })());
});
