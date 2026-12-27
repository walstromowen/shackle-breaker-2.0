"""The Marionette Forest (biome MARIONETTE_FOREST): its tile set, its ground and all that stands in it, made in code out of art the game already has.

    python3 tools/art/marionetteTileset.py

Tiles    the caves' sheets recoloured as the Craters' are: wet dark rock, mud  -> frontend/src/assets/tilesets/marionette_forest/*.png
Ground   moss.png, the Blighted March's ground gone sodden and green; mud.png, its paths churned up, with standing water in the hollows  -> .../material/
Bogs     bog_shallow.png, bog_deep.png: what moves on the water (SeaRenderer, `look: 'bog'`): the rings the rain makes, 12 frames of 256 px
Trees    the plains' oaks, pines and dead trees, dark and hung with moss  -> mapObjects/swamp17/
Men      objMarionette_1..5.png, FRAMES frames side by side: a man hung from a tree by chains at his shoulders, wrists and knees, and something at the other
         end of them. His head and body are the madman's own (sprites/madman), his limbs are drawn here, joint by joint.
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
CHAIN = [(132, 118, 100), (66, 54, 46)]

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

# ---- the men ----
CLOTH = {   # what the madman's own browns turn to
    'rags': None,
    'soldier': [(0, (0, 0, 0)), (30, (24, 26, 34)), (60, (52, 57, 70)), (110, (94, 101, 114)), (200, (148, 154, 164))],
    'farmer': [(0, (0, 0, 0)), (30, (30, 32, 20)), (60, (66, 68, 42)), (110, (112, 112, 72)), (200, (168, 166, 120))],
    'burgher': [(0, (0, 0, 0)), (30, (38, 21, 19)), (60, (76, 44, 38)), (110, (122, 80, 66)), (200, (172, 134, 112))],
    'monk': [(0, (0, 0, 0)), (30, (34, 32, 30)), (60, (72, 68, 62)), (110, (120, 114, 102)), (200, (172, 166, 150))],
}
HAIR = {'soldier': (0.62, 0.6, 0.62), 'farmer': (1.15, 1.0, 0.72), 'burgher': (0.95, 0.72, 0.58), 'monk': (1.3, 1.36, 1.42)}
SKIN = [(196, 170, 150), (150, 124, 108), (92, 72, 64)]

class Man:
    """one of them, and how he is made to move: `part` is the act he is put through"""
    def __init__(self, cloth, part, lag=0.0):
        s = load(f'{ASSETS}/sprites/madman/madman_sprite.png')[0:64, 0:64]
        self.head, self.body = s[12:26, 24:40].copy(), s[23:44, 26:39].copy()
        self.body[..., 3] = np.where(self.body[..., 3] > 200, 255, 0); self.head[..., 3] = np.where(self.head[..., 3] > 200, 255, 0)
        for y, x in [(9, 0), (9, 1), (10, 0), (10, 1), (11, 0), (11, 1), (12, 0), (12, 1), (13, 0), (13, 1), (13, 2), (11, 14), (11, 15), (12, 14), (12, 15), (13, 13), (13, 14), (13, 15)]: self.head[y, x, 3] = 0   # (his shoulders)
        stops = CLOTH[cloth]
        if stops: self.body[..., :3] = ramp(light(self.body), stops); hair = light(self.head) < 92; self.head[hair, :3] = np.clip(light(self.head)[hair][:, None] * np.array(HAIR[cloth]) * (1, 0.96, 0.9), 0, 255)
        self.tone = [tuple(ramp(np.array([float(v)]), stops)[0]) if stops else c for v, c in [(74, (98, 78, 66)), (46, (62, 46, 38))]]
        self.part, self.lag = part, lag
    def pose(self, t):
        """at t (0..1 of the round): how far each hand and knee is pulled up (0 hanging .. 1), how far he is lifted, his swing, how his head lies"""
        t = (t + self.lag) % 1; tau = 2 * np.pi
        jerk = lambda at, hold=0.12, u=t: max(0.0, 1 - max(0.0, abs((u - at + 0.5) % 1 - 0.5) - hold / 2) / 0.07)   # (up at once, held, let go)
        swing = np.sin(tau * t)
        if self.part == 'dance':   # knees and the opposite hands by turns
            a, b = max(jerk(0.0), jerk(0.5)), max(jerk(0.25), jerk(0.75)); return dict(l=0.25 + 0.75 * a, r=0.25 + 0.75 * b, kl=b, kr=a, lift=2 * max(a, b), swing=1.6 * np.sin(2 * tau * t), loll=1 if a > b else -1)
        if self.part == 'wave':    # one hand, up and down and up, at whoever comes by
            a = max(jerk(0.1, 0.06), jerk(0.3, 0.06), jerk(0.5, 0.06)); return dict(l=0.0, r=0.45 + 0.55 * a, kl=0, kr=0.35 * jerk(0.75), lift=a, swing=swing, loll=1)
        if self.part == 'bow':     # let down limp, then snatched upright with both arms out
            a = jerk(0.55, 0.36); return dict(l=a, r=a, kl=0, kr=0, lift=4 * a - 2 * jerk(0.05, 0.3), swing=1.2 * swing, loll=0 if a > 0.5 else 2)
        a = jerk(0.4, 0.1); return dict(l=0.12, r=0.1 + 0.4 * a, kl=0.5 * jerk(0.8, 0.05), kr=0, lift=0, swing=2.4 * swing, loll=1)   # 'hang': nobody has him just now, but for a twitch
    def draw(self, img, nx, ny, top, t):
        """into img, his neck about (nx, ny), the chains from row `top`"""
        p = self.pose(t); H, W = img.shape[:2]; X0 = nx; nx, ny = nx + p['swing'], ny - p['lift']
        man = np.zeros_like(img)
        def dot(x, y, c, on=man):
            x, y = int(round(x)), int(round(y))
            if 0 <= x < W and 0 <= y < H: on[y, x] = (*c, 255)
        def limb(a, b, c, wide=3):
            n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) * 2) + 1; flat = abs(b[0] - a[0]) > abs(b[1] - a[1])
            for i in range(n + 1):
                x, y = a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n
                for k in range(wide): dot(x + (0 if flat else k - wide // 2), y + (k - wide // 2 if flat else 0), c[0] if k < wide - 1 else c[1])
        tree = img[..., 3] > 0
        def chain(x0, y0, x1, y1):
            # (out of the tree itself: of its nearest wood or leaves over him)
            for k in (0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8):
                x = int(round(x0)) + k; up = np.nonzero(tree[:max(0, int(ny) - 16), x])[0] if 0 <= x < W else []
                if len(up): x0, y0 = x, min(y0, up[-1]) if abs(up[-1] - y0) > 30 else up[-1] if up[-1] < y0 else y0; break
            n = int(max(1, y1 - y0))
            for i in range(n + 1): dot(x0 + (x1 - x0) * i / n, y0 + i, CHAIN[0] if i % 3 else CHAIN[1], img)
        cloth, bare = self.tone, SKIN
        sag = -0.5 * p['swing']   # (his legs come after him)
        # legs: from the hip, the knee brought up and out when its chain is pulled
        knees = []
        for side, pull in ((-1, p['kl']), (1, p['kr'])):
            hip = (nx + 3 * side, ny + 17); knee = (hip[0] + side * (0.6 + 3.4 * pull) + sag * 0.5, hip[1] + 8 - 5 * pull); foot = (knee[0] + sag - side * pull, knee[1] + 8)
            limb(hip, knee, cloth, 4); limb(knee, foot, (bare[1], bare[2])); limb((foot[0] - 1, foot[1] + 1), (foot[0] + 1 + sag * 0.3, foot[1] + 3), ((66, 48, 38), (40, 29, 24)))
            knees.append((knee, pull))
        bx, by = int(round(nx)) - 6, int(round(ny)); b = self.body; m = b[..., 3] > 0
        for y, x in zip(*np.nonzero(m)): dot(bx + x + (round(sag * 0.4) if y > 14 else 0), by + y - 1, b[y, x, :3])
        hands = []
        for side, pull in ((-1, p['l']), (1, p['r'])):
            sh = (nx + 6 * side, ny + 3); up = np.radians(62 - 118 * pull); el = (sh[0] + side * 7 * np.cos(up), sh[1] + 7 * np.sin(up))
            fo = np.radians(20 - 112 * min(1, pull * 1.5 + 0.12)); ha = (el[0] + side * 7 * np.cos(fo) * (0.55 + 0.45 * pull), el[1] + 7 * np.sin(fo))
            limb(sh, el, cloth, 4); limb(el, ha, (bare[0], bare[1])); drop = 1 if pull > 0.5 else 2
            limb(ha, (ha[0] + side, ha[1] + drop), (bare[0], bare[2])); cuff = (el[0] * 0.3 + ha[0] * 0.7, el[1] * 0.3 + ha[1] * 0.7)
            for k in (-1, 0, 1): dot(cuff[0] + (k if abs(el[0] - ha[0]) < abs(el[1] - ha[1]) else 0), cuff[1] + (0 if abs(el[0] - ha[0]) < abs(el[1] - ha[1]) else k), (52, 46, 44))
            hands.append(cuff)
        h = self.head; loll = p['loll']   # his head on one side, or fallen forward
        for y, x in zip(*np.nonzero(h[..., 3] > 0)): dot(nx - 8 + x + (loll * (6 - y) / 5 if abs(loll) == 1 else 0), ny - 12 + y + (3 if loll == 2 else 1 if loll else 0), h[y, x, :3])
        # the chains run up behind him; a pulled one is taut and straight, his hands' run outwards
        chain(X0 - 5, top, nx - 6, ny + 2); chain(X0 + 5, top, nx + 6, ny + 2)
        chain(X0 - 13, top, *hands[0]); chain(X0 + 13, top, *hands[1])
        for (k, pull), side in zip(knees, (-1, 1)):
            if self.part in ('dance', 'hang'): chain(X0 + 9 * side, top, k[0], k[1])
        a = man[..., 3] > 0; edge = np.zeros_like(a)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): edge |= np.roll(a, (dy, dx), (0, 1))
        img[edge & ~a] = (10, 8, 8, 255); img[a] = man[a]

def bough(a, frm, to):
    """a limb for him to hang from, thick at the trunk"""
    n = abs(to[0] - frm[0])
    for i in range(n + 1):
        u = i / n; x = frm[0] - i; y = frm[1] + (to[1] - frm[1]) * u ** 0.7 + 1.2 * np.sin(i * 0.45); w = 5 - 3.4 * u
        for k in range(-1, int(w) + 2):
            c = (10, 9, 8) if k < 0 or k > w else (104, 96, 78) if k == 0 else (72, 64, 51) if k < w * 0.6 else (44, 38, 31)
            a[int(round(y)) + k, x] = (*c, 255)

def men():
    # tree, and its men: cloth, act, how far into the round he is, his neck, the row his chains come out of the tree at
    for i, (src, seed, who) in enumerate([
        ('objOakTree1', 31, [('rags', 'dance', 0, (25, 107), 78)]),
        ('objOakTree1_2', 32, [('soldier', 'wave', 0, (103, 106), 76)]),
        ('objOakTree1_3', 33, [('farmer', 'bow', 0.1, (24, 106), 76), ('burgher', 'bow', 0.1, (104, 109), 80)]),
        ('objDeadTree', 34, [('monk', 'hang', 0, (20, 72), 50)]),
        ('objOakTree1', 35, [('burgher', 'hang', 0.3, (24, 109), 80), ('monk', 'dance', 0.5, (104, 105), 74)]),
    ], 1):
        tree = swampTree(src, seed, **({'every': 0.3, 'least': 5, 'most': 20} if 'Dead' in src else {}))
        if 'Dead' in src: bough(tree, (44, 60), (4, 45))
        cast = [(Man(c, p, lag), at, top) for c, p, lag, at, top in who]
        out = []
        for f in range(FRAMES):
            img = tree.copy()
            for man, (x, y), top in cast: man.draw(img, x, y, top, f / FRAMES)
            out.append(img)
        a = np.concatenate(out, 1); save(f'{OBJ}/objMarionette_{i}.png', a[..., :3], a[..., 3])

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
    tiles(); ground(); bogs(); trees(); men(); reeds(); objects()
