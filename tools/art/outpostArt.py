# tools/art/outpostArt.py: python3 tools/art/outpostArt.py   (from the repository root)
# The Panzerian war outpost's art (structures.js PANZERIAN_OUTPOST, world/outpostSites.js): stone in mixed charcoal, slate grey and cold blue-grey
# blocks bound in riveted iron, spiked, and the horde's war banners: royal blue, white and gold, a gold tiger claw. The pictures are PixelLab's
# (tools/art/sources/outpost_*.png, generate-with-style-v2); this lays them out for the game, and builds the walls' tile set in the same stone.
#   mapObjects/objOutpostTower.png        8 frames of 3 x 6 tiles (96 x 192): a watchtower on a 3 x 3 footprint over the wall's outer two cells
#                                         and one proud of it, its foot 28 px into the row below as a wall's face's is (so its face runs down into
#                                         the wall's face beside it, in the walls' own masonry); frame n has its foot cut away in the columns of
#                                         bit n (1, 2, 4: left to right) where the wall-walk runs on south from it, ending on a dark joint
#   mapObjects/objOutpostGatehouse.png    3 frames of 2 x 6 tiles (64 x 192): the gatehouse's left pier, its gateway and its right pier, over the
#                                         south wall (the piers solid, the gateway's opening clear so the way through it and whoever walks it show)
#   mapObjects/objOutpostTent.png         5 x 4 (160 x 128), objOutpostCommandTent.png 7 x 5 (224 x 160)
#   mapObjects/objOutpostBanner.png       2 x 3 (64 x 96), objOutpostBrazier.png 1 x 2 (32 x 64)
#   (its war machines are the desert fort's: tools/art/desertFort.py, fortBallistas.py)
#   (all at the player's scale: a person stands a tile and a half tall)
#   tilesets/outpost_exterior/            the walls (faces, wall-walks, battlements, steps, the stone flights up onto them), the yard's cobbled way,
#                                         and the yard's snow (the snowy mountains' own)
import os, shutil
import numpy as np
from PIL import Image

SRC = 'tools/art/sources/'
OBJ = 'frontend/src/assets/mapObjects/'
CASTLE = 'frontend/src/assets/tilesets/castle_ruins_exterior/'
SNOWY = 'frontend/src/assets/tilesets/snowy_mountains/'
OUT = 'frontend/src/assets/tilesets/outpost_exterior/'
os.makedirs(OUT, exist_ok=True)

def load(p): return np.array(Image.open(p).convert('RGBA'))
def save(a, p): Image.fromarray(np.ascontiguousarray(a), 'RGBA').save(p, optimize=True)
def hard(a):
    a = a.copy(); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0); return a
def body(p):
    """a PixelLab picture cut to what is drawn in it"""
    a = load(p)
    ys, xs = np.nonzero(a[..., 3] >= 128)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def h2(x, y, s):
    v = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xffffffff
    v = ((v ^ (v >> 13)) * 1274126177) & 0xffffffff
    return ((v ^ (v >> 16)) & 0xffff) / 65535.0

SNOW = np.array([226, 234, 242], float)
SNOW_SHADE = np.array([172, 186, 204], float)
MORTAR = np.array([10, 12, 20], float)
IRON, IRON_LIT = np.array([30, 33, 40], float), np.array([92, 98, 110], float)
# the stone's colours, block by block: charcoal, slate grey, cold blue-grey, a paler grey now and then (as the PixelLab towers are laid)
STONES = [np.array(c, float) for c in [(52, 55, 63), (66, 68, 73), (58, 68, 86), (78, 82, 88), (50, 60, 78), (70, 77, 90), (44, 46, 53), (86, 92, 104)]]
# one block's light, 15 x 15: lit along its top and left, darker along its bottom and right, a little grain
SHADE = np.ones((15, 15))
for v in range(15):
    for u in range(15):
        f = 1.0
        if v == 0 or u == 0: f = 1.32
        elif v == 1 or u == 1: f = 1.14
        if v == 14 or u == 14: f = 0.62
        elif v == 13 or u == 13: f = 0.8
        SHADE[v, u] = f * (0.95 + 0.1 * h2(u, v, 9))

