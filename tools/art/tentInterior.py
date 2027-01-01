# tools/art/tentInterior.py: python3 tools/art/tentInterior.py   (from the repository root)
# The tileset of the inside of a tent (biome TENT_INTERIOR: the desert fort's tents, fortPlanner.js). Its walls have the shape of a castle's
# inside (tilesets/castle_ruins_exterior, the keep's and armory's walls: tall faces on a base course, their first 8 plain looks), each sheet
# keeping its shapes, outlines and large-scale shading, with the stone replaced by canvas in detail and its colours mapped onto a new ramp:
#   walls (cliff wall / ext / floor)   old canvas, grey-brown with smoke and age, in panels 16 px wide with a seam between, stained and torn
#   the floor                          the desert's sand itself (tilesets/desert, a little darker): the tent is pitched on it
# Gloomy on purpose: dark, stained, the light low (biome TENT_INTERIOR's ambientLight, a lantern's glow).
# and the tent's things: objTentBedroll.png, objTentLantern.png (a lantern on a table) and objTentExitDoor.png (the way out), at the end.
import numpy as np
from PIL import Image
WALLS = 'frontend/src/assets/tilesets/castle_ruins_exterior/'  # the walls: a castle's (the keep's and armory's insides), their first VARIANTS looks
VARIANTS = 8
OUT = 'frontend/src/assets/tilesets/tent_interior/'
import os; os.makedirs(OUT, exist_ok=True)

def ramp(stops):
    """a 256-entry colour ramp through (lightness, rgb) stops"""
    xs = [s[0] for s in stops]; out = np.zeros((256, 3))
    for ch in range(3): out[:, ch] = np.interp(np.arange(256), xs, [s[1][ch] for s in stops])
    return out

# gloomy: grey-brown canvas gone dark with smoke and age (the light is dim in there too: TENT_INTERIOR's ambientLight)
CANVAS = ramp([(0, (10, 8, 7)), (60, (36, 30, 25)), (105, (72, 61, 49)), (150, (106, 92, 73)), (190, (136, 120, 96)), (255, (172, 156, 128))])

def cellhash(cx, cy, salt):
    h = (cx * 374761393 + cy * 668265263 + salt * 2246822519) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return (h ^ (h >> 16)) / 0xffffffff

def grime(x, y, tears=False):
    """stains (dark blots, one in about half of the 32 x 32 cells, never across a cell's edge), water streaks running down, and on canvas
    the odd tear: all decided per cell, so a tile is the same wherever it is drawn"""
    out = np.zeros(x.shape)
    cx, cy, lx, ly = x // 32, y // 32, x % 32, y % 32
    H = np.vectorize(cellhash)
    a, b, c, d = H(cx, cy, 1), H(cx, cy, 2), H(cx, cy, 3), H(cx, cy, 4)
    sx, sy, rad = 6 + a * 20, 6 + b * 20, 3 + c * 4
    dist = np.hypot(lx - sx, (ly - sy) * 1.3)
    out += np.where((d < 0.5) & (dist < rad), -48 * (1 - dist / rad) - 10, 0)
    streak = 3 + (H(cx, cy, 5) * 26).astype(int)
    out += np.where((H(cx, cy, 6) < 0.45) & (np.abs(lx - streak) <= 1), -18 * (1 - ly / 32), 0)
    if tears:
        tx, ty0, tl = 4 + (H(cx, cy, 7) * 24).astype(int), 4 + (H(cx, cy, 8) * 14).astype(int), 4 + (H(cx, cy, 9) * 7).astype(int)
        out += np.where((H(cx, cy, 10) < 0.22) & (lx == tx) & (ly >= ty0) & (ly < ty0 + tl), -90, 0)
        out += np.where((H(cx, cy, 10) < 0.22) & (lx == tx + 1) & (ly >= ty0) & (ly < ty0 + tl), 14, 0)
    return out

