# tools/art/desertFort.py: python3 tools/art/desertFort.py   (from the repository root)
# The desert fort's map objects (structures.js DESERT_FORT), from PixelLab pictures in tools/art/sources/fort_*.png (generate-with-style-v2, styled on
# the village's stable and on one another). Everything stands square to the grid, seen from the front like the walls:
#   objFortPalisade.png    the log wall: 32 frames of 32 x 96, one stake post each, joined to its neighbours like the wooden fence
#                          (fenceConnections.js: frame = N 1 + E 2 + S 4 + W 8, frames 16..31 the same with the logs in another order). A post is the
#                          middle log; a wall running west / east adds a log on that side, so a straight run is three logs to a cell; a wall running
#                          north adds one behind, half a cell up: a north-south run is a single file of stakes, two to a cell, one wall thick.
#                          The logs are cut from fort_palisade.png and toned to the gate's darker wood.
#   objFortGate.png        the gate, 192 x 192 (6 x 6): two log posts, a walkway over the gateway, the doors flung wide and lying back against the
#                          posts, so the middle two columns are clear. Its outer cells are the palisade itself (the straight frame, drawn behind
#                          the posts), so the wall runs on into it without a seam.
#   objFortTower.png       a watchtower, 160 x 192 (5 x 6), centred on the middle cell (it stands over a corner post of the wall)
#   objFortTent.png        a tent, 224 x 160 (7 x 5), its doorway on the middle cell
#   objFortCraftTent.png   the crafting tent, 224 x 192 (7 x 6), its doorway on the middle cell: a striped workshop tent with an anvil and a stove pipe
#   objFortBarricade1/2    spike walls, 128 x 96 (4 x 3)
#   objFortRack.png        a weapon rack, 64 x 64 (2 x 2)
#   objFortTentDoor.png    a tent's doorway (32 x 64, clear: the tent's own picture shows the opening; the door object is what you walk into)
# Run tools/art/speckCheck.py --fix on them after.
import numpy as np
from PIL import Image
SRC = 'tools/art/sources/'
OUT = 'frontend/src/assets/mapObjects/'
load = lambda n: Image.open(SRC + n).convert('RGBA')

def wood_mask(a):
    """the wood of a picture: opaque, darker than the sand, not the sand's yellow"""
    rgb = a[..., :3].astype(float); L = rgb @ [0.299, 0.587, 0.114]
    sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1)
    return (a[..., 3] > 0) & (L < 150) & ~((sat > 0.3) & (L > 110))

def tone_to(a, ref):
    """the wood of `a` moved to the mean and spread of `ref`'s wood, channel by channel (the outlines and the sand stay)"""
    a = a.copy(); m, r = wood_mask(a), wood_mask(ref)
    src = a[..., :3][m].astype(float); dst = ref[..., :3][r].astype(float)
    k = dst.std(0) / np.maximum(src.std(0), 1)
    a[..., :3][m] = np.clip((src - src.mean(0)) * k + dst.mean(0), 0, 255).astype(np.uint8)
    return a

def place(img, w, h, cx=None):
    """cut to its pixels, standing on the bottom row of a w x h sheet, its middle at x = cx (the sheet's middle by default)"""
    img = img.crop(img.getbbox())
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.alpha_composite(img, ((w if cx is None else 2 * cx) // 2 - img.width // 2, h - img.height))
    return out

gate = load('fort_gate.png')   # (the first gate: the palisade's wood is toned to it)

# ---- the palisade, toned to the gate's wood
pal = np.array(load('fort_palisade.png'))
pal = tone_to(pal, np.array(gate))
# the four logs, each from its left outline to its right one (columns of fort_palisade.png)
LOGS = [pal[:, x0:x1 + 1] for x0, x1 in ((8, 18), (20, 31), (33, 43), (45, 55))]
LOGS = [l if l.shape[1] == 11 else np.delete(l, 6, axis=1) for l in LOGS]   # all 11 wide
LOGS += [l[:, ::-1] for l in LOGS]                                          # and mirrored: eight logs
W, H = 32, 96
def stamp(canvas, log, x, dy):
    """a log standing with its foot dy pixels above the bottom of the sheet, its left edge at x"""
    h, w = log.shape[:2]; y = H - h - dy
    im = Image.fromarray(np.ascontiguousarray(log), 'RGBA')
    canvas.alpha_composite(im, (x, y))
ORDERS = ([0, 1, 2, 3, 5], [6, 7, 4, 5, 1])      # (west, middle, east, behind left, behind right) for frames 0..15 and 16..31
def piece(conn, v):
    order = ORDERS[v]
    c = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    n, e, s_, w = conn & 1, conn & 2, conn & 4, conn & 8
    if n:                                             # the wall goes on north: the next stake behind, half a cell up
        stamp(c, LOGS[order[3]], 10, 16)
    if (n or s_) and not (e or w):                    # in a north-south run: one stake, in line with those behind and before it
        stamp(c, LOGS[order[1]], 10, 0)
    else:
        if w: stamp(c, LOGS[order[0]], -1, 0)
        if e: stamp(c, LOGS[order[2]], 21, 0)
        stamp(c, LOGS[order[1]], 10, 0)               # the post
    return c
sheet = Image.new('RGBA', (W * 32, H), (0, 0, 0, 0))
for v in range(2):
    for conn in range(16): sheet.alpha_composite(piece(conn, v), ((v * 16 + conn) * W, 0))
sheet.save(OUT + 'objFortPalisade.png', optimize=True)

# ---- the gate: 192 x 192 (6 x 6), its doors flung wide and lying back flat against the posts, so its two middle columns are clear sand from post
#      to post. Its own stubs of wall cut away and the palisade's straight run drawn in its outer columns, behind the posts.
# (the picture has a sand mound under the posts: it is drawn GATE_DROP lower, cut off at the bottom, so the posts' feet stand on the wall line,
#  as low as the wall's own stakes)
GATE_DROP = 12
src = load('fort_gate_wide.png'); src = src.crop(src.getbbox())
gi = Image.new('RGBA', (192, 192 + GATE_DROP), (0, 0, 0, 0)); gi.alpha_composite(src, ((192 - src.width) // 2, 192 + GATE_DROP - src.height))
g = np.array(gi)[:192]; g[:, :16] = 0; g[:, 176:] = 0
out = Image.new('RGBA', (192, 192), (0, 0, 0, 0))
for x, v in ((0, 0), (160, 1)):
    out.alpha_composite(piece(2 | 8, v), (x, 192 - H))
out.alpha_composite(Image.fromarray(g, 'RGBA'))
out.save(OUT + 'objFortGate.png', optimize=True)

place(load('fort_tower.png'), 160, 192).save(OUT + 'objFortTower.png', optimize=True)
place(load('fort_tent.png'), 224, 160).save(OUT + 'objFortTent.png', optimize=True)
place(load('fort_craft_tent.png'), 224, 192).save(OUT + 'objFortCraftTent.png', optimize=True)
place(load('fort_barricade_1.png'), 128, 96).save(OUT + 'objFortBarricade1.png', optimize=True)
place(load('fort_barricade_2.png'), 128, 96).save(OUT + 'objFortBarricade2.png', optimize=True)
place(load('fort_rack.png'), 64, 64).save(OUT + 'objFortRack.png', optimize=True)
Image.new('RGBA', (32, 64), (0, 0, 0, 0)).save(OUT + 'objFortTentDoor.png', optimize=True)
print('ok')
