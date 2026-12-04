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
#                          the posts), its wood is toned to the stakes' and the wall's rope bands go on round its posts, so the wall runs on into
#                          it without a seam.
#   objFortTower.png       a watchtower, 160 x 192 (5 x 6), centred on the middle cell (it stands over a corner post of the wall)
#   objFortTent.png        a tent, 160 x 128 (5 x 4), its doorway on the middle cell
#   objFortCraftTent.png   the crafting tent, 224 x 160 (7 x 5), its doorway on the middle cell: a striped workshop tent with an anvil and a stove pipe
#                          (the tents and the war machines scaled down from their pictures to the player's size: a person stands a tile and a half tall)
#   objFortBarricade1/2    spike wall segments, 64 x 64 (2 x 2; laid in runs), slim stakes at the game's scale
#   objFortRack.png        a weapon rack, 64 x 64 (2 x 2), seen square from the front
#   objFortBallista1/2     ballistas (aiming north), 96 x 96 (3 x 3), and objFortTrebuchet.png a trebuchet, 128 x 160 (4 x 5): seen square from the front, their wood
#                          the wall's
#   objFortTentDoor.png    a tent's doorway (32 x 64, clear: the tent's own picture shows the opening; the door object is what you walk into)
# Their shadows are drawn by the game (`shadow` on their map objects). Run tools/art/speckCheck.py --fix on them after.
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

def match_wood(a, ref):
    """the wood of `a` given exactly the wood colours of `ref`: each channel's values mapped through the two pictures' cumulative histograms, so
    the darkest of a's wood becomes the darkest of ref's, its middle ref's middle, and so on (the outlines and the sand stay)"""
    a = a.copy(); m, r = wood_mask(a), wood_mask(ref)
    src = a[..., :3][m].astype(float); dst = ref[..., :3][r].astype(float)
    # rank by lightness, so a pixel keeps its place in the light and takes the colour ref has at that place
    Ls, Ld = src @ [0.299, 0.587, 0.114], dst @ [0.299, 0.587, 0.114]
    q = np.argsort(np.argsort(Ls)) / max(len(Ls) - 1, 1)
    order = np.argsort(Ld)
    pick = order[np.clip((q * (len(Ld) - 1)).round().astype(int), 0, len(Ld) - 1)]
    a[..., :3][m] = np.clip(dst[pick] * 0.85 + src * 0.15 * (dst[pick].mean() / max(src.mean(), 1)), 0, 255).astype(np.uint8)
    return a

def tone_to(a, ref):
    """the wood of `a` moved to the mean and spread of `ref`'s wood, channel by channel (the outlines and the sand stay)"""
    a = a.copy(); m, r = wood_mask(a), wood_mask(ref)
    src = a[..., :3][m].astype(float); dst = ref[..., :3][r].astype(float)
    k = dst.std(0) / np.maximum(src.std(0), 1)
    a[..., :3][m] = np.clip((src - src.mean(0)) * k + dst.mean(0), 0, 255).astype(np.uint8)
    return a

def place(img, w, h, cx=None, shrink=False):
    """cut to its pixels, standing on the bottom row of a w x h sheet, its middle at x = cx (the sheet's middle by default); `shrink`: first
    scaled down (box-filtered, hard-edged) to fit the sheet whole"""
    img = img.crop(img.getbbox())
    if shrink:
        k = min(w / img.width, h / img.height, 1)
        img = img.resize((round(img.width * k), round(img.height * k)), Image.BOX)
        a = np.array(img); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0); img = Image.fromarray(a, 'RGBA')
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
g = np.array(gi)[:192]; g[:, :12] = 0; g[:, 180:] = 0     # (only the picture's own stubs of wall: the posts run from 12 to 179)
# one with the wall: the gate's wood toned to the stakes' own, and the wall's two rope bands carried on round its posts at the same heights
g = match_wood(g, np.array(sheet))
pal_frame = np.array(sheet)[:, 10 * W:11 * W]          # the straight run (W + E)
for top, bot in ((H - 44, H - 40), (H - 13, H - 10)):
    rope = pal_frame[top:bot + 1, 13:16]                # a little of the band on the middle log
    for y in range(top, bot + 1):
        gy = 192 - H + y
        for x0, x1 in ((12, 34), (158, 180)):           # the two posts (not the doors beside them)
            for x in range(x0, x1):
                if g[gy, x, 3] > 0 and wood_mask(g[gy:gy + 1, x:x + 1])[0, 0]:
                    g[gy, x, :3] = rope[y - top, (x - x0) % 3, :3]
out = Image.new('RGBA', (192, 192), (0, 0, 0, 0))
for x, v in ((0, 0), (160, 1)):
    out.alpha_composite(piece(2 | 8, v), (x, 192 - H))
out.alpha_composite(Image.fromarray(g, 'RGBA'))
out.save(OUT + 'objFortGate.png', optimize=True)

place(load('fort_tower.png'), 160, 192).save(OUT + 'objFortTower.png', optimize=True)
place(load('fort_tent.png'), 160, 128, shrink=True).save(OUT + 'objFortTent.png', optimize=True)
place(load('fort_craft_tent.png'), 224, 160, shrink=True).save(OUT + 'objFortCraftTent.png', optimize=True)
place(load('fort_barricade_1.png'), 64, 64).save(OUT + 'objFortBarricade1.png', optimize=True)
place(load('fort_barricade_2.png'), 64, 64).save(OUT + 'objFortBarricade2.png', optimize=True)
place(load('fort_rack.png'), 64, 64).save(OUT + 'objFortRack.png', optimize=True)
# the war machines, their wood matched to the wall's like the gate's
for n, w, h in (('ballista_1', 96, 96), ('ballista_2', 96, 96), ('trebuchet', 128, 160)):
    im = Image.fromarray(match_wood(np.array(place(load(f'fort_{n}.png'), w, h, shrink=True)), np.array(sheet)), 'RGBA')
    im.save(OUT + 'objFort' + ''.join(p.capitalize() for p in n.split('_')) + '.png', optimize=True)
Image.new('RGBA', (32, 64), (0, 0, 0, 0)).save(OUT + 'objFortTentDoor.png', optimize=True)
print('ok')
