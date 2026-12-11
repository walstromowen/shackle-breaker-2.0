"""Seamless (toroidal) material textures by image quilting with minimum-error cuts.

Every pixel is copied from the source patch, so the palette is kept exactly. The output wraps on both axes, so the game
can sample it at world coordinates (x mod N, y mod N) and no 32 px tile grid is left to see.
    python3 texture.py <src.png> <out.png> [size=512] [block=80] [overlap=16] [seed=1] [crop=x0,y0,x1,y1] [aug=none|flip|d8]
"""
import sys
import numpy as np
from PIL import Image

def min_cut(err):
    """Vertical min-error path through err (h x w); returns for each row the column where the cut is."""
    h, w = err.shape
    E = err.copy()
    for y in range(1, h):
        p = np.pad(E[y - 1], 1, constant_values=np.inf)
        E[y] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    path = np.zeros(h, int); path[-1] = int(np.argmin(E[-1]))
    for y in range(h - 2, -1, -1):
        x = path[y + 1]; lo, hi = max(0, x - 1), min(w, x + 2)
        path[y] = lo + int(np.argmin(E[y, lo:hi]))
    return path

def quilt(src, size=512, B=80, O=16, seed=1, tries=3000, tol=1.3, aug='flip'):
    """aug: 'none'; 'flip' adds the mirror image (for things that stand up, like grass blades); 'd8' adds all 8 turns and mirrors (flat things like cracks)."""
    rng = np.random.default_rng(seed)
    S = B - O; n = size // S; assert n * S == size, 'size must be a multiple of block - overlap'
    sh, sw = src.shape[:2]; f = src.astype(np.float32)
    out = np.zeros((size, size, 3), np.float32); done = np.zeros((n, n), bool)
    cand = np.stack([rng.integers(0, sh - B + 1, tries), rng.integers(0, sw - B + 1, tries)], 1)
    patches = np.stack([f[y:y + B, x:x + B] for y, x in cand])       # tries x B x B x 3
    turns = {'none': 1, 'flip': 2, 'd8': 8}[aug]
    for t in range(tries):
        k = rng.integers(turns); p = patches[t]
        if k & 1: p = p[:, ::-1]
        p = np.rot90(p, k >> 1) if aug == 'd8' else p
        patches[t] = p
    idx = lambda a, L: np.arange(a, a + L) % size
    for i in range(n):
        for j in range(n):
            ys, xs = idx(i * S, B), idx(j * S, B)
            cur = out[np.ix_(ys, xs)]
            need = np.zeros((B, B), bool)                         # pixels already laid by placed neighbours
            L = done[i, (j - 1) % n]; R = done[i, (j + 1) % n] and j == n - 1
            T = done[(i - 1) % n, j]; D = done[(i + 1) % n, j] and i == n - 1
            if L: need[:, :O] = True
            if R: need[:, -O:] = True
            if T: need[:O, :] = True
            if D: need[-O:, :] = True
            if need.any():
                d = ((patches - cur[None]) ** 2).sum(-1)
                cost = (d * need[None]).sum((1, 2))
                ok = np.flatnonzero(cost <= cost.min() * tol + 1e-6)
                k = rng.choice(ok)
            else:
                k = rng.integers(tries)
            p = patches[k]; e = ((p - cur) ** 2).sum(-1)
            new = np.ones((B, B), bool)
            if L:
                c = min_cut(e[:, :O]); new[:, :O] &= np.arange(O)[None] >= c[:, None]
            if R:
                c = min_cut(e[:, -O:]); new[:, -O:] &= np.arange(O)[None] <= c[:, None]
            if T:
                c = min_cut(e[:O, :].T); new[:O, :] &= (np.arange(O)[:, None] >= c[None])
            if D:
                c = min_cut(e[-O:, :].T); new[-O:, :] &= (np.arange(O)[:, None] <= c[None])
            out[np.ix_(ys, xs)] = np.where(new[..., None], p, cur)
            done[i, j] = True
    return out.astype(np.uint8)

if __name__ == '__main__':
    a = sys.argv[1:]
    src = Image.open(a[0]).convert('RGB')
    kw = dict(size=512, B=80, O=16, seed=1)
    for s in a[2:]:
        k, v = s.split('=')
        if k == 'crop': src = src.crop(tuple(int(t) for t in v.split(',')))
        elif k == 'aug': kw['aug'] = v
        else: kw[{'size': 'size', 'block': 'B', 'overlap': 'O', 'seed': 'seed'}[k]] = int(v)
    Image.fromarray(quilt(np.asarray(src), **kw)).save(a[1])
