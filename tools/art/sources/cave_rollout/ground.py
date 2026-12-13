"""The caves' ground and cliffs for MaterialTerrain, in the overworld's look (made from its textures, no new drawings):

  cave_interior         the floor (LAYER_1, the terrain's dirt) packed brown earth with grit and small stones; the ledges worn dark stone,
                        cracked; the walls the mountains' granite cliff (snowy_mountains/material/cliff.png) darkened and warmed to cave rock
  ice_cave_interior     the floor a sheet of clear blue ice, its cracks white and its depths darker; the ledges frosted grey rock with snow
                        lying in its low places; the walls the granite turned to glacier ice
  desert_cave_interior  the floor the desert's blown sand, a little darker; the ledges its packed grit; the walls its sandstone cliff, darker

Colours are before the terrain's lift (x 1.3 + 8). Each tiles (its noise wraps round).

    python3 ground.py   -> frontend/src/assets/tilesets/<cave>/material/*.png
"""
import os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
import importlib.util
_s = importlib.util.spec_from_file_location('snow_ground', f'{D}/../snow_rollout/ground.py'); _g = importlib.util.module_from_spec(_s); _s.loader.exec_module(_g)
wrap_noise, N, frozen, granite = _g.wrap_noise, _g.N, _g.frozen, _g.granite
ROOT = os.path.abspath(f'{D}/../../../..')
TS = f'{ROOT}/frontend/src/assets/tilesets'

def stone(base, seed, crack=0.5, grit=0.05):
    """worn rock: broad soft light and shade, a fine grain, dark hairline cracks wandering along the noise's contours, pale specks"""
    rng = np.random.default_rng(seed)
    n = 0.55 * wrap_noise(128, rng) + 0.3 * wrap_noise(48, rng) + 0.15 * wrap_noise(16, rng)
    k = 1 + (n - n.mean()) * 0.22 + (rng.random((N, N)) - 0.5) * grit
    for _ in range(2):                                               # cracks: where two noises cross (wandering lines, not rings), broken up
        a, b = wrap_noise(64, rng) * 0.75 + wrap_noise(16, rng) * 0.25, wrap_noise(64, rng) * 0.75 + wrap_noise(16, rng) * 0.25
        band = (np.abs(a - b) < 0.0045) & (wrap_noise(32, rng) > 1 - crack)
        k[band] *= 0.62
        sh = np.roll(band, 1, axis=0)
        k[sh & ~band] *= 1.1                                          # the lit lip under each crack
    r = rng.random((N, N))
    k[r < 0.012] *= 1.16
    k[r > 0.99] *= 0.8
    return np.clip(np.array(base, float)[None, None] * k[..., None], 0, 255).astype(np.uint8)

def earth(base, seed):
    """packed cave earth: the snow's frozen grit without its frost, warmer"""
    rng = np.random.default_rng(seed)
    n = 0.6 * wrap_noise(96, rng) + 0.4 * wrap_noise(20, rng)
    k = 1 + (n - n.mean()) * 0.2 + (rng.random((N, N)) - 0.5) * 0.07
    out = np.array(base, float)[None, None] * k[..., None]
    r = rng.random((N, N))
    out[r < 0.03] *= 0.78
    out[r > 0.975] *= 1.2
    st = rng.random((N, N)) < 0.005
    for yy, xx in zip(*np.nonzero(st)):
        out[yy, xx] *= 1.3; out[(yy + 1) % N, xx] *= 0.68; out[yy, (xx + 1) % N] *= 1.14
    return np.clip(out, 0, 255).astype(np.uint8)

def ice(base, seed):
    """clear ice: deep and dark in slow patches, pale where it is thin, long white cracks, bubbles"""
    rng = np.random.default_rng(seed)
    n = 0.6 * wrap_noise(160, rng) + 0.4 * wrap_noise(64, rng)
    d = n - n.mean()
    k = 1 + d * 0.3 + (rng.random((N, N)) - 0.5) * 0.015
    out = np.array(base, float)[None, None] * k[..., None]
    out *= (1 + np.clip(-d * 2, 0, 0.3)[..., None] * (np.array([0.85, 0.95, 1.1]) - 1))   # the deep places bluer
    # cracks: straight runs that turn a little at each step and now and then fork (ice breaks in lines, not loops)
    crack = np.zeros((N, N), bool)
    def run(y, x, ang, n):
        for i in range(n):
            crack[int(y) % N, int(x) % N] = True
            y += np.sin(ang); x += np.cos(ang)
            if rng.random() < 0.08: ang += rng.normal(0, 0.35)
            if rng.random() < 0.012 and n - i > 12: run(y, x, ang + rng.choice([-1, 1]) * rng.uniform(0.6, 1.1), int((n - i) * 0.5))
    for _ in range(22): run(rng.uniform(0, N), rng.uniform(0, N), rng.uniform(0, np.pi), int(rng.uniform(30, 110)))
    out[crack] = out[crack] * 0.4 + np.array([200, 218, 232]) * 0.6 * 0.78
    lit = np.roll(crack, 1, axis=0) & ~crack
    out[lit] *= 0.9                                                   # (a faint dark side under each)
    r = rng.random((N, N))
    out[r < 0.002] = out[r < 0.002] * 0.5 + np.array([200, 218, 232]) * 0.5 * 0.8   # bubbles
    return np.clip(out, 0, 255).astype(np.uint8)

