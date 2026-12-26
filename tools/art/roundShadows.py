"""The inner corners of the natural cliffs' cast shadows, rounded (cliff_blob47_shadow.png): where the shadows of two walls meet, the lit ground between
them ended in a square corner; the outer ones were round already. Running it again changes nothing.
    python3 tools/art/roundShadows.py"""
import numpy as np
from PIL import Image
ROOT, T, P = 'frontend/src/assets/tilesets/', 32, 16

def disc(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= (r + 0.3) ** 2
def spread(m, k):
    r = k.shape[0] // 2; out = np.zeros_like(m); p = np.pad(m, r, mode='edge')
    for dy, dx in np.argwhere(k): out |= p[dy:dy + m.shape[0], dx:dx + m.shape[1]]
    return out
def rounded(dark):
    lit = np.pad(~dark, P, mode='edge')
    if not lit.any() or lit.all(): return dark
    for r in (12, 9, 6, 4):
        k = disc(r)
        kept = spread(~spread(~lit, k), k) & lit                # the lit ground a disc of that size can reach
        gone = (lit & ~kept)[P:-P, P:-P]
        if gone.sum() <= 3 * r * r * 0.25: return dark | gone      # (corners only: never a narrow strip of light)
    return dark

for biome in ('plains', 'desert', 'snowy_mountains', 'capital_blight'):
    f = f'{ROOT}{biome}/cliff_blob47_shadow.png'
    a = np.array(Image.open(f).convert('RGBA')); tint = a[a[..., 3] > 0][0]; n = 0
    for y in range(0, a.shape[0], T):
        for x in range(0, a.shape[1], T):
            t = a[y:y + T, x:x + T]; m = rounded(t[..., 3] > 0) & (t[..., 3] == 0); t[m] = tint; n += m.any()
    Image.fromarray(a).save(f); print(biome, n, 'tiles')
