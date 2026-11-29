# tools/art/caveTilesets.py: python3 tools/art/caveTilesets.py frontend/src/assets/tilesets/cave_interior frontend/src/assets/tilesets [ice] [desert]
# (writes <out>/ice_cave_interior and <out>/desert_cave_interior; their shadows are the overworld's own sheet, plainsCliffShadow)
# Ice cave and desert cave tilesets, made from the cave tileset (assets/tilesets/cave_interior) like the catacombs' were:
#   ice    : glacier ice over dark blue rock. Walls are the cave's boulders turned to blue ice with white glints and pale veins; the floor is
#            frosted dark rock; the cave floor's secondary (moss) is a sheet of clear ice with cracks; the ledges' patches are snow.
#   desert : sandstone. Walls are the boulders turned to ochre sandstone with horizontal strata running through them; the floor is packed
#            sandstone grit; the secondary is loose sand with ripples; the ledges' patches are drifted sand.
# Every effect is world-aligned on the 32 px tile grid (it depends only on a pixel's place inside its tile), so tiles meet without a seam.
import numpy as np, sys, os
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]

def load(n):
    return np.asarray(Image.open(os.path.join(SRC, n)).convert('RGBA')).astype(np.float32)
def save(d, n, a):
    os.makedirs(d, exist_ok=True)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(d, n), optimize=True)

def lum(a):
    return a[..., :3] @ np.array([0.299, 0.587, 0.114], np.float32)

def ramp(a, knots, stretch=(None, None)):
    """map each pixel's brightness onto a colour ramp: knots = [(t, (r,g,b)), ...] with t 0..1 over the sheet's own brightness range"""
    L = lum(a)
    op = a[..., 3] > 0
    lo = stretch[0] if stretch[0] is not None else np.percentile(L[op], 1)
    hi = stretch[1] if stretch[1] is not None else np.percentile(L[op], 99)
    t = np.clip((L - lo) / max(1.0, hi - lo), 0, 1)
    ts = [k[0] for k in knots]
    out = a.copy()
    for ch in range(3):
        out[..., ch] = np.interp(t, ts, [k[1][ch] for k in knots])
    return out, t

def ramp_t(a, t, knots):
    out = a.copy()
    ts = [k[0] for k in knots]
    for ch in range(3):
        out[..., ch] = np.interp(t, ts, [k[1][ch] for k in knots])
    return out

def norm_t(a):
    L = lum(a)
    op = a[..., 3] > 0
    lo, hi = np.percentile(L[op], 1), np.percentile(L[op], 99)
    return np.clip((L - lo) / max(1.0, hi - lo), 0, 1)

def box_blur(t, r=1):
    acc = np.zeros_like(t); n = 0
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            acc += np.roll(np.roll(t, dy, 0), dx, 1); n += 1
    return acc / n

def periodic_noise(seed, octaves=((8, 0.55), (4, 0.3), (2, 0.15)), size=32):
    r = np.random.default_rng(seed)
    out = np.zeros((size, size), np.float32)
    for cells, amp in octaves:
        grid = r.uniform(-1, 1, (cells, cells)).astype(np.float32)
        y, x = np.mgrid[0:size, 0:size] / float(size) * cells
        x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
        fx, fy = x - x0, y - y0
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        g = lambda yy, xx: grid[yy % cells, xx % cells]
        v = (g(y0, x0) * (1 - fx) + g(y0, x0 + 1) * fx) * (1 - fy) + (g(y0 + 1, x0) * (1 - fx) + g(y0 + 1, x0 + 1) * fx) * fy
        out += v * amp
    return out

