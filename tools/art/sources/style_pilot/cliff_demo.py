"""Cliff demo v2: the tiling demo's map with cliffs drawn the new way, and a stair.
  - the rock face uses the fine rock texture (stones a few px tall), its strata following the edge
  - top edge: the level's outline with rounded corners, wavering a few px along world x; the grass of the level hangs over the lip in
    places, with a crisp dark line under it and a lit lip on the rock
  - bottom edge: the foot wavers too, rubble lies along it, and the face throws a flat shadow of uneven length onto the ground
  - face shading in steps: lit under the lip, darker toward the foot
  - a stone stair cut into the face (2 cells wide), with a path to its top and from its foot to the road
Everything is a function of world position, so nothing repeats on a tile beat.
    python3 cliff_demo.py   -> pilot/cliff_after.png, pilot/cliff_compare.png, pilot/cliff_stair_zoom.png
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import tiling_demo as td
from tiling_demo import noise, world, tex, T, W, H, PW, PH, dist
from objfx import place
from mock import on_palette, hero
P = td.P
tex['rockfine'] = np.asarray(Image.open(f'{td.D}/textures/rockfine.png').convert('RGB'))
rng = np.random.default_rng(21)
import sys
FACE = int(sys.argv[1]) if len(sys.argv) > 1 else 44   # face height (the game's own: ~44 px)
TAG = '' if FACE == 44 else f'_{FACE}'
xs = np.arange(PW)

def n1(cell, seed):
    """1-D smooth noise over world x, 0..1"""
    return noise(cell * 3, PW, cell, seed)[cell]

# the level's edge row per column (cells), as the game stores it
edge = np.array([3] * 13 + [4] * 7 + [5] * 6)
top_cells = np.repeat(edge * T, T).astype(np.float32)
k = np.ones(9) / 9; top_s = np.convolve(np.pad(top_cells, 4, mode='edge'), k, 'valid')      # rounded corners, a few px
top = np.round(top_s + (n1(22, 1) - 0.5) * 6 + (n1(6, 2) - 0.5) * 2).astype(int)
bot = np.round(top_s + FACE + (n1(16, 3) - 0.5) * 7).astype(int)
shadow_len = np.round(8 + n1(30, 4) * 6).astype(int)
overhang = np.clip(np.round(n1(9, 5) * 7 - 2.5), 0, 4).astype(int)

# the stair: cells 5-6 of the left part, a flat top, 6 steps down to the foot
SX0, SX1 = 5 * T + 6, 7 * T - 6
st_top = int(round(top_s[(SX0 + SX1) // 2])); st_bot = st_top + FACE + 2; NSTEP = max(5, round(FACE / 8))
stair = (xs >= SX0) & (xs < SX1)

# the paths: to the stair's top (on the level) and from its foot to the road
yy, xx = td.yy, td.xx
path_up = np.array([[6.0, -1], [6.1, 1.6], [6.0, 3.0]]) * T
path_dn = np.array([[6.0, 4.6], [6.3, 6.2], [6.6, 7.6]]) * T
rd = np.minimum.reduce([dist(xx, yy, td.road), dist(xx, yy, td.spur) + 6, dist(xx, yy, path_up) + 10, dist(xx, yy, path_dn) + 10])
cx, cy = (np.arange(W) + 0.5) * T, (np.arange(H) + 0.5) * T
dirt_cell = rd[cy.astype(int)[:, None], cx.astype(int)[None, :]] < 1.15 * T

def ground(ox=0, oy=0):
    macro = noise(PH, PW, 160, 3); clump = noise(PH, PW, 7, 11); fine = rng.random((PH, PW))
    pick = macro + (clump - 0.5) * 0.3 > 0.55
    g = np.where(pick[..., None], world(tex['grass_b'], PH, PW, ox, oy), world(tex['grass'], PH, PW, ox, oy))
    m = np.asarray(Image.fromarray((dirt_cell * 255).astype(np.uint8)).resize((PW, PH), Image.BILINEAR), np.float32) / 255
    m = m + (noise(PH, PW, 12, 5) - 0.5) * 0.55 + (fine - 0.5) * 0.12
    dm = m > 0.5
    out = np.where(dm[..., None], world(tex['dirt'], PH, PW, ox, oy), g)
    e = dm & ~(np.roll(dm, 1, 0) & np.roll(dm, -1, 0) & np.roll(dm, 1, 1) & np.roll(dm, -1, 1))
    out[e] = (out[e] * 0.6).astype(np.uint8)
    return out

def darken(img, mask, f): img[mask] = np.clip(img[mask] * f, 0, 255).astype(np.uint8)
def toward(img, mask, rgb, a): img[mask] = (img[mask] * (1 - a) + np.array(rgb) * a).astype(np.uint8)

def render():
    out = ground()
    up = ground(211, 97)
    Y = yy.astype(int); X = xx.astype(int)
    TOP, BOT = top[None, :], bot[None, :]
    # the face's shadow on the ground (not under the stair: its steps stand on the ground)
    sh = (Y >= BOT) & (Y < BOT + shadow_len[None, :]) & ~stair[None, :]
    darken(out, sh, 0.62); darken(out, (Y >= BOT) & (Y < BOT + 2) & ~stair[None, :], 0.7)
    # the face
    face = (Y >= TOP) & (Y < BOT)
    rk = tex['rockfine'][(Y - np.round(top_s).astype(int)[None, :]) % 256, X % 256].astype(np.float32)
    t = (Y - TOP) / np.maximum(1, BOT - TOP)
    dith = (noise(PH, PW, 3, 9) - 0.5) * 0.12
    tt = t + dith
    mult = np.select([tt < 0.12, tt < 0.5, tt < 0.8], [1.12, 1.0, 0.86], 0.72)
    out = np.where(face[..., None], np.clip(rk * mult[..., None], 0, 255).astype(np.uint8), out)
    darken(out, face & (Y >= BOT - 1), 0.55)                                     # the foot's crease
    toward(out, (Y == TOP) | (Y == TOP + 1), (160, 156, 128), 0.45)              # the lit lip
    # the level on top, its grass hanging over the lip in places, a crisp shadow line under the overhang
    level = Y < TOP + overhang[None, :] * (~stair[None, :])
    out = np.where(level[..., None], up, out)
    ol = (Y == TOP + overhang[None, :]) & (overhang[None, :] > 0) & ~stair[None, :]
    darken(out, ol, 0.35)
    # rubble along the foot
    img = Image.fromarray(out); d = ImageDraw.Draw(img)
    stones = []
    heap = n1(40, 12)                                   # rubble lies in heaps, with bare stretches between
    for x in range(0, PW, 2):
        if SX0 - 8 <= x < SX1 + 8 or rng.random() > heap[x] ** 2.2 * 0.55: continue
        big = rng.random() < 0.15
        w = int(rng.integers(6, 10)) if big else int(rng.integers(2, 6)); h = max(2, int(w * rng.uniform(0.5, 0.75)))
        y = int(bot[x] + rng.integers(-h, 3 if big else 5))
        stones.append((x, y, w, h))
    STONE = [(58, 55, 48), (72, 68, 58), (88, 83, 70), (104, 98, 82)]
    for x, y, w, h in sorted(stones, key=lambda s: s[1]):
        c = STONE[int(rng.integers(len(STONE)))]
        d.ellipse([x + 1, y + 1, x + w + 1, y + h + 1], fill=(14, 15, 18))           # its shadow, lower right
        d.ellipse([x, y, x + w, y + h], fill=c, outline=(22, 22, 24))
        if w > 3: d.line([(x + 1, y + 1), (x + w // 2, y + 1)], fill=tuple(min(255, v + 34) for v in c))
    # dry tufts growing up against the foot and over the lip
    TUFT = [(46, 44, 26), (62, 58, 32), (80, 74, 40)]
    for x in range(0, PW, 3):
        for yb, p in ((bot[x] + 2, 0.22), (top[x] + overhang[x] + 1, 0.12)):
            if SX0 - 4 <= x < SX1 + 4 or rng.random() > p: continue
            hgt = int(rng.integers(3, 7)); c = TUFT[int(rng.integers(3))]
            for b in range(int(rng.integers(2, 5))):
                dx = int(rng.integers(-2, 3)); d.line([(x, yb), (x + dx, yb - hgt + abs(dx))], fill=c)
    out = np.asarray(img).copy()
    # the stair
    rows = np.linspace(st_top, st_bot, NSTEP + 1).round().astype(int)
    rkS = tex['rockfine']
    dirtT = tex['dirt']
    for k in range(NSTEP):
        y0, y1 = rows[k], rows[k + 1]
        flare = round(k * 3 / NSTEP)                  # the lower steps come a little wider out of the cut
        j0, j1 = SX0 - flare + int(rng.integers(-1, 2)), SX1 + flare + int(rng.integers(-1, 2))
        for y in range(y0, y1 + (2 if k == NSTEP - 1 else 0)):
            r = y - y0
            seg = slice(j0, j1)
            cols = np.arange(j0, j1)
            src = rkS[(y * 3 + 40) % 256, cols % 256].astype(np.float32)
            worn = np.exp(-((cols - (SX0 + SX1) / 2) / ((SX1 - SX0) * 0.3)) ** 2)[:, None]   # feet wear the middle, dirt gathers there
            # seen from above, a tread shows deeper than its riser; treads are dressed stone (flat, a little grain), risers the rock's own face
            grain = (rng.random((len(cols), 1)) - 0.5) * 10
            stone = np.array([98, 90, 70]) + grain
            tread = stone * (1 - 0.55 * worn) + dirtT[y % 512, cols % 512] * 0.55 * worn
            smooth = src * 0.3 + src.mean(0) * 0.7
            if r == 0:                                                       # the lit nose, chipped here and there
                col = np.where((rng.random(len(cols)) < 0.1)[:, None], smooth * 0.7, np.array([142, 134, 106]) + grain)
            elif r < 4: col = tread                                          # the tread
            elif y == y1 - 1: col = np.array([28, 27, 26]) + grain * 0      # the crease at the riser's foot
            else: col = smooth * 0.8                                         # the riser
            out[y, seg] = np.clip(col, 0, 255).astype(np.uint8)
    # the cheeks: the cut edges of the face, and the left wall's shadow over the steps
    cut = (Y >= st_top) & (Y < st_bot + 2)
    # the cut's side walls: the left faces away from the light (dark, and it shades the steps beside it), the right faces it (lit)
    ch = cut & (Y < st_bot - 6)
    darken(out, ch & (X >= SX0 - 1) & (X < SX0 + 2), 0.42)
    darken(out, cut & (X >= SX0 + 2) & (X < SX0 + 7) & (Y < st_bot - 2), 0.72)
    toward(out, ch & (X >= SX1 - 3) & (X < SX1), (128, 122, 100), 0.35)
    darken(out, ch & (X == SX1), 0.4)
    return Image.fromarray(out).convert('RGBA')

if __name__ == '__main__':
    a = render()
    # for scale: the player at the stair's foot, a boulder and a barrel by the cliff
    for name, x, y in [('boulder_12', 520, 132), ('barrel_3', 300, 128), ('crate_4', 328, 132)]:
        place(a, Image.open(f'{P}/{name}.png').convert('RGBA'), x, y)
    a.alpha_composite(on_palette(hero), (SX1 + 6, st_bot - 52 + 14))   # beside the stair's foot
    a.save(f'{P}/cliff_after{TAG}.png')
    old = Image.open(f'{P}/tiling_after.png').convert('RGBA')
    s = 2; box = (0, 40, PW, 300)
    A, B = old.crop(box), a.crop(box)
    w, h = A.width * s, A.height * s
    cmp = Image.new('RGB', (w, h * 2 + 70), (20, 20, 22)); dd = ImageDraw.Draw(cmp)
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
    dd.text((10, 6), 'Before: big blocks, flat top and bottom', fill=(230, 230, 230), font=f)
    cmp.paste(A.convert('RGB').resize((w, h), Image.NEAREST), (0, 34))
    dd.text((10, h + 40), 'After: fine rock, ragged lip and foot, overhang, rubble, stair', fill=(230, 230, 230), font=f)
    cmp.paste(B.convert('RGB').resize((w, h), Image.NEAREST), (0, h + 70))
    cmp.save(f'{P}/cliff_compare{TAG}.png')
    z = a.crop((SX0 - 90, st_top - 50, SX1 + 90, st_bot + 50)); z.resize((z.width * 4, z.height * 4), Image.NEAREST).save(f'{P}/cliff_stair_zoom{TAG}.png')