def tint(im, mul, add=(0, 0, 0), knee=None):
    a = np.asarray(im.convert('RGB')).astype(float)
    if knee:                                                          # the brightest (the snow on the granite's ledges) pressed down to rock
        L = a @ [0.3, 0.59, 0.11]
        over = np.clip(L - knee, 0, None)[..., None]
        a = a - over * 0.75 + (over * 0.75) * 0                       # (lightness above the knee mostly taken off)
        g = a @ [0.3, 0.59, 0.11]
        a = np.where(over > 0, a * 0.5 + g[..., None] * 0.5, a)       # and its blue-white made grey
    return Image.fromarray(np.clip(a * np.array(mul) + np.array(add), 0, 255).astype(np.uint8))

def glacier(im):
    """the granite face turned to glacier ice: its light and dark kept, coloured a cold blue and brighter, its cracks deep blue"""
    a = np.asarray(im.convert('RGB')).astype(float)
    L = a @ [0.3, 0.59, 0.11]
    t = np.clip((L - L.min()) / (L.max() - L.min()), 0, 1)[..., None]
    lo, hi = np.array([30, 52, 84]), np.array([150, 186, 212])
    return Image.fromarray(np.clip(lo + (hi - lo) * t ** 0.9, 0, 255).astype(np.uint8))

def save(cave, name, im):
    os.makedirs(f'{TS}/{cave}/material', exist_ok=True)
    im = im if isinstance(im, Image.Image) else Image.fromarray(im)
    if name not in ('rockfine', 'cliff'):                     # a ground in flat clusters, not grain (crisp.py)
        sys.path.insert(0, f'{os.path.dirname(os.path.abspath(__file__))}/..'); import crisp
        im = crisp.ground(im)
    im.save(f'{TS}/{cave}/material/{name}.png')

if __name__ == '__main__':
    snow_cliff = Image.open(f'{TS}/snowy_mountains/material/cliff.png')
    plains_rock = Image.open(f'{TS}/plains/material/rockfine.png')
    # the caves under the plains
    save('cave_interior', 'stone', stone((62, 58, 56), 11))
    save('cave_interior', 'stone_b', stone((55, 53, 54), 12, crack=0.4))
    save('cave_interior', 'earth', earth((70, 58, 47), 13))
    save('cave_interior', 'rockfine', tint(granite(plains_rock), (0.78, 0.76, 0.74)))
    save('cave_interior', 'cliff', tint(snow_cliff, (0.74, 0.7, 0.66), knee=110))
    # the ice caves
    save('ice_cave_interior', 'ice', ice((84, 116, 140), 21))
    save('ice_cave_interior', 'rock', stone((82, 88, 98), 22, crack=0.35))
    save('ice_cave_interior', 'rock_b', frozen((92, 96, 106), 23))
    save('ice_cave_interior', 'rockfine', granite(plains_rock))
    save('ice_cave_interior', 'cliff', glacier(snow_cliff))
    # the sandstone caves
    sand = Image.open(f'{TS}/desert/material/sand.png'); pan = Image.open(f'{TS}/desert/material/pan.png')
    save('desert_cave_interior', 'sand', tint(sand, (0.8, 0.78, 0.76)))
    save('desert_cave_interior', 'grit', tint(pan, (0.78, 0.76, 0.74)))
    save('desert_cave_interior', 'grit_b', tint(sand, (0.7, 0.67, 0.64)))
    save('desert_cave_interior', 'rockfine', tint(Image.open(f'{TS}/desert/material/rockfine.png'), (0.8, 0.78, 0.76)))
    save('desert_cave_interior', 'cliff', tint(Image.open(f'{TS}/desert/material/cliff.png'), (0.78, 0.74, 0.7)))
    print('ok')