def tile_field(field32, H, W):
    return np.tile(field32, (H // 32 + 1, W // 32 + 1))[:H, :W]

def hashf(x, y, s):
    h = (x.astype(np.int64) * 73856093) ^ (y.astype(np.int64) * 19349663) ^ (s * 83492791)
    h = (h ^ (h >> 13)) * 1274126177
    return ((h ^ (h >> 16)) & 0xffff) / 65535.0

def outline_mask(a):
    """opaque pixels next to a transparent one in the same 32 px tile (the drawn edge of a piece), which effects leave alone. A tile's own border
    is not an edge: what lies next to it in the sheet is another tile, not what lies next to it in the world."""
    op = a[..., 3] > 0
    H, W = op.shape
    y, x = np.mgrid[0:H, 0:W]
    e = np.zeros_like(op)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nb = np.roll(np.roll(op, -dy, 0), -dx, 1)
        same = ((y + dy) // 32 == y // 32) & ((x + dx) // 32 == x // 32) & (y + dy >= 0) & (y + dy < H) & (x + dx >= 0) & (x + dx < W)
        e |= same & ~nb
    return op & e

# ----------------------------------------------------------------------------------------------------------------------- ICE
ICE_WALL = [(0.0, (12, 20, 40)), (0.25, (34, 60, 100)), (0.5, (66, 112, 158)), (0.72, (112, 166, 206)), (0.9, (176, 218, 240)), (1.0, (226, 244, 252))]
ICE_ROCK = [(0.0, (26, 34, 50)), (0.4, (44, 56, 76)), (0.75, (58, 72, 96)), (1.0, (80, 98, 126))]
ICE_SHEET = [(0.0, (40, 84, 120)), (0.5, (92, 152, 192)), (1.0, (176, 222, 242))]
SNOW = [(0.0, (120, 140, 170)), (0.5, (196, 212, 232)), (1.0, (240, 246, 255))]

def ice_wall(a, seed):
    """glacier ice: the boulders' lumps softened, and vertical columns of clearer and cloudier ice running down the face (period 32 across x,
    so a column carries on into the next tile), white glints where the light catches the top of a bulge, pale streaks where meltwater froze"""
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    ly, lx = y % 32, x % 32
    edge = outline_mask(a)
    op = (a[..., 3] > 0) & ~edge
    t0 = norm_t(a)
    soft = 0.45 * t0 + 0.55 * box_blur(t0, 1)
    r = np.random.default_rng(seed)
    colv = r.uniform(-1, 1, 32).astype(np.float32)
    colv = (colv + np.roll(colv, 1) + np.roll(colv, -1)) / 3       # columns a few px wide
    cols = colv[lx] * (0.85 + 0.15 * np.cos(ly * (2 * np.pi / 32)))
    t = np.clip(soft * 0.8 + 0.12 + 0.16 * cols, 0, 1)
    out = ramp_t(a, t, ICE_WALL)
    out[edge, :3] = ramp_t(a, t0 * 0.5, ICE_WALL)[edge, :3]
    glint = op & (t0 > 0.86) & (hashf(lx, ly, seed) < 0.45)
    out[glint, :3] = out[glint, :3] * 0.35 + np.array([236, 250, 255], np.float32) * 0.65
    spark = op & (t > 0.5) & (hashf(lx + 7, ly + 3, seed + 1) < 0.008)
    out[spark, :3] = (250, 255, 255)
    streak = op & (np.abs(colv[lx]) > 0.55) & (hashf(lx, ly // 3, seed + 4) < 0.5) & (colv[lx] > 0)
    out[streak, :3] = out[streak, :3] * 0.7 + np.array([180, 228, 248], np.float32) * 0.3
    out[..., :3] *= (1.03 - 0.1 * (ly / 31.0))[..., None]
    return out

def ice_floor(a, seed, stretch=(None, None)):
    """frosted dark rock: blue-black with a mottle and white frost specks (more frost on the brighter grains)"""
    out, t = ramp(a, ICE_ROCK, stretch)
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    ly, lx = y % 32, x % 32
    m = tile_field(periodic_noise(seed, octaves=((16, 0.5), (8, 0.35), (4, 0.15))), H, W)
    out[..., :3] *= (1 + 0.08 * m)[..., None]
    op = a[..., 3] > 0
    frost = op & (hashf(lx // 2, ly // 2, seed + 2) < 0.02 + 0.1 * np.clip(m - 0.2, 0, 1)) & (hashf(lx, ly, seed + 6) < 0.6)
    out[frost, :3] = out[frost, :3] * 0.35 + np.array([206, 226, 246], np.float32) * 0.65
    return out

def ice_sheet(a, seed):
    """clear ice: a smooth pale blue with a soft sheen, white hairline cracks, and the moss sheet's own edges kept as its rim"""
    out, t = ramp(a, ICE_SHEET)
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    ly, lx = y % 32, x % 32
    sheen = tile_field(periodic_noise(seed, octaves=((2, 0.6), (4, 0.4))), H, W)
    base = np.array([96, 158, 200], np.float32)
    op = (a[..., 3] > 0) & ~outline_mask(a)
    smooth = out[..., :3] * 0.35 + base * (1 + 0.12 * sheen)[..., None] * 0.65
    out[op, :3] = smooth[op]
    # cracks: a few random walks per tile, kept 3 px off the tile edge
    r = np.random.default_rng(seed + 9)
    for ty in range(0, H, 32):
        for tx in range(0, W, 32):
            if not op[ty:ty + 32, tx:tx + 32].any(): continue
            if r.random() < 0.6: continue          # most of the ice is unbroken
            cx, cy = int(r.integers(6, 26)), int(r.integers(6, 26))
            for arm in range(int(r.integers(2, 4))):   # a star of two or three arms from one point
                x0, y0 = cx, cy
                ang = r.uniform(0, 6.283)
                for step in range(int(r.integers(4, 10))):
                    ang += r.uniform(-0.6, 0.6)
                    x0 += np.cos(ang); y0 += np.sin(ang)
                    px, py = int(round(x0)), int(round(y0))
                    if not (3 <= px < 29 and 3 <= py < 29) or not op[ty + py, tx + px]: break
                    out[ty + py, tx + px, :3] = out[ty + py, tx + px, :3] * 0.4 + np.array([214, 238, 250], np.float32) * 0.6
    return out

def snow(a, seed):
    out, t = ramp(a, SNOW)
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    m = tile_field(periodic_noise(seed, octaves=((8, 0.6), (4, 0.4))), H, W)
    out[..., :3] *= (1 + 0.05 * m)[..., None]
    return out

# ----------------------------------------------------------------------------------------------------------------------- DESERT
SAND_WALL = [(0.0, (40, 20, 10)), (0.22, (98, 52, 26)), (0.45, (152, 92, 48)), (0.7, (196, 140, 80)), (0.88, (226, 184, 120)), (1.0, (244, 214, 160))]
SAND_ROCK = [(0.0, (46, 30, 18)), (0.4, (92, 64, 40)), (0.75, (128, 94, 60)), (1.0, (164, 124, 82))]
LOOSE_SAND = [(0.0, (150, 112, 64)), (0.5, (204, 162, 102)), (1.0, (236, 204, 146))]
STRATA = np.array([1.0, 1.0, 0.86, 1.06, 1.06, 0.92, 1.12, 0.96], np.float32)            # one entry per 4 px band of a 32 px tile
STRATA_TINT = np.array([[1, 1, 1], [1, 1, 1], [1.06, 0.92, 0.86], [1, 1, 1], [1, 1, 1], [1.08, 0.88, 0.8], [1, 1.02, 1.04], [1, 1, 1]], np.float32)

def sand_wall(a, seed):
    """layered sandstone: the boulders' lumps pressed flat into horizontal strata (4 px bands of a 32 px tile, gently waved), each band its own
    shade, a few iron-red ones, a dark seam above each darker band, and wind-cut grooves along the softer bands"""
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    ly, lx = y % 32, x % 32
    edge = outline_mask(a)
    op = (a[..., 3] > 0) & ~edge
    t0 = norm_t(a)
    wave = np.round(1.5 * np.sin(lx * (2 * np.pi / 32) + 1.3)).astype(int)
    yy = (ly + wave) % 32
    band = yy // 4
    BAND_T = np.array([0.62, 0.7, 0.4, 0.78, 0.66, 0.46, 0.84, 0.56], np.float32)
    t = np.clip(0.42 * t0 + 0.58 * BAND_T[band], 0, 1)
    t = np.where(yy % 4 == 0, t * 0.9, t)                      # each band's lower lip
    t = np.where(yy % 4 == 1, np.minimum(1, t * 1.08), t)       # and the lit top of the next
    out = ramp_t(a, t, SAND_WALL)
    out[edge, :3] = ramp_t(a, t0 * 0.45, SAND_WALL)[edge, :3]
    tint = STRATA_TINT[band]
    out[op, :3] = (out[..., :3] * tint)[op]
    seam = op & (yy % 4 == 0) & (BAND_T[band] < 0.5)
    out[seam, :3] *= 0.7
    groove = op & (BAND_T[band] < 0.5) & (yy % 4 == 2) & (hashf(lx // 3, ly, seed) < 0.5)
    out[groove, :3] *= 0.86
    g = hashf(lx, ly, seed)
    out[op & (g < 0.04), :3] *= 1.1
    out[op & (g > 0.97), :3] *= 0.86
    return out

def sand_floor(a, seed, stretch=(None, None)):
    """packed sandstone grit"""
    out, t = ramp(a, SAND_ROCK, stretch)
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    ly, lx = y % 32, x % 32
    m = tile_field(periodic_noise(seed, octaves=((16, 0.5), (8, 0.35), (4, 0.15))), H, W)
    out[..., :3] *= (1 + 0.07 * m)[..., None]
    op = a[..., 3] > 0
    g = hashf(lx, ly, seed + 3)
    out[op & (g < 0.04), :3] *= 1.12
    out[op & (g > 0.97), :3] *= 0.86
    return out

def loose_sand(a, seed):
    """drifted sand with ripples (curving lines across the tile, periodic so they carry over)"""
    out, t = ramp(a, LOOSE_SAND)
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W]
    ly, lx = y % 32, x % 32
    op = (a[..., 3] > 0) & ~outline_mask(a)
    base = np.array([214, 172, 110], np.float32)
    smooth = out[..., :3] * 0.4 + base * 0.6
    out[op, :3] = smooth[op]
    ph = (ly + 2.0 * np.sin(lx * (2 * np.pi / 32))) % 8
    out[op & (ph < 1), :3] *= 0.84
    out[op & (ph >= 1) & (ph < 2), :3] *= 1.07
    return out

def build(kind):
    d = os.path.join(OUT, kind + '_cave_interior')
    wall = ice_wall if kind == 'ice' else sand_wall
    floor = ice_floor if kind == 'ice' else sand_floor
    second = ice_sheet if kind == 'ice' else loose_sand
    patch = snow if kind == 'ice' else loose_sand
    save(d, 'cliff_blob47_wall.png', wall(load('cliff_blob47_wall.png'), 11))
    save(d, 'cliff_blob47_ext.png', wall(load('cliff_blob47_ext.png'), 12))
    # the floor on the ledges and the floor on the ground are one floor: the same colour range (the ground sheet's) and the same frost / grit
    prim = load('primary_floor_blob47.png')
    L = lum(prim)[prim[..., 3] > 0]
    rng_ = (np.percentile(L, 1), np.percentile(L, 99))
    save(d, 'cliff_blob47_floor.png', floor(load('cliff_blob47_floor.png'), 14, rng_))
    save(d, 'primary_floor_blob47.png', floor(prim, 14, rng_))
    save(d, 'secondary_floor_blob47.png', second(load('secondary_floor_blob47.png'), 15))
    save(d, 'secondary_floor_on_level.png', patch(load('secondary_floor_on_level.png'), 16))
    # stairs: the plain colour ramp only (strata or ice columns would wash out the steps)
    st, _ = ramp(load('cliff_stairs.png'), ICE_WALL if kind == 'ice' else SAND_WALL)
    save(d, 'cliff_stairs.png', st)

for k in sys.argv[3:] or ['ice', 'desert']:
    build(k)
print('ok')
