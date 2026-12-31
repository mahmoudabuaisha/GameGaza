/** يسجّل عامل الخدمة بعد أن تفتح القائمة، حتى لا ينافس التحميل الأول على الشبكة. المسار نسبي فيعمل تحت أي مجلد. */
interface View { offlineState(s: 'busy' | 'yes'): void; installable(p: { prompt(): Promise<unknown> } | null): void }
export function offline(ui: View) {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ui.installable(e as unknown as { prompt(): Promise<unknown> }); });
  addEventListener('appinstalled', () => ui.installable(null));
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  sw.addEventListener('message', (e: MessageEvent) => { if ((e.data as { type?: string })?.type === 'saved') ui.offlineState('yes'); });
  sw.register(new URL('../sw.js', location.href)).then(async () => {
    const reg = await sw.ready; ui.offlineState('busy'); const ask = () => reg.active?.postMessage({ type: 'save-all' }); ask();
    // شبكة مقطوعة وقت الحفظ: نكمل الباقي عند رجوعها
    addEventListener('online', ask);
  }).catch(() => { /* وضع خاص أو تخزين ممتلئ: اللعبة تكمل بالشبكة */ });
}
