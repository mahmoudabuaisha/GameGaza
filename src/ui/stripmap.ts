import { LINE_IDS, type LineId } from '../data/lines';
import SAT from '../assets/photo/gaza.webp';
import STRIP from '../data/strip.json';
/** أماكن أرقام الخطوط، مزاحة عن مواقعها حتى لا تتراكب في الشمال. */
const PIN: Record<LineId, [number, number]> = { rimal: [160, 118], shati: [168, 66], nasr: [216, 26], shujaiya: [326, 146], jabalia: [318, 76], nuseirat: [122, 158], zawaida: [214, 246], deir: [72, 196], khan: [152, 338], mawasi: [24, 244] };
/** خريطة القطاع: صورة قمر صناعي مفتوحة (Sentinel-2)، وحدود مبسّطة، ودبوس لكل خط. تستخدمها اللعبة وصفحة التعريف. */
export function stripMap(cur: LineId, open: (l: LineId) => boolean, label: string, sea: string) {
  const pts: string[] = []; for (let i = 0; i < STRIP.outline.length; i += 2) pts.push(`${STRIP.outline[i]},${STRIP.outline[i + 1]}`);
  const one = (l: LineId, i: number) => { const [x, y] = STRIP.at[l] as [number, number], [px, py] = PIN[l]; return `<g class="pin ${l === cur ? 'on' : ''} ${open(l) ? '' : 'shut'}" data-a="line" data-k="${l}"><path d="M${x} ${y}L${px} ${py}"/><circle class="dot" cx="${x}" cy="${y}" r="5"/><circle class="badge" cx="${px}" cy="${py}" r="19"/><text x="${px}" y="${py + 7}">${i + 1}</text></g>`; };
  const order = [...LINE_IDS].sort((a, b) => Number(a === cur) - Number(b === cur));
  return `<svg class="gmap" viewBox="0 0 362 447" role="img" aria-label="${label}"><image href="${SAT}" width="362" height="447" preserveAspectRatio="none"/><path class="off" fill-rule="evenodd" d="M0 0H362V447H0ZM${pts.join('L')}Z"/><path class="land" d="M${pts.join('L')}Z"/><text class="sea" x="78" y="116">${sea}</text>${order.map((l) => one(l, LINE_IDS.indexOf(l))).join('')}</svg>`;
}
