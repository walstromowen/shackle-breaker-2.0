"""The women heroes' walk and run (and the Warlord's standing rows), as smooth as the men's.

The men's own frames were redrawn as the women (PixelLab /transfer-outfit-v2: the man's eight frames of a facing, her still picture of the same
facing), so every step is the man's step: two full strides to a loop, and the last frame leads into the first. The drawings are in
sources/heroine_walks, one strip of 8 frames a facing. This puts them into the sheets:
  colours   each one goes to the nearest of her own (her eight still pictures), so she does not change colour as she sets off; the Legionary's armour,
            which had taken the man's brown, goes to her steel first
  pixels    a lone near-white pixel on a boot, or one that touches nothing, goes
  shadow    the same oval under every frame, as the standing rows have it
  python3 tools/art/heroineWalks.py [out folder, instead of the sheets]"""
import os, sys
import numpy as np
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC, SPR = R + '/tools/art/sources/', R + '/frontend/src/assets/sprites/'
C, DIRS = 64, 'SENW'
BLOCKS = {'idle': 0, 'walk': 4, 'run': 8}

def lab(rgb):
    c = np.asarray(rgb, float) / 255; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    x = c @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / np.array([.9505, 1, 1.089])
    f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

def solid(im):
    a = np.array(im.convert('RGBA')); a[a[..., 3] < 255] = 0; return a

def neighbours(m):
    p = np.pad(m, 1).astype(int); return sum(np.roll(p, (dy, dx), (0, 1)) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx)[1:-1, 1:-1]

def clean(a):
    m = a[..., 3] > 0
    a[m & (neighbours(m) == 0)] = 0; m = a[..., 3] > 0
    L = lab(a[..., :3])[..., 0]
    ys, xs = np.where(m & (L > 70)); feet = np.where(m.any(1))[0].max() - 7
    for y, x in zip(ys, xs):
        if y < feet: continue
        near = [(yy, xx) for yy in range(max(0, y - 1), min(C, y + 2)) for xx in range(max(0, x - 1), min(C, x + 2)) if (yy, xx) != (y, x) and m[yy, xx] and L[yy, xx] < 55]
        if near: a[y, x, :3] = max((a[p][:3] for p in near), key=lambda c: lab(c)[0])
    return a

CLOAK = np.array([(69, 19, 25), (100, 42, 40), (113, 38, 39)]); SKIN = (233, 160, 137)     # the Legionary's, off her still pictures

def recolour(a, hero, pal, palLab):
    m = a[..., 3] > 0; px = a[m][:, :3].astype(float); l = lab(px); new = np.zeros(l.shape, np.uint8); done = np.zeros(len(l), bool)
    chroma = np.hypot(l[:, 1], l[:, 2]); hue = np.degrees(np.arctan2(l[:, 2], l[:, 1]))
    if hero == 'legionary':
        # the man's brown on her armour: a dull warm colour, neither the red of the cloak nor skin
        l[(chroma < 16) & (hue > 25) & (l[:, 0] < 72), 1:] *= .25
        # the cloak and plume came a little darker than hers, in a dozen near reds: a shade, the red itself, a light
        red = (chroma > 14) & (l[:, 1] > l[:, 2]) & (l[:, 0] > 12.5) & (l[:, 0] < 33)
        new[red] = CLOAK[np.digitize(l[red, 0], [16, 23.5])]; done |= red
        # her face, almost white in some rows (the white of an eye stays)
        ys = np.where(m)[0]; face = (ys < np.where(m.any(1))[0].min() + 24) & (((l[:, 0] > 82) & ~((l[:, 0] > 98) & (chroma < 2))) | ((l[:, 0] > 66) & (chroma > 8)))
        new[face] = SKIN; done |= face
    d = ((l[:, None] - palLab[None]) ** 2 * np.array([1, 1.4, 1.4])).sum(-1); near = pal[d.argmin(1)]
    a[m, :3] = np.where(done[:, None], new, near)
    return a

def shadowOf(sheet):
    """the oval under her standing frames: each pixel as it is where no foot covers it in some frame, and full under the feet"""
    cells = np.stack([sheet[r * C:r * C + C, c * C:c * C + C] for r in range(4) for c in range(8)]); soft = (cells[..., 3] > 0) & (cells[..., 3] < 255)
    out = np.zeros((C, C, 4), np.uint8); any_ = soft.any(0)
    for y, x in zip(*np.where(any_)): out[y, x] = cells[soft[:, y, x], y, x][0]
    full = cells[soft][cells[soft][:, 3].argmax()]
    for y in np.where(any_.any(1))[0]:
        xs = np.where(any_[y])[0]
        for x in range(xs[0], xs[-1] + 1):
            if not any_[y, x]: out[y, x] = full
    return out

def main(out=None):
    for hero in ('legionary', 'warlord', 'nightblade'):
        path = f'{SPR}{hero}_hero/{hero}_hero_female_sprite.png'
        sheet = np.array(Image.open(path).convert('RGBA'))
        rot = solid(Image.open(f'{SRC}{hero}_hero_female_rotations.png'))
        pal, n = np.unique(rot[rot[..., 3] > 0][:, :3], axis=0, return_counts=True); pal = pal[n >= 3]; palLab = lab(pal)
        shadow = shadowOf(sheet)
        for block, r0 in BLOCKS.items():
            for i, d in enumerate(DIRS):
                f = f'{SRC}heroine_walks/{hero}_{block}_{d}.png'
                if not os.path.exists(f): continue
                strip = Image.open(f)
                for c in range(8):
                    a = recolour(clean(solid(strip.crop((c * C, 0, c * C + C, C)))), hero, pal, palLab)
                    cell = shadow.copy(); m = a[..., 3] > 0; cell[m] = a[m]
                    sheet[(r0 + i) * C:(r0 + i + 1) * C, c * C:(c + 1) * C] = cell
        to = f'{out}/{hero}.png' if out else path
        Image.fromarray(sheet).save(to, optimize=True); print(to)

if __name__ == '__main__': main(*sys.argv[1:2])