def cell_blur(L, op, r=3):
    """the sheet's large-scale shading: a box blur of its lightness inside each 32 x 32 cell (cells never bleed into each other)"""
    H, W = L.shape; out = np.zeros_like(L)
    for y0 in range(0, H, 32):
        for x0 in range(0, W, 32):
            l = L[y0:y0 + 32, x0:x0 + 32] * op[y0:y0 + 32, x0:x0 + 32]; m = op[y0:y0 + 32, x0:x0 + 32].astype(float)
            lp, mp = np.pad(l, r, mode='reflect'), np.pad(m, r, mode='reflect')
            acc = np.zeros_like(l); cnt = np.zeros_like(l)
            for dy in range(-r, r + 1):
                for dx in range(-r, r + 1):
                    acc += lp[r + dy:r + dy + l.shape[0], r + dx:r + dx + l.shape[1]]; cnt += mp[r + dy:r + dy + l.shape[0], r + dx:r + dx + l.shape[1]]
            out[y0:y0 + 32, x0:x0 + 32] = acc / np.maximum(cnt, 1)
    return out

def canvas(x, y):
    """old canvas, in detail, at the scale of the pixels. Panels 16 px wide, each a shade of its own (sewn from different bolts); in each a fold, its
    crest catching the light and its trough in shadow; the seams sharp (a dark line, a lit lip, a running stitch beside it); diagonal creases where
    the cloth pulls tight under the top; here and there a square patch stitched on, its edge lit on one side; a faint weave; then the grime (stains,
    streaks, tears). Decided per 32 x 32 cell, so each tile is whole in itself."""
    u, cx, cy, lx, ly = x % 16, x // 32, y // 32, x % 32, y % 32
    H = np.vectorize(cellhash)
    panel = (H(cx * 2 + (lx >= 16), cy, 21) - 0.5) * 24                      # each panel its own shade
    crest = 4 + (H(cx * 2 + (lx >= 16), cy, 22) * 4).astype(int)             # where its fold stands out
    fold = np.cos((u - 8) / 8 * np.pi / 2) * 8 + np.where(u == crest, 22, np.where(u == crest + 1, 10, 0)) + np.where(u == crest + 5, -18, np.where(u == crest + 6, -8, 0))
    seam = np.where(u == 0, -60, np.where(u == 15, -24, np.where(u == 1, 14, 0)))
    stitch = np.where((u == 2) & (y % 3 == 0), -30, 0)                        # a running stitch beside the seam
    crease = np.where((ly < 12) & ((u - ly // 2) % 7 == 0), -16 * (12 - ly) / 12, 0)   # pulled tight under the top
    weave = np.where(y % 2 == 0, 3, -3)
    # a patch: a square sewn on, a shade lighter, its edge stitched, lit along its top and left
    pa = H(cx, cy, 31); px0 = 3 + (H(cx, cy, 32) * 14).astype(int); py0 = 4 + (H(cx, cy, 33) * 14).astype(int); ps = 7 + (H(cx, cy, 34) * 5).astype(int)
    inside = (pa < 0.5) & (lx >= px0) & (lx < px0 + ps) & (ly >= py0) & (ly < py0 + ps)
    edge = inside & ((lx == px0) | (lx == px0 + ps - 1) | (ly == py0) | (ly == py0 + ps - 1))
    lit = inside & ~edge & ((lx == px0 + 1) | (ly == py0 + 1))
    patch = np.where(inside, 16, 0) + np.where(edge, np.where((lx + ly) % 2 == 0, -46, -20), 0) + np.where(lit, 14, 0)
    return 1.4 * (panel + fold + seam + stitch + crease + weave + patch) + 1.4 * grime(x, y, tears=True)

def retexture(name, rmp, pattern, base_gain, out=None, src=None, crop=None):
    """the sheet's own outline and large-scale shading kept, its texture (bricks, planks) replaced by `pattern`"""
    img = Image.open((src or WALLS) + name).convert('RGBA')
    if crop: img = img.crop((0, 0, crop, img.height))
    im = np.array(img).astype(float)
    op = im[..., 3] > 0
    L = im[..., :3] @ [0.299, 0.587, 0.114]
    lo, hi = np.percentile(L[op], 3), np.percentile(L[op], 97)
    n = np.clip((L - lo) / max(hi - lo, 1), 0, 1)
    shade = cell_blur(n, op)
    yy, xx = np.mgrid[0:L.shape[0], 0:L.shape[1]]
    t = 150 + (shade - 0.5) * base_gain + pattern(xx, yy)
    # the dark outline round the sheet's shapes stays (a dark pixel within two of a clear one); the dark lines inside (mortar, plank joints) go
    near = np.zeros_like(op)
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            near |= ~np.roll(np.roll(op, dy, 0), dx, 1)
    t = np.where((n < 0.15) & near, n * 300, t)
    im[..., :3] = rmp[np.clip(t, 0, 255).astype(int)]
    Image.fromarray(im.astype(np.uint8), 'RGBA').save(OUT + (out or name), optimize=True)

for n in ('cliff_blob47_wall.png', 'cliff_blob47_ext.png', 'cliff_blob47_floor.png'): retexture(n, CANVAS, canvas, 80, src=WALLS, crop=256 * VARIANTS)
# the floor: the desert's own sand (its ripples and all), a little darker in the tent's shade
DESERT = 'frontend/src/assets/tilesets/desert/'
for n in ('primary_floor_blob47.png', 'secondary_floor_blob47.png', 'secondary_floor_on_level.png'):
    im = np.array(Image.open(DESERT + n).convert('RGBA')).astype(float)
    im[..., :3] = im[..., :3] * 0.82 + np.array([2, 0, -4])
    Image.fromarray(np.clip(im, 0, 255).astype(np.uint8), 'RGBA').save(OUT + n, optimize=True)
Image.open(WALLS + 'cliff_blob47_shadow.png').save(OUT + 'cliff_blob47_shadow.png', optimize=True)

# ---- the things of a tent (mapObjects): a bedroll (PixelLab, tools/art/sources/tent_bedroll.png) on a 32 x 64 sheet, and the way out, the doorway
#      seen from inside (32 x 64, drawn over the two rows of the south wall): the canvas tied back either side of a bright gap of daylight and sand
MO = 'frontend/src/assets/mapObjects/'
bed = Image.open('tools/art/sources/tent_bedroll.png').convert('RGBA'); bed = bed.crop(bed.getbbox())
sheet = Image.new('RGBA', (32, 64), (0, 0, 0, 0)); sheet.alpha_composite(bed, ((32 - bed.width) // 2, 64 - bed.height)); sheet.save(MO + 'objTentBedroll.png', optimize=True)
# the way out, as a cave's is: a gap of daylight (96 x 64, three cells wide and the two rows of the south wall tall, its middle column the doorway).
# Through the gap (straight-sided, square to the grid) the day outside: a hazy pale sky low over the sand, then bright sand with its wind ripples, nearest (lowest) brightest; the gap
# framed by two wooden poles (lit down one side, their grain showing) under a crossbar at the ridge; the tent's flaps gathered back either side
# into a twisted rope tie (the canvas with its weave and its folds pulled toward the tie, its edge lit by the day); a soft halo of that light on
# the canvas round it; and the light spilling a little way in (the dithered fringe at its top). The object is a light as well (TENT_EXIT_DOOR's
# `lights`), so it lights the gloom.
W3, H2 = 96, 64
d = np.zeros((H2, W3, 4), np.float64)
def put(x, y, rgb, a=1.0):
    """lay a colour over what is there, with alpha a (0..1)"""
    if a <= 0 or not (0 <= x < W3 and 0 <= y < H2): return
    old = d[y, x]; oa = old[3] / 255
    na = a + oa * (1 - a)
    d[y, x, :3] = (np.array(rgb, float) * a + old[:3] * oa * (1 - a)) / max(na, 1e-6); d[y, x, 3] = na * 255
CX = 47.5
half = lambda y: 11                                       # the gap: 22 px wide, straight up and down (square to the grid, as everything is)
TIE = 25                                                  # the row the flaps are tied back at
# the halo first (everything else is laid over it): the day's glow on the canvas round the gap
for y in range(H2):
    for x in range(W3):
        g = max(0.0, 1 - max(0.0, abs(x - CX) - half(y) - 14) / 20) * (0.28 + 0.3 * y / H2)
        put(x, y, (255, 214, 150), g)
for y in range(H2):
    hw = half(y)
    for x in range(W3):
        dx = x - CX; ax = abs(dx)
        if ax <= hw:
            # the day outside: sky low over the far sand at the top, then sand, rippled, brighter nearer
            if y < 9:
                v = 0.86 + 0.02 * ((x + y) % 2)
                put(x, y, (min(255, 250 * v), min(255, 238 * v), min(255, 212 * v)))
            else:
                k = (y - 9) / (H2 - 10)
                v = 0.78 + 0.24 * k - 0.10 * (ax / max(hw, 1)) ** 2
                base = np.array((236, 206, 150)) * v + 12
                rip = np.sin(y * 1.7 + np.sin(x * 0.33) * 1.1)       # wind ripples across the sand, gently wavy, as on the desert's own tiles
                if rip > 0.82: base = base * 0.86                     # the shadowed side of a ripple
                elif rip > 0.55: base = base * 1.05                   # its lit crest
                if y == 9 or y == 10: base = base * 0.9                  # the far edge of the sand under the haze
                put(x, y, tuple(np.clip(base, 0, 255)))
            continue
        u = ax - hw                                    # how far out from the gap's edge
        if u <= 3:                                     # the poles: dark wood, lit on the side toward the light, grain down them
            wood = np.array((74, 52, 32)) if u > 1 else np.array((112, 80, 48))
            if (y * 3 + int(u) * 7) % 9 == 0: wood = wood * 0.8
            put(x, y, tuple(wood))
            if u > 2.6: put(x, y, (28, 20, 12))
            continue
        if u <= 15:                                    # the flaps, gathered toward the tie: canvas with its weave and folds, lit at the gap's edge
            fu = u - 3
            pull = abs(y - TIE) / H2                   # the folds bunch up at the tie
            ph = fu * (0.9 + 1.1 * (1 - pull)) + y * 0.12
            fold = np.sin(ph) * 26 + (16 if np.sin(ph) > 0.85 else 0)     # rounded folds, their crests lit
            t = 138 + fold - fu * 3.5 + (5 if (x + y) % 2 == 0 else -5) + (-7 if y % 3 == 0 else 0)
            t += (1 - fu / 12) * 40 * (0.4 + 0.6 * y / H2)   # the day's light on the flaps, strongest at the gap and low down
            if fu < 1.5: t += 34                       # the edge, catching the day
            put(x, y, tuple(CANVAS[int(np.clip(t, 0, 255))]))
            if fu > 11: put(x, y, tuple(CANVAS[40]), 0.8)    # the outer fold, in shadow
# the crossbar at the ridge, between the poles
for y in range(0, 4):
    for x in range(int(CX - half(0) - 4), int(CX + half(0) + 5)):
        put(x, y, (68, 48, 30) if y in (0, 3) else (104, 76, 46))
# the rope ties: twisted, light and dark by turns, round the gathered flaps
for side in (-1, 1):
    for y in range(TIE - 1, TIE + 3):
        for k in range(0, 13):
            x = int(round(CX + side * (half(y) + 3 + k)))
            tw = (k + y) % 3
            put(x, y, (150, 112, 64) if tw == 0 else (110, 78, 42) if tw == 1 else (64, 44, 24))
    # the knot, by the pole
    kx = int(round(CX + side * (half(TIE) + 4)))
    for (ox, oy) in ((0, -1), (side, 3), (0, 3)):
        put(kx + ox, TIE + oy, (70, 48, 26))
# the light spilling in: a dithered fringe over the threshold, at the top edge (the floor inside lies north of the wall)
for y in range(4, 7):
    for x in range(W3):
        if abs(x - CX) <= half(0) and (x + y) % 2 == 0: put(x, y, (246, 226, 180), 0.35)
Image.fromarray(np.clip(d, 0, 255).astype(np.uint8), 'RGBA').save(MO + 'objTentExitDoor.png', optimize=True)
# its lantern, sitting on a rough little table the size of the game's other small tables (PixelLab at 32 px, tools/art/sources/tent_lamptable.png), 32 x 32
lan = Image.open('tools/art/sources/tent_lamptable.png').convert('RGBA'); lan = lan.crop(lan.getbbox())
sheet = Image.new('RGBA', (32, 32), (0, 0, 0, 0)); sheet.alpha_composite(lan, ((32 - lan.width) // 2, 32 - lan.height)); sheet.save(MO + 'objTentLantern.png', optimize=True)
a = np.array(sheet).astype(int); warm = (a[..., 3] > 0) & (a[..., 0] > 200) & (a[..., 1] > 120) & (a[..., 2] < 140)
ys, xs = np.nonzero(warm); print('lantern flame at', round(xs.mean() / 32, 2), round(ys.mean() / 32, 2), 'tiles from the top left') if len(xs) else print('(no flame pixels found)')

# ---- the Panzerian outposts' tents (TENT_INTERIOR_SNOW): the same canvas walls, the snowy mountains' ground (a little darker in the tent's shade), and a
#      way out with snow and a pale sky beyond it in place of the desert's sand
import shutil
SNOW_OUT = 'frontend/src/assets/tilesets/tent_interior_snow/'
os.makedirs(SNOW_OUT, exist_ok=True)
for n in ('cliff_blob47_wall.png', 'cliff_blob47_ext.png', 'cliff_blob47_floor.png', 'cliff_blob47_shadow.png'): shutil.copy(OUT + n, SNOW_OUT + n)
SNOWY = 'frontend/src/assets/tilesets/snowy_mountains/'
for n in ('primary_floor_blob47.png', 'secondary_floor_blob47.png', 'secondary_floor_on_level.png'):
    im = np.array(Image.open(SNOWY + n).convert('RGBA')).astype(float)
    im[..., :3] = im[..., :3] * 0.8 + np.array([0, 2, 8])
    Image.fromarray(np.clip(im, 0, 255).astype(np.uint8), 'RGBA').save(SNOW_OUT + n, optimize=True)
ex = np.array(Image.open(MO + 'objTentExitDoor.png').convert('RGBA')).astype(float)
rgb = ex[..., :3]; L = rgb @ [0.299, 0.587, 0.114]
warm = (ex[..., 3] > 0) & (rgb[..., 0] > rgb[..., 2] + 30) & (L > 120)          # the day outside: sand and sky
ex[..., :3][warm] = np.clip(np.stack([L[warm] * 0.92 + 6, L[warm] * 0.96 + 10, L[warm] * 1.0 + 22], -1), 0, 255)
Image.fromarray(ex.astype(np.uint8), 'RGBA').save(MO + 'objTentExitDoorSnow.png', optimize=True)

# ---- the hooded man's tent by Vicus Paludis (TENT_INTERIOR_MARSH): the same canvas, pitched on the Marionette Forest's mud; the way out looks on its grey-green day
MARSH_OUT, FOREST = 'frontend/src/assets/tilesets/tent_interior_marsh/', 'frontend/src/assets/tilesets/marionette_forest/'
os.makedirs(MARSH_OUT, exist_ok=True)
for n in ('primary_floor_blob47.png', 'secondary_floor_blob47.png', 'secondary_floor_on_level.png'):
    im = np.array(Image.open(FOREST + n).convert('RGBA')).astype(float)
    im[..., :3] = im[..., :3] * 1.12 + np.array([8, 6, 2])   # (trodden and dry: lighter than outside, in a dim place)
    Image.fromarray(np.clip(im, 0, 255).astype(np.uint8), 'RGBA').save(MARSH_OUT + n, optimize=True)
ex = np.array(Image.open(MO + 'objTentExitDoor.png').convert('RGBA')).astype(float)
ex[..., :3][warm] = np.clip(np.stack([L[warm] * 0.52, L[warm] * 0.6 + 4, L[warm] * 0.5 + 4], -1), 0, 255)
Image.fromarray(ex.astype(np.uint8), 'RGBA').save(MO + 'objTentExitDoorMarsh.png', optimize=True)
print('ok')
