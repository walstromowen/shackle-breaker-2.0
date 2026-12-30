"""The prologue's road (screens/encounter/convoyScene.js): a mock map drawn for it, the same in every world. 832 x 1024 px of ground, one pixel to a map pixel:
the Blighted March's own dead grass and ash (tilesets/capital_blight/material, blightGround.py), a wide trodden road running north to south through it,
with wheel ruts, thousands of footprints and puddles. Its top meets its bottom, so the convoy can walk it for ever.

    python3 tools/art/prologueRoad.py     -> frontend/src/assets/backgrounds/prologue_road.png"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = f'{ROOT}/frontend/src/assets/tilesets/capital_blight/material'
W, H, MID = 832, 1024, 416
rng = np.random.default_rng(9)
tex = lambda n: np.clip(np.asarray(Image.open(f'{SRC}/{n}.png').convert('RGB')).astype(float)[:H, :W] * 1.3 + 8, 0, 255)

def noise(cell, seed):
    """smooth noise 0..1, wrapping top to bottom"""
    r = np.random.default_rng(seed); g = r.random((H // cell, W // cell + 2))
    y, x = np.arange(H) / cell, np.arange(W) / cell
    i, j = y.astype(int), x.astype(int); fy, fx = y - i, x - j
    fy, fx = (fy * fy * (3 - 2 * fy))[:, None], (fx * fx * (3 - 2 * fx))[None]
    n = g.shape[0]; a, b, c, d = g[i % n][:, j], g[i % n][:, j + 1], g[(i + 1) % n][:, j], g[(i + 1) % n][:, j + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

grass, ash = tex('blight'), tex('ash')
yy, xx = np.mgrid[0:H, 0:W]
edge = np.abs(xx - MID - 10 * np.sin(yy / H * 2 * np.pi)) - 112 + (noise(64, 1) - 0.5) * 46 + (noise(16, 2) - 0.5) * 22 + (noise(4, 3) - 0.5) * 9
bare = noise(64, 5) * 0.6 + noise(16, 6) * 0.4                      # worn places in the grass beside it
road = (edge < 0) | ((bare > 0.66) & (edge > 26))
depth = np.where(road, 1.0, 0.0)
img = np.where(road[..., None], ash, grass)

# the road is lower than the grass: a dark line under the grass's northern and side edges, a lit one where it ends to the south
up, down = np.roll(road, 1, 0), np.roll(road, -1, 0)
for k in range(1, 4):
    img[road & ~np.roll(road, k, 0)] *= 0.80
img[road & ~down] *= 1.10
img[~road & np.roll(road, -1, 0)] *= 0.72
trod = edge < -8

def dab(y, x, h, w, by, where=trod):
    for v in range(h):
        for u in range(w):
            Y, X = (y + v) % H, x + u
            if 0 <= X < W and where[Y, X]: img[Y, X] *= by

for x0 in (-46, 46):                                                  # the ruts of heavy wagons
    wob = noise(64, 80 + x0)[:, 0] * 10 - 5
    for y in range(H):
        x = int(MID + x0 + wob[y] + 10 * np.sin(y / H * 2 * np.pi))
        if rng.random() > 0.06: dab(y, x, 1, 5, 0.80); dab(y, x + 5, 1, 1, 1.12)
for _ in range(1500):                                                 # and the feet of all who were led along it before
    x = int(rng.normal(MID, 52)); y = int(rng.integers(H)); dab(y, x, 4, 2, 0.84); dab(y + 5, x, 1, 2, 0.86); dab(y + 6, x, 1, 2, 1.08)
wet = noise(32, 31) * 0.7 + noise(8, 32) * 0.3                       # rain standing in the low places
pool = (wet > 0.735) & (edge < -22)
sky = np.array([66, 78, 104.0])
img[pool] = img[pool] * 0.35 + sky * 0.62
rim = pool & ~np.roll(pool, 1, 0); img[rim] *= 0.55
shine = pool & ~np.roll(pool, -1, 0); img[shine] = img[shine] * 0.5 + np.array([150, 165, 195]) * 0.5
Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(f'{ROOT}/frontend/src/assets/backgrounds/prologue_road.png', optimize=True)
