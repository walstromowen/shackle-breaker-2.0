"""The Blighted March's ground (biome CAPITAL_BLIGHT): two seamless 1024 px textures for BlobTerrainRenderer groundTex (stored before its lift, x 1.3 + 8).

    python3 tools/art/blightGround.py

blight.png  the plains' grass, blade for blade, dead: ashen and dark, worn threadbare over black earth
ash.png     the plains' dirt burnt down to dark ash, pale flecks of bone in it
Twice the plains' size, and nothing in them stands out, so no repeat is seen. -> frontend/src/assets/tilesets/capital_blight/material/"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TILES = f'{ROOT}/frontend/src/assets/tilesets'
OUT = f'{TILES}/capital_blight/material'
N = 1024

def noise(cell, rng):
    """smooth value noise 0..1 that wraps at N; cell: px between its points"""
    n = N // cell
    g = rng.random((n, n))
    t = np.arange(N) / cell
    i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f)
    a = g[np.ix_(i % n, i % n)]; b = g[np.ix_(i % n, (i + 1) % n)]
    c = g[np.ix_((i + 1) % n, i % n)]; d = g[np.ix_((i + 1) % n, (i + 1) % n)]
    fx, fy = f[None, :], f[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def fractal(cell, rng, octaves=3):
    out, amp, total = 0, 1.0, 0
    for k in range(octaves):
        out = out + noise(max(2, cell >> k), rng) * amp; total += amp; amp *= 0.5
    return out / total

def detail(name):
    """the light of a plains texture about its own broad shade, tiled up to N"""
    a = np.asarray(Image.open(f'{TILES}/plains/material/{name}').convert('RGB')).astype(float) @ [0.3, 0.59, 0.11]
    k = 24
    p = np.pad(a, k, mode='wrap')
    s = np.cumsum(np.cumsum(np.pad(p, ((1, 0), (1, 0))), 0), 1)
    w = 2 * k + 1
    broad = (s[w:, w:] - s[:-w, w:] - s[w:, :-w] + s[:-w, :-w]) / (w * w)
    d = a / broad
    return np.tile(d, (2, 2))

unlift = lambda c: (np.array(c, float) - 8) / 1.3
step = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
mix = lambda a, b, t: a + (b - a) * t[..., None]

def grass(rng):
    d = detail('grass_flat.png')
    broad, tone = fractal(512, rng, 4), fractal(256, rng, 4)
    speck = rng.random((N, N))
    # dead grass, one dull colour with a slow drift of light and warmth over it, as the plains' has
    out = mix(np.broadcast_to(unlift((90, 86, 66)), (N, N, 3)), np.broadcast_to(unlift((98, 86, 66)), (N, N, 3)), step(tone, 0.3, 0.7))
    out = out * (0.8 + 0.36 * step(broad, 0.2, 0.8))[..., None] * np.clip(1 + (d - 1) * 1.7, 0.55, 1.9)[..., None]
    # where it thins out the black earth shows between the blades: small threadbare spots, never a clean edge
    thin = step(0.65 * fractal(64, rng, 3) + 0.35 * fractal(256, rng, 2) + (d - 1) * 0.5 + (speck - 0.5) * 0.12, 0.53, 0.68)
    earth = np.broadcast_to(unlift((62, 54, 48)), (N, N, 3)) * (0.9 + 0.2 * fractal(16, rng, 3) + 0.12 * (speck - 0.5))[..., None]
    out = mix(out, earth, thin * 0.75)
    out[(speck > 0.997) & (thin < 0.4)] = unlift((142, 134, 104))      # a bleached blade here and there
    return out

def ash(rng):
    d = detail('dirt.png')
    speck = rng.random((N, N))
    broad = fractal(512, rng, 4)
    out = np.broadcast_to(unlift((78, 67, 61)), (N, N, 3)) * (0.88 + 0.24 * step(broad, 0.2, 0.8))[..., None] * np.clip(1 + (d - 1) * 1.3, 0.6, 1.4)[..., None]
    out[speck < 0.006] *= 0.78
    out[speck > 0.9988] = unlift((126, 118, 108))                       # bone
    return out

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, make, seed in (('blight', grass, 41), ('ash', ash, 43)):
        a = np.clip(make(np.random.default_rng(seed)), 0, 255).round().astype(np.uint8)
        Image.fromarray(a // 3 * 3).save(f'{OUT}/{name}.png', optimize=True)
        print(name, a.mean((0, 1)).round())
