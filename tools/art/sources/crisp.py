"""Crisp pixel art: an image's soft shading (smooth gradients, no two neighbouring pixels alike: how PixelLab paints small things) brought
to flat clusters of a few colours, as the characters and the bigger map objects are drawn, so everything on the map reads at the same
crispness.

    python3 crisp.py check                      -> the map objects that are soft (too few neighbouring pixels alike)
    python3 crisp.py preview <out.png>          -> each soft map object before and after, side by side
    python3 crisp.py apply                      -> every soft map object made crisp, in place (a crisp one is left as it is)

merge() and despeckle() are also how cliff.py simplifies the plains cliff face.
"""
import glob, os, sys
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
OBJ = os.path.normpath(f'{D}/../../../frontend/src/assets/mapObjects')
SOFT = 0.2        # below this share of neighbouring (opaque) pixels exactly alike, an image is soft

def merge(a, k, mask=None):
    """the palette cut to k colours (k-means on the colours present, weighted by use), each pixel to its nearest; only where `mask`"""
    m = np.ones(a.shape[:2], bool) if mask is None else mask
    px = a[m].reshape(-1, 3).astype(float); cols, inv, cnt = np.unique(px, axis=0, return_inverse=True, return_counts=True)
    if len(cols) <= k: return a.copy()
    order = np.argsort(-cnt); C = cols[order[:k]].copy()
    for _ in range(30):
        lab = np.argmin(((cols[:, None] - C[None]) ** 2).sum(2), 1)
        for j in range(k):
            s = lab == j
            if s.any(): C[j] = (cols[s] * cnt[s, None]).sum(0) / cnt[s].sum()
    lab = np.argmin(((cols[:, None] - C[None]) ** 2).sum(2), 1)
    out = a.copy(); out[m] = np.round(C[lab][inv.ravel()]).astype(np.uint8)
    return out

def despeckle(a, need=2, passes=1, mask=None, most=4, wrap=True):
    """each pixel whose colour is shared by fewer than `need` of its 8 neighbours takes the colour most of them share, if at least `most`
    do (wrapping across when `wrap`, so a texture still tiles; only pixels in `mask`, and only counting neighbours in it)"""
    h, w = a.shape[:2]
    m = np.ones((h, w), bool) if mask is None else mask
    for _ in range(passes):
        key = (a[..., 0].astype(np.int64) << 16) | (a[..., 1].astype(np.int64) << 8) | a[..., 2]
        key = np.where(m, key, -1)
        pad = np.pad(key, ((1, 1), (0, 0) if wrap else (1, 1)), constant_values=-1)
        if wrap: nb = [np.roll(pad, dx, 1)[1 + dy:h + 1 + dy] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]
        else: nb = [pad[1 + dy:h + 1 + dy, 1 + dx:w + 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]
        nb = np.stack(nb, -1)
        same = (nb == key[..., None]).sum(-1)
        out = key.copy()
        for y, x in zip(*np.nonzero(m & (same < need))):
            v, c = np.unique(nb[y, x][nb[y, x] >= 0], return_counts=True)
            if len(c) and c.max() >= most: out[y, x] = v[np.argmax(c)]
        out = np.where(m, out, key)
        a = a.copy(); s = m & (out >= 0)
        a[s] = np.stack([(out[s] >> 16) & 255, (out[s] >> 8) & 255, out[s] & 255], -1)
    return a

def alike(im):
    """the share of horizontally neighbouring opaque pixels exactly alike"""
    a = np.asarray(im.convert('RGBA')).astype(int); op = a[..., 3] == 255; rgb = a[..., :3]
    m = op & np.roll(op, 1, 1)
    return (np.abs(rgb - np.roll(rgb, 1, 1)).max(2)[m] == 0).mean() if m.any() else 1.0

def crisp(im):
    """flat clusters: the opaque pixels' palette cut to a few colours (more for a bigger image: about 1.6 x its pixel count's cube root,
    6 to 24), then lone pixels taken into the colour round them; see-through pixels stay as they are"""
    a = np.asarray(im.convert('RGBA')).copy(); op = a[..., 3] > 0
    k = int(np.clip(round(1.6 * op.sum() ** (1 / 3)), 6, 24))
    rgb = merge(a[..., :3], k, op)
    rgb = despeckle(rgb, need=1, passes=1, mask=op, most=3, wrap=False)
    a[..., :3] = np.where(op[..., None], rgb, a[..., :3])
    return Image.fromarray(a)

def apply(quiet=False):
    """every soft map object made crisp, in place (each art pipeline's install ends with this, so nothing it writes comes out soft)"""
    for p in soft():
        crisp(Image.open(p)).save(p)
        if not quiet: print('crisp', os.path.relpath(p, OBJ))

def soft():
    return [p for p in sorted(glob.glob(f'{OBJ}/*/*.png')) if (np.asarray(Image.open(p).convert('RGBA'))[..., 3] == 255).sum() >= 40
            and alike(Image.open(p)) < SOFT]

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'check'
    if cmd == 'check':
        for p in soft(): print(f'{alike(Image.open(p)):.2f}', os.path.relpath(p, OBJ))
    elif cmd == 'preview':
        ps = soft(); Z = 4; rows = []
        for p in ps:
            im = Image.open(p).convert('RGBA'); c = crisp(im)
            t = Image.new('RGBA', (im.width * Z * 2 + 6, im.height * Z), (78, 96, 58, 255))
            t.alpha_composite(im.resize((im.width * Z, im.height * Z), Image.NEAREST), (0, 0))
            t.alpha_composite(c.resize((im.width * Z, im.height * Z), Image.NEAREST), (im.width * Z + 6, 0)); rows.append(t)
        W = 1800; x = y = rh = 0; place = []
        for t in rows:
            if x + t.width > W: x, y, rh = 0, y + rh + 8, 0
            place.append((t, x, y)); x += t.width + 16; rh = max(rh, t.height)
        out = Image.new('RGBA', (W, y + rh), (30, 30, 30, 255))
        for t, x, y in place: out.alpha_composite(t, (x, y))
        out.save(sys.argv[2]); print(out.size, len(rows))
    elif cmd == 'apply': apply()
