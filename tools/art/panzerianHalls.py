# tools/art/panzerianHalls.py: python3 tools/art/panzerianHalls.py   (from the repository root)
# The Panzerian halls under the outpost (interiorDefinitions.js PANZERIAN_HALLS, generators/hallsGenerator.js): a city of dark basalt and iron
# over a sea of lava. Its tiles are made from the catacombs' own (as the Sand Castle's were, tools/art/sandCastle.py), its lava from the cave's
# water (the same blob layouts and frames, so the same renderer draws it, animated):
#   tilesets/panzerian_halls/  basalt brick walls and their void tops, dark flagstone floors with ash and cinders over them, and
#                              water_blob47_anim.png / water_interior_anim.png: the lava, its crust where it meets the stone
import os
import numpy as np
from PIL import Image
ROOT = 'frontend/src/assets/'

def load(p): return np.asarray(Image.open(ROOT + p).convert('RGBA')).astype(np.float32)
def save(p, a):
    os.makedirs(os.path.dirname(ROOT + p), exist_ok=True)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').save(ROOT + p, optimize=True)
def lum(a): return a[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)

def ramp(a, knots, mask=None):
    L = lum(a); op = (a[..., 3] > 0) if mask is None else mask
    lo, hi = np.percentile(L[op], 1), np.percentile(L[op], 99)
    t = np.clip((L - lo) / max(1.0, hi - lo), 0, 1)
    out = a.copy()
    for ch in range(3): out[..., ch] = np.interp(t, [k[0] for k in knots], [k[1][ch] for k in knots])
    return out, t

def grain(a, amount=0.06, seed=5):
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    h = ((x * 73856093) ^ (y * 19349663) ^ (seed * 83492791)) & 0xffff
    out = a.copy(); out[..., :3] *= (1 + amount * (h / 65535.0 * 2 - 1))[..., None]
    return out

# basalt, warmed from below by the lava's glow
BASALT = [(0.0, (10, 8, 8)), (0.25, (28, 23, 23)), (0.5, (47, 40, 38)), (0.75, (71, 59, 54)), (0.92, (98, 80, 68)), (1.0, (126, 98, 78))]
FLOOR = [(0.0, (34, 28, 26)), (0.5, (84, 70, 62)), (1.0, (138, 116, 98))]
ASH = [(0.0, (30, 26, 25)), (0.5, (74, 68, 64)), (1.0, (120, 112, 104))]
LAVA = [(0.0, (92, 10, 4)), (0.3, (162, 34, 6)), (0.55, (224, 86, 12)), (0.8, (255, 156, 34)), (1.0, (255, 232, 132))]
CRUST = [(0.0, (14, 8, 7)), (0.5, (44, 26, 20)), (1.0, (96, 44, 22))]

# the catacombs' walls carry a hard black line round their edges: peeled, as for the Sand Castle, so basalt meets the floor clean
def unline(a, passes=2, dark=40, cell=32):
    out = a.copy()
    H, W = out.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    for _ in range(passes):
        clear = out[..., 3] == 0
        near = np.zeros_like(clear)
        near[1:] |= clear[:-1] & (y[1:] % cell != 0)
        near[:-1] |= clear[1:] & (y[:-1] % cell != cell - 1)
        near[:, 1:] |= clear[:, :-1] & (x[:, 1:] % cell != 0)
        near[:, :-1] |= clear[:, 1:] & (x[:, :-1] % cell != cell - 1)
        rim = (y % cell == 0) | (y % cell == cell - 1) | (x % cell == 0) | (x % cell == cell - 1)
        L = lum(out)
        out[~clear & ((near & (L < dark)) | (rim & (L < 28))), 3] = 0
    return out

SRC, DST = 'tilesets/catacombs_interior/', 'tilesets/panzerian_halls/'
for n in sorted(os.listdir(ROOT + SRC)):
    if not n.endswith('.png') or 'shadow' in n: continue
    a = load(SRC + n)
    wall = 'wall' in n or 'ext' in n or 'stairs' in n
    knots = BASALT if wall else ASH if n.startswith('secondary') else FLOOR
    out, _ = ramp(a, knots)
    if wall and 'stairs' not in n: out = unline(out)
    save(DST + n, grain(out, 0.05))

