"""Style pilot, step 3: a mock game screen (14 x 10 tiles of 32 px, 1:1) in look 17, from the pilot's own assets: the grass-to-dirt corner tile set
(pilot/tiles/grid.png: tile = TL*8 + TR*4 + BL*2 + BR*1, 1 = grass), the cottage, dead trees, gibbet, boulders, barrels and crates (picks below),
and the hooded traveller (the game's own map sprite, its colours put onto the palette). Beside it, the same layout with today's assets
(ground approximated: plain tiles, no edges). Writes pilot/mock_after.png, pilot/mock_before.png and pilot/mock_compare.png."""
import os, json
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(f'{D}/../../../..')
A = f'{ROOT}/frontend/src/assets'; P = f'{D}/pilot'
W, H, T = 14, 10, 32
PICK = {'cottage': 4, 'dead_tree': 2, 'dead_tree_b': 4, 'gibbet': 2, 'boulder': [9, 12, 5], 'barrel': [3, 9], 'crate': [4, 10]}
PALETTE = [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in json.load(open(f'{D}/palette17.json'))]

# the ground: which vertices are dirt (a road along the bottom third, stepping up a row, and a spur to the cottage's door)
dirt = set()
for x in range(W + 1):
    r0 = 7 if x < 5 else 6
    dirt |= {(x, r0), (x, r0 + 1)}
for y in range(5, 7): dirt |= {(10, y), (11, y)}
grid = Image.open(f'{P}/tiles/grid.png').convert('RGBA')
tile = lambda m: grid.crop(((m % 4) * T, (m // 4) * T, (m % 4) * T + T, (m // 4) * T + T))
g = lambda x, y: 0 if (x, y) in dirt else 1
after = Image.new('RGBA', (W * T, H * T))
for ty in range(H):
    for tx in range(W):
        after.paste(tile(g(tx, ty) * 8 + g(tx + 1, ty) * 4 + g(tx, ty + 1) * 2 + g(tx + 1, ty + 1)), (tx * T, ty * T))

def on_palette(im):
    a = np.asarray(im.convert('RGBA')).astype(np.int32); pal = np.array(PALETTE)
    rgb = a[..., :3] * 0.8   # graded down a little, as the scene is
    d = ((rgb[..., None, :] - pal[None, None]) ** 2).sum(-1)
    out = pal[d.argmin(-1)]
    return Image.fromarray(np.dstack([out, a[..., 3]]).astype(np.uint8), 'RGBA')
hero = Image.open(f'{A}/sprites/hooded_stranger/hooded_stranger_sprite.png').convert('RGBA').crop((0, 0, 64, 64))

def layout(get):
    """(image, x, y) for each thing, by its picture from get(kind, n)"""
    L = [('cottage', 0, 256, 0), ('dead_tree', 0, 24, 8), ('dead_tree_b', 0, 330, 226), ('gibbet', 0, 168, 96),
         ('boulder', 0, 150, 40), ('boulder', 1, 24, 150), ('boulder', 2, 300, 280), ('barrel', 0, 226, 128), ('barrel', 1, 418, 132),
         ('crate', 0, 418, 100), ('crate', 1, 232, 150), ('hero', 0, 96, 188)]
    out = [(get(k, i), x, y) for k, i, x, y in L]
    return sorted([o for o in out if o[0] is not None], key=lambda o: o[2] + o[0].height)
def new(kind, i):
    if kind == 'hero': return on_palette(hero)
    n = PICK[kind]; n = n[i] if isinstance(n, list) else n
    return Image.open(f"{P}/{kind.replace('_b', '')}_{n}.png").convert('RGBA')
OLD = {'cottage': 'objAbandonedHouse1.png', 'dead_tree': 'objDeadTree.png', 'dead_tree_b': 'objDeadTree.png', 'boulder': 'objBoulder1.png',
       'barrel': 'objBarrel.png', 'crate': 'objCrate.png', 'gibbet': None}
def old(kind, i):
    if kind == 'hero': return hero
    return Image.open(f'{A}/mapObjects/{OLD[kind]}').convert('RGBA') if OLD.get(kind) else None
for im, x, y in layout(new): after.alpha_composite(im, (x, y))

# before: today's grass and dirt (a full tile of each from the plains' ground sheets), hard-edged
def full_tile(path):
    s = Image.open(path).convert('RGBA'); best = None
    for ty in range(0, s.height, T):
        for tx in range(0, s.width, T):
            t = s.crop((tx, ty, tx + T, ty + T)); a = np.asarray(t)
            if a[..., 3].min() < 255: continue
            v = a[..., :3].astype(float).std()
            if best is None or v < best[0]: best = (v, t)
    return best[1]
og, od = full_tile(f'{A}/tilesets/plains/primary_floor_blob47.png'), full_tile(f'{A}/tilesets/plains/secondary_floor_blob47.png')
before = Image.new('RGBA', (W * T, H * T))
for ty in range(H):
    for tx in range(W):
        n = sum(g(tx + dx, ty + dy) for dx in (0, 1) for dy in (0, 1))
        before.paste(og if n >= 2 else od, (tx * T, ty * T))
for im, x, y in layout(old): before.alpha_composite(im, (x, y))

after.save(f'{P}/mock_after.png'); before.save(f'{P}/mock_before.png')
S = 2; cw, ch = W * T * S, H * T * S
cmp = Image.new('RGB', (cw * 2 + 30, ch + 40), (24, 24, 28)); d = ImageDraw.Draw(cmp)
d.text((10, 10), 'Today (current assets, ground approximated)', fill=(235, 235, 235)); d.text((cw + 20, 10), 'Look 17 (pilot assets)', fill=(235, 235, 235))
cmp.paste(before.convert('RGB').resize((cw, ch), Image.NEAREST), (10, 30)); cmp.paste(after.convert('RGB').resize((cw, ch), Image.NEAREST), (cw + 20, 30))
cmp.save(f'{P}/mock_compare.png'); print(cmp.size)
