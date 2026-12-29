"""The Namuh Wastes' own dead, and what is left of them in the glass, made from pictures the game already has (docs/story.md):

  mapObjects/objGlassHands.png   a slab at the foot of the Glass Glacier, the shadows of hands on it from within
  sprites/namuh/                 the Lost Shadows, on the map and in battle: the nightblades, with only their shape left

    python3 tools/art/lostShadows.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

A = Path(__file__).resolve().parents[2] / 'frontend/src/assets'
OBJ, SPR = A / 'mapObjects', A / 'sprites'
OUT = SPR / 'namuh'
load = lambda p: np.array(Image.open(p).convert('RGBA')).astype(float)
SHADE = [(0, (6, 4, 11)), (90, (20, 15, 32)), (180, (40, 30, 62)), (255, (70, 54, 108))]


def save(a, p):
    Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA').save(p, optimize=True)


def lum(a): return a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11


def ramp(v, stops):
    """The colour of a brightness 0..255 on a line of (at, (r, g, b))."""
    xs = [s[0] for s in stops]
    return np.stack([np.interp(v, xs, [s[1][i] for s in stops]) for i in range(3)], -1)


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
    prints = [(10, 26, 0, 0), (24, 20, 0, 1), (40, 28, 0, 0), (13, 44, 0, 1), (29, 40, 0, 0), (43, 48, 0, 1), (12, 62, 0, 0), (27, 60, 0, 1), (42, 67, 0, 0)]
    for x, y, h, f in prints:
        stamp(a, x + 1, y + 1, h, (196, 232, 234), .5, f)                          # (bleached at the edge)
        stamp(a, x, y, h, (6, 14, 24), .86, f)
    save(a, OBJ / 'objGlassHands.png')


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


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    glass()
    N = SPR / 'nightblade_hero'
    shadow(N / 'nightblade_hero_sprite.png', OUT / 'namuh_shadow_sprite.png')
    shadow(N / 'nightblade_hero_portrait.png', OUT / 'namuh_shadow_battle.png')
    shadow(N / 'nightblade_hero_female_portrait.png', OUT / 'namuh_shadow_thirst_battle.png')
