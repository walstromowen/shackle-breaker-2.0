# tools/art/sandCastlePuzzle.py: python3 tools/art/sandCastlePuzzle.py   (from the repository root)
# The Sand Castle's block puzzle pieces, drawn in the castle's sandstone (world/sandCastlePuzzle.js):
#   objSandBlock.png       the pushable statue: a hooded knight on its plinth, his face a void under the cowl like the Calcified Crusader's and the
#                          Sand Stalkers' (32 x 64: one cell, standing up into the cell above), from the PixelLab statue in
#                          tools/art/sources/sand_castle_statue_hooded_small.png, its plinth narrowed to fit the cell
#   objSandPlate.png       a pressure plate set into the floor (32 x 32): a raised square slab, a sun glyph cut into it
#   objSandPlateBlock.png  the statue standing on the plate, pressed down level with the floor (32 x 64)
#   objSandStatue.png      the great hooded knight flanking the way north out of the great hall, hands on his planted sword (96 x 128: three cells
#                          wide, four tall), from tools/art/sources/sand_castle_statue_hooded_large.png
#   objSandPillar.png      a ruined sandstone column (64 x 128: two cells wide, four tall, standing on its bottom row), from the PixelLab column in
#                          tools/art/sources/sand_castle_pillar.png
#   objSandCastleGateway.png  nothing to see (64 x 32): the castle's gateway is painted into the castle; this only marks the way in
import numpy as np
from PIL import Image
OUT = 'frontend/src/assets/mapObjects/'
LIGHT, MID, DARK, DEEP = np.array([234, 200, 146]), np.array([196, 152, 94]), np.array([138, 96, 54]), np.array([70, 44, 22])

def blank(w, h): return np.zeros((h, w, 4), np.uint8)
def px(a, x, y, c, al=255):
    if 0 <= x < a.shape[1] and 0 <= y < a.shape[0]: a[y, x, :3] = np.clip(c, 0, 255); a[y, x, 3] = al
# the halls' floor stone (its median colour, from the flagstone sheet): the plate is cut from the same stone, a shade paler
_fl = np.array(Image.open('frontend/src/assets/tilesets/sand_castle_interior/primary_floor_blob47.png').convert('RGBA'))[0:32, 192:224].reshape(-1, 4)
STONE = np.median(_fl[_fl[:, 3] > 0][:, :3].astype(float), axis=0)
OCHRE = np.array([150, 82, 36])

def grain(c, x, y, k=0.06):
    h = ((x * 73856093) ^ (y * 19349663)) & 0xff
    return c * (1 + k * (h / 255 * 2 - 1))

def plate(a, oy, pressed=False):
    """a low slab set flush into the floor, seen from above like the catacombs' plates but made to be found: paler than the flagstones round it,
    a dark groove all round, a bevel lit top-left and shaded bottom-right, and a sun cut into it with an ochre eye. Pressed, it sinks: the slab
    darkens, the bevel's light is gone, its shadow falls inside the groove top-left, and the sun's cut fills with shadow."""
    lo, hi = 4, 27                                                    # the slab: 24 x 24 inside its groove
    base = STONE * (0.94 if pressed else 1.22)
    for y in range(lo - 1, hi + 2):
        for x in range(lo - 1, hi + 2):
            if not (lo <= x <= hi and lo <= y <= hi):
                px(a, x, oy + y, DEEP * 0.75); continue          # the groove
            c, e = base, min(x - lo, y - lo)                         # e: how far in from the top-left rim
            f = min(hi - x, hi - y)                                  #    and from the bottom-right
            if not pressed:
                if e == 0: c = base * 1.16
                elif e == 1: c = base * 1.07
                if f == 0: c = base * 0.66
                elif f == 1: c = base * 0.82
            else:
                if e == 0: c = base * 0.6
                elif e == 1: c = base * 0.78
            px(a, x, oy + y, grain(c, x, y))
    if not pressed:                                                   # its shadow, cast past the groove bottom and right
        for i in range(lo, hi + 3):
            px(a, i, oy + hi + 2, (30, 18, 8), 90); px(a, hi + 2, oy + i, (30, 18, 8), 90)
    # the sun: a ring and eight rays cut deep, an ochre eye, the cut's lower lip catching the light
    cx, cy = 16, oy + 16
    ring = [(dx, dy) for dx in range(-5, 6) for dy in range(-5, 6) if 12 <= dx * dx + dy * dy <= 22]
    rays = [(0, -8), (0, -7), (0, 7), (0, 8), (-8, 0), (-7, 0), (7, 0), (8, 0), (-6, -6), (6, -6), (-6, 6), (6, 6), (-5, -5), (5, -5), (-5, 5), (5, 5)]
    eye = [(dx, dy) for dx in range(-2, 3) for dy in range(-2, 3) if dx * dx + dy * dy <= 4]
    cut = ring + rays
    for (dx, dy) in cut: px(a, cx + dx, cy + dy, DEEP * (0.6 if pressed else 0.9))
    for (dx, dy) in eye: px(a, cx + dx, cy + dy, OCHRE * (0.6 if pressed else 1.0) * (1.15 if dy < 0 else 1.0))
    if not pressed:
        for (dx, dy) in cut:
            if (dx, dy + 1) not in cut and (dx, dy + 1) not in eye and dy >= 0 and abs(dx) <= 6: px(a, cx + dx, cy + dy + 1, base * 1.18)

