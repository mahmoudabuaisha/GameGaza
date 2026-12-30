import '@fontsource/rakkas/arabic-400.css';
import '@fontsource/rakkas/latin-400.css';
import '@fontsource-variable/readex-pro/wght.css';
import './ui/styles/game.css';
import { Sound } from './core/audio';
import { loadSave } from './core/save';
import type { MapData } from './world/roads';
import type { LevelData } from './world/world';
import { UI } from './ui/ui';

const tick = () => new Promise<void>((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); });

async function main() {
  const save = loadSave(), sound = new Sound(); sound.musicOn = save.settings.music; sound.sfxOn = save.settings.sfx;
  const ui = new UI(document.querySelector<HTMLElement>('#ui')!, save, sound);
  document.body.dataset.state = 'boot'; document.querySelector('[data-s=boot]')!.classList.add('on');
  const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
  if (!document.createElement('canvas').getContext('webgl2')) { ui.fatal('nogl'); return; }
  try {
    ui.progress(0.15);
    // كل خط يُحمّل وحده عند الحاجة
    const [{ Game }, map, level, names] = await Promise.all([import('./gameplay/game'), import('./data/maps/rimal.json'), import('./data/levels/rimal-1.json'), import('./data/strings.ar'), document.fonts.load('40px Rakkas', 'مخزن'), document.fonts.load('16px "Readex Pro Variable"', 'مخزن')]);
    ui.progress(0.5, 'بنرتّب الشوارع…'); await tick();
    const lv = { ...level.default, stops: level.default.stops.map((s) => ({ ...s, name: names.STOPS[s.nameKey as keyof typeof names.STOPS] })) } as unknown as LevelData;
    const game = new Game(canvas, map.default as unknown as MapData, lv, save, ui, sound);
    ui.progress(0.65, 'بنشغّل الموتور…'); await tick();
    game.build(); ui.attach(game); ui.progress(1); await tick(); game.toMenu();
    if (new URLSearchParams(location.search).has('dev')) (await import('./dev/autopilot')).install(game);
    let last = performance.now();
    const loop = (t: number) => { requestAnimationFrame(loop); const dt = Math.min(0.25, (t - last) / 1000); last = t; if ((window as { __hold?: boolean }).__hold) return; game.frame(dt); };
    requestAnimationFrame(loop);
  } catch (e) { console.error(e); ui.fatal('load'); }
}
void main();
