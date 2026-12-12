"""Snow laid on a drawing in code (no new drawing needed), on the lifted art as installed, its dark outline kept:

  cap(im, frac)      a rock, a stump, a mound: in each column, under its top outline, a cap of snow down a share of the column's height
                     (wavering), white where the light falls (the left) and cool blue-grey in shade (the right), a darker blue line at its foot
  foliage(im, share) a snowy pine: the top-lit needle clusters (the brightest `share` of its green pixels) become snow, and each run of them
                     a pixel thicker downwards; the trunk and the dark needles stay
"""
import numpy as np
from PIL import Image

LIT, MID, SHADE = np.array([234, 239, 245]), np.array([210, 218, 231]), np.array([172, 183, 203])
EDGE = np.array([132, 145, 170])            # the snow's lower edge, where it meets the drawing

def _lum(a): return a[..., :3] @ [0.3, 0.59, 0.11]

def _colour(side, k, d):
    if d > 1 and k == d - 1: return EDGE
    if side < -0.15: return LIT if k < 2 else MID
    if side < 0.35: return MID if k < 2 else SHADE
    return SHADE

def cap(im, frac=0.3, mind=2, maxd=6, seed=0, skip_dark=60):
    a = np.asarray(im.convert('RGBA')).astype(float).copy(); h, w = a.shape[:2]
    A = a[..., 3] > 0; L = _lum(a); rng = np.random.default_rng(seed)
    ys, xs = np.nonzero(A)
    if not len(xs): return im
    x0, x1 = xs.min(), xs.max(); mid = (x0 + x1) / 2
    wav = np.convolve(rng.integers(-1, 2, w + 4), [1, 1, 1], 'same')[2:-2] // 2
    out = a.copy()
    for x in range(w):
        col = np.nonzero(A[:, x])[0]
        if not len(col): continue
        top = col[0]; run = top
        while run + 1 < h and A[run + 1, x]: run += 1               # the first run down from the top
        d = int(np.clip(round((run - top) * frac) + wav[x], mind, maxd))
        side = (x - mid) / max(1, (x1 - x0) / 2)
        for k in range(d):
            y = top + 1 + k
            if y > run or L[y, x] < skip_dark: break                # (not into a black opening)
            out[y, x, :3] = _colour(side, k, d)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

def foliage(im, share=0.4, seed=0):
    a = np.asarray(im.convert('RGBA')).astype(float).copy(); h, w = a.shape[:2]
    A = a[..., 3] > 0; L = _lum(a); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = A & (r - g < 18) & (g > b) & (L > 30)                    # the needles, olive and yellow lights too (not the brown trunk)
    if not green.any(): return im
    t = np.quantile(L[green], 1 - share)
    sn = green & (L >= t)
    sn[1:] |= sn[:-1] & green[1:] & (np.roll(L, 1, 0)[1:] >= t)     # (each lit cluster a pixel deeper)
    ys, xs = np.nonzero(A); x0, x1 = xs.min(), xs.max(); mid = (x0 + x1) / 2
    out = a.copy()
    below = np.zeros_like(sn); below[:-1] = sn[1:]
    for y, x in zip(*np.nonzero(sn)):
        side = (x - mid) / max(1, (x1 - x0) / 2) + (0.3 if L[y, x] < t + 12 else 0)
        k = 0 if (y == 0 or not sn[y - 1, x]) else 1
        out[y, x, :3] = _colour(side, k, 3)
    edge = A & ~sn & np.vstack([np.zeros((1, w), bool), sn[:-1]]) & green   # a blue line under each patch
    out[edge, :3] = out[edge, :3] * 0.5 + EDGE * 0.5
    # the needles left showing, cold: the olive and yellow lights turned to a darker blue-green
    keep = green & ~sn & ~edge
    c = out[keep, :3]; Lk = c @ [0.3, 0.59, 0.11]
    cool = np.stack([Lk * 0.62, Lk * 0.98, Lk * 0.92], 1)
    out[keep, :3] = c * 0.35 + cool * 0.65
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

def grey(im, k=0.35, tint=(0.97, 1.0, 1.06)):
    """a drawing's colours pulled toward a cool grey (k: how much colour is kept)"""
    a = np.asarray(im.convert('RGBA')).astype(float).copy(); L = _lum(a)[..., None]
    a[..., :3] = (L + (a[..., :3] - L) * k) * np.array(tint)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def rust(im):
    """a deposit's ore (its coloured pixels, not its grey rock) turned to rusty iron: red-brown with a dark core"""
    a = np.asarray(im.convert('RGBA')).astype(float).copy(); rgb = a[..., :3]
    mx, mn = rgb.max(2), rgb.min(2); sat = (mx - mn) / np.maximum(mx, 1); L = _lum(a)
    ore = (a[..., 3] > 0) & (sat > 0.25)
    t = np.clip(L / 200, 0.2, 1)[..., None]
    a[ore, :3] = (np.array([70, 34, 24]) + (np.array([196, 112, 70]) - np.array([70, 34, 24])) * t)[ore]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def tracks(seed=0):
    """a short trail of paw prints pressed into the snow (32 x 32): five prints going up to the right, stepping left and right of the line,
    each a round pad and three toes, a dent in cool blue-grey, its lower edge darker (the light from the upper left), a pale rim above"""
    rng = np.random.default_rng(seed); out = np.zeros((32, 32, 4), np.uint8)
    DENT, DEEP, RIM = (158, 172, 198), (116, 130, 164), (244, 247, 252)
    def px(x, y, c):
        if 0 <= x < 32 and 0 <= y < 32: out[y, x, :3] = c; out[y, x, 3] = 255
    def paw(cx, cy):
        for dx, dy in ((0, 0), (1, 0), (-1, 1), (0, 1), (1, 1), (2, 1)): px(cx + dx, cy + dy, DENT)
        for dx in (-1, 0, 1, 2): px(cx + dx, cy + 2, DEEP)
        for dx in (0, 1): px(cx + dx, cy - 1, RIM)
        for tx in (-2, 0, 3):                                       # three toes, a pixel apart over the pad
            ty = -2 if tx else -3
            px(cx + tx, cy + ty, DEEP); px(cx + tx, cy + ty - 1, DENT)
    for i in range(5):
        t = i / 4
        x = round(4 + t * 22); y = round(27 - t * 21)
        side = 3 if i % 2 else -3                                   # stepping either side of the line (across it: down-right / up-left)
        paw(x + side // 2 + int(rng.integers(0, 2)), y + side)
    return Image.fromarray(out)
