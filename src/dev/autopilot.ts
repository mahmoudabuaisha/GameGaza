import type { Game } from '../gameplay/game';
import { clamp, wrap } from '../core/math';
/** سائق آلي للاختبارات فقط (?dev): يتبع المسار بنفس مدخلات اللاعب. */
export function install(g: Game) {
  const drive = () => {
    const b = g.body, look = 5 + Math.abs(b.v) * 0.75, p = g.nav.at(Math.min(g.nav.length, g.navS + look + 1)), hw = g.world.roads.nearest(p.x, p.z)!.hw, o = Math.min(2.5, hw * 0.46);
    let tx = p.x - p.dz * o, tz = p.z + p.dx * o; const s = g.minimap.site!.pose; if (g.distance < 24) { tx = s.x + s.dx * 5; tz = s.z + s.dz * 5; }
    const e = wrap(Math.atan2(tx - b.x, tz - b.z) - b.h), turn = g.nav.nextTurn(g.navS, 40), d = (s.x - b.x) * s.dx + (s.z - b.z) * s.dz;
    let v = turn ? 4.2 : 8.5; if (g.distance < 30) v = Math.min(v, Math.max(0, (d - 1) * 0.55));
    for (const c of g.cars) { const dx = c.x - b.x, dz = c.z - b.z, f = dx * Math.sin(b.h) + dz * Math.cos(b.h), l = Math.abs(dx * Math.cos(b.h) - dz * Math.sin(b.h)); if (f > 0 && f < 17 && l < 2.4) v = Math.min(v, Math.max(0, (f - 8) * 0.8)); }
    g.input.auto = { steer: clamp(e * 2.4, -1, 1), gas: b.v < v ? clamp((v - b.v) * 0.6, 0.15, 0.8) : 0, brake: b.v > v + 0.8 || v < 0.3 ? 0.6 : 0, reverse: 0 };
  };
  let on = false; const step = g.step.bind(g); g.step = () => { if (on && g.state === 'drive') drive(); step(); };
  Object.assign(window, { __aid: { game: g, manual: () => { on = false; g.input.auto = null; },
    /** يقدّم المحاكاة دون رسم، فيكمل الاختبار بسرعة حتى على عتاد برمجي. */
    run: (sec: number, auto = true) => { const st = g.state; on = auto; for (let i = 0; i < sec * 60 && g.state === st; i++) g.step(); return g.state; } } });
}
