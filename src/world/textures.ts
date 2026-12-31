import * as THREE from 'three';
import { pick, rng, type Rng } from '../core/math';

const canvas = (w: number, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function tex(c: HTMLCanvasElement, repeat: boolean, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** بقع ناعمة متصلة الحواف تعطي اتساخًا طبيعيًا بلا تكرار ظاهر. */
function blotches(g: CanvasRenderingContext2D, r: Rng, n: number, colors: string[], min: number, max: number, alpha: number) {
  const S = g.canvas.width;
  for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S, rad = min + r() * (max - min), c = pick(r, colors);
    g.globalAlpha = alpha * (0.4 + r() * 0.6);
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (x + ox + rad < 0 || x + ox - rad > S || y + oy + rad < 0 || y + oy - rad > S) continue;
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      gr.addColorStop(0, c); gr.addColorStop(1, c + '00');
      g.fillStyle = gr;
      g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    }
  }
  g.globalAlpha = 1;
}
function grain(g: CanvasRenderingContext2D, r: Rng, amount: number) {
  const { width: w, height: h } = g.canvas, d = g.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (r() - 0.5) * amount;
    d.data[i]! += n; d.data[i + 1]! += n; d.data[i + 2]! += n * 0.9;
  }
  g.putImageData(d, 0, 0);
}
function cracks(g: CanvasRenderingContext2D, r: Rng, n: number, color: string, len: number, width = 1.2) {
  g.strokeStyle = color; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = r() * g.canvas.width, y = r() * g.canvas.height, a = r() * 6.28;
    g.lineWidth = width * (0.5 + r()); g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < len; k++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
    g.stroke();
  }
}

