"""The snowy mountains' ground for MaterialTerrain, in the plains' look (plains_rollout/ground.py: the same soft light and shade, the same
grain): two snows (the second older, packed and a little greyer), soft drifts with their hollows in cool blue shade, faint wind ripples and a
few glints; frozen gravelly earth (the terrain's dirt) with frost caught on it; and the stairs' stone, the plains' fine rock turned to cold
granite. Each tiles (its noise wraps round).

    python3 ground.py      -> frontend/src/assets/tilesets/snowy_mountains/material/snow.png, snow_b.png, frozen.png, rockfine.png
"""
import os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
import importlib.util
_s = importlib.util.spec_from_file_location('plains_ground', f'{D}/../plains_rollout/ground.py'); _g = importlib.util.module_from_spec(_s); _s.loader.exec_module(_g)
wrap_noise, N = _g.wrap_noise, _g.N
ROOT = os.path.abspath(f'{D}/../../../..')
MAT = f'{ROOT}/frontend/src/assets/tilesets/snowy_mountains/material'
PLAINS = f'{ROOT}/frontend/src/assets/tilesets/plains/material'

# (before the terrain's lift, x 1.3 + 8, like every colour the renderer draws: on screen about (212, 218, 228), the old snow's white)
SNOW, SNOW_B, FROZEN = (166, 171, 180), (155, 160, 172), (86, 82, 78)
COLD = np.array([0.95, 0.98, 1.04])                                 # the shade in snow is blue

def snow(base, seed, ripple=0.012, glint=0.004):
    rng = np.random.default_rng(seed)
    n = 0.5 * wrap_noise(256, rng) + 0.3 * wrap_noise(96, rng) + 0.2 * wrap_noise(32, rng)
    d = n - n.mean()
    k = 1 + d * 0.09
    k += (rng.random(k.shape) - 0.5) * 0.02                         # the grain (fine: snow is smooth)
    # wind ripples: long faint bands bent by slow noise, only on the drifts' windward (lighter) side
    y, x = np.mgrid[0:N, 0:N].astype(float)
    bend = (wrap_noise(64, rng) - 0.5) * 22
    band = np.sin(2 * np.pi * (y + bend) / (N / 40))
    k += ripple * np.where(band > 0.8, 0.8, np.where(band < -0.9, -1, 0)) * np.clip(d * 6 + 0.5, 0, 1)
    out = np.array(base, float)[None, None] * k[..., None]
    shade = (np.clip(-d * 3, 0, 1) * 0.6)[..., None]               # the hollows go a little cool blue
    out *= 1 + (COLD - 1) * shade
    r = rng.random((N, N))
    out[r < glint] *= 1.12                                          # glints
    out[(r > 0.5) & (r < 0.5 + glint * 0.8)] *= 0.93                # a few faint pits
    return np.clip(out, 0, 255).astype(np.uint8)

def frozen(base, seed):
    """hard frozen earth: grey-brown grit and small stones, pale frost lying in its low places"""
    rng = np.random.default_rng(seed)
    n = 0.6 * wrap_noise(96, rng) + 0.4 * wrap_noise(20, rng)
    k = 1 + (n - n.mean()) * 0.18 + (rng.random((N, N)) - 0.5) * 0.06
    out = np.array(base, float)[None, None] * k[..., None]
    r = rng.random((N, N))
    out[r < 0.03] *= 0.8                                            # dark grit
    out[r > 0.975] *= 1.18                                          # pale grit
    # small stones: a lit pixel over a dark one
    st = rng.random((N, N)) < 0.004
    for yy, xx in zip(*np.nonzero(st)):
        out[yy, xx] *= 1.25; out[(yy + 1) % N, xx] *= 0.7; out[yy, (xx + 1) % N] *= 1.12
    # frost in the low places: pale blue-white specks, thicker where the noise is low
    fr = wrap_noise(48, rng)
    # (as specks, not soft patches: those read as fog lying on the ground)
    m = rng.random((N, N)) < np.clip((0.42 - fr) * 0.6, 0, 0.12)
    out[m] = out[m] * 0.4 + np.array(SNOW_B, float) * 0.6 * COLD
    return np.clip(out, 0, 255).astype(np.uint8)

def granite(im):
    """the plains' fine rock moved onto cold grey granite: its lightness kept, its colour a blue-grey"""
    a = np.asarray(im.convert('RGB')).astype(float)
    L = a @ [0.3, 0.59, 0.11]
    return Image.fromarray(np.clip(L[..., None] * np.array([0.96, 1.0, 1.08]) * 1.04, 0, 255).astype(np.uint8))

if __name__ == '__main__':
    os.makedirs(MAT, exist_ok=True)
    sys.path.insert(0, f'{os.path.dirname(os.path.abspath(__file__))}/..'); import crisp   # (each ground in flat clusters, not grain)
    crisp.ground(Image.fromarray(snow(SNOW, 1))).save(f'{MAT}/snow.png')
    crisp.ground(Image.fromarray(snow(SNOW_B, 2, ripple=0.02, glint=0.003))).save(f'{MAT}/snow_b.png')
    crisp.ground(Image.fromarray(frozen(FROZEN, 3))).save(f'{MAT}/frozen.png')
    granite(Image.open(f'{PLAINS}/rockfine.png')).save(f'{MAT}/rockfine.png')
    print('ok')
