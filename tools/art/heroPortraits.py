"""The front-facing battle animation (rows 0-1 of the portrait sheets, 32 frames) of the Legionary, the Warlord and the Nightblade, men and women, and of the Hanging Shroud:
each made here out of one drawing and nothing else, so there is not a pixel in it that was not drawn.

    python3 tools/art/heroPortraits.py [name ...] [--masks folder]

The drawing (sources/battle/still/<name>.png, 128 px: what was the first frame of the old sheet) is taken apart into the body and what hangs loose on it, and put together
again for every frame:
  the body    breathes: all of it above the hips, with what is held in the hands, sinks two pixels and rises again, and the thighs give way; the feet stay
  loose parts (cloak, plume, plait, tabard: `Loose`) a wave runs down each from where it is fastened, wider toward its free end. Its outline is taken off before and drawn
              anew after, one pixel all round, so it never breaks or doubles; what the body hid of it is filled in from beside
Hard edges, the drawing's own colours. Only rows 0-1 are written: a hero's back view (rows 4-5) stays as it is. --masks shows what is taken for what.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
SRC, OUT = ROOT / 'tools/art/sources/battle/still', ROOT / 'frontend/src/assets/sprites'
N, FRAMES, PER_ROW = 128, 32, 16
Y, X = np.mgrid[:N, :N]
TAU = 2 * np.pi


def region(*polys):
    im = Image.new('1', (N, N))
    for p in polys: ImageDraw.Draw(im).polygon(p, fill=1, outline=1)
    return np.array(im)


class Loose:
    """one loose part. `polys`: where it is; `colours`: its colours there (none: all of them); `at`: where it is fastened; `long`: how far its free end is from there;
    `sway` (x, y): how far that end goes, pixels; `waves`: how many lie along it; `lag`: where in the round it is; `front`: in front of the body, not behind it;
    `but`: what of `polys` is the body's after all; `lean`: how far its free end is carried to the side besides (a tip that would swing out of
    the frame); `beneath`: what of the body lies over a `front` one; `least`: the thinnest
    it may get, pixels (thinner is a whisker, and goes); `tuck`: how far it goes on under what hides it, if not as far as it sways"""
    def __init__(self, polys, at, long, sway=(3, 2), colours=None, waves=0.6, lag=0.0, front=False, rounds=2, but=(), lean=0, beneath=(), least=3, tuck=None):
        self.polys, self.at, self.long, self.sway, self.colours = polys, at, long, sway, colours
        self.waves, self.lag, self.front, self.rounds, self.but, self.lean, self.beneath, self.least, self.tuck = waves, lag, front, rounds, but, lean, beneath, least, tuck

    def find(self, a):
        where = region(*self.polys) & ~region(*self.but) & (a[..., 3] > 0); m = where.copy()
        if self.colours is not None:
            own = np.zeros((N, N), bool)
            for c in self.colours: own |= np.abs(a[..., :3].astype(int) - c).max(-1) <= 3
            own &= m; ink = m & (a[..., :3].max(-1) < 24) & ~own
            other = (a[..., 3] > 0) & ~own & ~ink & (a[..., :3].max(-1) >= 24)      # (a line between it and the body is the body's)
            m = own | ink & nd.binary_dilation(own, np.ones((3, 3))) & ~nd.binary_dilation(other)
            m = nd.binary_fill_holes(m) & where
        return m

    def shift(self, t):
        s = np.clip(np.hypot(X - self.at[0], Y - self.at[1]) / self.long, 0, 1.15)
        p = TAU * (self.rounds * t - self.waves * s + self.lag)
        g = s ** 1.4
        return g * (self.lean + self.sway[0] * (np.sin(p) + 0.3 * np.sin(p / self.rounds + 1))), g * self.sway[1] * (np.sin(p + 1.1) + 0.3 * np.sin(p / self.rounds + 2.4))


def nearest(img, have, want):
    """the pixels of `want` in the colours of the nearest ones of `have`"""
    iy, ix = nd.distance_transform_edt(~have, return_indices=True)[1]
    out = img.copy(); out[want] = img[iy[want], ix[want]]; return out


def tidy(m):
    """no single pixel sticking out of an edge, no single hole in it"""
    k = nd.convolve(m.astype(int), np.array([[0, 1, 0], [1, 0, 1], [0, 1, 0]]), mode='constant')
    return m & (k >= 2) | (k >= 3)


class Puppet:
    def __init__(self, name, loose, hips, knees, held=(), sink=2):
        self.name, self.loose, self.hips, self.knees, self.sink = name, loose, hips, knees, sink
        a = self.a = np.array(Image.open(SRC / f'{name}.png').convert('RGBA'))
        a[a[..., 3] < 128] = 0; a[a[..., 3] > 0, 3] = 255
        self.ink = a[a[..., 3] > 0][:, :3].astype(int); self.ink = self.ink[self.ink.sum(1).argmin()]
        body = a[..., 3] > 0; self.parts = []
        for l in loose:
            m = l.find(a) & body; body &= ~m; self.parts.append([l, m])
        # (crumbs of a loose part left lying by its edge are its own, not the body's)
        lab, k = nd.label(body); size = nd.sum(body, lab, range(1, k + 1))
        for c in np.flatnonzero(size < 30):
            crumb = lab == c + 1; body &= ~crumb
            part = min(self.parts, key=lambda q: nd.distance_transform_edt(~q[1])[crumb].min()); part[1] = part[1] | crumb
        self.body = body; self.held = region(*held) & body if held else np.zeros((N, N), bool)
        # each loose part without its outline, and carried on a little way under what hid it
        for part in self.parts:
            l, m = part; air = a[..., 3] == 0; rim = m & nd.binary_dilation(air)
            core = m & ~rim; core = core if core.any() else m
            reach = l.tuck or int(np.ceil(max(l.sway) * 1.3)) + 2
            under = nd.binary_dilation(m, iterations=reach) & ~m & ~air if not l.front else np.zeros((N, N), bool)
            solid = core & ~nd.binary_dilation(self.body) if (core & ~nd.binary_dilation(self.body)).any() else core
            c = nearest(a, core, rim); c = nearest(c, solid, under); part += [c, m | under]

    def frame(self, f):
        t = f / FRAMES; low = int(round(self.sink * (0.5 - 0.5 * np.cos(TAU * t))))
        out = np.zeros((N, N, 4), np.uint8)
        def lay(l, m, c, full):
            dx, dy = l.shift(t); fall = low * np.clip(1 - np.hypot(X - l.at[0], Y - l.at[1]) / l.long, 0, 1) if not l.front else low
            sx, sy = np.rint(X - dx).astype(int), np.rint(Y - dy - fall).astype(int)
            ok = (sx >= 0) & (sx < N) & (sy >= 0) & (sy < N); sx, sy = np.clip(sx, 0, N - 1), np.clip(sy, 0, N - 1)
            on = tidy(tidy(nd.binary_opening(ok & full[sy, sx], np.ones((l.least, l.least))))); src = nearest(c, full, ~full)
            return on, src[sy, sx]
        behind = np.zeros((N, N), bool)
        for l, m, c, full in self.parts:
            if l.front: continue
            on, px = lay(l, m, c, full); out[on] = px[on]; behind |= on
        # the body: above the hips it goes down as one, with what is held; the thighs are pressed together
        a, up = self.a, (Y < self.hips) & self.body | self.held
        legs = self.body & ~self.held; legsA = nearest(a, legs, self.held)
        legsM = legs | self.held & (Y >= self.hips) & (nd.binary_dilation(legs & (Y >= self.hips), iterations=3))
        give = np.clip((self.knees - Y) / max(1, self.knees - self.hips), 0, 1) * low
        sy = np.clip(np.rint(Y - give).astype(int), 0, N - 1); on = legsM[sy, X] & (Y >= self.hips + low); body = on.copy()
        out[on] = legsA[sy, X][on]
        um, ua = np.roll(up, low, 0), np.roll(a, low, 0); um[:low] = False
        out[um] = ua[um]; body |= um
        for l, m, c, full in self.parts:
            if not l.front: continue
            on, px = lay(l, m, c, full); on &= ~region(*l.beneath); edge = on & nd.binary_dilation(~on); out[on] = px[on]; out[edge, :3] = self.ink; body |= on
        # the outline of what hangs behind, where it meets the air
        air = ~(behind | body); rim = behind & ~body & nd.binary_dilation(air); out[rim, :3] = self.ink
        solid = behind | body; out[solid, 3] = 255; out[~solid] = 0
        lab, k = nd.label(solid, np.ones((3, 3)))
        if k > 1: out[lab != 1 + np.argmax(nd.sum(solid, lab, range(1, k + 1)))] = 0
        return out

    def masks(self):
        im = self.a.copy(); im[~self.body & (im[..., 3] > 0), :3] = 0
        for (l, m, *_), col in zip(self.parts, [(255, 60, 60), (60, 200, 255), (255, 220, 60), (120, 255, 120), (255, 120, 255)]):
            im[m, :3] = (self.a[m, :3] * 0.5 + np.array(col) * 0.5)
        im[self.held, :3] = im[self.held, :3] * 0.5 + np.array((160, 160, 255)) * 0.5
        im[self.hips, ::2] = im[self.knees, ::2] = (255, 255, 255, 255)
        return Image.fromarray(im)


RED = [(68, 20, 26), (36, 9, 22), (110, 39, 40), (31, 7, 19), (73, 25, 27), (89, 41, 38), (109, 47, 42), (66, 20, 25), (101, 41, 42), (85, 27, 30), (102, 30, 37), (130, 38, 37), (44, 10, 22), (116, 35, 38)]
NAVY = [(20, 23, 31), (63, 74, 85), (43, 43, 48), (31, 37, 49), (37, 45, 57), (45, 55, 67), (54, 66, 78), (52, 54, 59)]
HEROES = {
    'legionary_hero': lambda n: Puppet(n, [
        Loose([[(79, 42), (90, 48), (104, 60), (121, 65), (122, 84), (104, 94), (90, 92), (80, 80)], [(45, 84), (76, 84), (77, 104), (62, 112), (48, 108)]], (78, 44), 58, (4, 3), RED)],
        hips=82, knees=104, held=[[(60, 72), (70, 74), (114, 98), (112, 103), (64, 80)]]),
    'legionary_hero_female': lambda n: Puppet(n, [
        Loose([[(46, 40), (46, 98), (20, 116), (6, 100), (8, 80), (30, 56)], [(82, 58), (126, 72), (126, 92), (98, 100), (88, 96), (82, 80)], [(40, 80), (90, 80), (90, 112), (40, 112)]], (64, 40), 66, (3, 3), RED, lean=-2),
        Loose([[(60, 2), (92, 8), (94, 18), (76, 20), (66, 12), (61, 10)]], (62, 8), 30, (1.5, 3), RED, lag=0.2, least=2),
        Loose([[(72, 26), (80, 28), (95, 38), (95, 48), (89, 46), (82, 38), (72, 31)]], (72, 28), 28, (1.5, 2), None, lag=0.5, least=2, beneath=[[(70, 61), (120, 23), (127, 23), (127, 60), (78, 80)]])],
        hips=80, knees=100),
    'warlord_hero': lambda n: Puppet(n, [
        Loose([[(82, 46), (93, 45), (100, 62), (116, 80), (121, 100), (112, 116), (106, 104), (96, 96), (82, 72)], [(46, 44), (54, 46), (54, 66), (44, 72), (38, 76)], [(40, 88), (88, 88), (88, 116), (40, 116)]], (70, 40), 78, (4, 3), NAVY,
              but=[[(56, 66), (73, 66), (73, 99), (64, 107), (55, 99)], [(74, 74), (90, 78), (99, 92), (100, 104), (107, 112), (112, 127), (92, 127), (88, 106), (84, 99), (76, 92)], [(34, 74), (56, 74), (56, 88), (44, 92), (42, 104), (34, 104)]])],
        hips=78, knees=98),
    'warlord_hero_female': lambda n: Puppet(n, [
        Loose([[(13, 81), (29, 86), (27, 100), (20, 117), (9, 108), (11, 94)]], (22, 60), 56, (3, 2), None, but=[[(16, 74), (30, 80), (30, 85), (22, 84), (14, 81)]]),
        Loose([[(26, 86), (80, 90), (80, 114), (24, 110)]], (50, 60), 54, (2, 2), [(46, 37, 37), (71, 61, 58), (43, 33, 33)], lag=0.15,
              but=[[(30, 93), (46, 93), (47, 104), (40, 112), (34, 127), (18, 127), (25, 110)], [(75, 90), (95, 90), (95, 127), (81, 127), (78, 110)], [(53, 68), (75, 68), (74, 92), (64, 107), (52, 92)]])],
        hips=78, knees=96, held=[[(14, 38), (28, 34), (42, 38), (52, 50), (53, 64), (48, 78), (38, 85), (26, 85), (14, 74), (11, 58)], [(84, 48), (122, 66), (122, 96), (96, 94), (94, 78), (80, 66)]]),
    'nightblade_hero': lambda n: Puppet(n, [
        Loose([[(57, 30), (70, 28), (84, 33), (98, 30), (127, 30), (127, 52), (124, 74), (108, 74), (111, 98), (92, 98), (87, 91), (80, 76), (78, 68), (72, 58), (67, 52), (64, 42)]], (62, 34), 72, (3, 4), None, lean=-4),
        Loose([[(49, 90), (54, 96), (60, 90), (62, 85), (68, 91), (73, 101), (80, 104), (76, 112), (48, 110)]], (58, 70), 44, (2, 2), [(0, 0, 0)], lag=0.3)],
        hips=74, knees=98),
    'nightblade_hero_female': lambda n: Puppet(n, [
        Loose([[(76, 31), (87, 43), (100, 48), (118, 51), (127, 53), (127, 84), (121, 86), (114, 90), (98, 84), (95, 77), (95, 70), (86, 68), (82, 52)]], (72, 34), 62, (3, 4), None, but=[[(84, 69), (95, 69), (95, 77), (84, 77)]], lean=-5),
        Loose([[(45, 87), (52, 89), (54, 96), (64, 98), (67, 91), (73, 100), (80, 105), (86, 106), (80, 112), (70, 113), (46, 109)]], (60, 70), 44, (2, 2), [(4, 4, 4)], lag=0.3)],
        hips=74, knees=98, held=[[(77, 72), (89, 72), (114, 98), (108, 104), (99, 97)]]),
    # freed from its rope: it sways where it stands, feels about with one hand and then the other, and its head lolls
    'hanging_shroud': lambda n: Puppet(n, [
        Loose([[(20, 57), (31, 58), (28, 70), (18, 86), (20, 102), (14, 111), (2, 112), (2, 98), (8, 88), (15, 72)]], (25, 56), 54, (4, 3), None, waves=0.12, lag=0.35, rounds=1, least=2, lean=3, tuck=3),
        Loose([[(61, 26), (90, 25), (99, 46), (106, 60), (106, 76), (83, 72), (84, 56), (88, 50), (80, 36), (61, 36)]], (64, 31), 56, (4, 5), None, waves=0.12, front=True, rounds=1, least=2),
        Loose([[(18, 7), (46, 7), (46, 28), (43, 37), (36, 40), (26, 39), (18, 30)]], (34, 43), 36, (3, 1), None, waves=0, lag=0.6, front=True, rounds=1, least=2)],
        hips=68, knees=96, sink=3),
}


def strip(frames):
    im = Image.new('RGBA', (N * PER_ROW, N * (len(frames) // PER_ROW)))
    for f, c in enumerate(frames): im.paste(Image.fromarray(c), (f % PER_ROW * N, f // PER_ROW * N))
    return im


def hero(name):
    p = HEROES[name](name); path = OUT / name.replace('_female', '') / f'{name}_portrait.png'
    im = Image.open(path).convert('RGBA') if path.exists() else Image.new('RGBA', (N * PER_ROW, N * 2)); im.paste(strip([p.frame(f) for f in range(FRAMES)]), (0, 0)); im.save(path, optimize=True); print(path.relative_to(ROOT))


if __name__ == '__main__':
    args = sys.argv[1:]
    if '--masks' in args:
        k = args.index('--masks'); to = Path(args[k + 1]); del args[k:k + 2]
        for n in args or HEROES: HEROES[n](n).masks().save(to / f'mask_{n}.png')
    else:
        for n in args or HEROES: hero(n)
