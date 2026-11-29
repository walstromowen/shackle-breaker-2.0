# tools/art/speckCheck.py: python3 tools/art/speckCheck.py [--fix] [file.png ...]   (from the repository root)
# Finds the specks a removed background leaves on a sprite's edge (PixelLab's especially): white or grey pixels stuck to the silhouette, or
# alone beside it, in a colour the sprite itself hardly uses inside, so they are not its highlights (an icicle's white tip, a white flower,
# bone and teeth all pass, being the art's own colours).
#   light  such a pixel on the edge, L >= 150      grey  on the edge, L < 150      lone  with no opaque neighbour at all
#   halo   a faint (alpha < 128) light neutral pixel
# With no files it checks every map object and every battle portrait the game loads, and only reports. --fix (with files) makes the flagged
# pixels clear, again and again until none are left (taking a layer of specks off can bare the next); look at what it flags before fixing:
# a few flags are art (a rug's fringe, a candle).
import os, re, sys
import numpy as np
from PIL import Image
SRC = 'frontend/src/'

def analyse(a):
    a = a.astype(np.int32)
    H, W = a.shape[:2]
    al = a[..., 3]; op = al > 0
    rgb = a[..., :3]
    mx = rgb.max(-1); mn = rgb.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0.0)
    L = (rgb[..., 0] * 299 + rgb[..., 1] * 587 + rgb[..., 2] * 114) / 1000
    pad = lambda m, v: np.pad(m, 1, constant_values=v)
    opP = pad(op, False)
    nbrs8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    nbrs4 = [(-1, 0), (1, 0), (0, -1), (0, 1)]
    sh = lambda P, dy, dx: P[1 + dy:1 + dy + H, 1 + dx:1 + dx + W]
    clear4 = np.zeros_like(op)
    for dy, dx in nbrs4: clear4 |= ~sh(opP, dy, dx)
    edge = op & clear4
    nOp = np.stack([sh(opP, dy, dx) for dy, dx in nbrs8])
    cnt = nOp.sum(0)
    # a speck is a neutral (white, grey) pixel on the edge, or alone, whose colour the sprite itself hardly uses inside: background left behind
    inner = op & ~edge & (al >= 128)
    q = (rgb // 16).clip(0, 15)
    hist = np.zeros((16, 16, 16), np.int64)
    np.add.at(hist, (q[inner][:, 0], q[inner][:, 1], q[inner][:, 2]), 1)
    hp = np.pad(hist, 1)
    near = sum(hp[1 + i:17 + i, 1 + j:17 + j, 1 + k:17 + k] for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1))
    use = near[q[..., 0], q[..., 1], q[..., 2]]
    foreign = use < max(8, 0.0005 * inner.sum())
    neutral = (sat <= 0.2) & (L >= 60)
    light = edge & neutral & foreign & (L >= 150)
    grey = edge & neutral & foreign & (L < 150)
    lone = op & (cnt == 0) & neutral & foreign
    halo = op & (al < 128) & neutral & (L >= 150)
    return {'light': light, 'grey': grey, 'lone': lone, 'halo': halo}

def default_files():
    s = open(SRC + 'main.js').read()
    portraits = {p for k, p in re.findall(r"([A-Za-z0-9_]+)\s*:\s*'\./(assets/[^']+\.png)'", s) if 'portrait' in (k + p).lower()}
    objs = {'assets/mapObjects/' + f for f in os.listdir(SRC + 'assets/mapObjects') if f.endswith('.png')}
    return sorted(SRC + p for p in portraits | objs if os.path.exists(SRC + p))

def flags(a):
    f = analyse(a)
    return f, f['light'] | f['grey'] | f['lone'] | f['halo']

if __name__ == '__main__':
    fix = '--fix' in sys.argv
    files = [p for p in sys.argv[1:] if p != '--fix']
    if fix and not files: sys.exit('--fix needs the files to fix')
    for p in files or default_files():
        a = np.array(Image.open(p).convert('RGBA'))
        f, m = flags(a)
        if not m.any(): continue
        print(p, {k: int(v.sum()) for k, v in f.items() if v.any()})
        if fix:
            while m.any():
                a[m, 3] = 0
                f, m = flags(a)
            Image.fromarray(a, 'RGBA').save(p, optimize=True)
