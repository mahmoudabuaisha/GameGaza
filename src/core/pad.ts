import { clamp } from './math';
/** يد التحكم بالترتيب القياسي: LS توجيه، RT بنزين، LT فرامل ثم رجوع، A فرامل، X زمور، Y كاميرا، LB نظرة للخلف، Start إيقاف. */
const live = () => { try { return [...(navigator.getGamepads?.() ?? [])].find((p): p is Gamepad => !!p && p.connected && p.mapping === 'standard') ?? null; } catch { return null; } };
const dead = (v: number, d = 0.14) => (Math.abs(v) < d ? 0 : ((Math.abs(v) - d) / (1 - d)) * Math.sign(v));
export interface PadState { steer: number; gas: number; back: number; brake: number; horn: boolean; behind: boolean; look: number }
export class Pad {
  private was: boolean[] = []; private hold = 0; private dir = '';
  /** آخر جهاز استُعمل: يغيّر نص التلميحات */ used = false;
  state(): PadState | null {
    const p = live(); if (!p) return null; const b = (i: number) => p.buttons[i]?.value ?? 0, s = dead(p.axes[0] ?? 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
    // منحنى ألين قرب المنتصف حتى تكون التصحيحات الصغيرة دقيقة
    return { steer: -clamp(Math.sign(s) * Math.abs(s) ** 1.6, -1, 1), gas: b(7), back: b(6), brake: b(0), horn: b(2) > 0.5, behind: b(4) > 0.5, look: dead(p.axes[2] ?? 0, 0.2) };
  }
  /** أزرار تُضغط مرة واحدة، والتنقل في القوائم. */
  poll(dt: number, on: { press: (i: number) => void; move: (d: 'up' | 'down' | 'left' | 'right') => void }) {
    const p = live(); if (!p) { this.was = []; return; }
    p.buttons.forEach((b, i) => { if (b.pressed && !this.was[i]) { this.used = true; on.press(i); } this.was[i] = b.pressed; });
    const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0, d = p.buttons[12]?.pressed || y < -0.6 ? 'up' : p.buttons[13]?.pressed || y > 0.6 ? 'down' : p.buttons[14]?.pressed || x < -0.6 ? 'left' : p.buttons[15]?.pressed || x > 0.6 ? 'right' : '';
    this.hold -= dt; if (!d) { this.dir = ''; return; } if (d !== this.dir || this.hold <= 0) { this.hold = d !== this.dir ? 0.38 : 0.13; this.dir = d; this.used = true; on.move(d); }
  }
  rumble(strong: number, weak: number, ms: number) {
    const a = (live() as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<unknown> } }) | null)?.vibrationActuator;
    a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) })?.catch(() => {});
  }
}
/** ينقل التركيز إلى أقرب عنصر في الاتجاه المطلوب داخل النافذة أو الشاشة الظاهرة. */
export function moveFocus(root: ParentNode, d: 'up' | 'down' | 'left' | 'right') {
  const cur = document.activeElement as HTMLElement | null;
  if ((d === 'left' || d === 'right') && (cur instanceof HTMLSelectElement || (cur instanceof HTMLInputElement && cur.type === 'range'))) {
    const n = (d === 'right') === (cur instanceof HTMLInputElement && document.dir !== 'rtl') ? 1 : -1; if (cur instanceof HTMLSelectElement) cur.selectedIndex = clamp(cur.selectedIndex + (d === 'right' ? 1 : -1), 0, cur.options.length - 1); else cur.value = String(+cur.value + n * (+cur.step || 1));
    cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return;
  }
  const all = [...root.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],select,input:not(.sr)')].filter((e) => e.getClientRects().length); if (!all.length) return;
  if (!cur || !all.includes(cur)) { all[0]!.focus(); return; }
  const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2; let best: HTMLElement | null = null, score = 1e9;
  for (const e of all) { if (e === cur) continue; const r = e.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy, main = d === 'up' ? -dy : d === 'down' ? dy : d === 'left' ? -dx : dx, side = Math.abs(d === 'up' || d === 'down' ? dx : dy); if (main < 4) continue; const s = main + side * 2.2; if (s < score) { score = s; best = e; } }
  best?.focus(); best?.scrollIntoView({ block: 'nearest' });
}
