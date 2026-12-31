import * as THREE from 'three';
import { pick, rng, type Rng } from '../core/math';
import { photo } from './photos';

const canvas = (w: number, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; };
function tex(c: HTMLCanvasElement, repeat: boolean, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** يفرش صورة الخامة على اللوحة إن كانت محمّلة. */
function laid(g: CanvasRenderingContext2D, name: string, times = 1, w = g.canvas.width, h = g.canvas.height) { const i = photo(name); if (!i) return false; const a = w / times; for (let y = 0; y < h; y += a) for (let x = 0; x < w; x += a) g.drawImage(i, x, y, a, a); return true; }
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
function cracks(g: CanvasRenderingContext2D, r: Rng, n: number, color: string, len: number, width = 1.2, turn = 1.1) {
  g.strokeStyle = color; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = r() * g.canvas.width, y = r() * g.canvas.height, a = r() * 6.28;
    g.lineWidth = width * (0.5 + r()); g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < len; k++) { a += (r() - 0.5) * turn; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
    g.stroke();
  }
}

export function asphalt(S: number) {
  const c = canvas(S), g = c.getContext('2d')!, r = rng(5), k = S / 1024;
  g.fillStyle = '#74706a'; g.fillRect(0, 0, S, S); const real = laid(g, 'asphalt', 2);
  blotches(g, r, 60, ['#5c5955', '#8b8377', '#9c9080', '#625f5b'], 40 * k, 200 * k, real ? 0.3 : 0.5);
  blotches(g, r, 34, ['#b8a27e', '#c0aa85'], 40 * k, 130 * k, real ? 0.22 : 0.5); if (real) { g.globalAlpha = 0.2; g.fillStyle = '#4d4b4a'; g.fillRect(0, 0, S, S); g.globalAlpha = 1; } // رمل مبعثر
  if (!real) for (let i = 0; i < 5200; i++) { g.fillStyle = pick(r, ['#8f8a81', '#55524e', '#a79c8a', '#4a4845']); g.globalAlpha = 0.55; const s = (0.8 + r() * 2.2) * k; g.fillRect(r() * S, r() * S, s, s); }
  g.globalAlpha = 0.5; cracks(g, r, 15, '#2f2c2a', 22, 1.5 * k, 0.45);
  // رقع إسفلت أحدث، وحُفر سطحية انكشف فيها الحصى
  g.globalAlpha = 0.4;
  for (let i = 0; i < 5; i++) { g.fillStyle = '#4d4b49'; g.fillRect(r() * S * 0.8, r() * S * 0.8, (60 + r() * 130) * k, (40 + r() * 90) * k); }
  g.globalAlpha = 1; const deb = photo('debris');
  if (deb) for (let i = 0; i < 4; i++) { const x = (0.12 + r() * 0.76) * S, y = (0.12 + r() * 0.76) * S, q = (24 + r() * 60) * k; const p = canvas(Math.ceil(q * 2.6)), h = p.getContext('2d')!, m = p.width / 2, ph = r() * 6; h.filter = `blur(${1.5 * k}px)`; h.beginPath(); for (let j = 0; j < 40; j++) { const a = (j / 40) * 6.283, z = q * (0.75 + 0.2 * Math.sin(a * 3 + ph) + 0.12 * Math.sin(a * 7 + ph * 2) + r() * 0.08); h.lineTo(m + Math.cos(a) * z, m + Math.sin(a) * z * 0.7); } h.fill(); h.filter = 'none'; h.globalCompositeOperation = 'source-in'; h.drawImage(deb, r() * 500, r() * 500, 420, 420, 0, 0, p.width, p.width); g.globalAlpha = 0.85; g.drawImage(p, x - m, y - m); g.globalAlpha = 1; }
  if (!real) grain(g, r, 22);
  return tex(c, true);
}
export function sand(S: number) {
  const c = canvas(S), g = c.getContext('2d')!, r = rng(9), k = S / 1024;
  g.fillStyle = '#c4ab84'; g.fillRect(0, 0, S, S); const real = laid(g, 'sand', 2);
  blotches(g, r, 70, ['#ae9470', '#d6c09a', '#b9a07a', '#a18a69'], 30 * k, 180 * k, real ? 0.34 : 0.5);
  for (let i = 0; i < (real ? 500 : 2600); i++) { g.fillStyle = pick(r, ['#8f7b5e', '#dcc9a6', '#a99a84', '#776a57']); g.globalAlpha = 0.6; const s = (1 + r() * 3) * k; g.beginPath(); g.ellipse(r() * S, r() * S, s, s * 0.7, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1; if (!real) grain(g, r, 20);
  return tex(c, true);
}
/** بلاط رصيف 40 سم: صفوف رمادية يقطعها صفّ محمرّ، وبلاطات ناقصة بان تحتها الرمل. */
export function paving(S: number) {
  const c = canvas(S), g = c.getContext('2d')!, r = rng(3), n = 12, q = S / n; laid(g, 'concrete', 2);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = 148 + r() * 34, red = (x + y) % 6 === 0 || (x - y + n) % 6 === 0; g.fillStyle = red ? `rgb(${v + 2},${v - 24},${v - 42})` : `rgb(${v + 6},${v - 2},${v - 20})`; g.globalAlpha = 0.72; g.fillRect(x * q, y * q, q, q); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,248,232,.16)'; g.fillRect(x * q, y * q, q, q * 0.05); g.fillRect(x * q, y * q, q * 0.05, q);
    const gone = r(); if (gone < 0.035) { g.fillStyle = '#a58b66'; g.fillRect(x * q, y * q, q, q); const d = photo('debris'); if (d) { g.globalAlpha = 0.5; g.drawImage(d, r() * 700, r() * 700, 200, 200, x * q, y * q, q, q); g.globalAlpha = 1; } } else if (gone < 0.1) { g.strokeStyle = 'rgba(60,50,38,.8)'; g.lineWidth = S / 700; g.beginPath(); g.moveTo(x * q, (y + r()) * q); g.lineTo((x + 0.4 + r() * 0.2) * q, (y + r()) * q); g.lineTo((x + 1) * q, (y + r()) * q); g.stroke(); }
    g.strokeStyle = 'rgba(92,76,54,.8)'; g.lineWidth = S / 380; g.strokeRect(x * q, y * q, q, q);
  }
  blotches(g, r, 34, ['#c4ab84', '#b29a75', '#8c8374'], S / 16, S / 5, 0.5); grain(g, r, 14);
  return tex(c, true);
}
/** أثر الاستعمال فوق الإسفلت: مجرى العجلات، وخط زيت، ووصلات، وأوساخ عند الحافة. العرض هو الشارع كله. */
export function traffic() {
  const c = canvas(512, 1024), g = c.getContext('2d')!, r = rng(83), W = 512, L = 1024;
  const lane = (x: number, w: number, a: number, col: string) => { const q = g.createLinearGradient((x - w) * W, 0, (x + w) * W, 0); q.addColorStop(0, `rgba(${col},0)`); q.addColorStop(0.5, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect((x - w) * W, 0, w * 2 * W, L); };
  for (const m of [0.25, 0.75]) { lane(m - 0.105, 0.062, 0.2, '44,41,39'); lane(m + 0.105, 0.062, 0.2, '44,41,39'); lane(m, 0.035, 0.12, '30,26,23'); }
  for (let i = 0; i < 46; i++) { const x = (r() < 0.5 ? 0.25 : 0.75) + (r() - 0.5) * 0.05, y = r() * L, q = 3 + r() * 13, k = g.createRadialGradient(x * W, y, 0, x * W, y, q); k.addColorStop(0, 'rgba(18,15,13,.6)'); k.addColorStop(1, 'rgba(18,15,13,0)'); g.fillStyle = k; g.fillRect(x * W - q, y - q, q * 2, q * 2); }
  // شقوق مزفّتة بالعرض والطول
  g.lineCap = 'round'; g.lineJoin = 'round'; for (let i = 0; i < 7; i++) { const y = (i + 0.2 + r() * 0.6) * (L / 7), x0 = r() < 0.5 ? 0 : 0.5 * W, x1 = x0 + W * (r() < 0.4 && !x0 ? 1 : 0.5); g.strokeStyle = 'rgba(26,24,23,.62)'; g.lineWidth = 2.4 + r() * 2.6; g.beginPath(); let yy = y; g.moveTo(x0, yy); for (let x = x0; x <= x1; x += 22) { yy += (r() - 0.5) * 9; g.lineTo(x, yy); } g.stroke(); }
  g.strokeStyle = 'rgba(30,28,26,.55)'; g.lineWidth = 3; g.beginPath(); for (let y = 0; y <= L; y += 32) g.lineTo(W * 0.5 + Math.sin((y / L) * 6.283 * 2) * 5 + (y % L ? (r() - 0.5) * 7 : 0), y); g.stroke();
  // شبكة تشقّق مثل جلد التمساح في مجرى العجل
  for (let k = 0; k < 6; k++) { const cx = [0.14, 0.36, 0.64, 0.86][k % 4]! * W, cy = r() * L; g.strokeStyle = 'rgba(28,25,23,.5)'; g.lineWidth = 1.2; for (let i = 0; i < 34; i++) { const x = cx + (r() - 0.5) * 78, y = cy + (r() - 0.5) * 130, s = 6 + r() * 8, a0 = r() * 6; g.beginPath(); for (let j = 0; j < 6; j++) g.lineTo(x + Math.cos(a0 + j * 1.05) * s, y + Math.sin(a0 + j * 1.05) * s * 1.2); g.closePath(); g.stroke(); } }
  for (const s of [0, 1]) { const q = g.createLinearGradient(s * W, 0, (s ? 0.92 : 0.08) * W, 0); q.addColorStop(0, 'rgba(70,56,38,.7)'); q.addColorStop(0.35, 'rgba(96,78,54,.45)'); q.addColorStop(1, 'rgba(96,78,54,0)'); g.fillStyle = q; g.fillRect(s ? W * 0.92 : 0, 0, W * 0.08, L); }
  const t = tex(c, true); t.wrapS = THREE.ClampToEdgeWrapping; return t;
}
/** دهان طرق متقشّر. */
export function chalk() {
  const c = canvas(256), g = c.getContext('2d')!, r = rng(91); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 5200; i++) { g.globalAlpha = 0.2 + r() * 0.7; const s = 0.5 + r() ** 3 * 5; g.beginPath(); g.ellipse(r() * 256, r() * 256, s, s * (0.4 + r() * 0.6), r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; return tex(c, true);
}

/** أطلس الواجهات 4×4: كل خلية طابق واحد بعرض فتحة واحدة. */
export const TILE = { plain: 0, shutter: 1, curtain: 2, twin: 3, door: 4, shopA: 5, shopOpen: 6, shopB: 7, block: 8, blockHole: 9, broken: 10, patched: 11, gate: 12, lattice: 13, roof: 14, cracked: 15 } as const;
export function facades(size: number) {
  const c = canvas(size), g = c.getContext('2d')!, r = rng(21), T = size / 4, u = T / 100;
  const cell = (i: number, draw: () => void) => {
    g.save(); g.translate((i % 4) * T, Math.floor(i / 4) * T); g.beginPath(); g.rect(0, 0, T, T); g.clip(); g.scale(u, u); draw(); g.restore();
  };
  const wall = () => {
    g.fillStyle = '#e4ddd0'; g.fillRect(0, 0, 100, 100); const pl = photo('plaster');
    if (pl) { g.globalAlpha = 0.62; g.drawImage(pl, r() * 500, r() * 500, 520, 520, 0, 0, 100, 100); g.globalAlpha = 1; }
    for (let i = 0; i < (pl ? 7 : 26); i++) { const x = r() * 100, y = r() * 100, q = 8 + r() * 30, gr = g.createRadialGradient(x, y, 0, x, y, q); const cc = pick(r, ['#c9bda8', '#f1ebe0', '#cfc6b6', '#bdb09a']); gr.addColorStop(0, cc + '88'); gr.addColorStop(1, cc + '00'); g.fillStyle = gr; g.fillRect(0, 0, 100, 100); }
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

  cell(0, wall);
  cell(1, () => { wall(); recess(27, 24, 46, 46, '#9fa39c'); slats(27, 24, 46, 46, '#b4b7ae', '#7d8079', 4); g.fillStyle = 'rgba(18,14,10,.3)'; g.fillRect(27, 24, 46, 4); });
  cell(2, () => { wall(); window(27, 22, 46, 48); g.fillStyle = 'rgba(190,120,96,.75)'; g.fillRect(29, 24, 13, 43); g.fillStyle = 'rgba(130,70,58,.45)'; for (let i = 0; i < 4; i++) g.fillRect(30 + i * 3, 24, 1, 43); });
  cell(3, () => { wall(); window(14, 26, 27, 40); window(59, 26, 27, 40); g.strokeStyle = '#4a4f50'; g.lineWidth = 0.9; for (const x of [14, 59]) for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x + i * 4.5, 26); g.lineTo(x + i * 4.5, 66); g.stroke(); } });
  cell(4, () => { wall(); recess(20, 20, 60, 78, '#2a2c2a'); window(22, 22, 27, 76); g.fillStyle = '#7f5f42'; g.fillRect(52, 22, 26, 76); g.strokeStyle = '#5b4129'; g.lineWidth = 1.2; g.strokeRect(55, 26, 20, 30); g.strokeRect(55, 61, 20, 32); });
  cell(5, () => shop('#4f8272', '#35594e'));
  cell(6, () => { // دكان مفتوح: رفوف علب وقناني وأكياس، وإضاءة من السقف
    wall(); const gg = g.createLinearGradient(0, 18, 0, 100); gg.addColorStop(0, '#6b5a44'); gg.addColorStop(0.5, '#8a7557'); gg.addColorStop(1, '#5a4934'); g.fillStyle = gg; g.fillRect(8, 18, 84, 82);
    const tones = ['#a8513c', '#c9a052', '#6d8f6e', '#d9cfb8', '#5f7f96', '#8f7a88', '#b98a5c', '#e6e0d0'];
    for (let s = 0; s < 4; s++) { const y = 37 + s * 13; g.fillStyle = '#3a2d20'; g.fillRect(11, y - 11, 78, 11); let x = 12; while (x < 86) { const c = pick(r, tones), n = 2 + Math.floor(r() * 4), w = 1.5 + r() * 1.9, h = 4.5 + r() * 5, round = r() < 0.45; for (let i = 0; i < n && x < 87; i++, x += w + 0.25) { const v = 0.82 + r() * 0.18; g.globalAlpha = v; g.fillStyle = c; g.fillRect(x, y - h, w, h); if (round) { g.fillStyle = '#ddd6c6'; g.fillRect(x + w * 0.3, y - h - 1.2, w * 0.4, 1.3); } g.globalAlpha = 1; g.fillStyle = 'rgba(255,250,235,.45)'; g.fillRect(x + 0.2, y - h * 0.62, w - 0.4, h * 0.26); g.fillStyle = 'rgba(20,12,6,.3)'; g.fillRect(x + w * 0.76, y - h, w * 0.24, h); } x += 0.7; } g.fillStyle = '#a98d66'; g.fillRect(10, y, 80, 1.7); g.fillStyle = 'rgba(15,10,6,.5)'; g.fillRect(10, y + 1.7, 80, 2); }
    for (let i = 0; i < 6; i++) { const x = 11 + i * 13.4, h = 9 + r() * 5; g.fillStyle = pick(r, ['#d8ccb0', '#c9b48c', '#e4dccb', '#b7c4b4']); g.beginPath(); g.ellipse(x + 6, 98 - h * 0.35, 6.4, h * 0.75, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(80,60,36,.35)'; g.beginPath(); g.ellipse(x + 8.6, 98 - h * 0.3, 3, h * 0.65, 0, 0, 7); g.fill(); }
    const top = g.createRadialGradient(50, 18, 2, 50, 18, 46); top.addColorStop(0, 'rgba(255,236,190,.5)'); top.addColorStop(1, 'rgba(255,236,190,0)'); g.fillStyle = top; g.fillRect(8, 18, 84, 50); });
  cell(7, () => shop('#8b9aa3', '#606d75'));
  cell(8, blocks);
  cell(9, () => { blocks(); recess(28, 25, 44, 50, '#1b1814'); g.fillStyle = '#6b655a'; g.fillRect(28, 72, 44, 3); });
  const brick = (path: () => void) => { g.save(); path(); g.clip(); blocks(); g.fillStyle = 'rgba(96,78,58,.16)'; g.fillRect(0, 0, 100, 100); g.restore(); };
  /** حافة مكسورة غير منتظمة: تعرّجات بأطوال وأطوار عشوائية، فلا تشبه نجمة ولا غيمة. */
  const torn = (cx: number, cy: number, rx: number, ry: number) => { const w = [1, 2, 3, 5, 8, 13].map((n) => [n, r() * 6.283, (r() * 0.34) / n ** 0.7] as const), p: [number, number][] = []; for (let i = 0; i < 70; i++) { const a = (i / 70) * 6.283; let q = 0.8; for (const [n, o, k] of w) q += Math.sin(a * n + o) * k; q += (r() - 0.5) * 0.09; p.push([Math.cos(a) * rx * q, Math.sin(a) * ry * q]); } return (k = 1, dx = 0, dy = 0) => { g.beginPath(); for (const [x, y] of p) g.lineTo(cx + x * k + dx, cy + y * k + dy); g.closePath(); }; };
  const peel = (cx: number, cy: number, rx: number, ry: number) => { const path = torn(cx, cy, rx, ry); g.fillStyle = 'rgba(206,196,178,.9)'; path(1.03, -0.4, -0.5); g.fill(); brick(() => path()); g.save(); path(); g.clip(); g.strokeStyle = 'rgba(40,30,20,.5)'; g.lineWidth = 2.4; path(1.01, 0.9, 1.2); g.stroke(); g.restore(); return path; };
  cell(10, () => { wall(); const hole = peel(50, 48, 40, 34); hole(0.62, 1, 2); g.fillStyle = '#1d1915'; g.fill(); g.save(); hole(0.62, 1, 2); g.clip(); g.fillStyle = '#5d5447'; hole(0.62, 5, 8); g.fill(); g.fillStyle = '#17130f'; hole(0.5, 3, 1); g.fill(); g.restore(); g.strokeStyle = '#6b4a34'; g.lineWidth = 1.1; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(24 + i * 10, 22 + r() * 8); g.quadraticCurveTo(28 + i * 9, 38, 22 + i * 11 + r() * 8, 42 + r() * 14); g.stroke(); } });
  cell(11, () => { wall(); recess(24, 22, 52, 50, '#6f8f9c'); g.fillStyle = '#8fb3bf'; g.fillRect(22, 21, 56, 52); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(22, 24 + i * 9 + r() * 4); g.lineTo(78, 21 + i * 9 + r() * 7); g.stroke(); } g.fillStyle = '#7a5c3e'; g.fillRect(20, 20, 60, 2.4); g.fillRect(20, 71, 60, 2.4); });
  cell(12, () => { // باب بيت حديد بضلفتين وشراعة
    wall(); recess(29, 24, 42, 76, '#5d6f6a'); g.fillStyle = '#33424a'; g.fillRect(31, 26, 38, 13); g.strokeStyle = '#c9c4b6'; g.lineWidth = 1; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(34 + i * 6.4, 26); g.lineTo(34 + i * 6.4, 39); g.stroke(); }
    for (const x of [30, 50.6]) { const q = g.createLinearGradient(x, 0, x + 19, 0); q.addColorStop(0, '#6f8580'); q.addColorStop(0.5, '#5c716c'); q.addColorStop(1, '#4a5c58'); g.fillStyle = q; g.fillRect(x, 41, 19.4, 59); for (const [y, h] of [[45, 20], [69, 25]] as const) { g.strokeStyle = 'rgba(20,28,26,.6)'; g.lineWidth = 1; g.strokeRect(x + 3.5, y, 12.4, h); g.strokeStyle = 'rgba(220,232,226,.3)'; g.strokeRect(x + 4.4, y + 1, 12.4, h); } }
    g.fillStyle = '#c8b98f'; g.fillRect(47.6, 67, 1.6, 5); g.fillStyle = 'rgba(120,70,36,.3)'; for (let i = 0; i < 9; i++) g.fillRect(30 + r() * 36, 84 + r() * 12, 2 + r() * 7, 3 + r() * 6); });
  cell(13, () => { wall(); g.fillStyle = '#4b4439'; g.fillRect(32, 12, 36, 82); for (let y = 0; y < 9; y++) for (let x = 0; x < 4; x++) { g.fillStyle = '#d5ccbb'; g.fillRect(32 + x * 9 + ((y % 2) * 1), 12 + y * 9.2, 6, 6.4); } });
  cell(14, () => { g.fillStyle = '#b5aa98'; g.fillRect(0, 0, 100, 100); const co = photo('concrete'); if (co) g.drawImage(co, 0, 0, 100, 100); for (let i = 0; i < 40; i++) { const x = r() * 100, y = r() * 100, q = 6 + r() * 20, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, pick(r, ['#a0947f99', '#c8bda999', '#8f867699'])); gr.addColorStop(1, '#b5aa9800'); g.fillStyle = gr; g.fillRect(0, 0, 100, 100); } });
  cell(15, () => { wall(); peel(72, 24, 24, 15); peel(20, 80, 19, 17); g.strokeStyle = 'rgba(70,58,44,.65)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(70, 30); g.lineTo(58, 44); g.lineTo(61, 56); g.lineTo(46, 71); g.lineTo(30, 76); g.stroke(); });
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
  const deb = photo('debris'); g.save(); g.translate(7, 9); if (deb) { const p = canvas(256), h = p.getContext('2d')!; h.filter = 'blur(7px)'; h.beginPath(); h.arc(128, 128, 66, 0, 7); h.fill(); h.filter = 'none'; h.globalCompositeOperation = 'source-in'; h.filter = 'brightness(.72)'; h.drawImage(deb, 100, 100, 480, 480, 0, 0, 256, 256); g.filter = 'none'; g.drawImage(p, 0, 0); } else blob(62, '#6d5d48'); g.restore(); g.filter = 'none';
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, q = 20 + r() * 90; g.fillStyle = pick(r, ['#8d7f6b', '#4a4137', '#b09b7a']); g.beginPath(); g.arc(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 1 + r() * 3.4, 0, 7); g.fill(); }
  return tex(c, false);
}
/** بساط ركام ناعم الأطراف تحت المباني المهدومة. */
export function skirt() {
  const c = canvas(512), g = c.getContext('2d')!, r = rng(15), d = photo('debris'); g.filter = 'blur(26px)'; g.beginPath(); for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283, q = 190 * (0.86 + 0.12 * Math.sin(a * 3) + 0.07 * Math.sin(a * 7 + 1)); g.lineTo(256 + Math.cos(a) * q, 256 + Math.sin(a) * q); } g.fillStyle = '#a89a86'; g.fill(); g.filter = 'none';
  for (let i = 0; i < 260; i++) { const a = r() * 6.283, q = 120 + r() * 126; g.fillStyle = '#a89a86'; g.fillRect(256 + Math.cos(a) * q, 256 + Math.sin(a) * q, 2 + r() * 7, 2 + r() * 6); }
  if (d) { g.globalCompositeOperation = 'source-in'; g.drawImage(d, 0, 0, 512, 512); } return tex(c, false);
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
    for (let y = 0; y < 128; y++) { const i = (y * 1024 + x) * 4, n = r() * 34 - 17, o = 127 - y, a = Math.min(1, Math.max(0, (e + 22 + n - o) / 30)) * Math.min(1, Math.max(0, (o - 6 + n * 0.5) / 22)); d.data[i] = 196 + n * 0.5; d.data[i + 1] = 171 + n * 0.5; d.data[i + 2] = 132 + n * 0.4; d.data[i + 3] = a * 235; }
  }
  g.putImageData(d, 0, 0);
  const t = tex(c, true); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

