"""The fate coin a skill check is decided by (EncounterRenderer.drawRoll): an old gold piece with runes round its rim and a bare dark field in the middle, where the
number is written. Its face: sources/fate_coin.png (PixelLab, 96 px, seen square from the front). The sheet, cells of 112 px, 12 to a row:
    0..15   half a turn over itself, as a tossed coin goes (both its sides are the same), with its milled edge
    16..23  the light that runs over it when the roll is made
    24..31  it cracks across and the halves come apart when it is not

    python3 tools/art/fateCoin.py      writes frontend/src/assets/ui/fate_coin.png
"""
import math, os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../frontend/src/assets/ui/fate_coin.png')
N, C, COLS, TURN, GLEAM, CRACK, THICK = 112, 96, 12, 16, 8, 8, 8
DARK = np.array([14, 11, 10])

src = np.array(Image.open(os.path.join(HERE, 'sources/fate_coin.png')).convert('RGBA')).astype(float)
src[..., 3] = np.where(src[..., 3] > 127, 255, 0)
g = src[..., :3] @ [0.3, 0.59, 0.11]
src[..., :3] = np.clip((src[..., :3] * 0.82 + g[..., None] * 0.18) * [1.0, 0.965, 0.93], 0, 255)   # old gold, not new
ys, xs = np.nonzero(src[..., 3]); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
FACE = src[y0:y1, x0:x1]; H, W = FACE.shape[:2]

def cell(): return np.zeros((N, N, 4))
def lay(dst, im, x, y):
    for r in range(im.shape[0]):
        for c in range(im.shape[1]):
            if im[r, c, 3] and 0 <= y + r < N and 0 <= x + c < N: dst[y + r, x + c] = im[r, c]

def tilted(a):
    """the coin turned `a` (0: facing us) about the line across it: its face squeezed, its edge showing on the side that has come up"""
    out, k = cell(), math.cos(a)
    h, light = max(1, round(H * abs(k))), 1 + 0.28 * math.sin(2 * a)
    edge = round(THICK * math.sin(a)); ox, top = (N - W) // 2, (N - h - edge) // 2
    rows = np.clip(((np.arange(h) + 0.5) / h * H).astype(int), 0, H - 1)
    face = FACE[rows].copy(); face[..., :3] = np.clip(face[..., :3] * light, 0, 255)
    # the edge: each column of the coin's outline carried down `edge` rows, milled light and dark
    for c in range(W):
        col = np.nonzero(face[:, c, 3])[0]
        if not len(col): continue
        low, turn = top + col.max(), abs(2 * (c + 0.5) / W - 1)
        shade = (0.95 - 0.55 * turn) * (1.0 if (c // 2) % 2 else 0.62)
        for e in range(edge + 1):
            y = low + e
            if 0 <= y < N: out[y, ox + c] = [*(np.array([176, 138, 66]) * shade if e < edge else DARK), 255]
    lay(out, face, ox, top)
    return out

def gleam(i):
    out = tilted(0); p = i / (GLEAM - 1) * 1.04 - 0.02
    yy, xx = np.mgrid[0:N, 0:N]; d = np.abs((xx + yy * 0.6) / (N * 1.6) - p)
    lit = out[..., 3] > 0
    for reach, much in ((0.05, 0.62), (0.10, 0.28)):
        m = lit & (d < reach); out[m, :3] += (np.array([255, 240, 196]) - out[m, :3]) * much
    # (the bare field takes less of it, so that the number stays clear)
    field = lit & (np.hypot(xx - N / 2 + 0.5, yy - N / 2 + 0.5) < 29); base = tilted(0)
    out[field, :3] = base[field, :3] + (out[field, :3] - base[field, :3]) * 0.3
    return out

def crack(i):
    base, out = tilted(0), cell()
    rnd = np.random.RandomState(7); line, x = [], N * 0.60
    for y in range(N): x += -0.24 + rnd.choice([-1.6, -0.6, 0, 0.6, 1.6]); line.append(x)   # (from its top, a little right of the middle, down to the left)
    line = np.array(line); p = i / (CRACK - 1); far = 5 * (1 - (1 - p) ** 2); run = min(1, (i + 1) / 3) * N
    yy, xx = np.mgrid[0:N, 0:N]; left = xx < line[:, None]
    for side, sx, sy in ((left, -1, 0.7), (~left, 1, 0.1)):
        dx, dy = round(sx * far * 0.8), round(sy * far)
        for y, x in zip(*np.nonzero(side & (base[..., 3] > 0))):
            v = base[y, x].copy(); near = abs(x + 0.5 - line[y])
            if near < 1.3 and y < run: v[:3] = DARK
            elif near < 2.6 and y < run: v[:3] = np.clip(v[:3] * (1.25 if sx > 0 else 0.7), 0, 255)
            v[:3] *= 1 - 0.32 * p
            if 0 <= y + dy < N and 0 <= x + dx < N: out[y + dy, x + dx] = v
    return out

frames = [tilted(math.pi * i / TURN) for i in range(TURN)] + [gleam(i) for i in range(GLEAM)] + [crack(i) for i in range(CRACK)]
sheet = np.zeros((math.ceil(len(frames) / COLS) * N, COLS * N, 4))
for i, f in enumerate(frames): sheet[i // COLS * N:(i // COLS + 1) * N, i % COLS * N:(i % COLS + 1) * N] = f
Image.fromarray(np.clip(sheet, 0, 255).astype('uint8')).save(OUT, optimize=True)
print(OUT, sheet.shape)