# the void on top of the walls: the Sand Castle's own sheet, cut to the same wall tiles, in the halls' black. What is not void is the clear
# ground outside the rim, found by filling in from the tile's open sides and corners; it never reaches further in than a rim does (SIDE px from
# an open side, a CORNER px square at an open corner), so a gap in a rim (the mortar between its bricks, the rock of an inner corner) does not let
# the fill run on into the top of the wall and leave floor showing through the black there
SIDE, CORNER = 8, 12
def void_from(wall_path, colour):
    N, NE, E, SE, S, SW, W, NW = 1, 2, 4, 8, 16, 32, 64, 128
    def reduce(m):
        if not (m & N and m & E): m &= ~NE
        if not (m & S and m & E): m &= ~SE
        if not (m & S and m & W): m &= ~SW
        if not (m & N and m & W): m &= ~NW
        return m
    masks = sorted({reduce(i) for i in range(256)})
    wall = load(wall_path)
    H, Wd = wall.shape[:2]
    out = np.zeros((H, Wd, 4), np.float32)
    for v in range(Wd // 256):
        for i, m in enumerate(masks):
            x0, y0 = v * 256 + (i % 8) * 32, (i >> 3) * 32
            clear = wall[y0:y0 + 32, x0:x0 + 32, 3] == 0
            near = np.zeros_like(clear)
            if not m & N: near[:SIDE, :] = True
            if not m & S: near[-SIDE:, :] = True
            if not m & W: near[:, :SIDE] = True
            if not m & E: near[:, -SIDE:] = True
            for bit, sy, sx in ((NE, slice(0, CORNER), slice(-CORNER, None)), (SE, slice(-CORNER, None), slice(-CORNER, None)),
                                (SW, slice(-CORNER, None), slice(0, CORNER)), (NW, slice(0, CORNER), slice(0, CORNER))):
                if not m & bit: near[sy, sx] = True
            clear &= near
            seen = np.zeros_like(clear)
            seeds = []
            if not m & N: seeds += [(0, x) for x in range(32)]
            if not m & S: seeds += [(31, x) for x in range(32)]
            if not m & W: seeds += [(y, 0) for y in range(32)]
            if not m & E: seeds += [(y, 31) for y in range(32)]
            for bit, yx in ((NE, (0, 31)), (SE, (31, 31)), (SW, (31, 0)), (NW, (0, 0))):
                if not m & bit: seeds.append(yx)
            stack = [yx for yx in seeds if clear[yx]]
            for yx in stack: seen[yx] = True
            while stack:
                y, x = stack.pop()
                for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= ny < 32 and 0 <= nx < 32 and clear[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True; stack.append((ny, nx))
            out[y0:y0 + 32, x0:x0 + 32][~seen] = (*colour, 255)
    return out
save(DST + 'cliff_blob47_void.png', void_from(DST + 'cliff_blob47_wall.png', (8, 5, 5)))

# The lava. Painted, not recoloured: every 32 px tile is the same molten field along its borders (a pattern that repeats every tile, so any
# tile meets any other without a seam, whatever its frame), and differs only in its middle: plates of black crust floating on it, their edges
# cracked and glowing, and hot spots that brighten and fade over the eight frames. The shore tiles are the cave water's own shapes (its wash
# and its rocky rim), the water in them the same molten field and the rim a black crust.
T = 32
yy, xx = np.mgrid[0:T, 0:T].astype(np.float32)
TAU = 2 * np.pi
def field():
    # a slow, quiet swell across the tile: a few waves of whole periods, so it repeats every 32 px both ways and meets itself without a seam
    rng = np.random.default_rng(77)
    t = np.full((T, T), 0.5, np.float32)
    for k in range(10):
        fx, fy = rng.integers(-3, 4), rng.integers(-3, 4)
        if fx == 0 and fy == 0: continue
        amp = 0.06 / max(1.0, np.hypot(fx, fy) * 0.8)
        t += amp * np.sin(TAU * (fx * xx + fy * yy) / T + rng.uniform(0, TAU))
    return t
BASE = field()
def colour(t, knots):
    out = np.zeros(np.shape(t) + (3,), np.float32)
    for ch in range(3): out[..., ch] = np.interp(t, [k[0] for k in knots], [k[1][ch] for k in knots])
    return out
MOLTEN = [(0.0, (120, 18, 4)), (0.35, (176, 42, 8)), (0.6, (222, 84, 12)), (0.85, (250, 140, 28)), (1.0, (255, 196, 70))]
def molten(t): return colour(np.clip(t, 0, 1) * 0.7 + 0.12, MOLTEN)
def window():
    d = np.minimum(np.minimum(xx, T - 1 - xx), np.minimum(yy, T - 1 - yy))
    return np.clip((d - 2) / 5.0, 0, 1)
WIN = window()

# what floats in the middle of each variant: (plates as (cx, cy, r), hot spots)
VARIANTS = [
    ([], 1),                      # open lava, one bubble
    ([], 0),                      # open lava
    ([], 2),                      # bubbling
    ([(13, 19, 5.0)], 0),         # a plate of crust, off the middle
]
def interior_tile(v, f):
    rng = np.random.default_rng(1000 + v)
    plates, spots = VARIANTS[v]
    rgb = molten(BASE + 0.05 * WIN * np.sin(TAU * (xx - yy) / 16 + TAU * f / 8))
    for k, (cx, cy, r) in enumerate(plates):
        p1, p2 = rng.uniform(0, TAU), rng.uniform(0, TAU)
        ang = np.arctan2(yy - cy, xx - cx)
        rr = r * (1 + 0.16 * np.sin(2 * ang + p1) + 0.1 * np.sin(3 * ang + p2))
        d = np.hypot(xx - cx, yy - cy) - rr
        glow = 0.8 + 0.2 * np.sin(TAU * f / 8 + v)
        inside = d < -1
        rim = (d >= -1) & (d < 0.6)
        shade = 0.3 + 0.25 * np.clip(-d / r, 0, 1) + 0.08 * np.sin(xx * 0.9 + yy * 1.3)
        rgb[inside] = colour(shade, CRUST)[inside]
        rgb[rim] = colour(np.full(int(rim.sum()), 0.88 * glow), MOLTEN)
    for k in range(spots):
        cx, cy, ph = rng.uniform(9, 23), rng.uniform(9, 23), rng.uniform(0, TAU)
        s = 0.5 + 0.5 * np.sin(TAU * f / 8 + ph)
        d = np.hypot(xx - cx, yy - cy)
        ring = (d < 1.0 + 1.6 * s)
        rgb[ring] = np.maximum(rgb[ring], colour(np.full(int(ring.sum()), 0.86 + 0.14 * s), MOLTEN))
    return np.concatenate([rgb, np.full((T, T, 1), 255, np.float32)], -1)

V, F = 4, 8
sheet = np.zeros((T, T * V * F, 4), np.float32)
for f in range(F):
    for v in range(V):
        x0 = (v + f * V) * T
        sheet[:, x0:x0 + T] = interior_tile(v, f)
save(DST + 'water_interior_anim.png', sheet)

def shore(src):
    a = load(src)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    op = a[..., 3] > 0
    water = op & (b > r + 6)
    H, W = a.shape[:2]
    tiled = np.tile(molten(BASE), (H // T, W // T, 1))
    out = a.copy()
    out[water, :3] = tiled[water]
    if (op & ~water).any():
        crust, _ = ramp(a, CRUST, op & ~water)
        out[op & ~water, :3] = crust[op & ~water, :3]
    return out
save(DST + 'water_blob47_anim.png', shore('tilesets/cave_interior/water_blob47_anim.png'))
print('ok')

# The city's floors: big square slabs of basalt (two to a tile each way), not the catacombs' bricks, which read as wall. Painted over the brick
# half of the floor sheet ([brick 0..3][natural 0..3]: HallsGenerator.getFloorStyle 'brick'), keeping its blob shapes (alpha) and its shading.
def flagstones(path):
    a = load(DST + path)
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    lx, ly = x % 32, y % 32
    block = x // 256
    sx, sy = (x // 16), (y // 16)
    h = ((sx * 73856093) ^ (sy * 19349663) ^ (block * 83492791)) & 0xffff
    tone = 0.42 + 0.16 * (h / 65535.0)
    # a little wear inside each slab, and a bevel: lighter top-left edge, darker bottom-right
    hx = ((x * 2654435761) ^ (y * 40503)) & 0xff
    tone = tone + 0.03 * (hx / 255.0 - 0.5)
    ix, iy = lx % 16, ly % 16
    tone = np.where((ix == 1) | (iy == 1), tone + 0.07, tone)
    tone = np.where((ix == 14) | (iy == 14), tone - 0.06, tone)
    mortar = (ix == 0) | (iy == 0) | (ix == 15) | (iy == 15)
    tone = np.where(mortar, 0.12, tone)
    rgb = colour(np.clip(tone, 0, 1), FLOOR)
    half = W // 2
    op = (a[..., 3] > 0) & (x < half)
    shade = lum(a) / max(1.0, np.percentile(lum(a)[a[..., 3] > 0], 90))   # the sheet's own edge shading, kept
    out = a.copy()
    out[op, :3] = rgb[op] * np.clip(0.55 + 0.5 * shade[op], 0.4, 1.1)[:, None]
    save(DST + path, out)
flagstones('primary_floor_blob47.png')
print('flagstones ok')
