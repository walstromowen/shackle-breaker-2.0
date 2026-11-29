# tools/art/sandCastle.py: python3 tools/art/sandCastle.py   (from the repository root)
# The Sand Castle's halls, made from the catacombs' own art (as the ice and sandstone caves were made from the cave's). The castle itself is
# PixelLab's (objSandCastle.png), its puzzle pieces tools/art/sandCastlePuzzle.py's.
#   objSandCastleExit.png    the stairway up out of its halls (objCatacombsExit.png), turned to packed sand: warm sandstone with a fine grain
#   objSandGate.png, objSandGateOpen.png   its portcullis, shut and raised (the catacombs' gate): the stone of its frame in the halls' sandstone,
#                            the iron of its bars left dark
#   tilesets/sand_castle_interior/  the halls' tiles (tilesets/catacombs_interior): sandstone brick walls, flagstone floors and the sand blown over them,
#                            and cliff_blob47_void.png, the void on the walls' tops, cut to each tile's rim
import os
import numpy as np
from PIL import Image
ROOT = 'frontend/src/assets/'

def load(p): return np.asarray(Image.open(ROOT + p).convert('RGBA')).astype(np.float32)
def save(p, a):
    os.makedirs(os.path.dirname(ROOT + p), exist_ok=True)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').save(ROOT + p, optimize=True)

def lum(a): return a[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)

def ramp(a, knots, lo=None, hi=None):
    L = lum(a); op = a[..., 3] > 0
    lo = np.percentile(L[op], 1) if lo is None else lo
    hi = np.percentile(L[op], 99) if hi is None else hi
    t = np.clip((L - lo) / max(1.0, hi - lo), 0, 1)
    out = a.copy()
    for ch in range(3): out[..., ch] = np.interp(t, [k[0] for k in knots], [k[1][ch] for k in knots])
    return out, t

def grain(a, amount=0.06, seed=3):
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    h = ((x * 73856093) ^ (y * 19349663) ^ (seed * 83492791)) & 0xffff
    k = 1 + amount * (h / 65535.0 * 2 - 1)
    out = a.copy(); out[..., :3] *= k[..., None]
    return out

SAND = [(0.0, (46, 26, 12)), (0.2, (98, 62, 32)), (0.45, (158, 112, 64)), (0.7, (206, 162, 104)), (0.88, (232, 198, 142)), (1.0, (246, 226, 182))]
FLOOR = [(0.0, (70, 46, 26)), (0.5, (150, 112, 70)), (1.0, (204, 164, 110))]

def sandify(a, knots=SAND, hollow=True):
    out, t = ramp(a, knots)
    if hollow:
        # glass (blue, cold) becomes a dark hollow in the sand
        r, g, b = a[..., 0], a[..., 1], a[..., 2]
        glass = (b > r + 18) & (b > g + 6) & (a[..., 3] > 0)
        out[glass, :3] = np.array([40, 24, 12], np.float32) * (0.8 + 0.4 * t[glass])[..., None]
    return grain(out)

# the way out
save('mapObjects/objSandCastleExit.png', sandify(load('mapObjects/objCatacombsExit.png')))
# the catacombs' walls carry a hard black line round their edges (against their dark floors it reads as a shadow); on sandstone it is a black seam.
# Peel it: every dark pixel touching transparency goes, twice over, so the walls' edges meet the floor clean
def unline(a, passes=2, dark=62, cell=32):
    out = a.copy()
    H, W = out.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    for _ in range(passes):
        clear = out[..., 3] == 0
        near = np.zeros_like(clear)
        # a neighbour across a cell's border is another tile: only neighbours inside the same 32 px cell count
        near[1:] |= clear[:-1] & (y[1:] % cell != 0)
        near[:-1] |= clear[1:] & (y[:-1] % cell != cell - 1)
        near[:, 1:] |= clear[:, :-1] & (x[:, 1:] % cell != 0)
        near[:, :-1] |= clear[:, 1:] & (x[:, :-1] % cell != cell - 1)
        # a cell's own border may be its wall's edge too (the next tile in the map is floor): only the near-black outline goes there, never mortar
        rim = (y % cell == 0) | (y % cell == cell - 1) | (x % cell == 0) | (x % cell == cell - 1)
        L = lum(out)
        out[~clear & ((near & (L < dark)) | (rim & (L < 42))), 3] = 0
    return out
# the dungeon's tiles: every sheet of the catacombs' set, walls and stairs in sandstone, floors in sand (the same blob layouts, so the same renderer)
SRC, DST = 'tilesets/catacombs_interior/', 'tilesets/sand_castle_interior/'
for n in sorted(os.listdir(ROOT + SRC)):
    if not n.endswith('.png') or 'shadow' in n: continue
    a = load(SRC + n)
    knots = SAND if ('wall' in n or 'ext' in n or 'stairs' in n) else FLOOR
    out, _ = ramp(a, knots)
    if knots is SAND and 'stairs' not in n: out = unline(out)
    save(DST + n, grain(out, 0.05))
