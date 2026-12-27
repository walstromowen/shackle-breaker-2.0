"""What stands in Namuh in act IV (story/encounters/story/namuh.js, world/namuhSites.js), all of it made from pictures the game already has:

Namuh burned in one breath of light, and what was left of its people is their shadows, on the walls and the ground where they stood (docs/story.md). The
light came through the air in the south of the land: they lie on the walls that face it, and on the ground they are thrown north, all of them the same way.

  mapObjects/  objNamuhHouse1, 2, 3, 4          the plains' cottages, in ash and slate, each with somebody's shadow burnt on its wall
               objNamuhShadow1, 2, 3            shadows on the ground, with nobody at their feet, in the pale patch the light left round them
               objNamuhWell, objNamuhWellLit    the well: dark, and with the elder's light in it
               objMaulwurfWreck                 the Maulwurf where it came down: cold, sooted, its treads in the ground
               objGlassHands, objGlassHandsOpen a slab at the foot of the Glass Glacier, the shadows of hands on it from within; and once it opens
               objNamuhSlate                    the school's wall: hands cut in rows, each making another sign; the teacher's shadow, and the children's
                    (and all of them in one sheet for the scenes' pictures: sprites/namuh/namuh_scenes.png)
  sprites/namuh/  the elder on the map; the child, who is only a shadow; the Lost Shadows and the Warden, on the map and in battle

    python3 tools/art/namuhAct.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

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


BURNT = np.array((15, 11, 23.))


def figure(w, h, parts):
    """A silhouette, w by h, out of round-ended limbs (x0, y0, x1, y1, thickness), heads (x, y, r) and polygons: hard-edged, as everything here is."""
    k = 8
    im = Image.new('L', (w * k, h * k))
    d = ImageDraw.Draw(im)
    dot = lambda x, y, r: d.ellipse([(x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k], fill=255)
    for p in parts:
        if len(p) == 3: dot(*p)
        elif len(p) == 5:
            x0, y0, x1, y1, t = p
            d.line([x0 * k, y0 * k, x1 * k, y1 * k], fill=255, width=int(t * k)); dot(x0, y0, t / 2); dot(x1, y1, t / 2)
        else: d.polygon([v * k for v in p], fill=255)
    return np.array(im.resize((w, h), Image.BOX)) > 118


SHADES = {  # a woman, her arm up against the light; a grown one with a child by the hand; somebody with a broom; one running, looking back; the teacher
    'shield': figure(24, 40, [(11, 6, 4), (8, 12, 14, 12, 4), (7, 11, 15, 11, 19, 39, 4, 39), (14, 12, 20, 9, 3), (20, 9, 14, 3, 3), (8, 12, 5, 24, 3)]),
    'pair': figure(34, 40, [(11, 6, 4), (7, 11, 15, 11, 18, 39, 5, 39), (8, 12, 14, 12, 4), (14, 13, 21, 25, 3), (7, 13, 5, 25, 3),
                            (27, 20, 3.2), (25, 24, 29, 24, 31, 39, 23, 39), (25, 25, 21, 25, 2.5), (29, 25, 31, 32, 2.4)]),
    'broom': figure(28, 40, [(12, 6, 4), (8, 11, 16, 11, 17, 26, 8, 26), (9, 25, 8, 38, 4), (15, 25, 17, 38, 4), (15, 13, 21, 19, 3), (9, 13, 16, 22, 3), (23, 8, 18, 34, 1.6), (17, 32, 21, 33, 22, 39, 14, 39)]),
    'run': figure(32, 40, [(17, 6, 4), (13, 11, 20, 11, 18, 26, 11, 26), (13, 25, 6, 31, 4), (6, 31, 3, 37, 3.4), (16, 25, 21, 31, 4), (21, 31, 19, 38, 3.4), (20, 12, 27, 7, 3), (13, 13, 7, 19, 3)]),
    'teacher': figure(26, 46, [(11, 7, 4.4), (7, 12, 15, 12, 18, 46, 4, 46), (14, 13, 20, 9, 3.2), (20, 9, 21, 2, 3), (8, 13, 6, 28, 3.2)]),
    'small': figure(14, 24, [(6, 5, 3), (4, 8, 8, 8, 10, 24, 2, 24), (8, 9, 11, 4, 2.2), (4, 9, 3, 16, 2.2)]),
}


def burn(a, shade, x, y, alpha=.86, flip=False, pale=.42):
    """The shadow on a wall, feet at (x, y): the wall round it bleached, whatever hangs on it, and the wall behind it kept as it was, and dark."""
    m = SHADES[shade][:, ::-1] if flip else SHADES[shade]
    h, w = m.shape
    H, W = a.shape[:2]
    big = np.zeros((H, W), bool)
    x0, y0 = x - w // 2, y - h
    big[max(0, y0):y, x0:x0 + w] = m[max(0, -y0):]
    yy, xx = np.mgrid[0:H, 0:W]
    near = np.clip(1.25 - np.hypot((xx - x) / (w * .85), (yy - (y - h * .5)) / (h * .72)), 0, 1)
    near = np.round(near * 5) / 5 * pale * (a[..., 3] > 200)
    a[..., :3] = a[..., :3] * (1 - near[..., None]) + np.array((226, 220, 226)) * near[..., None]
    a[big & (a[..., 3] > 200), :3] = a[big & (a[..., 3] > 200), :3] * (1 - alpha) * .5 + BURNT * alpha


def house(src, out, lit, *shades):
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
    for s in shades: burn(a, *s)
    save(a, OBJ / f'{out}.png')


def ground():
    """Thrown north from feet that are not there: two tiles by three, the feet in the bottom row. The ground round them is bleached, in steps."""
    W, H = 64, 96
    for k, (shade, lean, long) in enumerate([('shield', 5, 1.75), ('pair', 6, 1.6), ('run', 7, 1.7)]):
        rng = np.random.default_rng(30 + k)
        m = Image.fromarray((SHADES[shade] * 255).astype('uint8'))
        m = np.array(m.resize((m.width, int(m.height * long)), Image.NEAREST)) > 0
        a = np.zeros((H, W, 4))
        yy, xx = np.mgrid[0:H // 2, 0:W // 2]
        d = np.hypot((xx - 16) / 15., (yy - 26) / 21.) + rng.uniform(-.09, .09, xx.shape)
        for at, al in [(1, 60), (.84, 96), (.66, 128)]: a[(d < at).repeat(2, 0).repeat(2, 1)] = (176, 168, 184, al)
        h, w = m.shape
        for y in range(h):
            up = (h - 1 - y) / h
            x0 = 32 - w // 2 + int(round(lean * up))
            row = np.nonzero(m[y])[0] + x0
            row = row[(row >= 0) & (row < W)]
            a[H - 8 - h + y, row] = (*BURNT, 238 - 36 * up)                        # (fainter the further it is thrown)
        save(a, OBJ / f'objNamuhShadow{k + 1}.png')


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
        stamp(a, x + 1, y + 1, h, (196, 232, 234), .5, f)                          # (bleached at the edge)
        stamp(a, x, y, h, (6, 14, 24), .86, f)
    d = np.clip(1 - np.abs(xx - 32) / 25, 0, 1) * np.clip((yy - 12) / 18, 0, 1)    # open: the light of the other side comes through
    k = (inside * d)[..., None] * .92
    b[..., :3] = b[..., :3] * (1 - k) + np.array((214, 246, 255)) * k
    for x, y, h, f in prints:
        if abs(x + 4 - 32) > 9: stamp(b, x, y, h, (10, 24, 38), .72, f)            # (they have stepped aside)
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
            if y == 42 and x > 34: break                                           # the last lesson was not finished
            if x > 88: continue                                                    # (the teacher stands there)
            stamp(a, x + 1, y + 1, k % 5, (130, 122, 152), .7); stamp(a, x, y, k % 5, (24, 19, 34), .9); k += 1
    burn(a, 'teacher', 108, H - 3, .92, True, .5)
    for x in (54, 68, 82): burn(a, 'small', x, H - 3, .92, False, .22)
    save(a, OBJ / 'objNamuhSlate.png')


def tone(src, out, stops, mix=1., alpha=None):
    a = load(src)
    a[..., :3] = ramp(np.clip(lum(a) * 1.7, 0, 255), stops) * mix + a[..., :3] * (1 - mix)
    if alpha is not None: a[..., 3] *= alpha
    save(a, out)


def shadow(src, out, alpha=.9):
    """What is left of somebody: the shape of them, dark all through, with a thin violet edge where the light gets round it."""
    a = load(src)
    solid = a[..., 3] > 150
    edge = solid & ~(np.roll(solid, 1, 0) & np.roll(solid, -1, 0) & np.roll(solid, 1, 1) & np.roll(solid, -1, 1))
    lit = solid & (lum(a) > 120)
    a[solid, :3] = ramp(np.clip(lum(a) * 1.5, 0, 255), SHADE)[solid]
    a[edge, :3] = (104, 84, 168)
    a[lit, :3] = (206, 190, 255)
    a[solid, 3] *= alpha
    save(a, out)


def scenes():
    """The same things in 128 px cells, for the picture beside a scene's words (namuh.js): slate, well, well lit, slab, slab open; the first house's
    wall, close to; the shadow Codey casts; the shadows in the glass."""
    s = Image.new('RGBA', (1024, 128))
    get = lambda n: Image.open(OBJ / f'{n}.png')
    for k, i in enumerate([get('objNamuhSlate'), get('objNamuhWell'), get('objNamuhWellLit'), get('objGlassHands'), get('objGlassHandsOpen')]):
        s.paste(i, (k * 128 + (128 - i.width) // 2, 120 - i.height if i.height > 64 else 96 - i.height))
    wall = get('objNamuhHouse1').crop((84, 98, 148, 160)).resize((128, 124), Image.NEAREST)
    s.paste(wall, (5 * 128, 4))
    c = Image.open(SPR / 'nightblade_hero/nightblade_hero_sprite.png').convert('RGBA').crop((0, 0, 64, 60))
    m = np.array(c)[..., 3] > 200
    cast = np.zeros((128, 128, 4))
    for y in range(60):                                                            # lying on the ground before you, where he stood
        for x in np.nonzero(m[y])[0]: cast[8 + y * 2:10 + y * 2, 2 * x + (30 - y) // 5:2 * x + 2 + (30 - y) // 5] = (*BURNT, 235)
    o = cast[..., 3] > 0
    cast[o & ~(np.roll(o, 2, 0) & np.roll(o, -2, 0) & np.roll(o, 2, 1) & np.roll(o, -2, 1)), :3] = (104, 84, 168)   # (its edge, as on the others)
    s.paste(Image.fromarray(cast.astype('uint8'), 'RGBA'), (6 * 128, 0))
    g = np.zeros((128, 128, 4))
    t = load(A / 'tilesets/sea_of_glass/material/wall.png')[140:204, 96:160, :3] * 1.18 + 8
    g[..., :3] = t.repeat(2, 0).repeat(2, 1); g[..., 3] = 255
    for pale, n, x, y, f in [(p, *q) for p in (.18, 0) for q in [('small', 24, 100, 0), ('shield', 43, 108, 0), ('teacher', 65, 110, 1), ('pair', 92, 106, 1)]]: burn(g, n, x, y, .8, bool(f), pale)
    s.paste(Image.fromarray(np.clip(g, 0, 255).astype('uint8'), 'RGBA'), (7 * 128, 0))
    s.save(OUT / 'namuh_scenes.png', optimize=True)


SHADE = [(0, (6, 4, 11)), (90, (20, 15, 32)), (180, (40, 30, 62)), (255, (70, 54, 108))]
CLOAK = [(0, (14, 11, 24)), (70, (66, 56, 104)), (150, (128, 116, 170)), (255, (222, 214, 244))]
GLASS = [(0, (6, 16, 26)), (45, (26, 66, 84)), (110, (76, 146, 164)), (180, (150, 214, 222)), (255, (240, 254, 255))]


def child():
    a = load(SPR / 'nightblade_hero/nightblade_hero_female_sprite.png')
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
    shadow(OUT / 'namuh_child_sprite.png', OUT / 'namuh_child_sprite.png', .86)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    house('objAbandonedStoneHouse', 'objNamuhHouse1', None, ('shield', 113, 158))
    house('objAbandonedHouse1', 'objNamuhHouse2', None, ('pair', 41, 158))
    house('objAbandonedStoneHouse', 'objNamuhHouse3', None, ('broom', 40, 158, .86, True))
    house('objAbandonedHouse1', 'objNamuhHouse4', None, ('run', 72, 158))
    ground(); well(); wreck(); glass(); slate(); child(); scenes()
    N = SPR / 'nightblade_hero'
    tone(N / 'nightblade_hero_female_sprite.png', OUT / 'namuh_elder_sprite.png', CLOAK)
    tone(N / 'nightblade_hero_female_portrait.png', OUT / 'namuh_elder_battle.png', CLOAK)
    shadow(N / 'nightblade_hero_sprite.png', OUT / 'namuh_shadow_sprite.png')
    shadow(N / 'nightblade_hero_portrait.png', OUT / 'namuh_shadow_battle.png')
    shadow(N / 'nightblade_hero_female_portrait.png', OUT / 'namuh_shadow_thirst_battle.png')
    tone(SPR / 'shadow_caster_hero/shadow_caster_hero_portrait.png', OUT / 'namuh_warden_battle.png', GLASS, .92)
    tone(SPR / 'shadow_caster_hero/shadow_caster_hero_sprite.png', OUT / 'namuh_warden_sprite.png', GLASS, .92)
