# tools/art/snowCastleTileset.py: python3 tools/art/snowCastleTileset.py   (from the repository root)
# The snowy stone fort's tile set and tall pieces (biome SNOW_CASTLE_GROUNDS, world/fortSites.js): the ruined castle's own (castle_ruins_exterior,
# tools/art/castleRuinsTileset.py) in cold stone with snow lying on it, so a fort's walls are drawn as a castle's are, at its scale, but in a style
# of its own: rough dark fieldstone instead of dressed blocks.
#   snow_castle_exterior/   the wall faces, wall-walks, battlements, steps and stairs recoloured, snow on every top (the walks drifted over);
#                           the cobbles frosted (the moss between them turned to snow); the yard's own floor the snowy mountains' snow
#   the fort's own masonry: rough fieldstone (below), and its own squat tower and gatehouse (PixelLab), not the castle's
import os, shutil
import numpy as np
from PIL import Image

SRC = 'frontend/src/assets/tilesets/castle_ruins_exterior/'
SNOWY = 'frontend/src/assets/tilesets/snowy_mountains/'
OUT = 'frontend/src/assets/tilesets/snow_castle_exterior/'
OBJ = 'frontend/src/assets/mapObjects/'
os.makedirs(OUT, exist_ok=True)

SNOW = np.array([232, 239, 246], float)
SNOW_SHADE = np.array([186, 199, 214], float)

def h2(x, y, s):
    v = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xffffffff
    v = ((v ^ (v >> 13)) * 1274126177) & 0xffffffff
    return ((v ^ (v >> 16)) & 0xffff) / 65535.0

def cold(a):
    """the castle's warm sandy stone made a cold blue-grey, its lightness kept (a touch darker); its moss turned to frost"""
    a = a.copy()
    rgb = a[..., :3].astype(float)
    L = rgb @ [0.299, 0.587, 0.114]
    green = (rgb[..., 1] > rgb[..., 0] + 8) & (rgb[..., 1] > rgb[..., 2] + 14) & (L > 90)     # the moss
    out = np.stack([L * 0.90, L * 0.96, L * 1.07], -1)
    out[green] = SNOW_SHADE * (0.85 + 0.15 * (L[green, None] / 200))
    a[..., :3] = np.clip(out, 0, 255).astype(np.uint8)
    return a

def snow_caps(a, depth=2, cell=None):
    """snow on every top: the first `depth` opaque pixels under a clear one (or under a much darker joint) turn to snow, a little ragged"""
    a = a.copy()
    op = a[..., 3] > 0
    H, W = op.shape
    top = op.copy(); top[1:] &= ~op[:-1]; top[0] = False if cell is None else top[0]
    for y, x in zip(*np.nonzero(top)):
        d = depth + (1 if h2(x, y, 3) < 0.35 else 0)
        for k in range(d):
            if y + k < H and op[y + k, x]:
                a[y + k, x, :3] = (SNOW if k < d - 1 else SNOW_SHADE).astype(np.uint8)
    return a

# the blob-47 layout every sheet shares (BlobTerrainRenderer: SHEET_POS): the 47 reduced neighbour masks in ascending order, mask i at column i % 8,
# row i >> 3 of each 8 x 6 block (a sheet may hold several blocks side by side). Bits: the neighbour that is the same level, N 1, NE 2, E 4, SE 8,
# S 16, SW 32, W 64, NW 128.
def _reduce(m):
    if not (m & 1 and m & 4): m &= ~2
    if not (m & 16 and m & 4): m &= ~8
    if not (m & 16 and m & 64): m &= ~32
    if not (m & 1 and m & 64): m &= ~128
    return m
MASKS = sorted(set(_reduce(i) for i in range(256)))

