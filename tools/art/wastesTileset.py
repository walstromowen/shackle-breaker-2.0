"""The Namuh Wastes (biome NAMUH_WASTES): their tile set, their ground, the rock of their ravines and what stands there, all made in code.

    python3 tools/art/wastesTileset.py

Tiles    the caves' sheets recoloured as the Craters' are, in the colours of a land that never gets quite light  -> frontend/src/assets/tilesets/namuh_wastes/*.png
Ground   the Blighted March's two grounds, cold and violet-grey: threadbare ground.png, and pan.png, the bare earth of its paths  -> .../namuh_wastes/material/
Ravines  ravine_wall.png (256 x 192, seamless across): the broken rock seen from a brink downwards (SeaRenderer, `look: 'chasm'`,
         darkens it as it goes down)
Objects  the plains' dead trees, near black with a cold light on their edges, their stump, boulders and small stones  -> mapObjects/wastes17/, objWastes*.png
"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from craterTileset import ASSETS, CAVE, OBJ, light, ramp, load, save
OUT = f'{ASSETS}/tilesets/namuh_wastes'

ROCK = [(0, (7, 6, 12)), (14, (16, 13, 24)), (42, (40, 35, 54)), (64, (64, 57, 82)), (85, (90, 82, 110)), (110, (126, 117, 148)), (160, (176, 168, 200)), (255, (226, 220, 242))]
EARTH = [(0, (9, 8, 14)), (30, (40, 36, 50)), (57, (76, 70, 90)), (80, (104, 97, 120)), (130, (150, 143, 168)), (255, (214, 208, 230))]
BARK = [(0, (6, 5, 10)), (40, (17, 14, 24)), (80, (36, 31, 48)), (120, (62, 55, 78)), (170, (100, 92, 122)), (255, (158, 150, 184))]

def tiles():
    for f in ['cliff_blob47_ext', 'cliff_blob47_ext_step', 'cliff_blob47_wall']:
        a = load(f'{CAVE}/{f}.png'); save(f'{OUT}/{f}.png', ramp(light(a), ROCK), a[..., 3])
    for f in ['cliff_blob47_floor', 'cliff_stairs', 'primary_floor_blob47', 'secondary_floor_blob47', 'secondary_floor_on_level']:
        a = load(f'{CAVE}/{f}.png'); L = light(a); rock = a[..., 2] > a[..., 0] + 5
        save(f'{OUT}/{f}.png', np.where(rock[..., None], ramp(L, ROCK), ramp(L, EARTH) * (0.66 if f.startswith('secondary') else 1)), a[..., 3])
    a = load(f'{ASSETS}/tilesets/capital_blight/litter.png'); save(f'{OUT}/litter.png', ramp(light(a) * 0.95, EARTH), a[..., 3])

def ground():
    B = f'{ASSETS}/tilesets/capital_blight/material'
    a = load(f'{B}/blight.png'); save(f'{OUT}/material/ground.png', ramp(light(a) * 0.98, EARTH))
    a = load(f'{B}/ash.png'); save(f'{OUT}/material/pan.png', ramp(light(a) * 0.76, EARTH))

def wall(W=256, H=192, seed=5):
    """broken rock: tall flat faces, each the light of its own lean, some with a second face on it; a dark joint under and beside each, its top edge lit"""
    rng = np.random.default_rng(seed); y, x = np.mgrid[0:H, 0:W].astype(float)
    x = x + 2.2 * np.sin(y * 0.21) + 1.4 * np.sin(y * 0.53 + 1)
    def faces(n, tall):
        px, py = rng.uniform(0, W, n), rng.uniform(-10, H + 10, n); d = []
        for i in range(n):
            dx = np.abs(x - px[i]) % W; dx = np.minimum(dx, W - dx); d.append(dx + np.hypot(dx * 0.5, (y - py[i]) / tall) + np.abs(y - py[i]) * 0.12)
        d = np.stack(d); o = np.argsort(d, 0)[:2]; near = np.take_along_axis(d, o, 0)
        return o[0], near[1] - near[0]
    big, gap = faces(74, 2.3); small, gap2 = faces(330, 1.5)
    L = rng.uniform(40, 74, 74)[big] + rng.uniform(-9, 9, 330)[small] + rng.uniform(-2, 2, (H, W))
    L = np.where(gap2 < 1.0, L * 0.8, L)
    L = np.where(gap < 2.4, L * 0.36, L)
    lit = (np.roll(gap, 1, 0) < 2.4) & (gap >= 2.4) | (np.roll(gap, 1, 1) < 2.4) & (gap >= 2.4)
    L = np.where(lit, L + 24, L)
    save(f'{OUT}/ravine_wall.png', ramp(np.round(np.clip(L, 6, 118) / 7) * 7, ROCK), np.full((H, W), 255))

def objects():
    P = f'{OBJ}/plains17'
    for f in ['objDeadTree', 'objDeadTree_2', 'objDeadTree_3', 'objTreeStump']:
        a = load(f'{P}/{f}.png'); save(f'{OBJ}/wastes17/{f}.png', ramp(light(a), BARK), a[..., 3])
    for i in (1, 2):
        a = load(f'{OBJ}/objBoulder{i}.png'); save(f'{OBJ}/objWastesBoulder{i}.png', ramp(light(a) * 0.72, ROCK), a[..., 3])
    for i in (1, 2, 3):
        a = load(f'{OBJ}/objSmallRocks{i}.png'); save(f'{OBJ}/objSmallRocks{i}Wastes.png', ramp(light(a) * 0.72, ROCK), a[..., 3])

if __name__ == '__main__':
    tiles(); ground(); wall(); objects()
