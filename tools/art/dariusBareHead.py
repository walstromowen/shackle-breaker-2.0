# tools/art/dariusBareHead.py: python3 tools/art/dariusBareHead.py   (from the repository root; then tools/art/sceneFigures.py and tools/art/deaths.py)
# Darius without his crown: only his long white hair. PixelLab redrew the head of one frame of each of his drawings (tools/art/sources/darius_bare/): the battle portrait's first and the
# standing frame of each direction on the map. Here that head is set on every frame of them, where the crowned one was: each frame's own is found by its crown, cleared, and the new one
# put down in its place. It can be run again: a sheet without a crown is left as it is.
import numpy as np
from PIL import Image

SRC = 'tools/art/sources/darius_bare/'
load = lambda p: np.asarray(Image.open(p).convert('RGBA')).astype(int)
gold = lambda f: (f[..., 3] > 0) & (f[..., 0] - f[..., 2] > 60) & (f[..., 0] > 110)


def near(m, n=1):
    for _ in range(n):
        o = m.copy()
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1)): o |= np.roll(m, d, (0, 1))
        m = o
    return m


def shift(a, dx, dy): return np.roll(a, (dy, dx), (0, 1))


def rehead(f, first, bare, dx, dy, top, foot, x0, x1, grow):
    """frame `f`, whose head stands (dx, dy) from `first`'s: everything of it above row `top` (between x0 and x1) goes, and what `bare` changed of `first` above row `foot` is put down"""
    h, w = f.shape[:2]; ys, xs = np.mgrid[:h, :w]; box = (xs >= x0) & (xs < x1)
    changed = (np.abs(first - bare).sum(-1) > 60) & ((first[..., 3] > 0) | (bare[..., 3] > 0)) & box & (ys < foot)
    m = shift(near(changed, grow) & box | box & (ys < top), dx, dy)
    out = f.copy(); new = shift(bare, dx, dy)
    out[m] = new[m]; out[out[..., 3] == 0] = 0
    return out


def portrait():
    p = 'frontend/src/assets/sprites/darius_the_groveler/darius_the_groveler_portrait.png'
    a, bare = load(p), load(SRC + 'portrait.png'); first = a[:192, :192].copy(); bare[bare[..., 3] < 128] = 0
    if gold(first[:60, 50:92]).sum() < 60: return print('portrait: already bare')
    ref = first[34:96, 48:92]
    for r in range(a.shape[0] // 192):
        for c in range(16):
            f = a[r * 192:r * 192 + 192, c * 192:c * 192 + 192]
            _, dx, dy = min((np.abs(f[34 + y:96 + y, 48 + x:92 + x] - ref).mean(), x, y) for y in range(-5, 6) for x in range(-5, 6))
            a[r * 192:r * 192 + 192, c * 192:c * 192 + 192] = rehead(f, first, bare, dx, dy, 62, 106, 46, 98, 1)
    Image.fromarray(a.astype(np.uint8)).quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(p, optimize=True)


def on_the_map():
    p = 'tools/art/sources/scene_figures/darius.png'; a = load(p)
    for row, d in enumerate('sen'):
        bare = load(f'{SRC}map_{d}.png'); bare[bare[..., 3] < 128] = 0
        frame = lambda c: a[row * 96:row * 96 + 96, c * 96:c * 96 + 96]
        def crown(f):
            ys, xs = np.where(f[..., 3] > 0); g = gold(f) & (np.mgrid[:96, :96][0] < ys.min() + 8); gy, gx = np.where(g)
            return (gx.min(), gy.min(), g.sum()) if g.any() else (0, 0, 0)
        first = frame(0).copy(); x, y, n = crown(first)
        if n < 15: print(d, 'already bare'); continue
        ys = np.where(first[..., 3] > 0)[0]
        for c in range(a.shape[1] // 96):
            fx, fy, _ = crown(frame(c))
            a[row * 96:row * 96 + 96, c * 96:c * 96 + 96] = rehead(frame(c).copy(), first, bare, fx - x, fy - y, ys.min() + 11, ys.min() + 32, 30, 76, 0)
    Image.fromarray(a.astype(np.uint8)).save(p, optimize=True)


portrait(); on_the_map()
