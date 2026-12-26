"""The Craters (biome CRATERS): their tile set, their ground and what stands on them, all made in code.

    python3 tools/art/craterTileset.py

Tiles    the caves' sheets recoloured, so the walls are a cave's under the open sky: burnt, rust-dark rock, ashen ground; the plains' water turned to a
         sour green, its banks to slag  -> frontend/src/assets/tilesets/craters/*.png
Ground   the caves' stone, paler, and the desert's baked pan, scorched (BlobTerrainRenderer groundTex)  -> .../craters/material/ash.png, scorch.png
Objects  the Sea of Glass's crags as spires of the same rock, the plains' boulders and the cave mouths likewise, and the fallen stones themselves: pitted iron
         with light still in its cracks  -> frontend/src/assets/mapObjects/objCrater*.png, objMeteoriteRock*.png
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ASSETS = f'{ROOT}/frontend/src/assets'
CAVE, PLAINS, OUT, OBJ = f'{ASSETS}/tilesets/cave_interior', f'{ASSETS}/tilesets/plains', f'{ASSETS}/tilesets/craters', f'{ASSETS}/mapObjects'

# lightness (0..255) -> colour
ROCK = [(0, (9, 7, 9)), (14, (20, 15, 17)), (42, (50, 38, 37)), (64, (84, 65, 59)), (85, (117, 93, 82)), (110, (158, 130, 112)), (160, (206, 180, 156)), (255, (240, 222, 200))]
ASH = [(0, (12, 11, 11)), (30, (52, 48, 46)), (57, (98, 92, 86)), (80, (130, 123, 114)), (130, (176, 168, 154)), (255, (226, 220, 206))]
SLAG = [(0, (10, 9, 9)), (90, (44, 38, 33)), (140, (74, 66, 48)), (200, (108, 104, 62)), (255, (150, 150, 90))]
ACID = [(0, (12, 24, 12)), (64, (34, 60, 22)), (101, (54, 88, 28)), (122, (76, 116, 34)), (133, (90, 132, 40)), (177, (158, 190, 74)), (255, (224, 240, 170))]

def light(a): return a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11
def ramp(L, stops):
    xs = [s[0] for s in stops]
    return np.stack([np.interp(L, xs, [s[1][i] for s in stops]) for i in range(3)], -1)
def load(p): return np.asarray(Image.open(p).convert('RGBA')).astype(float)
def save(p, rgb, a=None):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    v = np.clip(rgb, 0, 255).round().astype(np.uint8)
    Image.fromarray(v if a is None else np.dstack([v, a.astype(np.uint8)])).save(p, optimize=True)

def tiles():
    for f in ['cliff_blob47_ext', 'cliff_blob47_ext_step', 'cliff_blob47_wall']:
        a = load(f'{CAVE}/{f}.png'); save(f'{OUT}/{f}.png', ramp(light(a), ROCK), a[..., 3])
    # sheets with ground and rock on them: the caves' rock is bluish, their ground is not
    for f in ['cliff_blob47_floor', 'cliff_stairs', 'primary_floor_blob47', 'secondary_floor_blob47', 'secondary_floor_on_level']:
        a = load(f'{CAVE}/{f}.png'); L = light(a); rock = a[..., 2] > a[..., 0] + 5
        ground = ramp(L, ASH) * (np.array([0.68, 0.6, 0.5]) if f.startswith('secondary') else 1)
        save(f'{OUT}/{f}.png', np.where(rock[..., None], ramp(L, ROCK), ground), a[..., 3])
    for f in ['water_blob47_anim', 'water_interior_anim']:
        a = load(f'{PLAINS}/{f}.png'); L = light(a); wet = a[..., 2] > a[..., 0] + 10
        save(f'{OUT}/{f}.png', np.where(wet[..., None], ramp(L, ACID), ramp(L, SLAG)), a[..., 3])

def ground():
    a = load(f'{CAVE}/material/stone.png'); save(f'{OUT}/material/ash.png', ramp(light(a) * 1.04, ASH))
    a = load(f'{ASSETS}/tilesets/desert/material/pan.png'); L = light(a)
    save(f'{OUT}/material/scorch.png', ramp(L * 0.56, ASH) * np.array([0.74, 0.65, 0.55]))

def stone(w, h, seed, core):
    """a fallen stone, w x h px, standing in the scar it made: pitted iron lit from the upper left, light in the cracks that run over it"""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:h, 0:w].astype(float)
    cx, cy, rx, ry = w / 2, h * 0.52, w * 0.43, h * 0.42
    ang = np.arctan2((y - cy) / ry, (x - cx) / rx)
    out = 1 + sum(rng.uniform(0.02, 0.055) * np.sin(k * ang + rng.uniform(0, 6.28)) for k in (3, 4, 5, 7))
    d = np.hypot((x - cx) / rx, (y - cy) / ry) / out
    nx, ny = (x - cx) / rx, (y - cy) / ry
    # flat facets: each pixel takes the light of the nearest of a few points
    pts = rng.uniform(-1, 1, (int(9 + w / 5), 2)); near = np.argmin((nx[..., None] - pts[:, 0]) ** 2 + (ny[..., None] - pts[:, 1]) ** 2, -1)
    fx, fy = pts[near, 0], pts[near, 1]
    L = 62 - 34 * fx - 40 * fy + rng.uniform(-8, 8, len(pts))[near]
    for _ in range(int(w * h / 150)):   # pits: a dark bowl, its lower right rim lit
        px, py, pr = rng.uniform(-0.8, 0.8) * rx + cx, rng.uniform(-0.8, 0.8) * ry + cy, rng.uniform(1.2, 1 + w / 24)
        q = np.hypot(x - px, y - py); L = np.where(q < pr, L * 0.5, L); L = np.where((q >= pr) & (q < pr + 1) & (x + y > px + py), L * 1.35, L)
    rgb = ramp(np.clip(L, 8, 128), [(0, (12, 11, 16)), (40, (42, 38, 48)), (70, (74, 68, 78)), (100, (112, 104, 112)), (130, (156, 148, 150))])
    # the cracks: walks from the edge in, bright in the middle of each
    hot = np.zeros((h, w))
    for k in range(3 + w // 26):
        a = rng.uniform(0, 6.28); px, py = cx + np.cos(a) * rx * 0.8, cy + np.sin(a) * ry * 0.8; t = a + np.pi + rng.uniform(-0.5, 0.5)
        for _ in range(int(w * 0.62)):
            i, j = int(round(py)), int(round(px))
            if 0 <= i < h and 0 <= j < w: hot[i, j] = 1
            t += rng.uniform(-0.55, 0.55); px += np.cos(t); py += np.sin(t)
    halo = np.zeros((h, w))
    for dy, dx in [(0, 1), (1, 0), (0, -1), (-1, 0)]: halo = np.maximum(halo, np.roll(hot, (dy, dx), (0, 1)))
    rgb = np.where((halo > 0)[..., None], rgb * 0.45 + np.array(core) * 0.5, rgb)
    rgb = np.where((hot > 0)[..., None], np.array(core) * 0.55 + 130, rgb)
    rgb = np.where((d > 1 - 1.6 / min(rx, ry))[..., None], np.array([14, 12, 17]), rgb)
    return rgb, np.where(d <= 1, 255, 0)

def pools():
    """what moves on the pools (SeaRenderer: 12 frames of 256 px side by side): the ocean's waves in the acid's colours, fainter, and bubbles that swell and burst"""
    rng = np.random.default_rng(9)
    for name, faint, n in [('shallow', 0.4, 26), ('deep', 0.55, 34)]:
        a = np.array(Image.open(f'{ASSETS}/tilesets/ocean/{name}_waves.png').convert('RGBA')).astype(float)
        a[..., :3] = (184, 196, 78); a[..., 3] *= faint
        for _ in range(n):
            x, y, start, size = rng.integers(0, 256), rng.integers(0, 256), rng.integers(0, 12), rng.integers(1, 4)
            for k in range(6):
                f = (start + k) % 12; r = min(size, k * 0.8) if k < 5 else size + 1
                for dy in range(-5, 6):
                    for dx in range(-5, 6):
                        d = np.hypot(dx, dy)
                        if d > r + 0.4: continue
                        rim = d > r - 0.7
                        if k == 5 and (not rim or (dx + dy) % 2): continue   # burst: a broken ring
                        c = (206, 222, 120, 210) if rim and dy <= 0 else (120, 156, 52, 220) if rim else (150, 184, 74, 170)
                        a[(y + dy) % 256, f * 256 + (x + dx) % 256] = c
        out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); out.save(f'{OUT}/pool_{name}.png', optimize=True)


def objects():
    for i in (1, 2, 3, 4):
        a = load(f'{OBJ}/objGlassCrag{i}.png'); save(f'{OBJ}/objCraterCrag{i}.png', ramp(light(a) * 0.92, ROCK), a[..., 3])
    for i in (1, 2):
        a = load(f'{OBJ}/objBoulder{i}.png'); save(f'{OBJ}/objCraterBoulder{i}.png', ramp(light(a) * 0.72, ROCK), a[..., 3])
    pools()
    for i in (1, 2, 3):
        a = load(f'{OBJ}/objSmallRocks{i}.png'); save(f'{OBJ}/objSmallRocks{i}Crater.png', ramp(light(a) * 0.72, ROCK), a[..., 3])
    for src, dst in [('objCaveEntrance', 'objCaveEntranceCrater'), ('objCaveEntranceTall', 'objCaveEntranceCraterTall')]:
        a = load(f'{OBJ}/{src}.png'); save(f'{OBJ}/{dst}.png', ramp(light(a) * 0.8, ROCK), a[..., 3])
    GLOW = (150, 90, 235)   # (the Glowing Meteorite's own light: icons/consumables.png)
    for i, (w, h, seed) in enumerate([(64, 60, 4), (32, 30, 9)], 1):
        rgb, a = stone(w, h, seed, GLOW); H = -(-h // 32) * 32
        c, m = np.zeros((H, w, 3)), np.zeros((H, w)); c[H - h:], m[H - h:] = rgb, a
        save(f'{OBJ}/objMeteoriteRock{i}.png', c, m)

if __name__ == '__main__':
    tiles(); ground(); objects()
