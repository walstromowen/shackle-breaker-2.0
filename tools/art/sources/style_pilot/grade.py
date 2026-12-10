"""Style pilot, round 3b: the blend of 9 and 12 done in colour, not by the model (the final art is locked to one palette, so the mood lives in it):
  17-18  12 (and 16, which adds ruins) graded toward 9's mood: darker, its shadows pushed toward 9's cold soot blue-grey, a little less saturated
  19     9 recoloured with 12's colours (a colour transfer in Lab: 12's spread of olive and rust on 9's dark scene)
  20     12 graded harder
Each is then put back on a palette of its own (crisp pixels, no in-between colours). Sheet: concepts_sheet_r3b.png. Run: python3 grade.py"""
import os
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); C = f'{D}/concepts'
rgb = lambda p: np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255

def to_lab(a):
    a = np.where(a > 0.04045, ((a + 0.055) / 1.055) ** 2.4, a / 12.92)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = a @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
def from_lab(l):
    fy = (l[..., 0] + 16) / 116; fx = fy + l[..., 1] / 500; fz = fy - l[..., 2] / 200
    f = np.stack([fx, fy, fz], -1)
    xyz = np.where(f ** 3 > 0.008856, f ** 3, (f - 16 / 116) / 7.787) * np.array([0.95047, 1.0, 1.08883])
    Mi = np.array([[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.2040, 1.0570]])
    a = np.clip(xyz @ Mi.T, 0, 1)
    return np.where(a > 0.0031308, 1.055 * a ** (1 / 2.4) - 0.055, 12.92 * a)

SOOT = np.array([0.16, 0.19, 0.23])   # 9's shadows
def grade(a, dark=0.78, shadow=0.45, desat=0.18):
    L = (a @ np.array([0.299, 0.587, 0.114]))[..., None]
    a = a * (1 - desat) + L * desat
    a = a * dark
    w = (1 - np.clip(L / 0.6, 0, 1)) ** 1.5 * shadow
    return np.clip(a * (1 - w) + SOOT * w * (0.6 + L), 0, 1)
def transfer(src, ref):
    s, r = to_lab(src), to_lab(ref)
    out = (s - s.mean((0, 1))) / (s.std((0, 1)) + 1e-6) * r.std((0, 1)) + r.mean((0, 1))
    out[..., 0] = s[..., 0] * 0.85 + out[..., 0] * 0.15   # keep 9's darkness
    return from_lab(out)
def crisp(a, n=48):
    im = Image.fromarray((a * 255).astype(np.uint8))
    return im.quantize(n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')

E, F, F16 = rgb(f'{C}/r2_E11.png'), rgb(f'{C}/r2_F29.png'), rgb(f'{C}/r3_V41.png')
outs = [('17. 12 graded toward 9', crisp(grade(F))), ('18. 16 graded toward 9', crisp(grade(F16))),
        ('19. 9 recoloured with 12\'s colours', crisp(transfer(E, F))), ('20. 12 graded harder', crisp(grade(F, dark=0.68, shadow=0.6, desat=0.25)))]
for i, (label, im) in enumerate(outs): im.save(f'{C}/r3b_{17 + i}.png')
S = 2; W, H = 384 * S, 224 * S
sheet = Image.new('RGB', (W * 2 + 30, (H + 40) * 3 + 10), (24, 24, 28)); d = ImageDraw.Draw(sheet)
refs = [('9 (the mood)', Image.fromarray((E * 255).astype(np.uint8))), ('12 (the palette)', Image.fromarray((F * 255).astype(np.uint8)))]
for n, (label, im) in enumerate(refs + outs):
    x, y = 10 + (n % 2) * (W + 10), 10 + (n // 2) * (H + 40)
    d.text((x, y + 6), label, fill=(235, 235, 235)); sheet.paste(im.resize((W, H), Image.NEAREST), (x, y + 26))
sheet.save(f'{D}/concepts_sheet_r3b.png'); print(sheet.size)
