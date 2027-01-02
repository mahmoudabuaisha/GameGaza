import '@fontsource/rakkas/arabic-400.css';
import '@fontsource/rakkas/latin-400.css';
import '@fontsource-variable/readex-pro/wght.css';
import './ui/styles/game.css';
import './ui/styles/nammerha.css';
import { BRAND } from './config/brand';
import { Sound } from './core/audio';
import { applyLang, lang, t as tr } from './core/lang';
import { offline } from './core/offline';
import { loadSave } from './core/save';
import { load } from './build/rules';
import { NAME, PLACES } from './build/text';
import { HaraUI } from './build/ui';
import type { MapData } from './world/roads';
import type { LevelData } from './world/world';

// تجربة مستقلة باسمها وحده: لا اسم مؤسسة على السترات والمركبة واللافتات
Object.assign(BRAND, { game: NAME, org: NAME, sign: 'نعمّرها', orgEn: 'Nammerha', crew: 'نقل وعمار', color: 0x1f4e9c, colorCss: '#1f4e9c' });
const tick = () => new Promise<void>((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); });

async function main() {
  applyLang(); document.title = NAME; document.querySelector('#view')!.setAttribute('aria-label', tr('مشهد اللعبة', 'Game scene'));
  // الإعدادات مشتركة مع اللعبة الأخرى، والتقدّم منفصل تمامًا
  const save = loadSave(), s = save.settings, hara = load(), sound = new Sound(); sound.musicOn = s.music; sound.sfxOn = s.sfx; sound.musicVol = s.musicVol; sound.sfxVol = s.sfxVol; sound.guard();
  const ui = new HaraUI(document.querySelector<HTMLElement>('#ui')!, save, sound), canvas = document.querySelector<HTMLCanvasElement>('#view')!; document.body.dataset.state = 'boot'; document.querySelector('[data-s=boot]')!.classList.add('on');
  if (!document.createElement('canvas').getContext('webgl2')) { ui.fatal('nogl'); return; }
  try {
    ui.progress(0.15);
    const [{ Haul }, level, map] = await Promise.all([import('./build/haul'), import('./build/hara.json'), import('./data/maps/rimal.json'), ...['مخزن', ...(lang === 'en' ? ['Aid'] : [])].flatMap((q) => [document.fonts.load('40px Rakkas', q), document.fonts.load('16px "Readex Pro Variable"', q)])]);
    const game = new Haul(canvas, async () => { const raw = JSON.parse(JSON.stringify(level.default)) as LevelData; return { level: { ...raw, timeOfDay: hara.evening ? 'night' : raw.timeOfDay, stops: raw.stops.map((q, i) => ({ ...q, name: PLACES[i]!, sign: '' })) }, map: map.default as unknown as MapData }; }, save, hara, ui, sound);
    ui.attach(game); await game.start((p, t) => ui.progress(p, t)); game.input.sense = s.steer; await tick(); offline(ui);
    if (new URLSearchParams(location.search).has('dev')) (await import('./dev/autopilot')).install(game);
    let last = performance.now();
    const loop = (t: number) => { requestAnimationFrame(loop); const dt = Math.min(0.25, (t - last) / 1000); last = t; if ((window as { __hold?: boolean }).__hold) return; ui.pad(dt); game.frame(dt); };
    requestAnimationFrame(loop);
  } catch (e) { console.error(e); ui.fatal('load'); }
}
void main();