/** طريق ترابي: أخدودان من أثر العجلات، وحصى، وحواف تذوب في الرمل. */
export function track(S: number) {
  const c = canvas(S / 2, S), g = c.getContext('2d')!, r = rng(51), W = S / 2;
  g.fillStyle = '#b1946d'; g.fillRect(0, 0, W, S); laid(g, 'sand', 1); blotches(g, r, 60, ['#9c8260', '#c6ab82', '#a48a66', '#8d7657'], S / 40, S / 9, 0.5);
  for (const x of [0.27, 0.4, 0.6, 0.73]) { const q = g.createLinearGradient((x - 0.055) * W, 0, (x + 0.055) * W, 0); q.addColorStop(0, 'rgba(110,88,62,0)'); q.addColorStop(0.5, 'rgba(110,88,62,.62)'); q.addColorStop(1, 'rgba(110,88,62,0)'); g.fillStyle = q; g.fillRect((x - 0.055) * W, 0, W * 0.11, S); }
  for (let i = 0; i < 900; i++) { g.fillStyle = pick(r, ['#82704f', '#d5c19a', '#9d9079', '#6e5d45']); g.globalAlpha = 0.6; const s = (0.6 + r() * 2.4) * (S / 1024); g.fillRect(r() * W, r() * S, s, s); } g.globalAlpha = 1; grain(g, r, 18);
  const d = g.getImageData(0, 0, W, S), ph = r() * 6; for (let y = 0; y < S; y++) { const t = (y / S) * 6.2832, w = 0.1 + 0.03 * Math.sin(t * 3 + ph) + 0.025 * Math.sin(t * 7); for (let x = 0; x < W; x++) { const u = Math.min(x, W - 1 - x) / W; d.data[(y * W + x) * 4 + 3] = 255 * Math.min(1, Math.max(0, (u - w * 0.35 + (r() - 0.5) * 0.02) / w)); } } g.putImageData(d, 0, 0);
  const t = tex(c, true); t.wrapS = THREE.ClampToEdgeWrapping; return t;
}
/** طين: أرض مبتلّة بلمعة وحواف متكسّرة. */
export function mud() {
  const c = canvas(256), g = c.getContext('2d')!, r = rng(61);
  const blob = (q: number, f: string) => { g.fillStyle = f; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * 6.283, k = q * (0.84 + 0.1 * Math.sin(a * 3 + 2) + 0.06 * Math.sin(a * 8) + 0.04 * Math.sin(a * 13)); g.lineTo(128 + Math.cos(a) * k, 128 + Math.sin(a) * k); } g.closePath(); g.fill(); };
  g.filter = 'blur(6px)'; blob(120, 'rgba(96,72,46,.8)'); g.filter = 'blur(2px)'; blob(100, '#5f462c'); g.filter = 'none';
  for (let i = 0; i < 26; i++) { const x = 60 + r() * 136, y = 60 + r() * 136; g.fillStyle = pick(r, ['rgba(60,42,24,.55)', 'rgba(140,108,72,.45)', 'rgba(168,150,124,.35)']); g.beginPath(); g.ellipse(x, y, 5 + r() * 22, 2 + r() * 7, 0.3 + r() * 0.3, 0, 7); g.fill(); }
  g.globalAlpha = 0.6; g.strokeStyle = '#3c2a18'; g.lineWidth = 9; for (const x of [96, 158]) { g.beginPath(); g.moveTo(x, 34); g.bezierCurveTo(x + 9, 90, x - 9, 160, x + 4, 222); g.stroke(); } g.globalAlpha = 1;
  return tex(c, false);
}
/** صفوف خضار مزروعة. */
export function crops() {
  const c = canvas(256), g = c.getContext('2d')!, r = rng(71); g.fillStyle = '#8a6a48'; g.fillRect(0, 0, 256, 256); blotches(g, r, 30, ['#79593a', '#9c7b56'], 20, 60, 0.6);
  for (let i = 0; i < 6; i++) { const x = (i + 0.5) * (256 / 6); g.fillStyle = 'rgba(60,42,26,.45)'; g.fillRect(x + 13, 0, 8, 256); for (let y = 0; y < 256; y += 7) for (let k = 0; k < 4; k++) { const v = r(); g.fillStyle = `rgb(${62 + v * 60},${98 + v * 62},${40 + v * 30})`; g.beginPath(); g.ellipse(x + (r() - 0.5) * 18, y + r() * 7, 6 + r() * 4, 3 + r() * 2, r() * 3, 0, 7); g.fill(); } }
  return tex(c, true);
}
/** ضوء الشبابيك ليلًا على مقاس أطلس الواجهات: غرف قليلة منارة، ومحلات مفتوحة. */
export function windowsLit(size: number) {
  const c = canvas(size), g = c.getContext('2d')!, T = size / 4; g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
  const lit = (i: number, x: number, y: number, w: number, h: number, a: string, b: string) => { const X = (i % 4) * T + (x * T) / 100, Y = Math.floor(i / 4) * T + (y * T) / 100, q = g.createLinearGradient(0, Y, 0, Y + (h * T) / 100); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(X, Y, (w * T) / 100, (h * T) / 100); };
  lit(TILE.curtain, 29, 24, 42, 44, '#ffcf86', '#c98a45'); lit(TILE.shopOpen, 8, 18, 84, 80, '#ffe2a8', '#8a5a2c'); lit(TILE.patched, 24, 23, 52, 48, '#4a4632', '#2e2a1c');
  return tex(c, false);
}
/** واجهة متكررة 4×4 طوابق مركّبة من بلاطات الأطلس: للمباني البعيدة، فيكفي الجدار مثلثان. */
export function farWall(atlas: THREE.Texture, srgb = true) {
  const src = atlas.image as HTMLCanvasElement, S = src.width / 2, c = canvas(S), g = c.getContext('2d')!, T = src.width / 4, r = rng(77), kinds = [TILE.shutter, TILE.curtain, TILE.twin, TILE.shutter, TILE.plain, TILE.twin, TILE.curtain, TILE.patched, TILE.twin, TILE.cracked];
  for (let i = 0; i < 16; i++) { const k = pick(r, kinds); g.drawImage(src, (k % 4) * T, Math.floor(k / 4) * T, T, T, ((i % 4) * S) / 4, (Math.floor(i / 4) * S) / 4, S / 4, S / 4); }
  const t = tex(c, true); t.colorSpace = srgb ? THREE.SRGBColorSpace : t.colorSpace; return t;
}
/** وجه ساعة بأرقام شرقية. */
export function clockFace() {
  const c = canvas(256), g = c.getContext('2d')!; g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = '#3a4a4c'; g.lineWidth = 10; g.stroke(); g.fillStyle = '#26363a'; g.font = '700 38px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * 6.283; g.fillText(String(i).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]!), 128 + Math.sin(a) * 94, 128 - Math.cos(a) * 94); }
  g.lineCap = 'round'; g.lineWidth = 11; g.beginPath(); g.moveTo(128, 128); g.lineTo(84, 98); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(150, 48); g.stroke(); return tex(c, false);
}
/** بقعة ضوء دافئة تحت المصباح. */
export function glow() {
  const c = canvas(128), g = c.getContext('2d')!, q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(0.35, '#9a9a9a'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return tex(c, false);
}
