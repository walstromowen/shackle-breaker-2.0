# tools/art/hallsProps.py: python3 tools/art/hallsProps.py   (from the repository root)
# The props of the Panzerian halls (generators/hallsGenerator.js, world/hallsPuzzle.js), from PixelLab options in tools/art/sources/halls_<name>_opt<n>.png
# (the numbered sheet: halls_props_options.png). PICK says which option each uses. Each is cropped to its picture and fitted into its cells, standing
# on its bottom row, centred; the wider ones are scaled down by a box filter (pixel art halved keeps its outline that way). Every one is drawn square
# to the viewer, face on or (the Maulwurf) side on, never turned at an angle; options 1 and 2 were three-quarter views and are kept only for the sheet.
# The slag block is painted here, face on (PixelLab would only draw it as a turned cube: slag options 3 to 8).
#   objMaulwurf.png        the Maulwurf, the digging construct (6 x 5 cells)
#   objHallsSlag.png       a block of slag to push (1 x 2)         objHallsPlateSlag.png  the same, pressing its plate
#   objHallsPlate.png      the pressure plate (iron, a tiger cut in it; from the Sand Castle's plate, recoloured)
#   objSlagCrust.png       slag sunk in the lava and cooled: a black crust over the cell, still glowing in its cracks
#   objHallsValve.png      a steam valve (1 x 2)                   objHallsValveOpen.png  turned: steam rising from it
#   objHallsGauge.png      a pressure gauge by the great gate (1 x 2), cold      objHallsGaugeLit.png  its dial lit
#   objHallsAnvil.png      an anvil bolted down in a puzzle room (1 x 1)
#   objHallsBoiler.png (2 x 3), objHallsGears.png (2 x 2), objHallsTiger.png (2 x 3)   the city's furniture
#   objHallsBrazier.png    a brazier of the city (1 x 2): drawn at its own size, so it stays crisp
#   objHallsExit.png       the stairway up out of the halls: the catacombs' own, in the halls' basalt
import numpy as np
from PIL import Image, ImageDraw
SRC, OUT = 'tools/art/sources/', 'frontend/src/assets/mapObjects/'
PICK = {'maulwurf': 3, 'valve': 1, 'gauge': 2, 'anvil': 5, 'boiler': 3, 'gears': 4, 'tiger': 3, 'brazier': 1}

def src(name): return Image.open(f'{SRC}halls_{name}_opt{PICK[name]}.png').convert('RGBA')
def crop(im): return im.crop(im.getbbox())
def shrink(im, k):
    if k >= 1: return im
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    a = np.asarray(im.resize((w, h), Image.BOX)).copy()
    a[..., 3] = np.where(a[..., 3] >= 110, 255, 0)
    return Image.fromarray(a, 'RGBA')
