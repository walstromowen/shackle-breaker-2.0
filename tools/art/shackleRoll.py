"""The shackle a skill check turns on (frontend/src/screens/encounter/encounterRenderer.js drawRoll): an iron cuff with its hinge at the top, its lock at the
bottom and a few links of its chain, modelled here as a solid and drawn from it, so that it turns as a real one would.

    python3 tools/art/shackleRoll.py      writes frontend/src/assets/ui/shackle_roll.png

CELL px frames, COLS to a row: TURN of them once round its upright axis, from face on; then OPEN of it breaking open, face on.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
OUT = os.path.join(ROOT, 'frontend', 'src', 'assets', 'ui', 'shackle_roll.png')
CELL, COLS, TURN, OPEN = 176, 12, 36, 12
PITCH = np.radians(9)                  # seen from a little above
R, THICK, WIDE = 45, 6, 11             # the cuff: its radius, half of its iron's thickness, and half of its width
PIVOT = np.array([0, R + 2, 0.0])      # the hinge's pin
IRON = np.array([(16, 17, 22), (30, 33, 42), (47, 52, 64), (68, 75, 89), (94, 103, 118), (128, 138, 152), (170, 180, 190), (214, 220, 224)])
RUST = np.array([(16, 14, 16), (38, 26, 24), (62, 40, 32), (88, 56, 42), (112, 76, 56), (138, 104, 80), (170, 146, 122), (206, 192, 172)])
INK = (8, 8, 11)

def turned(p, a, at=(0, 0, 0)):
    """p turned by a round an axis along z through `at`"""
    c, s = np.cos(a), np.sin(a); x, y = p[..., 0] - at[0], p[..., 1] - at[1]
    return np.stack([c * x - s * y + at[0], s * x + c * y + at[1], p[..., 2]], -1)
def box(p, at, half, r=1.0):
    q = np.abs(p - at) - (np.array(half) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def link(p, at, flat, tall=6.5, r=5.0, wire=2.1):
    """a link of the chain, hanging: a ring drawn out long; `flat`: seen face on, or from its side"""
    q = p - at; x, z = (q[..., 0], q[..., 2]) if flat else (q[..., 2], q[..., 0])
    y = q[..., 1] - np.clip(q[..., 1], -tall / 2, tall / 2)
    return np.hypot(np.hypot(x, y) - r, z) - wire

def solid(p, opened):
    """how far each point is from the iron, and which part of it is nearest (0 the cuff, 1 its fittings, 2 the keyhole)"""
    best, part = np.full(p.shape[:-1], 1e9), np.zeros(p.shape[:-1], int)
    def add(d, k):
        nonlocal best, part
        part = np.where(d < best, k, part); best = np.minimum(d, best)
    for side in (-1, 1):
        q = turned(p, -side * opened, PIVOT); rad = np.hypot(q[..., 0], q[..., 1])
        e = np.stack([np.abs(rad - R) - THICK + 1.5, np.abs(q[..., 2]) - WIDE + 1.5], -1)
        ring = np.linalg.norm(np.maximum(e, 0), axis=-1) + np.minimum(e.max(-1), 0) - 1.5
        groove = 1.4 - np.hypot(rad - R, np.abs(q[..., 2]) - WIDE - 0.2)   # (a line worn round its face)
        add(np.maximum(np.maximum(ring, groove), 0.35 - side * q[..., 0]), 0)
        for a in (28, 62, 118, 152):                                       # its rivets
            t = np.radians(a); at = np.array([side * R * np.sin(t), R * np.cos(t)])
            add(np.linalg.norm(np.stack([q[..., 0] - at[0], q[..., 1] - at[1], np.abs(q[..., 2]) - WIDE], -1), axis=-1) - 2.6, 1)
        if side < 0:   # the lock stays on the one half, its bolt's staple on the other
            lock = box(q, (0, -R - 3, 0), (12, 10, 13), 2)
            hole = np.minimum(np.hypot(q[..., 0], q[..., 1] + R + 1) - 2.6, box(q, (0, -R - 6, 0), (1.3, 4, 40), 0.2))
            add(np.maximum(lock, -np.maximum(hole, 10.5 - np.abs(q[..., 2]))), 1)
        elif opened > 0:
            add(box(q, (2, -R, 0), (5, 3, 6), 1), 1)
    add(np.maximum(np.hypot(p[..., 0], p[..., 1] - PIVOT[1] - 1) - 6.5, np.abs(p[..., 2]) - WIDE - 3), 1)   # the hinge's knuckle
    lug = turned(np.array([[R + THICK + 2.5, 2.0, 0.0]]), opened, PIVOT)[0]
    q = p - lug; add(np.hypot(np.hypot(q[..., 0], q[..., 1]) - 4.5, q[..., 2]) - 2.2, 1)
    for i in range(3): add(link(p, lug + np.array([1.5, -9.5 - 11.5 * i, 0]), i % 2 == 1), 1)
    return best, part

def grain(p):
    """rust: where on the iron it has got in"""
    a = np.sin(p[..., 0] * 0.21 + 1.3) * np.sin(p[..., 1] * 0.17 + 0.4) + 0.6 * np.sin(p[..., 0] * 0.47 - p[..., 2] * 0.6) * np.sin(p[..., 1] * 0.53 + p[..., 2] * 0.3 + 2)
    return a

def frame(turn, opened):
    half = CELL / 2; yy, xx = np.mgrid[0:CELL, 0:CELL]; x, y = xx + 0.5 - half, half - yy - 0.5 - 4
    c, s, cp, sp = np.cos(turn), np.sin(turn), np.cos(PITCH), np.sin(PITCH)
    def inside(v):   # from the eye's space into the shackle's
        a, b, d = v[..., 0], v[..., 1], v[..., 2]; b, d = cp * b + sp * d, -sp * b + cp * d
        return np.stack([c * a - s * d, b, s * a + c * d], -1)
    p = np.stack([x, y, np.full(x.shape, 90.0)], -1); ray = np.array([0, 0, -1.0]); live = np.ones(x.shape, bool); hit = np.zeros(x.shape, bool)
    for _ in range(90):
        d, _k = solid(inside(p[live]), opened); q = p[live]; q[:, 2] -= np.maximum(d * 0.9, 0.05); p[live] = q
        at = np.flatnonzero(live.ravel()); done = d < 0.12; hit.ravel()[at[done]] = True; live.ravel()[at[done | (q[:, 2] < -90)]] = False
        if not live.any(): break
    out = np.zeros((CELL, CELL, 4), np.uint8); pts = p[hit]; e = 0.6
    n = np.stack([solid(inside(pts + np.eye(3)[k] * e), opened)[0] - solid(inside(pts - np.eye(3)[k] * e), opened)[0] for k in range(3)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    own = inside(pts); part = solid(own, opened)[1]
    light = np.array([-0.52, 0.62, 0.59]); light /= np.linalg.norm(light); gl = light + np.array([0, 0, 1]); gl /= np.linalg.norm(gl)
    lit = 0.16 + 0.62 * np.clip(n @ light, 0, 1) + 0.12 * np.clip(n[:, 1], 0, 1) + 0.7 * np.clip(n @ gl, 0, 1) ** 26 + 0.05 * (part == 1)
    lit -= 0.10 * np.clip(-pts[:, 2] / 50, 0, 1)                             # (what is behind is darker)
    tone = np.clip(np.round(lit * 7.4).astype(int), 0, 7)
    img = np.where((grain(own) > 0.62)[:, None], RUST[tone], IRON[tone]); out[hit] = np.concatenate([img, np.full((len(img), 1), 255)], -1)
    # ink where a part stands before another, and all round it
    z = np.where(hit, p[..., 2], -999); step = np.zeros(hit.shape, bool)
    for ax, sh in ((0, 1), (0, -1), (1, 1), (1, -1)): o = np.roll(z, sh, ax); step |= hit & (o - z > 5) & (o > -900)
    out[step, :3] = INK; edge = nd.binary_dilation(hit) & ~hit; out[edge] = (*INK, 255)
    return out

def main():
    frames = [frame(2 * np.pi * i / TURN, 0) for i in range(TURN)]
    ease = lambda t: 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2              # (it springs a little past, and back)
    frames += [frame(0, np.radians(30) * ease((i + 1) / OPEN)) for i in range(OPEN)]
    rows = -(-len(frames) // COLS); sheet = np.zeros((rows * CELL, COLS * CELL, 4), np.uint8)
    for i, f in enumerate(frames): sheet[i // COLS * CELL:(i // COLS + 1) * CELL, i % COLS * CELL:(i % COLS + 1) * CELL] = f
    os.makedirs(os.path.dirname(OUT), exist_ok=True); Image.fromarray(sheet).save(OUT, optimize=True); print(os.path.relpath(OUT, ROOT), sheet.shape)

if __name__ == '__main__': main()