def walkway(src):
    """the wall-walk, drawn afresh on the castle's walk tiles' shapes (src: their alpha): snow over flagstones (16 x 8, every other row set over,
    their joints showing through as soft blue-grey lines), and a parapet along every open edge but the south (whose battlements are the front
    pieces), as big as those: merlons 24 px long with gaps of 8, on the 32 px beat of the world's grid so they run on from tile to tile. Seen from
    the south, a north parapet shows each merlon's snowy top and its south face (14 px of the towers' stone), the lower wall between them the
    same, and the shadow it casts on the walk; an east or west parapet (9 px wide) shows its merlons' snowy tops, each with its short south face, the low
    wall between them under snow, and a dark joint along its inner side"""
    out = src.copy()
    H, W = src.shape[:2]
    def flags(lx, ly, X, Y):
        row = ly // 8
        sx = (lx + (row % 2) * 8) % 32
        if ly % 8 == 0 or sx % 16 == 0: return SNOW_SHADE * 0.97
        return SNOW * (0.9 + 0.035 * h2(sx // 16, row, 11)) * (0.99 + 0.02 * h2(X, Y, 12))
    def face(u, v, h, X, Y):
        """a block's south face, v rows down it (0 .. h-1), u along it: the towers' stone (a course of TEX from just under its joint), its foot dark"""
        if v == h - 1: return MORTAR * 1.2
        return TEX[(2 + v) % 32, (u + (X // 32) * 11) % 32]
    snow_top = lambda X, Y, edge: SNOW_SHADE if edge else SNOW * (0.96 + 0.04 * h2(X, Y, 15))
    for ty in range(0, H, 32):
        for tx in range(0, W, 32):
            ca = src[ty:ty + 32, tx:tx + 32, 3] > 0
            if not ca.any(): continue
            i = (ty // 32) * 8 + (tx // 32) % 8
            if i >= len(MASKS): continue
            bm = MASKS[i]
            openN, openE, openW, openS = not bm & 1, not bm & 4, not bm & 64, not bm & 16
            # the parapets are the south battlements' size (cliff_blob47_front.png): merlons 24 px long with gaps of 8, on the 32 px grid (the gaps at
            # x 24..31, as the front pieces'), 14 px of face
            NB = 21                                       # how deep a north parapet reaches into its tile: rim, tops, faces and its shadow
            for ly in range(32):
                for lx in range(32):
                    if not ca[ly, lx]: continue
                    X, Y = tx + lx, ty + ly
                    c = flags(lx, ly, X, Y)
                    if openN and ly < NB:
                        merlon = lx < 24
                        top0, face0 = (1, 5) if merlon else (8, 11)     # where its top and its face begin (a merlon's higher, the wall between lower)
                        if ly == 0: c = MORTAR
                        elif ly < top0: c = snow_top(X, Y, ly == 1)    # (behind a gap: the snow on the merlons' far side)
                        elif ly < face0: c = snow_top(X, Y, ly == top0)
                        elif ly < 19: c = face(lx, ly - face0, 19 - face0, X, Y)
                        else: c = SNOW_SHADE * (0.8 if ly == 19 else 0.9)    # its shadow on the walk
                        if merlon and lx in (0, 23) and 1 <= ly < 19: c = MORTAR * 1.2   # the merlon's ends
                    for open_, edge_x in ((openE, 31), (openW, 0)):
                        if not open_ or (openN and ly < NB): continue
                        d = abs(lx - edge_x)                                     # how far in from the edge
                        if d > 9: continue
                        my = ly % 32                                             # merlons along the side: rows 0..23 (12 of top, 12 of face), gaps 24..31
                        if d == 0: c = MORTAR                                    # the rim
                        elif d == 9: c = MORTAR * 1.3                            # the joint along its inner side
                        elif my < 12: c = snow_top(X, Y, my == 0)                # a merlon's snowy top
                        elif my < 24: c = face(d - 1, my - 12, 12, X, Y)         # its south face
                        else: c = SNOW_SHADE * 0.92                              # the low wall between, under snow
                    if openS and ly >= 13: c = TEX[ly % 32, lx % 32] * 0.9   # (over a south face: its last rows the face's stone, under the battlements,
                                                                               #  so where they are drawn a pixel short no snow shows)
                    out[Y, X, :3] = np.clip(c, 0, 255)
    return out

# ---- (an earlier procedural masonry's layout, kept for the parts that still read it)
COURSES = [(0, 8, [14, 18], 0), (8, 8, [9, 16, 7], 6), (16, 8, [18, 14], 11), (24, 8, [12, 12, 8], 3)]
# the towers' own stone (sampled from objSnowFortTower.png): one cold grey, each block a shade off it, lit along its top, dark joints
STONES = [np.array(c, float) * k for c in [(86, 96, 101)] for k in (0.94, 1.0, 1.05, 0.97, 1.02, 0.91, 1.07, 0.99)]
LIT = np.array([118, 128, 128], float)
MORTAR = np.array([20, 28, 38], float)
SID = np.zeros((32, 32), int); YO = np.zeros((32, 32), int); XO = np.zeros((32, 32), int); SW = np.zeros((32, 32), int); SH = np.zeros((32, 32), int)
_n = 0
for (y0, hgt, widths, off) in COURSES:
    starts = np.cumsum([0] + widths[:-1])
    for ly in range(y0, y0 + hgt):
        for lx in range(32):
            sx = (lx - off) % 32
            i = int(np.searchsorted(starts, sx, side='right') - 1)
            SID[ly, lx] = _n + i; YO[ly, lx] = ly - y0; XO[ly, lx] = sx - starts[i]; SW[ly, lx] = widths[i]; SH[ly, lx] = hgt
    _n += len(widths)

def edge_dist(cell_a):
    """distance (up to 4) from each opaque pixel of a 32 px tile to the nearest clear pixel inside it (as castleRuinsTileset.py's)"""
    dist = np.full((32, 32), 4.0)
    for d in range(1, 4):
        sh = np.zeros_like(cell_a)
        for dy in range(-d, d + 1):
            for dx in range(-d, d + 1):
                if max(abs(dx), abs(dy)) != d: continue
                ys = slice(max(0, dy), 32 + min(0, dy)); yd = slice(max(0, -dy), 32 + min(0, -dy))
                xs = slice(max(0, dx), 32 + min(0, dx)); xd = slice(max(0, -dx), 32 + min(0, -dx))
                sh[yd, xd] |= ~cell_a[ys, xs]
        dist = np.where(sh & (dist == 4.0) & cell_a, float(d), dist)
    return dist

# The wall's stone is the towers' own: a 32 x 32 tile cut from the tower's face (tools/art/sources/snowfort_tower.png, as objSnowFortTower.png draws
# it: 128 x 224), its four courses (rows 132..163: each a joint two rows deep and six rows of stone, so the tile stacks without a seam), each course
# cut 32 px long from one of its vertical joints (so the tile also runs on sideways without one, a block's end meeting the next tile's joint),
# the four cut at different joints so the blocks are set over from course to course.
def _tower_texture():
    s_ = Image.open('tools/art/sources/snowfort_tower.png').convert('RGBA')
    t_ = np.array(s_.crop((71, 36, 186, 244)).resize((128, 224), Image.NEAREST)).astype(float)
    Lt = t_[..., :3] @ [0.299, 0.587, 0.114]
    tex = np.zeros((32, 32, 3))
    for k, want in enumerate((22, 47, 30, 58)):
        y0 = 132 + 8 * k
        joints = [x for x in range(12, 92) if (Lt[y0 + 2:y0 + 7, x] < 45).mean() >= 0.8]
        x0 = min(joints, key=lambda x: abs(x - want)) if joints else want
        tex[8 * k:8 * k + 8] = t_[y0:y0 + 8, x0:x0 + 32, :3]
    # (no fleck of the tower's snow in it: it would come back on every tile; the stone beside it laid over)
    L2 = tex @ [0.299, 0.587, 0.114]
    for y, x in zip(*np.nonzero(L2 > 140)):
        for dx in (3, -3, 5, -5, 7, -7, 9, -9):
            if L2[y, (x + dx) % 32] <= 140: tex[y, x] = tex[y, (x + dx) % 32]; break
    return tex
TEX = _tower_texture()

def stone_at(ly, lx, wx=0, wy=0, d=4):
    """the masonry's colour at (lx, ly) of the 32 px grid: the towers' stone (TEX), a touch darker right at a piece's side"""
    return TEX[ly % 32, lx % 32] * (0.9 + 0.025 * min(d, 4))

def fieldstone(src, cold_a, cell_h=32, yoff=0):
    """the castle's face (src: its shape) laid again in the fort's fieldstone, over the cold version
    (cold_a). Pieces are cell_h tall on their sheet, and a piece's row r lies on row (r + yoff) % 32 of the world's grid, so the courses run on
    unbroken from one sheet's pieces into another's. Only a piece's dark outline at its sides is kept: its top and bottom are seams inside the
    face (where the battlements' pieces meet the face's), and the courses run straight across them"""
    out = cold_a.copy()
    H, W = src.shape[:2]
    for ty in range(0, H, cell_h):
        for tx in range(0, W, 32):
            ca = src[ty:ty + cell_h, tx:tx + 32, 3] > 0
            if not ca.any(): continue
            # distance to the nearest clear pixel to the left or right (up to 4)
            dist = np.full(ca.shape, 4)
            for d in (3, 2, 1):
                near = np.zeros_like(ca)
                near[:, d:] |= ~ca[:, :-d]; near[:, :-d] |= ~ca[:, d:]
                dist = np.where(near, d, dist)
            m = ca & (dist > 1)   # (its moss, frosted, laid over too: frost specks across the face looked like holes)
            for ly, lx in zip(*np.nonzero(m)):
                out[ty + ly, tx + lx, :3] = np.clip(stone_at((ly + yoff) % 32, lx, tx + lx, ty + ly, dist[ly, lx]), 0, 255)
    return out

def close_up(a, rows=1, yoff=0):
    """each face piece carried up `rows` pixels into the clear rows above it in its cell, in the fieldstone that lies there (the battlements'
    pieces end a pixel short of the face's: without this the snow under them shows through as a pale line along the wall)"""
    a = a.copy()
    H, W = a.shape[:2]
    for ty in range(0, H, 32):
        for x in range(W):
            col = a[ty:ty + 32, x, 3]
            if not col.any(): continue
            y0 = int(np.argmax(col > 0))
            for k in range(1, max(rows, y0 - 13) + 1):   # (up to row 13 of the grid, whatever row the piece begins on: the battlements end on 14)
                if y0 - k >= 0 and col[y0 - k] == 0:
                    a[ty + y0 - k, x, :3] = np.clip(stone_at((y0 - k + yoff) % 32, x % 32, x, ty + y0 - k), 0, 255); a[ty + y0 - k, x, 3] = 255
    return a

def load(p): return np.array(Image.open(p).convert('RGBA'))
def save(a, p): Image.fromarray(a, 'RGBA').save(p, optimize=True)

# the wall faces and steps: the fort's fieldstone
# (no snow laid along their tops: a face's tiles are cut across the face, and each would show a white seam)
for f in ('cliff_blob47_wall.png', 'cliff_blob47_ext.png', 'cliff_blob47_ext_step.png'):
    a = load(SRC + f); save(close_up(fieldstone(a, cold(a))) if f == 'cliff_blob47_wall.png' else fieldstone(a, cold(a)), OUT + f)
# the wall-walks: snowy flagstones and their parapets
save(walkway(load(SRC + 'cliff_blob47_floor.png')), OUT + 'cliff_blob47_floor.png')
# the battlements: snow on each merlon
# (its pieces are 40 px tall, drawn from 24 px above their cell: row r on row r + 8 of the grid, their last on row 15, the face's first on 16)
a = load(SRC + 'cliff_blob47_front.png'); save(snow_caps(fieldstone(a, cold(a), cell_h=40, yoff=8), 4), OUT + 'cliff_blob47_front.png')
save(snow_caps(cold(load(SRC + 'cliff_stairs.png')), 1), OUT + 'cliff_stairs.png')
# the cobbles, frosted (they lie on the snow, so their own edges are the castle's); the shadows as the castle's
for f in ('secondary_floor_blob47.png', 'secondary_floor_on_level.png'):
    save(cold(load(SRC + f)), OUT + f)
shutil.copy(SRC + 'cliff_blob47_shadow.png', OUT + 'cliff_blob47_shadow.png')
# the yard: the mountains' own snow
shutil.copy(SNOWY + 'primary_floor_blob47.png', OUT + 'primary_floor_blob47.png')

# ---- the fort's own tower and gatehouse (PixelLab: tools/art/sources/snowfort_tower.png, snowfort_gatehouse.png): squat, flat-topped, rough
# fieldstone under snow, a soldiers' fort's and not the castle's
#   objSnowFortTower.png      4 x 7 tiles (128 x 224), on a 4 x 4 footprint over the wall's corner, no door; five frames as the castle tower's (0 and 1 whole,
#                             2-4 its foot cut away where a wall runs on south from it: the columns 1-3, 0-2, all four), so the nearer wall's walk runs
#                             into its face
#   objSnowFortGatehouse.png  6 x 6 tiles (192 x 192): built of the walls' own stone and battlements (below), its gateway the middle two cells
def fit_bottom(img, w, h):
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0)); out.alpha_composite(img, ((w - img.width) // 2, h - img.height)); return out
src = Image.open('tools/art/sources/snowfort_tower.png').convert('RGBA')
# its body only (x 71..185: the snow drifted out at its sides cut away, so a wall running on from it meets its stone), stretched to the 4 cells
BX0, BX1, BY0, BY1 = 71, 186, 36, 244
t = np.array(src.crop((BX0, BY0, BX1, BY1)).resize((128, 224), Image.NEAREST))
FOOT = 28                                     # its foot hangs this far into the row below its footprint (spriteDy), as a wall's face does
# no drift at its foot either (the walls have none): the snow there is stone again, the courses above copied down
L = t[..., :3].astype(float) @ [0.299, 0.587, 0.114]
for y in range(224 - 30, 224):
    for x in range(128):
        if t[y, x, 3] and L[y, x] > 165:
            yy = y
            while yy >= 224 - 60 and L[yy, x] > 165: yy -= 22
            t[y, x] = t[yy, x]
t[:, :, 3] = np.where(t[:, :, 3] > 0, 255, 0)
for y in range(224 - 30, 224):                # (and its bottom edge whole: no ragged snow line)
    for x in range(2, 126):
        if not t[y, x, 3]: t[y, x] = t[y - 22, x]
# where a wall runs on south from it (frames 2-4) the wall-walk meets its face at the foot of its footprint: there the tower's face ends in a plain
# course of stone with a dark joint where the walk comes in
D0 = 176                                      # (the top of the door's arch stones, measured)
# no door: the wall beside it carried across it (x 44..84 from x 4..44, the same courses, from its arch's top to its foot)
for y in range(D0 - 4, 224):
    for x in range(44, 84):
        if t[y, x, 3] and t[y, x - 40, 3]: t[y, x] = t[y, x - 40]
band = t[D0 - (224 - FOOT - D0):D0].copy()
frames = []
for cut in ([], [], [1, 2, 3], [0, 1, 2], [0, 1, 2, 3]):
    f = t.copy()
    for c in cut:
        xs = slice(c * 32, (c + 1) * 32)
        f[D0:224 - FOOT, xs] = band[:, xs]
        f[224 - FOOT:, xs, 3] = 0
        f[224 - FOOT - 2:224 - FOOT, xs, :3] = (f[224 - FOOT - 2:224 - FOOT, xs, :3] * 0.45).astype(np.uint8)
    frames.append(f)
save(np.concatenate(frames, 1), OBJ + 'objSnowFortTower.png')

# The gatehouse, built of the walls' own parts so it meets them without a seam: a block over the wall's whole depth, raised RISE px above it, its
# face the towers' stone (TEX) on the world's grid (the sprite's foot is 28 px into the row under the wall, as the wall's face's is, so its row r
# lies on row (r + 28) % 32 of the grid, and its columns on the grid's own), its battlements the walls' (merlons 24 px with gaps of 8, 14 px of
# face, snow on them), its roof the wall-walk's snow with the parapets round it. In its middle two cells the gateway, clear (the cobbles and
# whoever walks through are seen in it) under a timber lintel (cut from the PixelLab gatehouse: tools/art/sources/snowfort_gatehouse.png) on two
# timber posts, its two doors swung back flat against the face either side, whole to the ground.
g = Image.open('tools/art/sources/snowfort_gatehouse.png').convert('RGBA')
G = 192
RISE = 24
gate = np.zeros((G, G, 4), np.uint8)
grid_y = lambda r: (r + 28) % 32
WALL_TOP = 110                                     # where the wall's merlons begin, in the sprite's rows
TOP = WALL_TOP - RISE                              # the gatehouse's merlons begin here
FACE = TOP + 14                                    # and its face below them
ROOF = 68 - RISE                                   # its roof's north edge (the wall-walk's, raised)
def flag(x, r):
    ly = grid_y(r); row = ly // 8; sx = (x + (row % 2) * 8) % 32
    if ly % 8 == 0 or sx % 16 == 0: return SNOW_SHADE * 0.97
    return SNOW * (0.9 + 0.035 * h2(sx // 16, row, 11)) * (0.99 + 0.02 * h2(x, r, 12))
def put(x, r, c):
    gate[r, x, :3] = np.clip(c, 0, 255); gate[r, x, 3] = 255
for r in range(ROOF, G):
    for x in range(G):
        mx = x % 32
        if r >= FACE or (TOP <= r < FACE and mx < 24):     # the face, and the merlons standing on it
            c = TEX[grid_y(r), mx] * 0.95
            if r < FACE and (mx in (0, 23)): c = MORTAR * 1.2                       # a merlon's ends
            if r < TOP + 4 and r < FACE: c = SNOW if r > TOP else SNOW_SHADE         # snow on it
            if r < WALL_TOP and x in (0, G - 1): c = MORTAR                        # its sides, where it stands above the wall
            put(x, r, c)
            continue
        # the roof: the wall-walk's snow, a parapet along its north edge (merlons' snowy tops and inner faces, the shadow they throw) and down its sides
        d = min(x, G - 1 - x)
        rr = r - ROOF
        if rr == 0: c = MORTAR
        elif rr < 21:
            merlon = mx < 24
            top0, face0 = (1, 5) if merlon else (8, 11)
            if rr < top0: c = SNOW_SHADE
            elif rr < face0: c = SNOW if rr > top0 else SNOW_SHADE
            elif rr < 19: c = TEX[(2 + rr - face0) % 32, mx] if rr < 18 else MORTAR * 1.2
            else: c = SNOW_SHADE * (0.8 if rr == 19 else 0.9)
            if merlon and mx in (0, 23) and 1 <= rr < 19: c = MORTAR * 1.2
        elif d <= 9:
            my = (rr - 21) % 32
            if d == 0: c = MORTAR
            elif d == 9: c = MORTAR * 1.3
            elif my < 12: c = SNOW if my else SNOW_SHADE
            elif my < 24: c = TEX[(2 + my - 12) % 32, (d - 1) % 32] if my < 23 else MORTAR * 1.2
            else: c = SNOW_SHADE * 0.92
        else: c = flag(x, r)
        put(x, r, c)
# the gateway: its middle two cells clear from under the lintel to its foot
LINTEL_Y0 = FACE + 14
gate[LINTEL_Y0 + 12:, 64:128] = 0
# the lintel (its snow on top), the posts with their open doors, the braziers: cut from the PixelLab gatehouse, scaled to the new frame
def part(box, w, h):
    return np.array(g.crop(box).resize((w, h), Image.NEAREST))
def paste(arr, x0, y0):
    hh, ww = arr.shape[:2]
    for yy in range(hh):
        for xx in range(ww):
            if arr[yy, xx, 3] and 0 <= y0 + yy < G and 0 <= x0 + xx < G: gate[y0 + yy, x0 + xx] = arr[yy, xx]
# the posts and the doors, drawn: a timber post either side of the gateway, and each door (timber planks, two iron bands with rivets, an iron ring)
# swung back flat against the face beside it, whole from the lintel to the ground
WOOD = [np.array(c, float) for c in [(86, 62, 42), (96, 70, 47), (80, 57, 39), (92, 66, 44)]]
WOOD_DARK, WOOD_LIT = np.array([46, 32, 23], float), np.array([124, 92, 62], float)
IRON, IRON_LIT = np.array([34, 36, 42], float), np.array([104, 108, 116], float)
D_TOP, D_BOT = LINTEL_Y0 + 12, G - 1                 # the doors and posts: from under the lintel to the ground (the sprite's foot)
def door(x0, x1, hinge_left):
    w = x1 - x0; h = D_BOT - D_TOP + 1
    bands = (D_TOP + h // 5, D_BOT - h // 5)
    for r in range(D_TOP, D_BOT + 1):
        for x in range(x0, x1):
            u = x - x0
            plank = u // 6
            if u in (0, w - 1) or r in (D_TOP, D_BOT): c = WOOD_DARK                    # its edge
            elif u % 6 == 0: c = WOOD_DARK * 1.15                                      # the joint between two planks
            else:
                c = WOOD[plank % len(WOOD)] * (0.95 + 0.08 * h2(x, r // 3, 21))          # the grain, running down the plank
                if u % 6 == 1: c = c * 1.12                                              # a plank's lit edge
            for b in bands:                                                              # the iron bands, a rivet on each plank
                if b - 2 <= r <= b + 1:
                    c = IRON if r != b - 2 else IRON_LIT * 0.8
                    if r == b and u % 6 == 3: c = IRON_LIT
            put(x, r, c)
    # the ring, on the free edge half way down
    cx = x1 - 5 if hinge_left else x0 + 4
    cy = (D_TOP + D_BOT) // 2
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            rr2 = dx * dx + dy * dy
            if 5 <= rr2 <= 10: put(cx + dx, cy + dy, IRON_LIT if dy < 0 else IRON)
def post(x0, x1):
    for r in range(D_TOP, D_BOT + 1):
        for x in range(x0, x1):
            u = x - x0
            c = WOOD_DARK if u in (0, x1 - x0 - 1) else (WOOD_LIT if u == 1 else WOOD[1] * (0.92 + 0.08 * h2(x, r // 4, 23)))
            put(x, r, c)
door(36, 58, True)                                    # the left door, its hinges on the post to its right... swung back to the left
door(134, 156, False)
post(58, 64); post(128, 134)
paste(part((64, 121, 192, 142), 120, 16), 36, LINTEL_Y0 - 2)               # the lintel over them (cut from the PixelLab gatehouse)
save(gate, OBJ + 'objSnowFortGatehouse.png')
print('ok')