def crisp(a):
    """PixelLab's background removal leaves cold specks on a sprite's edge (white, grey: nothing in sandstone is cold). Specks on the edge go,
    those inside take the colour of their warm neighbours; then every light pixel on the silhouette's edge is darkened to the sprite's own
    outline colour (its darkest warm tone), so the outline is one crisp line all round."""
    a = a.copy().astype(np.int32)
    op = lambda: a[..., 3] > 0
    def edge(o):
        e = np.zeros_like(o)
        e[1:] |= ~o[:-1]; e[:-1] |= ~o[1:]; e[:, 1:] |= ~o[:, :-1]; e[:, :-1] |= ~o[:, 1:]
        e[0] = e[-1] = True; e[:, 0] = e[:, -1] = True
        return o & e
    L = lambda: (a[..., 0] * 299 + a[..., 1] * 587 + a[..., 2] * 114) // 1000
    for _ in range(3):
        o = op(); cold = o & (a[..., 2] >= a[..., 0] - 12) & (L() > 70)
        a[cold & edge(o), 3] = 0
    o = op(); cold = o & (a[..., 2] >= a[..., 0] - 12) & (L() > 70)
    for y, x in zip(*np.where(cold)):
        nb = [a[j, i, :3] for j, i in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1))
              if 0 <= j < a.shape[0] and 0 <= i < a.shape[1] and a[j, i, 3] > 0 and a[j, i, 2] < a[j, i, 0] - 12]
        if nb: a[y, x, :3] = np.median(nb, axis=0)
    o = op(); warm = o & (a[..., 2] < a[..., 0] - 12); lum = L()
    dark = a[warm & (lum <= np.percentile(lum[warm], 3))][:, :3].mean(axis=0)
    a[edge(o) & (lum > 75), :3] = dark
    return a.astype(np.uint8)

def statue():
    # the PixelLab statue is 36 wide at its plinth: drop four plinth-only columns (two each side, inside its outline) so the knight stays whole;
    # his plinth then stands on the sheet's bottom row
    a = np.array(Image.open('tools/art/sources/sand_castle_statue_hooded_small.png').convert('RGBA'))
    keep = [14, 15, 16] + list(range(19, 45)) + [47, 48, 49]
    return crisp(np.ascontiguousarray(np.roll(a[:, keep], 1, axis=0)))

def great_statue():
    # 75 x 123 on its 128 canvas: centred on a 96 x 128 sheet, standing on its bottom row
    im = Image.open('tools/art/sources/sand_castle_statue_hooded_large.png').convert('RGBA')
    im = im.crop(im.getbbox())
    out = Image.new('RGBA', (96, 128), (0, 0, 0, 0)); out.alpha_composite(im, ((96 - im.width) // 2, 128 - im.height))
    return Image.fromarray(crisp(np.array(out)), 'RGBA')

def pillar():
    # 66 wide at the tips of its base: trim a sliver of base off each side; the column stands on the bottom of the sheet
    a = np.array(Image.open('tools/art/sources/sand_castle_pillar.png').convert('RGBA'))[:, 32:96]
    return crisp(np.ascontiguousarray(np.roll(a, 1, axis=0)))

st = statue()
Image.fromarray(st, 'RGBA').save(OUT + 'objSandBlock.png')
Image.fromarray(pillar(), 'RGBA').save(OUT + 'objSandPillar.png')
great_statue().save(OUT + 'objSandStatue.png')
p = blank(32, 32); plate(p, 0); Image.fromarray(p, 'RGBA').save(OUT + 'objSandPlate.png')
pb = blank(32, 64); plate(pb, 32, pressed=True)
sunk = blank(32, 64); sunk[2:] = st[:-2]                                 # two pixels down into the pressed plate
pbi = Image.fromarray(pb, 'RGBA'); pbi.alpha_composite(Image.fromarray(sunk, 'RGBA')); pbi.save(OUT + 'objSandPlateBlock.png')
Image.fromarray(blank(64, 32), 'RGBA').save(OUT + 'objSandCastleGateway.png')
print('ok')