export function asphalt(S: number) {
  const c = canvas(S), g = c.getContext('2d')!, r = rng(5), k = S / 1024;
  g.fillStyle = '#74706a'; g.fillRect(0, 0, S, S);
  blotches(g, r, 60, ['#5c5955', '#8b8377', '#9c9080', '#625f5b'], 40 * k, 200 * k, 0.5);
  blotches(g, r, 34, ['#b8a27e', '#c0aa85'], 50 * k, 190 * k, 0.55); // رمل مبعثر
  for (let i = 0; i < 5200; i++) { g.fillStyle = pick(r, ['#8f8a81', '#55524e', '#a79c8a', '#4a4845']); g.globalAlpha = 0.55; const s = (0.8 + r() * 2.2) * k; g.fillRect(r() * S, r() * S, s, s); }
  g.globalAlpha = 0.5; cracks(g, r, 26, '#3e3b38', 26, 1.6 * k);
  // رقع إسفلت أحدث
  g.globalAlpha = 0.4;
  for (let i = 0; i < 5; i++) { g.fillStyle = '#4d4b49'; g.fillRect(r() * S * 0.8, r() * S * 0.8, (60 + r() * 130) * k, (40 + r() * 90) * k); }
  g.globalAlpha = 1; grain(g, r, 22);
  return tex(c, true);
}
export function sand(S: number) {
  const c = canvas(S), g = c.getContext('2d')!, r = rng(9), k = S / 1024;
  g.fillStyle = '#c4ab84'; g.fillRect(0, 0, S, S);
  blotches(g, r, 70, ['#ae9470', '#d6c09a', '#b9a07a', '#a18a69'], 30 * k, 180 * k, 0.5);
  for (let i = 0; i < 2600; i++) { g.fillStyle = pick(r, ['#8f7b5e', '#dcc9a6', '#a99a84', '#776a57']); g.globalAlpha = 0.6; const s = (1 + r() * 3) * k; g.beginPath(); g.ellipse(r() * S, r() * S, s, s * 0.7, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1; grain(g, r, 20);
  return tex(c, true);
}
export function paving(S: number) {
  const c = canvas(S), g = c.getContext('2d')!, r = rng(3), n = 8, q = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = 158 + r() * 26; g.fillStyle = `rgb(${v + 8},${v},${v - 16})`; g.fillRect(x * q, y * q, q, q);
    g.strokeStyle = 'rgba(80,70,58,.55)'; g.lineWidth = S / 340; g.strokeRect(x * q, y * q, q, q);
  }
  blotches(g, r, 40, ['#c4ab84', '#b29a75', '#8c8374'], S / 14, S / 4, 0.6);
  g.globalAlpha = 0.4; cracks(g, r, 12, '#5a5248', 14, S / 600); g.globalAlpha = 1; grain(g, r, 16);
  return tex(c, true);
}

/** أطلس الواجهات 4×4: كل خلية طابق واحد بعرض فتحة واحدة. */
export const TILE = { plain: 0, shutter: 1, curtain: 2, twin: 3, door: 4, shopA: 5, shopOpen: 6, shopB: 7, block: 8, blockHole: 9, broken: 10, patched: 11, ac: 12, lattice: 13, roof: 14, cracked: 15 } as const;
export function facades(size: number) {
  const c = canvas(size), g = c.getContext('2d')!, r = rng(21), T = size / 4, u = T / 100;
  const cell = (i: number, draw: () => void) => {
    g.save(); g.translate((i % 4) * T, Math.floor(i / 4) * T); g.beginPath(); g.rect(0, 0, T, T); g.clip(); g.scale(u, u); draw(); g.restore();
  };
  const wall = () => {
    g.fillStyle = '#e4ddd0'; g.fillRect(0, 0, 100, 100);
    for (let i = 0; i < 26; i++) { const x = r() * 100, y = r() * 100, q = 8 + r() * 30, gr = g.createRadialGradient(x, y, 0, x, y, q); const cc = pick(r, ['#c9bda8', '#f1ebe0', '#cfc6b6', '#bdb09a']); gr.addColorStop(0, cc + '88'); gr.addColorStop(1, cc + '00'); g.fillStyle = gr; g.fillRect(0, 0, 100, 100); }
    // سيلان مطر تحت بلاطة السقف
    for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(110,98,80,${0.05 + r() * 0.1})`; g.fillRect(r() * 100, 4, 1 + r() * 3, 12 + r() * 50); }
    g.fillStyle = '#b9b0a0'; g.fillRect(0, 0, 100, 5); g.fillStyle = 'rgba(60,50,40,.38)'; g.fillRect(0, 5, 100, 1.6);
  };
  const recess = (x: number, y: number, w: number, h: number, fill: string) => {
    g.fillStyle = '#f3eee4'; g.fillRect(x - 3, y - 3, w + 6, h + 6);
    g.fillStyle = '#a99e8c'; g.fillRect(x - 4, y + h + 2, w + 8, 3.4);
    g.fillStyle = 'rgba(50,42,32,.35)'; g.fillRect(x - 4, y + h + 5.4, w + 8, 1.6);
    g.fillStyle = fill; g.fillRect(x, y, w, h);
    const s = g.createLinearGradient(0, y, 0, y + h * 0.5); s.addColorStop(0, 'rgba(18,14,10,.65)'); s.addColorStop(1, 'rgba(18,14,10,0)'); g.fillStyle = s; g.fillRect(x, y, w, h * 0.5);
    g.fillStyle = 'rgba(18,14,10,.45)'; g.fillRect(x, y, 2.4, h);
  };
  const slats = (x: number, y: number, w: number, h: number, a: string, b: string, step: number) => { for (let q = 0; q < h; q += step) { g.fillStyle = a; g.fillRect(x, y + q, w, step); g.fillStyle = b; g.fillRect(x, y + q + step * 0.7, w, step * 0.3); } };
  const window = (x: number, y: number, w: number, h: number) => {
    recess(x, y, w, h, '#2f3a40');
    const gl = g.createLinearGradient(x, y, x + w, y + h); gl.addColorStop(0, '#41525a'); gl.addColorStop(0.5, '#6d8288'); gl.addColorStop(1, '#28343a'); g.fillStyle = gl; g.globalAlpha = 0.7; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.globalAlpha = 1;
    g.strokeStyle = '#d8d6d0'; g.lineWidth = 1.7; g.strokeRect(x + 1, y + 1, w - 2, h - 2); g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke();
  };
  const shop = (a: string, b: string) => { wall(); g.fillStyle = '#8d8475'; g.fillRect(3, 14, 94, 86); slats(7, 19, 86, 81, a, b, 5.2); g.fillStyle = 'rgba(30,20,10,.4)'; g.fillRect(7, 19, 86, 7); g.fillStyle = '#4b463d'; g.fillRect(46, 92, 8, 2.5); for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(120,70,36,${r() * 0.28})`; g.fillRect(7 + r() * 80, 50 + r() * 40, 2 + r() * 12, 3 + r() * 14); } };
  const blocks = () => { g.fillStyle = '#8f897e'; g.fillRect(0, 0, 100, 100); for (let y = 0; y < 10; y++) for (let x = -1; x < 5; x++) { const v = 146 + r() * 32; g.fillStyle = `rgb(${v},${v - 5},${v - 16})`; g.fillRect(x * 20 + (y % 2) * 10 + 0.6, y * 10 + 0.6, 18.8, 8.8); } g.fillStyle = '#aaa294'; g.fillRect(0, 0, 100, 7); g.fillStyle = 'rgba(40,34,26,.4)'; g.fillRect(0, 7, 100, 1.5); };
  const jag = (cx: number, cy: number, rx: number, ry: number, fill: string) => { g.fillStyle = fill; g.beginPath(); for (let i = 0; i < 15; i++) { const a = (i / 15) * 6.283, q = 0.72 + r() * 0.36; g.lineTo(cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q); } g.closePath(); g.fill(); };

  cell(0, wall);
  cell(1, () => { wall(); recess(27, 24, 46, 46, '#9fa39c'); slats(27, 24, 46, 46, '#b4b7ae', '#7d8079', 4); g.fillStyle = 'rgba(18,14,10,.3)'; g.fillRect(27, 24, 46, 4); });
  cell(2, () => { wall(); window(27, 22, 46, 48); g.fillStyle = 'rgba(190,120,96,.75)'; g.fillRect(29, 24, 13, 43); g.fillStyle = 'rgba(130,70,58,.45)'; for (let i = 0; i < 4; i++) g.fillRect(30 + i * 3, 24, 1, 43); });
  cell(3, () => { wall(); window(14, 26, 27, 40); window(59, 26, 27, 40); g.strokeStyle = '#4a4f50'; g.lineWidth = 0.9; for (const x of [14, 59]) for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x + i * 4.5, 26); g.lineTo(x + i * 4.5, 66); g.stroke(); } });
  cell(4, () => { wall(); recess(20, 20, 60, 78, '#2a2c2a'); window(22, 22, 27, 76); g.fillStyle = '#7f5f42'; g.fillRect(52, 22, 26, 76); g.strokeStyle = '#5b4129'; g.lineWidth = 1.2; g.strokeRect(55, 26, 20, 30); g.strokeRect(55, 61, 20, 32); });
  cell(5, () => shop('#4f8272', '#35594e'));
  cell(6, () => { wall(); g.fillStyle = '#2a221b'; g.fillRect(6, 16, 88, 84); const gg = g.createLinearGradient(0, 16, 0, 100); gg.addColorStop(0, '#15110d'); gg.addColorStop(1, '#5e4a34'); g.fillStyle = gg; g.fillRect(8, 18, 84, 82); for (let s = 0; s < 4; s++) { g.fillStyle = '#7a6446'; g.fillRect(12, 36 + s * 14, 76, 2); for (let x = 13; x < 86; x += 5) { g.fillStyle = pick(r, ['#b9482f', '#d8a53a', '#4e8a5f', '#e5dcc8', '#3f6f9c', '#8c5a8a']); const h = 5 + r() * 5; g.fillRect(x, 36 + s * 14 - h, 4, h); } } g.fillStyle = 'rgba(12,8,4,.45)'; g.fillRect(8, 18, 84, 12); });
  cell(7, () => shop('#8b9aa3', '#606d75'));
  cell(8, blocks);
  cell(9, () => { blocks(); recess(28, 25, 44, 50, '#1b1814'); g.fillStyle = '#6b655a'; g.fillRect(28, 72, 44, 3); });
  cell(10, () => { wall(); jag(50, 50, 40, 36, '#8a7f6e'); jag(50, 51, 33, 30, '#26211b'); g.strokeStyle = '#6b4a34'; g.lineWidth = 1.1; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(24 + i * 10, 22 + r() * 8); g.quadraticCurveTo(28 + i * 9, 38, 22 + i * 11 + r() * 8, 42 + r() * 14); g.stroke(); } });
  cell(11, () => { wall(); recess(24, 22, 52, 50, '#6f8f9c'); g.fillStyle = '#8fb3bf'; g.fillRect(22, 21, 56, 52); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(22, 24 + i * 9 + r() * 4); g.lineTo(78, 21 + i * 9 + r() * 7); g.stroke(); } g.fillStyle = '#7a5c3e'; g.fillRect(20, 20, 60, 2.4); g.fillRect(20, 71, 60, 2.4); });
  cell(12, () => { wall(); window(18, 24, 38, 44); g.fillStyle = '#d9d6cc'; g.fillRect(64, 50, 28, 18); g.fillStyle = '#84827a'; g.beginPath(); g.arc(75, 59, 7, 0, 7); g.fill(); g.fillStyle = 'rgba(40,30,20,.4)'; g.fillRect(64, 68, 28, 3); });
  cell(13, () => { wall(); g.fillStyle = '#4b4439'; g.fillRect(32, 12, 36, 82); for (let y = 0; y < 9; y++) for (let x = 0; x < 4; x++) { g.fillStyle = '#d5ccbb'; g.fillRect(32 + x * 9 + ((y % 2) * 1), 12 + y * 9.2, 6, 6.4); } });
  cell(14, () => { g.fillStyle = '#b5aa98'; g.fillRect(0, 0, 100, 100); for (let i = 0; i < 40; i++) { const x = r() * 100, y = r() * 100, q = 6 + r() * 20, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, pick(r, ['#a0947f99', '#c8bda999', '#8f867699'])); gr.addColorStop(1, '#b5aa9800'); g.fillStyle = gr; g.fillRect(0, 0, 100, 100); } });
  cell(15, () => { wall(); jag(72, 24, 20, 14, '#a89c89'); jag(24, 74, 16, 18, '#a3988a'); g.strokeStyle = 'rgba(70,58,44,.65)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(70, 30); g.lineTo(58, 44); g.lineTo(61, 56); g.lineTo(46, 71); g.lineTo(30, 76); g.stroke(); });
  grain(g, r, 12);
  return tex(c, false);
}
/** لافتات محلات: أسماء عامة من تأليف اللعبة. */
export const SIGNS = ['مخبز السنابل', 'بقالة الحارة', 'خضار الجورة', 'حلاق الذوق', 'فلافل الصبح', 'تصليح جوالات', 'مكتبة القلم', 'قهوة الميناء'];
export function signs(font: string) {
  const c = canvas(1024, 1024), g = c.getContext('2d')!, r = rng(4);
  const pal = [['#0f5c4a', '#fbf4e2'], ['#a8322a', '#fff3d6'], ['#2f6a35', '#fdf6d8'], ['#20466f', '#ffffff'], ['#d9a02b', '#3a2410'], ['#e9e4d6', '#1f4f7c'], ['#6d2f4e', '#fbeed9'], ['#3b2a1e', '#f0c668']] as const;
  SIGNS.forEach((s, i) => {
    const y = i * 128, [bg, fg] = pal[i]!;
    g.fillStyle = bg; g.fillRect(0, y, 1024, 128); g.strokeStyle = fg; g.globalAlpha = 0.6; g.lineWidth = 5; g.strokeRect(12, y + 12, 1000, 104); g.globalAlpha = 1;
    g.fillStyle = fg; g.font = `84px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(s, 512, y + 68);
    for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(196,171,132,${r() * 0.28})`; g.fillRect(r() * 1024, y + r() * 128, 8 + r() * 70, 3 + r() * 22); }
  });
  return tex(c, false);
}
export function label(lines: { text: string; size: number; color?: string }[], w: number, h: number, bg: string, font: string, border?: string) {
  const c = canvas(w, h), g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = h * 0.05; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  const total = lines.reduce((s, l) => s + l.size * 1.25, 0);
  let y = (h - total) / 2;
  for (const l of lines) {
    let size = l.size;
    g.font = `${size}px ${font}`;
    const mw = g.measureText(l.text).width;
    if (mw > w * 0.9) { size *= (w * 0.9) / mw; g.font = `${size}px ${font}`; }
    g.fillStyle = l.color ?? '#fff'; g.fillText(l.text, w / 2, y + l.size * 0.65); y += l.size * 1.25;
  }
  return tex(c, false);
}
export function pothole() {
  const c = canvas(256), g = c.getContext('2d')!, r = rng(12);
  const blob = (q: number, f: string) => { g.fillStyle = f; g.beginPath(); for (let i = 0; i <= 22; i++) { const a = (i / 22) * 6.283, k = q * (0.86 + 0.16 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 7)); g.lineTo(128 + Math.cos(a) * k, 128 + Math.sin(a) * k); } g.closePath(); g.fill(); };
  g.filter = 'blur(5px)'; blob(112, 'rgba(176,152,116,.65)'); g.filter = 'blur(1.5px)'; blob(92, '#5b5044'); blob(80, '#3a322a'); g.filter = 'blur(6px)';
  g.save(); g.translate(9, 11); blob(62, '#6d5d48'); g.restore(); g.filter = 'none';
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, q = 20 + r() * 90; g.fillStyle = pick(r, ['#8d7f6b', '#4a4137', '#b09b7a']); g.beginPath(); g.arc(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 1 + r() * 3.4, 0, 7); g.fill(); }
  return tex(c, false);
}
/** بركة ماء: حافة طين رطب وسطح يعكس لون السماء. */
export function puddle() {
  const c = canvas(256), g = c.getContext('2d')!;
  const blob = (q: number, f: string | CanvasGradient) => { g.fillStyle = f; g.beginPath(); for (let i = 0; i <= 28; i++) { const a = (i / 28) * 6.283, k = q * (0.84 + 0.12 * Math.sin(a * 2 + 0.6) + 0.08 * Math.sin(a * 5 + 2)); g.lineTo(128 + Math.cos(a) * k, 128 + Math.sin(a) * k); } g.closePath(); g.fill(); };
  g.filter = 'blur(6px)'; blob(116, 'rgba(92,76,56,.75)'); g.filter = 'blur(2px)'; blob(98, '#4f4a42');
  const w = g.createLinearGradient(40, 40, 210, 220); w.addColorStop(0, '#8ea3ad'); w.addColorStop(0.55, '#5d7079'); w.addColorStop(1, '#a9b6b8'); blob(90, w);
  g.filter = 'blur(3px)'; g.strokeStyle = 'rgba(235,242,240,.55)'; g.lineWidth = 3; for (const q of [30, 52]) { g.beginPath(); g.ellipse(118, 122, q * 1.2, q * 0.7, 0.4, 0.3, 2.6); g.stroke(); } g.filter = 'none';
  return tex(c, false);
}
export function soft(inner = 1) {
  const c = canvas(64), g = c.getContext('2d')!, q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, `rgba(255,255,255,${inner})`); q.addColorStop(0.45, `rgba(255,255,255,${inner * 0.45})`); q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  return tex(c, false);
}
/** حافة رمل متآكلة تكسر استقامة الإسفلت. */
export function drift() {
  const c = canvas(1024, 128), g = c.getContext('2d')!, r = rng(33);
  const d = g.createImageData(1024, 128), ph = [r() * 6, r() * 6, r() * 6];
  for (let x = 0; x < 1024; x++) {
    const t = (x / 1024) * 6.2832, e = 52 + 20 * Math.sin(t * 2 + ph[0]!) + 13 * Math.sin(t * 5 + ph[1]!) + 8 * Math.sin(t * 13 + ph[2]!);
    for (let y = 0; y < 128; y++) { const i = (y * 1024 + x) * 4, n = r() * 34 - 17, a = Math.min(1, Math.max(0, (e + n - y) / 26)); d.data[i] = 196 + n * 0.5; d.data[i + 1] = 171 + n * 0.5; d.data[i + 2] = 132 + n * 0.4; d.data[i + 3] = a * 235; }
  }
  g.putImageData(d, 0, 0);
  const t = tex(c, true); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
