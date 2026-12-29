"""The Marionette Forest (biome MARIONETTE_FOREST): its tile set, its ground and all that stands in it, made in code out of art the game already has.

    python3 tools/art/marionetteTileset.py

Tiles    the caves' sheets recoloured as the Craters' are: wet dark rock, mud  -> frontend/src/assets/tilesets/marionette_forest/*.png
Ground   moss.png, the Blighted March's ground gone sodden and green; mud.png, its paths churned up, with standing water in the hollows  -> .../material/
Bogs     bog_shallow.png, bog_deep.png: what moves on the water (SeaRenderer, `look: 'bog'`): the rings the rain makes, 12 frames of 256 px
Trees    the plains' oaks, pines and dead trees, dark and hung with moss  -> mapObjects/swamp17/
Hanged   objMarionette_1..9.png, 8 frames side by side: the dead sewn into sacks, two to four to a tree, turning on their ropes; objMarionetteAwake_1..3.png,
         one of them is not dead (16 frames); objMarionetteQuiet_1..3.png, the same trees while he hangs still; objMarionetteCut_1..3.png, once he has come down. 
         The trees are great ones, to the scale of whom they bear, 224 px wide (sources/hanging_trees), and like the sacks (sources/hanging_bags) PixelLab's.
Others   boulders, small stones, reeds  -> objSwampBoulder*.png, objSmallRocks*Swamp.png, objSwampReeds*.png
"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from craterTileset import ASSETS, CAVE, OBJ, light, ramp, load, save
OUT, TREES = f'{ASSETS}/tilesets/marionette_forest', f'{OBJ}/swamp17'
FRAMES = 16

ROCK = [(0, (8, 9, 8)), (14, (18, 21, 19)), (42, (42, 48, 42)), (64, (66, 74, 64)), (85, (92, 101, 86)), (110, (124, 133, 112)), (160, (172, 180, 154)), (255, (222, 228, 206))]
MOSS = [(0, (10, 13, 9)), (30, (32, 38, 26)), (57, (58, 67, 42)), (80, (80, 90, 55)), (130, (118, 128, 82)), (255, (178, 186, 130))]
MUD = [(0, (13, 9, 7)), (30, (38, 28, 22)), (57, (68, 51, 39)), (80, (92, 70, 54)), (130, (134, 108, 86)), (255, (190, 168, 142))]
LEAF = [(0, (8, 11, 9)), (50, (24, 32, 24)), (90, (44, 56, 36)), (130, (70, 82, 48)), (170, (100, 110, 64)), (255, (150, 156, 100))]
BARK = [(0, (8, 7, 6)), (40, (24, 21, 18)), (80, (48, 42, 34)), (120, (76, 68, 54)), (170, (110, 102, 82)), (255, (160, 154, 128))]

def around(shape, cells, seed):
    """smooth noise, seamless across the picture: about `cells` features either way, -1..1"""
    h, w = shape; g = np.random.default_rng(seed).uniform(-1, 1, (cells, cells))
    v, u = np.arange(h) * cells / h, np.arange(w) * cells / w
    i, j = v.astype(int), u.astype(int); a, b = (v - i)[:, None], (u - j)[None]; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    G = lambda p, q: g[np.ix_(p % cells, q % cells)]
    return (G(i, j) * (1 - b) + G(i, j + 1) * b) * (1 - a) + (G(i + 1, j) * (1 - b) + G(i + 1, j + 1) * b) * a

def tiles():
    for f in ['cliff_blob47_ext', 'cliff_blob47_ext_step', 'cliff_blob47_wall']:
        a = load(f'{CAVE}/{f}.png'); save(f'{OUT}/{f}.png', ramp(light(a), ROCK), a[..., 3])
    for f in ['cliff_blob47_floor', 'cliff_stairs', 'primary_floor_blob47', 'secondary_floor_blob47', 'secondary_floor_on_level']:
        a = load(f'{CAVE}/{f}.png'); L = light(a); rock = a[..., 2] > a[..., 0] + 5
        save(f'{OUT}/{f}.png', np.where(rock[..., None], ramp(L, ROCK), ramp(L * 0.8, MUD) if f.startswith('secondary') else ramp(L * 0.9, MOSS)), a[..., 3])
    a = load(f'{ASSETS}/tilesets/capital_blight/litter.png'); save(f'{OUT}/litter.png', ramp(light(a) * 0.95, MOSS), a[..., 3])

def ground():
    B = f'{ASSETS}/tilesets/capital_blight/material'
    a = load(f'{B}/blight.png'); L = light(a); sod = 0.5 + 0.5 * around(L.shape, 14, 3) + 0.25 * around(L.shape, 60, 4)
    save(f'{OUT}/material/moss.png', ramp(L * (0.74 + 0.2 * np.round(np.clip(sod, 0, 1) * 4) / 4), MOSS))
    # the mud: clods, each lit from the upper left, and water where it lies lowest, its near edge catching the sky
    a = load(f'{ASSETS}/tilesets/plains/material/dirt.png'); L = np.tile(light(a), (2, 2)); L = (L - L.mean()) * 0.9 + 56; S = L.shape   # (1024 px, as every ground is)
    clod = around(S, S[0] // 9, 5) + 0.6 * around(S, S[0] // 5, 6); lit = clod - np.roll(clod, (2, 2), (0, 1))
    low = around(S, 38, 7) + 0.5 * around(S, 96, 8) + 0.16 * clod; low = low * 0.5 + np.roll(low, 9, 1) * 0.5   # (wider than they are deep)
    rgb = ramp(np.clip(np.round((L + 15 * lit) / 5) * 5 - 9 * (low > 0.28) - 8 * (low > 0.4), 14, 104), MUD)
    wet = low > 0.52; rim = wet & ~np.roll(wet, 1, 0); near = ~wet & np.roll(wet, 1, 0)
    # (brown water, the grey sky lying on it in thin level streaks)
    rows = np.repeat(around((S[0] // 2, S[1]), 48, 9), 2, 0) + 0.8 * np.random.default_rng(12).uniform(-1, 1, (S[0] // 2, 1)).repeat(2, 0)
    rgb = np.where(wet[..., None], np.where((rows > 0.72)[..., None], (72, 69, 60), np.where((rows > 0.1)[..., None], (54, 47, 39), (45, 38, 31))), rgb)
    rgb = np.where(rim[..., None], (26, 19, 15), rgb); rgb = np.where(near[..., None], (100, 80, 62), rgb)
    save(f'{OUT}/material/mud.png', rgb)

def bogs():
    """rain on still water: rings that widen and are gone, a splash in the middle at first; and a little scum that stays where it is"""
    for name, n, seed in [('shallow', 46, 2), ('deep', 54, 3)]:
        rng = np.random.default_rng(seed); a = np.zeros((256, 256 * 12, 4)); y, x = np.mgrid[0:256, 0:256]
        scum = around((256, 256), 9, seed + 20) + 0.5 * around((256, 256), 40, seed + 21); on = (scum > 0.72) & ((x + y) % 2 == 0)
        for f in range(12): a[:, f * 256:(f + 1) * 256][on] = (126, 134, 78, 105)
        for _ in range(n):
            cx, cy, start, far = rng.integers(0, 256), rng.integers(0, 256), rng.integers(0, 12), rng.uniform(5, 9)
            dx, dy = np.abs(x - cx), np.abs(y - cy); d = np.hypot(np.minimum(dx, 256 - dx), np.minimum(dy, 256 - dy) * 1.9)
            for k in range(6):
                f = (start + k) % 12; r = far * (k + 0.5) / 6
                m = np.abs(d - r) < 0.75 if k else d < 1.2
                a[:, f * 256:(f + 1) * 256][m] = (186, 196, 172, 200 - 30 * k)
        Image.fromarray(a.astype(np.uint8)).save(f'{OUT}/bog_{name}.png', optimize=True)

def mossy(a, seed, least=6, most=24, every=0.34):
    """strands of moss from the underside of what a tree holds over the open"""
    a = a.copy(); H, W = a.shape[:2]; rng = np.random.default_rng(seed)
    for x in range(4, W - 4):
        up = np.nonzero(a[:int(H * 0.72), x, 3] > 0)[0]
        if not len(up) or rng.random() > every: continue
        y0 = up[-1] - rng.integers(0, 7); n = int(rng.integers(least, most))
        if a[min(H - 1, y0 + 9), x, 3] > 0 and rng.random() > 0.25: continue   # (over the trunk: hardly any)
        for k in range(n):
            y = y0 + k; xx = x + int(round(np.sin((x * 7 + k) * 0.35) * 0.6))
            if y >= H - 8: break
            c = np.array((104, 112, 70) if (k + x) % 5 == 0 else (70, 80, 50) if k < n * 0.6 else (54, 63, 42))
            a[y, xx] = (*c, 255)
            if k < n * 0.4 and x % 2: a[y, xx + 1] = (*(c * 0.72), 255)
    return a

def swampTree(src, seed, **k):
    a = load(f'{OBJ}/plains17/{src}.png'); L = light(a); bark = a[..., 0] > a[..., 1] + 6
    if 'Dead' in src: bark[:] = True
    a[..., :3] = np.where(bark[..., None], ramp(L * (0.74 if 'Dead' in src else 1.0), BARK), ramp(L * 0.94, LEAF))
    return mossy(a, seed, **k) if 'Stump' not in src else a

def trees():
    for i, f in enumerate(['objOakTree1', 'objOakTree1_2', 'objOakTree1_3', 'objDeadTree', 'objDeadTree_2', 'objDeadTree_3', 'objPineTree', 'objPineTree_2', 'objPineTree_3', 'objTreeStump']):
        a = swampTree(f, i + 1, **({'every': 0.3, 'least': 5, 'most': 20} if 'Dead' in f else {'every': 0.2, 'most': 13} if 'Pine' in f else {}))
        save(f'{TREES}/{f}.png', a[..., :3], a[..., 3])

# ---- the hanged ----
BAGS, GREAT = (os.path.join(os.path.dirname(__file__), 'sources', d) for d in ('hanging_bags', 'hanging_trees'))

class Bag:
    """one of the hanged, sewn into his sack: `name`.png, 64 px, one drawing, or 16 of one that is not dead; where he hangs (x) and the row his rope comes out of the
    tree at, how much rope there is above the drawing's own, how far he swings (pixels, at his feet) and how far into the round he is"""
    def __init__(self, name, x, top, rope=0, reach=2, lag=0.0):
        im = load(f'{BAGS}/{name}.png'); im[..., 3] = np.where(im[..., 3] > 127, 255, 0); im[..., :3] = np.clip(im[..., :3] * (0.9, 0.9, 0.86), 0, 255)
        self.cells = [im[:, k:k + 64].copy() for k in range(0, im.shape[1], 64)]
        for c in self.cells: fleck = c[..., :3].min(-1) > 186; c[fleck, 3] = 0   # (the animator's specks)
        self.mid = int(np.flatnonzero(self.cells[0][1, :, 3]).mean().round())
        self.x, self.top, self.rope, self.reach, self.lag = x, top, rope, reach, lag
    def draw(self, img, t, still=False):
        c = self.cells[0 if still else int((t + self.lag) % 1 * len(self.cells))]; H, W = img.shape[:2]
        line = np.concatenate([*[self.cells[0][:4]] * (self.rope // 4), c]); n = len(line)
        for r in range(n):
            y = self.top + r; off = self.x - self.mid + int(round(self.reach * np.sin((t + self.lag) * 2 * np.pi) * r / n))
            if not 0 <= y < H: continue
            for q in np.flatnonzero(line[r, :, 3]):
                if 0 <= q + off < W: img[y, q + off] = line[r, q]

def cutRope(img, x, top, long=26):
    """what is left where one has come down: a length of rope, frayed at its end"""
    rope = load(f'{BAGS}/bag_01.png'); m = np.flatnonzero(rope[1, :, 3])
    for r in range(long):
        for q in m: img[top + r, x + q - m[0]] = (*rope[r % 4, q, :3], 255)
    for dx, dy in ((-1, 0), (-2, 1), (len(m), 0), (len(m), 1), (0, 1)): img[top + long - 1 + dy, x + dx] = (92, 74, 54, 255)

class Tree:
    """one of the great trees they hang from: `name`.png, or it seen from the other side; cut off at its lowest root"""
    def __init__(self, name, turned=False):
        a = load(f'{GREAT}/{name}.png'); a = a[:np.flatnonzero(a[..., 3].any(1)).max() + 1]
        self.img = a[:, ::-1].copy() if turned else a
    def bough(self, x):
        """the row of the underside of the lowest bough over x, where a rope is tied"""
        a = self.img[:176]; wood = (a[..., 3] > 0) & (a[..., 0] >= a[..., 1]) & (a[..., :3].max(-1) > 40); wood[:116] = False
        for d in (0, 1, -1, 2, -2, 3, -3, 4, -4):
            y = np.flatnonzero(wood[:, x + d])
            if len(y): return int(y.max()) - 3
        raise ValueError(f'no bough over {x}')

def hanged():
    trees = [   # a tree, and who hangs from it: where, which sack, how much more rope, how far into the round
        (Tree('oak_1'), [(22, 1, 0, 0), (54, 10, 8, .4), (160, 4, 4, .7), (194, 8, 0, .2)]),
        (Tree('oak_2'), [(48, 2, 4, .1), (152, 12, 8, .5), (196, 3, 0, .8)]),
        (Tree('dead'), [(30, 6, 0, .2), (62, 9, 8, .6), (166, 13, 0, .9)]),
        (Tree('oak_1', True), [(30, 5, 4, .3), (66, 11, 0, .8), (170, 7, 8, .1)]),
        (Tree('oak_2', True), [(24, 9, 0, .5), (58, 4, 8, 0), (164, 10, 0, .3), (198, 1, 4, .7)]),
        (Tree('dead', True), [(58, 3, 0, .4), (160, 2, 8, .1), (192, 12, 0, .6)]),
        (Tree('oak_1'), [(38, 13, 0, .6), (176, 6, 8, .2)]),
        (Tree('oak_2'), [(26, 8, 4, .9), (68, 7, 0, .3), (174, 5, 0, .5)]),
        (Tree('dead'), [(48, 11, 4, .1), (152, 1, 8, .7), (184, 4, 0, .4)]),
    ]
    def bag(tree, x, name, rope, lag, reach=3): return Bag(name if isinstance(name, str) else f'bag_{name:02d}', x, tree.bough(x), rope, reach, lag)
    for i, (tree, who) in enumerate(trees, 1):
        who = [bag(tree, *w) for w in who]; sheet(f'objMarionette_{i}', tree.img, lambda img, t: [b.draw(img, t) for b in who], FRAMES // 2)
    # the ones that are not dead: among others who are; the same trees while theirs hangs still, and once he has come down
    awake = [(Tree('oak_2'), (156, 'live_1', 8, 0, 4), [(26, 4, 4, .3), (60, 9, 0, .7)]), (Tree('dead'), (60, 'live_2', 4, 0, 5), [(166, 1, 0, .4)]), (Tree('oak_1', True), (62, 'live_1', 4, 0, 4), [(160, 6, 0, .6), (192, 2, 8, .1)])]
    for i, (tree, he, rest) in enumerate(awake, 1):
        he, rest = bag(tree, *he), [bag(tree, *w) for w in rest]
        sheet(f'objMarionetteAwake_{i}', tree.img, lambda img, t: [b.draw(img, t) for b in (*rest, he)])
        sheet(f'objMarionetteQuiet_{i}', tree.img, lambda img, t: [*[b.draw(img, t) for b in rest], he.draw(img, t, True)], FRAMES // 2)
        sheet(f'objMarionetteCut_{i}', tree.img, lambda img, t: ([b.draw(img, t) for b in rest], cutRope(img, he.x, he.top)), FRAMES // 2)

def sheet(name, tree, dress, frames=FRAMES):
    out = []
    for f in range(frames):
        img = tree.copy(); dress(img, f / frames); out.append(img)
    a = np.concatenate(out, 1); save(f'{OBJ}/{name}.png', a[..., :3], a[..., 3])

def reeds():
    for i in (1, 2, 3):
        rng = np.random.default_rng(60 + i); a = np.zeros((32, 32, 4))
        for _ in range(9 + 2 * i):
            x, tall, lean = rng.uniform(6, 26), rng.uniform(11, 27), rng.uniform(-0.28, 0.28); cat = tall > 20
            c = np.array([(58, 68, 40), (76, 86, 50), (46, 54, 34)][rng.integers(0, 3)])
            for k in range(int(tall)):
                px, py = int(round(x + lean * k * k / tall)), 30 - k + int(rng.integers(0, 1))
                if not 0 <= px < 31: break
                a[py, px] = (*(c * (0.62 + 0.55 * k / tall)), 255)
                if cat and tall - 8 < k < tall - 2: a[py, px] = (92, 62, 40, 255); a[py, px + 1] = (56, 38, 27, 255)
        save(f'{OBJ}/objSwampReeds{i}.png', a[..., :3], a[..., 3])

def objects():
    for i in (1, 2):
        a = load(f'{OBJ}/objBoulder{i}.png'); save(f'{OBJ}/objSwampBoulder{i}.png', ramp(light(a) * 0.7, ROCK), a[..., 3])
    for i in (1, 2, 3):
        a = load(f'{OBJ}/objSmallRocks{i}.png'); save(f'{OBJ}/objSmallRocks{i}Swamp.png', ramp(light(a) * 0.7, ROCK), a[..., 3])

if __name__ == '__main__':
    tiles(); ground(); bogs(); trees(); hanged(); reeds(); objects()
