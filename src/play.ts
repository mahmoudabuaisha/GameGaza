import '@fontsource/rakkas/arabic-400.css';
import '@fontsource/rakkas/latin-400.css';
import '@fontsource-variable/readex-pro/wght.css';
import './ui/styles/game.css';
import './ui/styles/stripmap.css';
import { Sound } from './core/audio';
import { loadSave } from './core/save';
import { nextMission } from './gameplay/progress';
import type { MapData } from './world/roads';
import type { LevelData } from './world/world';
import { UI } from './ui/ui';
import { applyLang, lang, t as tr } from './core/lang';
import { offline } from './core/offline';
import { BRAND } from './config/brand';

const tick = () => new Promise<void>((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); });

async function main() {
  applyLang(); document.title = BRAND.game; document.querySelector('#view')!.setAttribute('aria-label', tr('مشهد اللعبة', 'Game scene'));
  const save = loadSave(), sound = new Sound(); sound.musicOn = save.settings.music; sound.sfxOn = save.settings.sfx; sound.musicVol = save.settings.musicVol; sound.sfxVol = save.settings.sfxVol; sound.guard();
  const ui = new UI(document.querySelector<HTMLElement>('#ui')!, save, sound);
  document.body.dataset.state = 'boot'; document.querySelector('[data-s=boot]')!.classList.add('on');
  const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
  if (!document.createElement('canvas').getContext('webgl2')) { ui.fatal('nogl'); return; }
  try {
    ui.progress(0.15);
    // كل خط يُحمّل وحده عند الحاجة
    const [{ Game }, names] = await Promise.all([import('./gameplay/game'), import('./data/strings'), ...['مخزن', ...(lang === 'en' ? ['Aid'] : [])].flatMap((s) => [document.fonts.load('40px Rakkas', s), document.fonts.load('16px "Readex Pro Variable"', s)])]);
    const levels = import.meta.glob<{ default: unknown }>('./data/levels/*.json'), maps = import.meta.glob<{ default: unknown }>('./data/maps/*.json');
    const game = new Game(canvas, async (id) => {
      const raw = (await levels[`./data/levels/${id}.json`]!()).default as Omit<LevelData, 'stops'> & { stops: (LevelData['stops'][number] & { nameKey: keyof typeof names.STOPS })[] };
      return { level: { ...raw, stops: raw.stops.map((s) => ({ ...s, name: names.STOPS[s.nameKey], sign: names.SIGNS[s.nameKey] })) }, map: (await maps[`./data/maps/${raw.map}.json`]!()).default as MapData };
    }, save, ui, sound);
    await game.open(nextMission(save), (p, t) => ui.progress(p, t)); ui.attach(game); game.input.sense = save.settings.steer; await tick(); game.toMenu(); offline(ui);
    if (new URLSearchParams(location.search).has('dev')) (await import('./dev/autopilot')).install(game);
    let last = performance.now();
    const loop = (t: number) => { requestAnimationFrame(loop); const dt = Math.min(0.25, (t - last) / 1000); last = t; if ((window as { __hold?: boolean }).__hold) return; ui.pad(dt); game.frame(dt); };
    requestAnimationFrame(loop);
  } catch (e) { console.error(e); ui.fatal('load'); }
}
void main();