def fit(im, W, H, pad=1, maxw=None):
    im = crop(im)
    k = min((maxw or W - 2 * pad) / im.width, (H - pad) / im.height, 1)
    im = shrink(im, k)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out.alpha_composite(im, ((W - im.width) // 2, H - im.height - pad))
    return out

def slag_block(seed=7):
    rng = np.random.default_rng(seed)
    W, H = 32, 64
    a = np.zeros((H, W, 4), np.float32)
    x0, x1, top, mid, bot = 3, 28, 31, 39, 62
    noise = rng.normal(0, 1, (H, W))
    for y in range(top, bot + 1):
        for x in range(x0, x1 + 1):
            if y < mid:   # the top, lit from above
                v = 0.62 + 0.04 * noise[y, x] + 0.02 * (mid - y)
                c = np.array([78, 68, 70]) * v / 0.62
            else:         # the front, darker toward the floor
                t = (y - mid) / (bot - mid)
                c = np.array([46, 40, 46]) * (1.0 - 0.35 * t) + 6 * noise[y, x]
            a[y, x, :3] = c; a[y, x, 3] = 255
    # chipped corners
    for (y, x) in [(top, x0), (top, x0 + 1), (top, x1), (top + 1, x1), (bot, x0), (bot, x1), (top, x1 - 1)]: a[y, x, 3] = 0
    # the edge where top meets front catches the light
    a[mid, x0:x1 + 1, :3] = [104, 92, 92]
    # cracks: short wandering lines, glowing
    def crack(y, x, n, dy):
        pts = []
        for _ in range(n):
            pts.append((y, x)); y += dy; x += int(rng.integers(-1, 2))
            x = min(max(x, x0 + 1), x1 - 1)
            if not (top + 1 <= y <= bot - 1): break
        return pts
    glow = np.zeros((H, W), bool)
    for y, x, n, dy in [(mid + 1, 9, 9, 1), (mid + 4, 21, 12, 1), (bot - 1, 15, 6, -1), (top + 2, 12, 5, 1), (top + 1, 22, 4, 1)]:
        for p in crack(y, x, n, dy): glow[p] = True
    halo = np.zeros_like(glow)
    for dy, dx in [(0, 1), (0, -1), (1, 0), (-1, 0)]: halo |= np.roll(np.roll(glow, dy, 0), dx, 1)
    halo &= ~glow & (a[..., 3] > 0)
    a[halo, :3] = a[halo, :3] * 0.5 + np.array([150, 40, 10]) * 0.5
    a[glow & (a[..., 3] > 0), :3] = [255, 150, 36]
    for y, x in zip(*np.nonzero(glow)):
        if rng.random() < 0.35: a[y, x, :3] = [255, 222, 120]
    # outline
    op = a[..., 3] > 0
    edge = np.zeros_like(op)
    for dy, dx in [(0, 1), (0, -1), (1, 0), (-1, 0)]: edge |= np.roll(np.roll(op, dy, 0), dx, 1)
    edge &= ~op
    a[edge] = [12, 8, 10, 255]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA')

fit(src('maulwurf'), 192, 160).save(OUT + 'objMaulwurf.png')
slag = slag_block()
slag.save(OUT + 'objHallsSlag.png')
fit(src('brazier'), 32, 64).save(OUT + 'objHallsBrazier.png')
fit(src('valve'), 32, 64).save(OUT + 'objHallsValve.png')
fit(src('gauge'), 32, 64).save(OUT + 'objHallsGauge.png')
fit(src('anvil'), 32, 32).save(OUT + 'objHallsAnvil.png')
fit(src('boiler'), 64, 96).save(OUT + 'objHallsBoiler.png')
fit(src('gears'), 64, 64).save(OUT + 'objHallsGears.png')
fit(src('tiger'), 64, 96).save(OUT + 'objHallsTiger.png')

# the valve turned: steam rising from its top
v = Image.open(OUT + 'objHallsValve.png'); top = v.getbbox()[1]
d = ImageDraw.Draw(v)
for k, (dx, dy, r) in enumerate([(0, -3, 3), (-2, -7, 3), (2, -11, 4), (-1, -16, 4), (1, -21, 3)]):
    al = 170 - k * 25
    d.ellipse([16 + dx - r, top + dy - r, 16 + dx + r, top + dy + r], fill=(225, 225, 230, al))
v.save(OUT + 'objHallsValveOpen.png')

# the gauge lit: its dial glows amber
g = np.asarray(Image.open(OUT + 'objHallsGauge.png')).astype(np.float32)
L = g[..., :3] @ np.array([0.299, 0.587, 0.114])
face = (g[..., 3] > 0) & (L > 170)
g[face, :3] = g[face, :3] * np.array([1.0, 0.82, 0.45]) + np.array([30, 10, 0])
Image.fromarray(np.clip(g, 0, 255).astype(np.uint8), 'RGBA').save(OUT + 'objHallsGaugeLit.png')

# the plate: the Sand Castle's, in iron
def recolour(path, lo, hi):
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32)
    L = a[..., :3] @ np.array([0.299, 0.587, 0.114]) / 255
    for ch in range(3): a[..., ch] = lo[ch] + (hi[ch] - lo[ch]) * L
    return a
plate = recolour(OUT + 'objSandPlate.png', (14, 14, 18), (150, 150, 160))
Image.fromarray(np.clip(plate, 0, 255).astype(np.uint8), 'RGBA').save(OUT + 'objHallsPlate.png')
# the slag pressing it: the plate (sunk, darker) under the block, which stands a pixel lower
ps = Image.new('RGBA', (32, 64), (0, 0, 0, 0))
pl = Image.fromarray(np.clip(plate * np.array([0.8, 0.8, 0.8, 1]), 0, 255).astype(np.uint8), 'RGBA')
ps.alpha_composite(pl, (0, 32))
ps.alpha_composite(slag, (0, 1))
ps.save(OUT + 'objHallsPlateSlag.png')

# the crust: an irregular slab of black slag over the cell, cracks still glowing
rng = np.random.default_rng(5)
yy, xx = np.mgrid[0:32, 0:32]
ang = np.arctan2(yy - 15.5, xx - 15.5)
rr = 15 + 1.2 * np.sin(5 * ang + 1) + 0.8 * np.sin(9 * ang + 2)
inside = np.hypot(xx - 15.5, yy - 15.5) * np.maximum(1, 0.0 + 1) <= rr + 2.5
inside &= (xx >= 0) & (yy >= 0)
crust = np.zeros((32, 32, 4), np.float32)
tone = 28 + 22 * rng.random((32, 32))
crust[..., 0], crust[..., 1], crust[..., 2] = tone + 6, tone * 0.85, tone * 0.8
crack = np.zeros((32, 32), bool)
for k in range(4):
    x, y = rng.uniform(6, 26), rng.uniform(6, 26)
    a = rng.uniform(0, 2 * np.pi)
    for s in range(14):
        a += rng.normal(0, 0.5); x += np.cos(a); y += np.sin(a)
        if 0 <= int(x) < 32 and 0 <= int(y) < 32: crack[int(y), int(x)] = True
crust[crack, :3] = (240, 110, 20)
edge = inside & ~np.roll(inside, 1, 0) | inside & ~np.roll(inside, -1, 0) | inside & ~np.roll(inside, 1, 1) | inside & ~np.roll(inside, -1, 1)
crust[edge, :3] = (14, 9, 8)
crust[..., 3] = np.where(inside, 255, 0)
Image.fromarray(crust.astype(np.uint8), 'RGBA').save(OUT + 'objSlagCrust.png')

# the way out: the catacombs' stairway, its stone the halls' basalt
ex = recolour(OUT + 'objCatacombsExit.png', (8, 6, 6), (128, 104, 88))
Image.fromarray(np.clip(ex, 0, 255).astype(np.uint8), 'RGBA').save(OUT + 'objHallsExit.png')
print('ok')

# the hatch open (HALLS_HATCH_OPEN): its lid swung up and back (squashed against the top of the picture), and where it lay a round shaft
# going down, a ladder's rungs in it and the warm glow of the halls at its bottom
h = Image.open(OUT + 'objHallsHatch.png').convert('RGBA')
op = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
bb = h.getbbox()
lid = h.crop(bb)
d = ImageDraw.Draw(op)
cx, cy, rx, ry = 32, 38, 22, 17
d.ellipse([cx - rx - 3, cy - ry - 3, cx + rx + 3, cy + ry + 3], fill=(58, 60, 66, 255), outline=(10, 10, 12, 255))   # the iron collar
d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(10, 7, 6, 255))                                               # the shaft
for k, (r, a) in enumerate([(12, 90), (8, 130), (4, 170)]):
    d.ellipse([cx - r, cy + 6 - r * 0.6, cx + r, cy + 6 + r * 0.6], fill=(200, 80, 20, a))                            # the glow far below
for y in range(cy - ry + 5, cy + ry - 3, 5):
    d.line([cx - 7, y, cx + 7, y], fill=(120, 96, 70, 255))                                                           # the rungs
d.line([cx - 8, cy - ry + 2, cx - 8, cy + ry - 3], fill=(90, 70, 52, 255)); d.line([cx + 8, cy - ry + 2, cx + 8, cy + ry - 3], fill=(90, 70, 52, 255))
lid = lid.resize((lid.width - 6, max(8, lid.height // 3)), Image.NEAREST)
op.alpha_composite(lid, ((64 - lid.width) // 2, 1))
op.save(OUT + 'objHallsHatchOpen.png')
print('hatch ok')
