"""The plains' two grass floors: a quiet base (a little soft light and shade) covered in fine short blades, two or three pixels tall, a
light tip over a dark root. The long grass is map objects (tufts.py), never painted in, so none is cut off where one floor meets another.
They tile (the noise and the blades wrap round).

    python3 ground.py      -> frontend/src/assets/tilesets/plains/material/grass_flat.png, grass_b_flat.png
"""
import numpy as np
from PIL import Image

ROOT = __file__.rsplit('/tools/', 1)[0]
MAT = f'{ROOT}/frontend/src/assets/tilesets/plains/material'
N = 512


def wrap_noise(cell, rng):
    """value noise that tiles: a random lattice of N / cell points, wrapped, smoothly interpolated"""
    g = N // cell
    lat = rng.random((g, g))
    y, x = np.mgrid[0:N, 0:N] / cell
    i, j = x.astype(int), y.astype(int)
    fx, fy = x - i, y - j
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b = lat[j % g, i % g], lat[j % g, (i + 1) % g]
    c, d = lat[(j + 1) % g, i % g], lat[(j + 1) % g, (i + 1) % g]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def floor(base, seed, density=0.02, tint=(1.0, 1.04, 0.92)):
    rng = np.random.default_rng(seed)
    n = 0.7 * wrap_noise(128, rng) + 0.3 * wrap_noise(32, rng)
    k = 1 + (n - n.mean()) * 0.16                                   # soft light and shade, no hard clumps
    k += (rng.random(k.shape) - 0.5) * 0.03                         # (a pixel's grain, so it has no hard contour lines)
    out = np.array(base, float)[None, None] * k[..., None]
    dense = wrap_noise(48, rng)                                     # the blades thicker in some places than others
    m = rng.random((N, N)) < density * (0.5 + dense)
    tip = np.array(tint)
    src = out.copy()                                                # (each blade shades the base, never another blade twice)
    def put(y, x, f, t=1):
        out[y % N, x % N] = src[y % N, x % N] * f * t
    for y, x in zip(*np.nonzero(m)):                                # a little clump of two or three blades fanning out
        nb = 2 if rng.random() < 0.55 else 3
        lit = rng.random() < 0.6
        for b in range(nb):
            off = (0, 2, -2)[b]                                     # a pixel's gap between blades
            lean = 0 if b == 0 else (1 if off > 0 else -1) * (rng.random() < 0.6)
            h = int(rng.integers(3, 5)) - (b > 0)
            bx, by = x + off, y + (b > 0)
            put(by + 1, bx, 0.8)                                    # the dark root
            for i in range(h):
                xx = bx + (lean if i == h - 1 and i > 0 else 0)
                f = (1.3 if lit else 1.17) if i == h - 1 else 1.1
                put(by - i, xx, f, tip)
    r = rng.random((N, N))
    out[r < 0.006] *= 0.75                                          # a few dark pits
    return np.clip(out, 0, 255).astype(np.uint8)


GRASS, GRASS_B = (70, 69, 41), (58, 53, 35)                        # (the old textures' colours; the second darker and drier)

if __name__ == '__main__':
    Image.fromarray(floor(GRASS, 1)).save(f'{MAT}/grass_flat.png')
    Image.fromarray(floor(GRASS_B, 2, density=0.017, tint=(1.04, 1.0, 0.9))).save(f'{MAT}/grass_b_flat.png')
