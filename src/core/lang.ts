/** لغة الواجهة. تفضيل للجهاز وليست جزءًا من التقدم، فلها مفتاح مستقل عن الحفظ، وتشترك فيها صفحة التعريف واللعبة. */
export type Lang = 'ar' | 'en';
const KEY = 'be-human-aid-lang';
const ok = (v: unknown): v is Lang => v === 'ar' || v === 'en';
function read(): Lang {
  try { const q = new URLSearchParams(location.search).get('lang'); if (ok(q)) { keep(q); return q; } } catch { /* خارج المتصفح */ }
  try { const s = localStorage.getItem(KEY); if (ok(s)) return s; } catch { /* التخزين مغلق */ }
  return 'ar';
}
function keep(l: Lang) { try { localStorage.setItem(KEY, l); } catch { /* وضع التصفح الخاص */ } }
export const lang: Lang = read();
/** النصان جنب بعض، فلا يُضاف نص بلغة وينسى المترجم الثانية. */
export const t = <T>(ar: T, en: T): T => (lang === 'en' ? en : ar);
export function applyLang() { const h = document.documentElement; h.lang = lang; h.dir = lang === 'en' ? 'ltr' : 'rtl'; }
/** النصوص تُقرأ مرة عند التحميل، فالتبديل يعيد فتح الصفحة. */
export function switchLang() { const l: Lang = lang === 'en' ? 'ar' : 'en', u = new URL(location.href); keep(l); u.searchParams.delete('lang'); try { if (localStorage.getItem(KEY) !== l) u.searchParams.set('lang', l); } catch { u.searchParams.set('lang', l); } if (u.href === location.href) location.reload(); else location.replace(u); }
