"""What stands in Namuh in act IV (story/encounters/story/namuh.js, world/namuhSites.js), all of it made from pictures the game already has:

  mapObjects/  objNamuhHouse1, objNamuhHouse2   the plains' cottages, in the ash and slate of a country with the light gone out of it
               objNamuhWell, objNamuhWellLit    the market well: dark, and with the evening back in it
               objMaulwurfWreck                 the Maulwurf where it came down: cold, sooted, its treads in the ground
               objGlassHands, objGlassHandsOpen a slab at the foot of the Glass Glacier with the prints of hands in it; and once it opens
               objNamuhSlate                    the school's wall: hands, cut in rows, each making another sign
                    (and all of them in one sheet for the scenes' pictures: sprites/namuh/namuh_scenes.png)
  sprites/namuh/  the elder, the child and the Dimmed on the map (the nightblades' sheets), and the Dimmed and the Warden in battle

    python3 tools/art/namuhAct.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

A = Path(__file__).resolve().parents[2] / 'frontend/src/assets'
OBJ, SPR = A / 'mapObjects', A / 'sprites'
OUT = SPR / 'namuh'
load = lambda p: np.array(Image.open(p).convert('RGBA')).astype(float)


def save(a, p):
    Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA').save(p, optimize=True)


def lum(a): return a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11


def ramp(v, stops):
    """The colour of a brightness 0..255 on a line of (at, (r, g, b))."""
    xs = [s[0] for s in stops]
    return np.stack([np.interp(v, xs, [s[1][i] for s in stops]) for i in range(3)], -1)


SLATE = [(0, (8, 6, 14)), (70, (46, 40, 60)), (130, (92, 84, 110)), (190, (148, 140, 162)), (255, (206, 202, 216))]
BONE = [(0, (12, 9, 18)), (80, (58, 52, 68)), (150, (124, 118, 130)), (210, (184, 178, 184)), (255, (222, 218, 218))]


def house(src, out, lit):
    a = load(OBJ / f'{src}.png')
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    thatch = (g > b + 28) & (r - b > 34) & (np.arange(a.shape[0])[:, None] < 90)
    v = lum(a)
    o = np.where(thatch[..., None], ramp(v * .92, SLATE), ramp(v, BONE))
    o = o * .9 + a[..., :3] * .1
    a[..., :3] = o
    if lit is not None:                      # one window still has a lamp in it
        x0, y0, x1, y1 = lit
        w = a[y0:y1, x0:x1]
        dark = lum(w) < 60
        w[dark, :3] = w[dark, :3] * .3 + np.array((176, 160, 232)) * .7
    save(a, OBJ / f'{out}.png')


def well():
    a = load(OBJ / 'objMarketWell.png')
    a[..., :3] = ramp(lum(a), SLATE) * .92 + a[..., :3] * .08
    b = a.copy()
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    dark = (lum(load(OBJ / 'objMarketWell.png')) < 34) & (a[..., 3] > 0) & (yy > 48) & (yy < 68) & (xx > 10) & (xx < 54)
    d = np.hypot((xx - 32) / 22, (yy - 57) / 7)
    glow = np.clip(1.15 - d, 0, 1)[..., None]
    b[..., :3] = np.where(dark[..., None], np.array((92, 74, 168)) * (1 - glow) + np.array((226, 214, 255)) * glow, b[..., :3])
    lit = np.clip(1 - np.hypot((xx - 32) / 30, (yy - 56) / 30), 0, 1)[..., None] * .35
    b[..., :3] = b[..., :3] * (1 - lit) + np.array((190, 172, 255)) * lit
    save(a, OBJ / 'objNamuhWell.png')
    save(b, OBJ / 'objNamuhWellLit.png')


def wreck():
    a = load(OBJ / 'objMaulwurf.png')
    h, w = a.shape[:2]
    rng = np.random.default_rng(4)
    warm = np.clip((a[..., 0] - a[..., 2]) / 90, 0, 1)[..., None]
    v = lum(a)[..., None]
    a[..., :3] = (a[..., :3] * .55 + v * .2) * (1 - .25 * warm)                    # the fire out of it
    soot = np.interp(np.arange(w), np.linspace(0, w, 14), rng.uniform(.62, 1, 14))[None, :, None]
    a[..., :3] *= soot
    for x0, x1, top in [(41, 56, 34), (86, 96, 36)]: a[:top, x0:x1, 3] = 0         # two of its stacks gone
    # its treads in the ground: a bank of the Wastes' own earth along its foot
    ys = np.nonzero(a[..., 3].any(1))[0]
    foot = ys.max()
    edge = foot - 13 + np.round(4 * np.sin(np.arange(w) / 11.) + np.interp(np.arange(w), np.arange(0, w + 4, 4), rng.uniform(-3, 3, w // 4 + 1))).astype(int)
    for x in range(4, w - 4):
        y0 = edge[x] + int(max(0, 8 - min(x - 4, w - 5 - x) * .8))
        for y in range(y0, min(foot + 1, h)):
            k = rng.uniform(.86, 1.1) * (1.12 if y == y0 else .95 - .012 * (y - y0))
            a[y, x] = (*(np.array((92, 84, 108)) * k), 255)
    save(a, OBJ / 'objMaulwurfWreck.png')


HANDS = [  # signs, 9 wide: an open hand first
    ["..#.#.#..", "..#.#.#.#", "#.#.#.#.#", "#.#.#.#.#", "#.#######", "#########", ".########", "..######.", "...####..", "...####.."],
    ["...#.#...", "...#.#...", "...#.#...", "#..#.#...", "#.######.", "#########", ".########", "..######.", "...####..", "...####.."],
    [".........", ".........", "..#####..", ".#######.", "########.", "#########", ".########", "..######.", "...####..", "...####.."],
    ["....#....", "....#....", "....#....", "....#....", ".######..", ".#######.", ".#######.", "..######.", "...####..", "...####.."],
    ["#.......#", "#.......#", "#.......#", "##.....##", ".#######.", ".#######.", ".#######.", "..#####..", "...###...", "...###..."],
]


def stamp(a, x, y, hand, col, alpha=.8, flip=False, scale=1):
    for j, row in enumerate(HANDS[hand]):
        for i, c in enumerate(row[::-1] if flip else row):
            if c == '#':
                s = a[y + j * scale:y + (j + 1) * scale, x + i * scale:x + (i + 1) * scale]
                s[..., :3] = s[..., :3] * (1 - alpha) + np.array(col) * alpha


def glass():
    t = load(A / 'tilesets/sea_of_glass/material/wall.png')
    W, H = 64, 96
    a = np.zeros((H, W, 4))
    a[..., :3] = t[140:140 + H, 96:96 + W, :3] * 1.18 + 8
    yy, xx = np.mgrid[0:H, 0:W]
    top = np.where(xx < 32, 10 - (xx - 6) * .22, 4 + (xx - 32) * .3)              # a slab with its shoulders cut, square to the viewer
    inside = (xx >= 5) & (xx < W - 5) & (yy >= top) & (yy < H - 2)
    a[..., 3] = np.where(inside, 255, 0)
    rim = inside & ((xx < 7) | (yy < top + 2))
    a[rim, :3] = (206, 238, 240)
    a[inside & (xx >= W - 8), :3] *= .62
    a[inside & (yy > H - 12), :3] *= .72
    b = a.copy()
    prints = [(10, 26, 0, 0), (24, 20, 0, 1), (40, 28, 0, 0), (13, 44, 0, 1), (29, 40, 0, 0), (43, 48, 0, 1), (12, 62, 0, 0), (27, 60, 0, 1), (42, 67, 0, 0)]
    for x, y, h, f in prints:
        stamp(a, x + 1, y + 1, h, (14, 34, 44), .55, f)
        stamp(a, x, y, h, (226, 246, 246), .62, f)
    d = np.clip(1 - np.abs(xx - 32) / 25, 0, 1) * np.clip((yy - 12) / 18, 0, 1)    # open: the light of the other side comes through
    k = (inside * d)[..., None] * .92
    b[..., :3] = b[..., :3] * (1 - k) + np.array((214, 246, 255)) * k
    for x, y, h, f in prints: stamp(b, x, y, h, (120, 176, 196), .6, f)
    save(a, OBJ / 'objGlassHands.png'); save(b, OBJ / 'objGlassHandsOpen.png')


def slate():
    s = load(OBJ / 'objStrangeObelisk.png')
    W, H = 128, 64
    rng = np.random.default_rng(9)
    a = np.zeros((H, W, 4))
    n = rng.uniform(.9, 1.08, (H // 2, W // 2)).repeat(2, 0).repeat(2, 1)
    a[..., :3] = np.array((74, 68, 90)) * n[..., None]
    a[2:H - 2, 3:W - 3, 3] = 255
    for x, dy in [(3, 5), (20, 0), (52, 3), (78, 0), (104, 7)]:                    # its top has broken away in steps
        a[2:2 + dy, x:x + 22, 3] = 0
    o = a[..., 3] > 0
    up = o & ~np.roll(o, 1, 0)
    for k, c in [(0, (164, 156, 184)), (1, (134, 126, 156))]: a[np.roll(up, k, 0) & o, :3] = c
    a[-9:-2, :, :3] *= .6
    a[(np.arange(H)[:, None] == H - 3) & o, :3] = (18, 14, 26)
    a[(o & ~np.roll(o, 1, 1)) | (o & ~np.roll(o, -1, 1)), :3] = (26, 21, 36)
    k = 0
    for y in (13, 29, 42):
        for x in range(9 + (y == 29) * 6, W - 16, 14):
            if y == 42 and x > 62: break                                           # the last lesson was not finished
            stamp(a, x + 1, y + 1, k % 5, (130, 122, 152), .7); stamp(a, x, y, k % 5, (24, 19, 34), .9); k += 1
    save(a, OBJ / 'objNamuhSlate.png')


def tone(src, out, stops, mix=1., alpha=None):
    a = load(src)
    a[..., :3] = ramp(np.clip(lum(a) * 1.7, 0, 255), stops) * mix + a[..., :3] * (1 - mix)
    if alpha is not None: a[..., 3] *= alpha
    save(a, out)


def scenes():
    """The same things in 128 px cells, for the picture beside a scene's words (namuh.js): slate, well, well lit, slab, slab open."""
    s = Image.new('RGBA', (640, 128))
    get = lambda n: Image.open(OBJ / f'{n}.png')
    for k, i in enumerate([get('objNamuhSlate'), get('objNamuhWell'), get('objNamuhWellLit'), get('objGlassHands'), get('objGlassHandsOpen')]):
        s.paste(i, (k * 128 + (128 - i.width) // 2, 120 - i.height if i.height > 64 else 96 - i.height))
    s.save(OUT / 'namuh_scenes.png', optimize=True)


ASH = [(0, (14, 11, 22)), (60, (70, 64, 88)), (130, (132, 126, 152)), (200, (190, 186, 206)), (255, (236, 232, 246))]
CLOAK = [(0, (14, 11, 24)), (70, (66, 56, 104)), (150, (128, 116, 170)), (255, (222, 214, 244))]
MOSS = [(0, (10, 14, 18)), (70, (44, 70, 84)), (150, (98, 142, 152)), (255, (214, 234, 234))]
GLASS = [(0, (6, 16, 26)), (45, (26, 66, 84)), (110, (76, 146, 164)), (180, (150, 214, 222)), (255, (240, 254, 255))]


def child():
    a = load(SPR / 'nightblade_hero/nightblade_hero_female_sprite.png')
    a[..., :3] = ramp(np.clip(lum(a) * 1.8, 0, 255), MOSS)
    C, out = 64, np.zeros_like(a)
    keep = [i for i in range(C) if i % 4 != 1]                                     # three pixels of every four: small, and still crisp
    for y in range(0, a.shape[0], C):
        for x in range(0, a.shape[1], C):
            f = a[y:y + C, x:x + C][keep][:, keep]
            n = len(keep)
            feet = np.nonzero(a[y:y + C, x:x + C, 3].any(1))[0]
            if not len(feet): continue
            ff = np.nonzero(f[..., 3].any(1))[0].max()
            y0 = feet.max() - ff
            out[y + y0:y + min(C, y0 + n), x + (C - n) // 2:x + (C - n) // 2 + n] = f[:min(n, C - y0)]
    save(out, OUT / 'namuh_child_sprite.png')


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    house('objAbandonedStoneHouse', 'objNamuhHouse1', None)
    house('objAbandonedHouse1', 'objNamuhHouse2', None)
    well(); wreck(); glass(); slate(); child(); scenes()
    N = SPR / 'nightblade_hero'
    tone(N / 'nightblade_hero_female_sprite.png', OUT / 'namuh_elder_sprite.png', CLOAK)
    tone(N / 'nightblade_hero_sprite.png', OUT / 'namuh_dimmed_sprite.png', ASH)
    tone(N / 'nightblade_hero_portrait.png', OUT / 'namuh_dimmed_battle.png', ASH, .94)
    tone(N / 'nightblade_hero_female_portrait.png', OUT / 'namuh_dimmed_blade_battle.png', ASH, .94)
    tone(N / 'nightblade_hero_female_portrait.png', OUT / 'namuh_elder_battle.png', CLOAK)
    tone(SPR / 'shadow_caster_hero/shadow_caster_hero_portrait.png', OUT / 'namuh_warden_battle.png', GLASS, .92)
    tone(SPR / 'shadow_caster_hero/shadow_caster_hero_sprite.png', OUT / 'namuh_warden_sprite.png', GLASS, .92)
