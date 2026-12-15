"""The desert's ground for MaterialTerrain, in the plains' look (plains_rollout/ground.py: the same soft light and shade, the same grain):
two sands mixed in slow clumps (the second darker and coarser), faint wind ripples running across them; a dry pan of baked earth (the
terrain's dirt) cracked into plates; and the stairs' stone, the plains' fine rock turned to sandstone. Each tiles (its noise wraps round).

    python3 ground.py      -> frontend/src/assets/tilesets/desert/material/sand.png, sand_b.png, pan.png, rockfine.png
    python3 ground.py pan  -> pan.png only
"""
import os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
import importlib.util
_s = importlib.util.spec_from_file_location('plains_ground', f'{D}/../plains_rollout/ground.py'); _g = importlib.util.module_from_spec(_s); _s.loader.exec_module(_g)
wrap_noise, N = _g.wrap_noise, _g.N                                  # (the plains' wrapping noise)
ROOT = os.path.abspath(f'{D}/../../../..')
MAT = f'{ROOT}/frontend/src/assets/tilesets/desert/material'
PLAINS = f'{ROOT}/frontend/src/assets/tilesets/plains/material'

# (before the terrain's lift, x 1.3 + 8, like every colour the renderer draws)
# the pan a shade darker than the sand, in its colour, so the low ground reads as the same desert
SAND, SAND_B, PAN = (116, 94, 64), (104, 83, 57), (109, 88, 60)

def sand(base, seed, ripple=0.04, grit=0.012):
    rng = np.random.default_rng(seed)
    n = 0.7 * wrap_noise(128, rng) + 0.3 * wrap_noise(32, rng)
    k = 1 + (n - n.mean()) * 0.14
    k += (rng.random(k.shape) - 0.5) * 0.035                        # the grain
    # wind ripples: long faint bands across, bent by slow noise (a whole number of waves across the tile, so it wraps)
    y, x = np.mgrid[0:N, 0:N].astype(float)
    bend = (wrap_noise(64, rng) - 0.5) * 18
    ph = 2 * np.pi * (y + bend) / (N / 48)
    band = np.sin(ph)
    k += ripple * np.where(band > 0.75, 1, np.where(band < -0.85, -1.2, 0)) * (0.4 + wrap_noise(96, rng))
    out = np.array(base, float)[None, None] * k[..., None]
    r = rng.random((N, N))
    out[r < grit] *= 0.8                                            # darker grains
    out[r > 1 - grit * 0.6] *= 1.14                                 # bright grains
    return np.clip(out, 0, 255).astype(np.uint8)

def pan(base, seed, plates=120, crack_dark=0.82, gaps=0.42, plate_var=0.04):
    """baked earth cracked into plates: a Voronoi of plate centres (wrapped), a faint crack where two plates meet, each plate's edge curled up
    a little and lit on its upper left. Few, broad plates and soft cracks, many of them gone, so the ground stays quiet under what stands on it."""
    rng = np.random.default_rng(seed)
    n = 0.7 * wrap_noise(96, rng) + 0.3 * wrap_noise(24, rng)
    k = 1 + (n - n.mean()) * 0.12 + (rng.random((N, N)) - 0.5) * 0.03
    m = plates; pts = rng.random((m, 2)) * N
    y, x = np.mgrid[0:N, 0:N].astype(float)
    warp = (wrap_noise(16, rng) - 0.5) * 4
    d1 = np.full((N, N), 1e9); d2 = np.full((N, N), 1e9); who = np.zeros((N, N), int)
    for i, (py, px) in enumerate(pts):
        dy = np.abs(y + warp - py); dy = np.minimum(dy, N - dy)
        dx = np.abs(x - warp - px); dx = np.minimum(dx, N - dx)
        d = np.sqrt(dx * dx + dy * dy)
        closer = d < d1
        d2 = np.where(closer, d1, np.minimum(d2, d)); who = np.where(closer, i, who); d1 = np.where(closer, d, d1)
    edge = d2 - d1
    k *= 1 + (rng.random(m)[who] - 0.5) * plate_var                  # each plate a little lighter or darker
    # the cracks: one pixel where two plates meet (wavering with the warp), fading out here and there so the plates join, not paving stones
    fade = wrap_noise(40, rng)
    crack = ((who != np.roll(who, 1, 1)) | (who != np.roll(who, 1, 0))) & (fade > gaps)
    k = np.where(crack, k * (crack_dark + 0.08 * (fade < gaps + 0.1)), k)
    out = np.array(base, float)[None, None] * k[..., None]
    # the upper-left rim of each plate catches the light: a pixel below or right of a crack
    lit = (np.roll(crack, 1, 0) | np.roll(crack, 1, 1)) & ~crack
    out[lit] *= 1.04
    return np.clip(out, 0, 255).astype(np.uint8)

def sandstone(im):
    """the plains' fine rock moved onto warm sandstone: its lightness kept, its colour the sand's"""
    a = np.asarray(im.convert('RGB')).astype(float)
    L = a @ [0.3, 0.59, 0.11]
    tint = np.array([1.18, 1.0, 0.74])
    return Image.fromarray(np.clip(L[..., None] * tint * 1.08, 0, 255).astype(np.uint8))

if __name__ == '__main__':
    os.makedirs(MAT, exist_ok=True)
    if sys.argv[1:] == ['pan']:
        Image.fromarray(pan(PAN, 3)).save(f'{MAT}/pan.png')
        sys.exit(print('ok') or 0)
    Image.fromarray(sand(SAND, 1)).save(f'{MAT}/sand.png')
    Image.fromarray(sand(SAND_B, 2, ripple=0.035, grit=0.02)).save(f'{MAT}/sand_b.png')
    Image.fromarray(pan(PAN, 3)).save(f'{MAT}/pan.png')
    sandstone(Image.open(f'{PLAINS}/rockfine.png')).save(f'{MAT}/rockfine.png')
    print('ok')