# The masonry: courses 16 px tall (15 of block, a joint), blocks 16 long, every other course set over by 8, on the world's 32 px grid (a tile's
# pieces are drawn anywhere, so it repeats every 32 px); each block one of the stone's colours, and a different pick for each of a sheet's variants
# (`var`: the hashVariants blocks side by side on a sheet), so the wall reads as stone of many shades and not one stamp
def tex(y, x, var=0):
    """the masonry's colour at row y, column x of the 32 px grid, in variant `var`"""
    y, x = y % 32, x % 32
    course, v = y // 16, y % 16
    sx = (x + course * 8) % 32
    u, bi = sx % 16, sx // 16
    if v == 15 or u == 15: return MORTAR
    k = int(h2(bi + 3 * var, course + 5 * var, 6) * len(STONES)) % len(STONES)
    return STONES[k] * SHADE[v, u] * (0.94 + 0.12 * h2(bi + var, course, 7))

# ---- the objects ----
# Every piece of the outpost's stone is the walls' own masonry (tex), on the world's grid, so a tower's or the gatehouse's face is the same stone as
# the wall it stands in; PixelLab's pictures give the parts that are not plain stone (the towers' and the gatehouse's battlemented tops, the
# gateway's lintel and portcullis). And every flag is the one flag, the war banner's own cloth (FLAG), so the tiger claw is the same on all of them.
def fit(a, w, h):
    """scaled (nearest) to fit inside a w x h canvas whole, standing on its bottom, centred"""
    im = Image.fromarray(a, 'RGBA')
    k = min(w / im.width, h / im.height)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.NEAREST)
    c = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    c.alpha_composite(im, ((w - im.width) // 2, h - im.height))
    return hard(np.array(c))
def scaled(a, w, h, resample=Image.NEAREST):
    return hard(np.array(Image.fromarray(np.ascontiguousarray(a), 'RGBA').resize((w, h), resample)))
def paste(dst, src, x0, y0):
    H, W = dst.shape[:2]
    for y in range(src.shape[0]):
        for x in range(src.shape[1]):
            if src[y, x, 3] and 0 <= y0 + y < H and 0 <= x0 + x < W: dst[y0 + y, x0 + x] = src[y, x]

BANNER_SRC = load(SRC + 'outpost_banner.png')
FLAG = BANNER_SRC[57:207, 89:165]                           # the war banner's cloth (under its crossbar, down to its fringe): the one flag
def flag(w, h):
    """the one flag at w x h: box-filtered down so its claw keeps its shape, hard-edged"""
    return scaled(FLAG, w, h, Image.BOX)

def masonry_block(a, rows, cols, grid_y, var=0):
    for r in rows:
        for x in cols:
            a[r, x, :3] = np.clip(tex(grid_y(r), x, var), 0, 255); a[r, x, 3] = 255
def iron_band(a, r, x0, x1, h=5):
    """a riveted iron strap across, its top row lit, a rivet every 12 px"""
    for y in range(r, r + h):
        for x in range(x0, x1):
            c = IRON_LIT * 0.75 if y == r else (IRON * 0.7 if y == r + h - 1 else IRON)
            if y == r + h // 2 and (x - x0) % 12 == 5: c = IRON_LIT
            a[y, x, :3] = np.clip(c, 0, 255); a[y, x, 3] = 255
def iron_plate(a, x0, x1, r0, r1):
    """an iron corner plate: dark, its edges lit and shadowed, rivets down it"""
    for y in range(r0, r1):
        for x in range(x0, x1):
            c = IRON
            if x == x0 or y == r0: c = IRON_LIT * 0.7
            if x == x1 - 1 or y == r1 - 1: c = IRON * 0.6
            if (x - x0) == (x1 - x0) // 2 and (y - r0) % 9 == 4: c = IRON_LIT
            a[y, x, :3] = np.clip(c, 0, 255); a[y, x, 3] = 255
def slit(a, x, r, h=14):
    for y in range(r, r + h):
        for dx in (0, 1, 2):
            c = MORTAR * 0.5 if dx == 1 else IRON * 0.9
            if y == r + h - 1: c = SNOW_SHADE * 0.8
            a[y, x + dx, :3] = np.clip(c, 0, 255); a[y, x + dx, 3] = 255
def hang(a, x0, r, w, h):
    """the one flag hung from an iron rod at (x0, r), w x h"""
    for x in range(x0 - 2, x0 + w + 2):
        a[r, x, :3] = IRON_LIT * 0.8; a[r + 1, x, :3] = IRON; a[r, x, 3] = a[r + 1, x, 3] = 255
    paste(a, flag(w, h), x0, r + 2)
def crown(path, box, w):
    """the battlemented top of a PixelLab picture (box: its rows and columns), w wide"""
    c = load(path)[box[1]:box[3], box[0]:box[2]]
    return scaled(c, w, round(c.shape[0] * w / c.shape[1]))

T_W, T_H, FOOT = 96, 192, 28
grid = lambda r: r + FOOT                                    # a sprite's row r on the world's grid (its foot FOOT px into the row below)
base = T_H - FOOT                                            # the foot of its footprint, in its rows
tw = np.zeros((T_H, T_W, 4), np.uint8)
top = crown(SRC + 'outpost_tower.png', (60, 26, 196, 106), T_W)
ct = top.shape[0]
masonry_block(tw, range(ct - 4, T_H), range(T_W), grid)
for r in range(ct - 4, T_H): tw[r, 0, :3] = tw[r, T_W - 1, :3] = MORTAR.astype(np.uint8)          # its sides
paste(tw, top, 0, 0)
iron_band(tw, ct + 52, 1, T_W - 1)
iron_band(tw, base - 22, 1, T_W - 1)
iron_plate(tw, 1, 9, base - 22, T_H); iron_plate(tw, T_W - 9, T_W - 1, base - 22, T_H)
slit(tw, 16, ct + 18); slit(tw, T_W - 19, ct + 18)
hang(tw, 34, ct + 2, 28, 74)
for r in range(T_H - 3, T_H): tw[r, :, :3] = (tw[r, :, :3] * 0.8).astype(np.uint8)              # its foot in shadow
frames = []
for mask in range(8):
    f = tw.copy()
    for k in range(3):
        if not mask & (1 << k): continue
        xs = slice(k * 32, (k + 1) * 32)
        f[base:, xs, 3] = 0                                  # where the wall-walk runs on south from it, it ends at its footprint's foot
        f[base - 2:base, xs, :3] = (MORTAR * 1.4).astype(np.uint8)
    frames.append(f)
save(np.concatenate(frames, 1), OBJ + 'objOutpostTower.png')

# The gatehouse, 192 x 192, its foot 28 px into the row below as the wall's face's is: the PixelLab gatehouse's battlemented top, a face of the
# walls' masonry with iron straps and corner plates, the one flag either side, and in its middle two cells the gateway: clear to the ground under
# the PixelLab gatehouse's iron lintel and raised portcullis, iron posts either side of it
G = 192
gh = np.zeros((G, G, 4), np.uint8)
gtop = crown(SRC + 'outpost_gatehouse.png', (6, 26, 250, 72), G)
cg = gtop.shape[0]
masonry_block(gh, range(cg - 4, G), range(G), grid)
for r in range(cg - 4, G): gh[r, 0, :3] = gh[r, G - 1, :3] = MORTAR.astype(np.uint8)
paste(gh, gtop, 0, 0)
iron_band(gh, cg + 4, 1, G - 1)
iron_band(gh, base - 22, 1, G - 1)
iron_plate(gh, 1, 10, base - 22, G); iron_plate(gh, G - 10, G - 1, base - 22, G)
hang(gh, 14, cg + 12, 30, 80); hang(gh, G - 44, cg + 12, 30, 80)
lintel = load(SRC + 'outpost_gatehouse.png')[146:182, 82:178]
lintel = scaled(lintel, 84, round(lintel.shape[0] * 84 / lintel.shape[1]))
LT = 96                                                      # the lintel's top row
gate_top = LT + lintel.shape[0] - 6                          # the opening, from under its portcullis's spikes
for r in range(gate_top - 10, G):
    for x in range(64, 128): gh[r, x, 3] = 0
for x0 in (57, 128):                                         # the iron posts either side
    iron_plate(gh, x0, x0 + 7, LT + 8, G)
paste(gh, lintel, 54, LT)
for r in range(G - 3, G): gh[r, :, :3] = (gh[r, :, :3] * 0.8).astype(np.uint8)
save(np.concatenate([gh[:, 0:64], gh[:, 64:128], gh[:, 128:192]], 1), OBJ + 'objOutpostGatehouse.png')

# the tents, whole (scaled to fit inside their frames, never cut); the command tent's two war banners laid over with the one flag
def grounded(a):
    """a tent's picture cut off at its canvas's foot: the bottom edge of its middle half (where the canvas meets the ground), so the stakes and
    ragged hem poking out below it at its corners do not stand lower than the tent (the game's contact shadow lies under the lowest of the art)"""
    a = a.copy()
    H, W = a.shape[:2]
    feet = [max([y for y in range(H) if a[y, x, 3]], default=0) for x in range(W // 4, 3 * W // 4)]
    foot = int(np.median(feet))
    a[foot + 1:] = 0
    return a[:foot + 1]
save(fit(grounded(body(SRC + 'outpost_tent.png')), 160, 128), OBJ + 'objOutpostTent.png')
ctent = fit(grounded(body(SRC + 'outpost_command_tent.png')), 224, 160)
rgb = ctent[..., :3].astype(int)
blue = (ctent[..., 3] > 0) & (rgb[..., 2] > rgb[..., 0] + 45) & (rgb[..., 2] > rgb[..., 1] + 20)
seen = np.zeros_like(blue)
for y0, x0 in zip(*np.nonzero(blue)):
    if seen[y0, x0]: continue
    stack, pts = [(y0, x0)], []
    seen[y0, x0] = True
    while stack:
        y, x = stack.pop(); pts.append((y, x))
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < 160 and 0 <= xx < 224 and blue[yy, xx] and not seen[yy, xx]: seen[yy, xx] = True; stack.append((yy, xx))
    if len(pts) < 120: continue
    ys, xs = [p[0] for p in pts], [p[1] for p in pts]
    bx0, bx1, by0, by1 = min(xs) - 2, max(xs) + 3, min(ys) - 1, max(ys) + 4       # (its gold border and point too)
    paste(ctent, flag(bx1 - bx0, by1 - by0), bx0, by0)
    print('command tent banner at', bx0, by0, bx1 - bx0, by1 - by0)
save(ctent, OBJ + 'objOutpostCommandTent.png')
bn = body(SRC + 'outpost_banner.png')
save(fit(bn, 64, 96), OBJ + 'objOutpostBanner.png')
save(fit(body(SRC + 'outpost_brazier.png'), 32, 64), OBJ + 'objOutpostBrazier.png')
print('objects ok')

# ---- the walls' tile set (outpost_exterior/): the ruined castle's own pieces (castle_ruins_exterior) for their shapes, drawn again in the tower's
# basalt, so the walls are laid out and walked as a castle's are but look the outpost's ----
def _reduce(m):
    if not (m & 1 and m & 4): m &= ~2
    if not (m & 16 and m & 4): m &= ~8
    if not (m & 16 and m & 64): m &= ~32
    if not (m & 1 and m & 64): m &= ~128
    return m
MASKS = sorted(set(_reduce(i) for i in range(256)))

def basalt(a, k=0.42):
    """the castle's warm sandy stone made the outpost's near-black, its lightness kept in proportion; its moss turned to snow"""
    a = a.copy()
    rgb = a[..., :3].astype(float)
    L = rgb @ [0.299, 0.587, 0.114]
    green = (rgb[..., 1] > rgb[..., 0] + 8) & (rgb[..., 1] > rgb[..., 2] + 14) & (L > 90)
    out = np.stack([L * k * 0.92, L * k * 0.97, L * k * 1.12], -1)
    out[green] = SNOW_SHADE * (0.85 + 0.15 * (L[green, None] / 200))
    a[..., :3] = np.clip(out, 0, 255).astype(np.uint8)
    return a

def snow_caps(a, depth=2):
    """a little snow on every top: the first `depth` opaque pixels under a clear one turn to snow, ragged"""
    a = a.copy()
    op = a[..., 3] > 0
    H = op.shape[0]
    top = op.copy(); top[1:] &= ~op[:-1]; top[0] = False
    for y, x in zip(*np.nonzero(top)):
        d = depth + (1 if h2(x, y, 3) < 0.35 else 0) - (1 if h2(x, y, 4) < 0.3 else 0)
        for k in range(max(0, d)):
            if y + k < H and op[y + k, x]:
                a[y + k, x, :3] = (SNOW if k < d - 1 else SNOW_SHADE).astype(np.uint8)
    return a

def masonry(src, base, cell_h=32, yoff=0):
    """the castle's piece (src: its shape) laid again in the outpost's masonry (tex) over its recoloured self (base); a piece's row r lies on row
    (r + yoff) % 32 of the world's grid, so the courses run on from one sheet's pieces into another's; its dark outline kept at its sides only"""
    out = base.copy()
    H, W = src.shape[:2]
    for ty in range(0, H, cell_h):
        for tx in range(0, W, 32):
            ca = src[ty:ty + cell_h, tx:tx + 32, 3] > 0
            if not ca.any(): continue
            dist = np.full(ca.shape, 4)
            for d in (3, 2, 1):
                near = np.zeros_like(ca)
                near[:, d:] |= ~ca[:, :-d]; near[:, :-d] |= ~ca[:, d:]
                dist = np.where(near, d, dist)
            for ly, lx in zip(*np.nonzero(ca & (dist > 1))):
                out[ty + ly, tx + lx, :3] = np.clip(tex(ly + yoff, lx, tx // 256) * (0.9 + 0.025 * min(dist[ly, lx], 4)), 0, 255)
    return out

def close_up(a, yoff=0):
    """each face piece carried up into the clear rows above it in its cell (to row 13), in the masonry that lies there: the battlements' pieces
    end a pixel short of the face's, and without this the ground under them shows through as a line along the wall"""
    a = a.copy()
    H, W = a.shape[:2]
    for ty in range(0, H, 32):
        for x in range(W):
            col = a[ty:ty + 32, x, 3]
            if not col.any(): continue
            y0 = int(np.argmax(col > 0))
            for k in range(1, max(1, y0 - 13) + 1):
                if y0 - k >= 0 and col[y0 - k] == 0:
                    a[ty + y0 - k, x, :3] = np.clip(tex(y0 - k + yoff, x, x // 256), 0, 255); a[ty + y0 - k, x, 3] = 255
    return a

def spikes(a, cell_h=40):
    """an iron spike on every merlon of the battlements: where a merlon's top begins (a run of the top row of opaque pixels at least 12 long),
    a spike 3 px wide at its foot and 6 tall stands in the clear rows above, its lit side to the left"""
    a = a.copy()
    H, W = a.shape[:2]
    op = a[..., 3] > 0
    for ty in range(0, H, cell_h):
        for x0 in range(0, W, 32):
            cell = op[ty:ty + cell_h, x0:x0 + 32]
            if not cell.any(): continue
            top = int(np.argmax(cell.any(1)))
            if top < 7: continue
            run = cell[top]
            xs = np.nonzero(run)[0]
            if len(xs) < 12: continue
            # the merlons along this top row: runs of opaque pixels
            runs, s = [], None
            for x in range(33):
                on = x < 32 and run[x]
                if on and s is None: s = x
                if not on and s is not None: runs.append((s, x - 1)); s = None
            for s, e in runs:
                if e - s < 8: continue
                cx = x0 + (s + e) // 2
                for h in range(6):
                    half = 1 if h < 3 else 0
                    for dx in range(-half, half + 1):
                        y = ty + top - 1 - h
                        if y < ty: continue
                        a[y, cx + dx, :3] = (IRON_LIT if dx < 0 or (half == 0) else IRON).astype(np.uint8); a[y, cx + dx, 3] = 255
    return a

def walkway(src):
    """the wall-walk: dark basalt flags (16 x 8, every other row set over, dusted with snow here and there), and a parapet along every open edge
    but the south (whose battlements are the front pieces): merlons 24 px long with gaps of 8 on the 32 px grid, their tops snowy, their faces the
    basalt; seen from the south a north parapet shows each merlon's top and face and the shadow it casts on the walk, an east or west one (9 px
    wide) its merlons' tops each with its short face, the low wall between them, a dark joint along its inner side"""
    out = src.copy()
    H, W = src.shape[:2]
    FLAG = np.array([58, 62, 72], float)
    def flags(lx, ly, X, Y):
        row = ly // 8
        sx = (lx + (row % 2) * 8) % 32
        k = int(h2(sx // 16 + (X // 256) * 7, row + (X // 256) * 3, 19) * len(STONES)) % len(STONES)   # (each flag one of the stone's shades)
        c = MORTAR * 2.2 if ly % 8 == 0 or sx % 16 == 0 else STONES[k] * 1.05 * (0.9 + 0.12 * h2(sx // 16, row, 11)) * (0.97 + 0.05 * h2(X, Y, 12))
        # snow lying in drifts here and there across the flags: soft-edged patches some 10 px across, not a scatter of specks
        cx, cy = X // 24, Y // 24
        if h2(cx, cy, 13) < 0.35:
            px, py = cx * 24 + 6 + int(h2(cx, cy, 16) * 12), cy * 24 + 6 + int(h2(cx, cy, 17) * 12)
            rr = 3.5 + 3 * h2(cx, cy, 18)
            d = ((X - px) / 1.4) ** 2 + (Y - py) ** 2
            if d < rr * rr: c = SNOW * (0.93 + 0.05 * h2(X, Y, 14)) if d < (rr - 1.2) ** 2 else SNOW_SHADE
        return c
    def face(u, v, h, X):
        if v == h - 1: return MORTAR * 1.5
        return tex(1 + v, u + (X // 32) * 11, X // 256)
    snow_top = lambda X, Y, edge: SNOW_SHADE if edge else SNOW * (0.96 + 0.04 * h2(X, Y, 15))
    for ty in range(0, H, 32):
        for tx in range(0, W, 32):
            ca = src[ty:ty + 32, tx:tx + 32, 3] > 0
            if not ca.any(): continue
            i = (ty // 32) * 8 + (tx // 32) % 8
            if i >= len(MASKS): continue
            bm = MASKS[i]
            openN, openE, openW, openS = not bm & 1, not bm & 4, not bm & 64, not bm & 16
            NB = 21
            for ly in range(32):
                for lx in range(32):
                    if not ca[ly, lx]: continue
                    X, Y = tx + lx, ty + ly
                    c = flags(lx, ly, X, Y)
                    if openN and ly < NB:
                        merlon = lx < 24
                        top0, face0 = (1, 5) if merlon else (8, 11)
                        if ly == 0: c = MORTAR
                        elif ly < top0: c = snow_top(X, Y, ly == 1)
                        elif ly < face0: c = snow_top(X, Y, ly == top0)
                        elif ly < 19: c = face(lx, ly - face0, 19 - face0, X)
                        else: c = FLAG * (0.45 if ly == 19 else 0.6)
                        if merlon and lx in (0, 23) and 1 <= ly < 19: c = MORTAR * 1.5
                    for open_, edge_x in ((openE, 31), (openW, 0)):
                        if not open_ or (openN and ly < NB): continue
                        d = abs(lx - edge_x)
                        if d > 9: continue
                        my = ly % 32
                        if d == 0: c = MORTAR
                        elif d == 9: c = MORTAR * 1.8
                        elif my < 12: c = snow_top(X, Y, my == 0)
                        elif my < 24: c = face(d - 1, my - 12, 12, X)
                        else: c = FLAG * 0.7
                    if openS and ly >= 13: c = tex(ly, lx, X // 256) * 0.9
                    out[Y, X, :3] = np.clip(c, 0, 255)
    return out

for f in ('cliff_blob47_wall.png', 'cliff_blob47_ext.png', 'cliff_blob47_ext_step.png'):
    a = load(CASTLE + f)
    m = masonry(a, basalt(a))
    save(close_up(m) if f == 'cliff_blob47_wall.png' else m, OUT + f)
save(walkway(load(CASTLE + 'cliff_blob47_floor.png')), OUT + 'cliff_blob47_floor.png')
a = load(CASTLE + 'cliff_blob47_front.png')
save(spikes(snow_caps(masonry(a, basalt(a), cell_h=40, yoff=8), 3)), OUT + 'cliff_blob47_front.png')
save(snow_caps(basalt(load(CASTLE + 'cliff_stairs.png'), 0.5), 1), OUT + 'cliff_stairs.png')
for f in ('secondary_floor_blob47.png', 'secondary_floor_on_level.png'):
    save(basalt(load(CASTLE + f), 0.55), OUT + f)
shutil.copy(CASTLE + 'cliff_blob47_shadow.png', OUT + 'cliff_blob47_shadow.png')
shutil.copy(SNOWY + 'primary_floor_blob47.png', OUT + 'primary_floor_blob47.png')
print('tile set ok')