# the sand blown over the floor (secondary_floor_on_level): the catacombs' patches have a lit rim and a dark line inside it, which on sandstone reads
# as a second layer laid round the first. Each patch is repainted in its variant's own whole-sand tile (the sheet's last tile, mask 65535), so
# it is one sand throughout, and its last 3 px thin out (alpha 0.35, 0.65, 0.9) so it settles onto the flagstones instead of ending on a line.
# Distances are measured inside each 32 px cell only: where a patch runs on into the next cell it does not thin.
def soft_sand(a, cols=26, cell=32, fade=(0.35, 0.65, 0.9)):
    out = a.copy()
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    vw = cols * cell
    for v in range(W // vw):
        full = a[24 * cell:25 * cell, v * vw + 25 * cell:v * vw + 26 * cell, :3]
        sl = (slice(None), slice(v * vw, (v + 1) * vw))
        out[sl][..., :3] = np.tile(full, (H // cell, cols, 1))
    reach = out[..., 3] == 0                                      # pixels within k of the clear, step by step
    for k, f in enumerate(fade):
        near = np.zeros_like(reach)
        near[1:] |= reach[:-1] & (y[1:] % cell != 0)
        near[:-1] |= reach[1:] & (y[:-1] % cell != cell - 1)
        near[:, 1:] |= reach[:, :-1] & (x[:, 1:] % cell != 0)
        near[:, :-1] |= reach[:, 1:] & (x[:, :-1] % cell != cell - 1)
        ring = near & ~reach & (out[..., 3] > 0)
        out[ring, 3] = 255 * f
        reach = reach | ring
    return out
save(DST + 'secondary_floor_on_level.png', soft_sand(load(DST + 'secondary_floor_on_level.png')))
# the void on top of the walls, tile by tile (the pack's cliffVoid, blobTerrainRenderer.js): only the hollow inside each wall tile's rim is void.
# What lies outside the rim (its ragged edge, its rounded inner corners) is left clear, so the floor the wall stands on shows there, not the void.
# A tile's outside is the clear pixels reached from its open sides (and an open corner between two closed sides); the rest of its clear pixels are
# its hollow. The 47 masks sit in ascending order, mask i at column i % 8, row i >> 3, in every one of the sheet's 32 px-celled variants.
def void_sheet(wall, colour=(10, 6, 3)):
    N, NE, E, SE, S, SW, W, NW = 1, 2, 4, 8, 16, 32, 64, 128
    def reduce(m):
        if not (m & N and m & E): m &= ~NE
        if not (m & S and m & E): m &= ~SE
        if not (m & S and m & W): m &= ~SW
        if not (m & N and m & W): m &= ~NW
        return m
    masks = sorted({reduce(i) for i in range(256)})
    H, Wd = wall.shape[:2]
    out = np.zeros((H, Wd, 4), np.float32)
    for v in range(Wd // 256):
        for i, m in enumerate(masks):
            x0, y0 = v * 256 + (i % 8) * 32, (i >> 3) * 32
            clear = wall[y0:y0 + 32, x0:x0 + 32, 3] == 0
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
            hollow = ~seen                                        # the rim itself too: the wall is drawn over it anyway
            out[y0:y0 + 32, x0:x0 + 32][hollow] = (*colour, 255)
    return out
save(DST + 'cliff_blob47_void.png', void_sheet(load(DST + 'cliff_blob47_wall.png')))
# the portcullis: only its stone is recoloured, in the very colours of the halls' own brick (sampled from their wall sheet, darkest to lightest),
# and its iron bars (the cold, bluish greys) are left as they are
def wall_knots():
    w = load('tilesets/sand_castle_interior/cliff_blob47_wall.png')
    px = w[w[..., 3] > 200][:, :3]
    L = px @ np.array([0.299, 0.587, 0.114], np.float32)
    order = np.argsort(L)
    return [(t, tuple(px[order[min(len(order) - 1, int(t * (len(order) - 1)))]])) for t in (0.02, 0.25, 0.5, 0.75, 0.98)]
def gate(src):
    a = load(src)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    stone = (a[..., 3] > 0) & (g >= b) & (g + 4 >= r)        # the catacombs' green-grey stone
    out, _ = ramp(a, wall_knots())
    res = a.copy()
    res[stone, :3] = grain(out, 0.04)[stone, :3]
    return res
save('mapObjects/objSandGate.png', gate('mapObjects/objCatacombGate.png'))
save('mapObjects/objSandGateOpen.png', gate('mapObjects/objCatacombGateOpen.png'))
print('ok')
