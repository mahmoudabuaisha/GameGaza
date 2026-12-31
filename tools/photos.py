"""يجهّز الصور الحقيقية للعبة: خامات وسماء CC0 من ambientCG، وصورة القمر الصناعي Sentinel-2 لقطاع غزة.
التشغيل: python3 -I tools/photos.py <مجلد فيه خامات ambientCG مفكوكة> <صورة القمر gaza.png>
مصدر كل ملف مكتوب في CREDITS.md."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
X, SAT = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets', 'photo')
def load(a, kind, size): return np.asarray(Image.open(f'{X}/{a}/{a}_1K-JPG_{kind}.jpg').convert('RGB').resize((size, size), Image.LANCZOS)).astype(float)
def save(name, a, q=72): Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(f'{OUT}/{name}.webp', quality=q, method=6)
def grade(a, color, contrast=1.0, chroma=0.35):
    """يحافظ على تفاصيل الصورة ويقرّب لونها من تراب غزة."""
    m = a.reshape(-1, 3).mean(0); lum = a.mean(2, keepdims=True) / m.mean()
    base = lum * np.array(color, float); own = a / m * np.array(color, float)
    return ((base * (1 - chroma) + own * chroma) / np.array(color, float) - 1) * contrast * np.array(color, float) + np.array(color, float)
def flat(a, r):
    """يزيل التفاوت الواسع حتى لا يظهر تكرار الخامة."""
    i = Image.fromarray(np.clip(np.tile(a, (3, 3, 1)), 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)); s = a.shape[0]
    b = np.asarray(i).astype(float)[s:2 * s, s:2 * s]; return a / np.maximum(b, 1) * a.reshape(-1, 3).mean(0)
save('asphalt', grade(flat(load('Asphalt027C', 'Color', 1024), 120), (118, 113, 106), 1.25, .3), 66)
save('sand', grade(flat(load('Ground079S', 'Color', 1024), 90), (190, 163, 124), .95, .5), 62)
save('dune', grade(load('Ground080', 'Color', 512), (205, 178, 136), 1.3, .5), 70)
save('debris', grade(flat(load('Ground081', 'Color', 1024), 160), (168, 154, 134), .95, .45), 62)
save('plaster', grade(load('Plaster007', 'Color', 1024), (200, 194, 182), 1.5, .6), 66)
save('concrete', grade(flat(load('Concrete036', 'Color', 512), 150), (170, 166, 158), 1.3, .5), 72)
for n, a in (('asphalt', 'Asphalt027C'), ('sand', 'Ground079S'), ('dune', 'Ground080')): save(n + '-n', load(a, 'NormalGL', 512), 74)
# السماء: النصف الأعلى فقط، والشمس في منتصف العرض
for n, a in (('sky-morning', 'DaySkyHDRI063B'), ('sky-noon', 'DaySkyHDRI055B'), ('sky-dawn', 'MorningSkyHDRI011B'), ('sky-sunset', 'EveningSkyHDRI022B'), ('sky-overcast', 'DaySkyHDRI020A'), ('sky-night', 'NightSkyHDRI003')):
    i = Image.open(f'{X}/{a}/{a}_2K_TONEMAPPED.jpg').convert('RGB'); i = i.crop((0, 0, i.width, i.height // 2)).resize((2048, 512), Image.LANCZOS)
    i.save(f'{OUT}/{n}.webp', quality=88, method=6)
# قمر صناعي: القص على مقاس خريطة القطاع في strip.json
s = Image.open(SAT).convert('RGB'); B = (34.15, 31.18, 34.62, 31.64); M = (34.19997, 31.20695, 34.58148, 31.61001)
px = lambda lo, la: ((lo - B[0]) / (B[2] - B[0]) * s.width, (B[3] - la) / (B[3] - B[1]) * s.height)
m = np.asarray(s.crop((*map(round, px(M[0], M[3])), *map(round, px(M[2], M[1])))).resize((1086, 1341), Image.LANCZOS)).astype(float) / 255
m = m ** 1.12; g = m.mean(2, keepdims=True); m = g + (m - g) * .78  # تهدئة الأصفر المبالغ فيه
save('gaza', m * 255 * np.array([.97, .98, 1.04]), 66)
