import { clamp } from './math';
import type { DriveInput } from '../vehicles/physics';
type Btn = 'left' | 'right' | 'gas' | 'brake' | 'reverse' | 'horn';
/** لوحة مفاتيح ولمس متعدد في حالة واحدة. الأزرار تعمل بالـ code فلا تتأثر بلغة لوحة المفاتيح. */
export class Input {
  private keys = new Set<string>(); private touch = new Map<number, Btn>();
  onAction: (a: 'camera' | 'pause' | 'reset') => void = () => {};
  enabled = false; auto: DriveInput | null = null;
  constructor() {
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).matches?.('input,textarea,select')) return;
      if (e.code === 'Escape' && !e.repeat) this.onAction('pause');
      if (!this.enabled) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (e.code === 'KeyC' && !e.repeat) this.onAction('camera');
      if (e.code === 'KeyR' && !e.repeat) this.onAction('reset');
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
  }
  clear() { this.keys.clear(); this.touch.clear(); document.querySelectorAll('[data-btn].on').forEach((b) => b.classList.remove('on')); }
  /** يسمح بالانزلاق بين الأزرار دون رفع الإصبع. */
  bind(root: HTMLElement) {
    const at = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-btn]');
    const show = () => root.querySelectorAll<HTMLElement>('[data-btn]').forEach((b) => b.classList.toggle('on', [...this.touch.values()].includes(b.dataset.btn as Btn)));
    const set = (e: PointerEvent) => { const b = at(e); if (b) this.touch.set(e.pointerId, b.dataset.btn as Btn); else this.touch.delete(e.pointerId); show(); };
    root.addEventListener('pointerdown', (e) => { e.preventDefault(); set(e); if ((e.target as HTMLElement).hasPointerCapture?.(e.pointerId)) (e.target as HTMLElement).releasePointerCapture(e.pointerId); });
    addEventListener('pointermove', (e) => { if (this.touch.has(e.pointerId)) set(e); });
    for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, (e) => { if (this.touch.delete(e.pointerId)) show(); });
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  private is(b: Btn, ...codes: string[]) { return codes.some((c) => this.keys.has(c)) || [...this.touch.values()].includes(b); }
  get horn() { return this.enabled && this.is('horn', 'KeyH'); }
  read(): DriveInput {
    if (this.auto) return this.auto;
    if (!this.enabled) return { steer: 0, gas: 0, brake: 1, reverse: 0 };
    const n = Number;
    return { steer: clamp(n(this.is('left', 'ArrowLeft', 'KeyA')) - n(this.is('right', 'ArrowRight', 'KeyD')), -1, 1), gas: n(this.is('gas', 'ArrowUp', 'KeyW')), brake: n(this.is('brake', 'Space')), reverse: n(this.is('reverse', 'ArrowDown', 'KeyS')) };
  }
}
