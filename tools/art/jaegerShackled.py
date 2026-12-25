"""Jaeger as he comes back in the Panzerian halls (JAEGER_SHACKLED), going shackled: his own battle sheet (brothersBattleSheets.py, run that first)
with the blood gone from his skin, his eyes white from edge to edge, and what is in him showing through the plate: thin violet cracks, brightening
and dimming as he breathes. The loop, the stance and the back view are his own.

    python3 tools/art/jaegerShackled.py
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2] / 'frontend/src/assets/sprites/jaeger'
CELL, PER_ROW, FRAMES = 128, 16, 32
# the cracks, in frame 0's pixels: each a line of points, over the cuirass, the shoulder guard, the bracers and up the throat
CRACKS = [[(68, 33), (70, 38), (67, 43), (69, 49), (64, 54)], [(69, 49), (75, 53), (77, 59)], [(67, 43), (61, 45), (59, 50)],
          [(92, 37), (95, 42), (91, 47)], [(84, 58), (80, 62), (82, 66)], [(48, 38), (52, 43), (50, 47)]]


def crack_mask():
    m = np.zeros((CELL, CELL), bool)
    for line in CRACKS:
        for (x0, y0), (x1, y1) in zip(line, line[1:]):
            n = max(abs(x1 - x0), abs(y1 - y0))
            for i in range(n + 1):
                m[round(y0 + (y1 - y0) * i / n), round(x0 + (x1 - x0) * i / n)] = True
    return m


def head_at(a):
    """Where his face is in this frame: the centre of the skin above the chest."""
    r, g, b = (a[..., i].astype(int) for i in range(3))
    skin = (a[..., 3] > 0) & (r > b + 25) & (r > 90) & (np.arange(CELL)[:, None] < 32)
    lab, n = nd.label(skin)
    if not n: return None, skin
    big = lab == 1 + np.argmax(nd.sum(skin, lab, range(1, n + 1)))
    ys, xs = np.nonzero(big)
    return (xs.mean(), ys.mean()), nd.binary_dilation(big, iterations=1) & skin


def turned(frame, f, home, cracks):
    a = np.array(frame)
    at, face = head_at(a)
    pulse = 0.5 - 0.5 * math.cos(f / FRAMES * math.tau)
    rgb = a[..., :3].astype(float)
    # the blood gone: his skin toward a cold grey
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    skin = (a[..., 3] > 0) & (r > b + 25) & (r > 90) & (np.arange(CELL)[:, None] < 32)
    grey = (0.35 * r + 0.5 * g + 0.15 * b)[..., None] * np.array([1.08, 1.12, 1.28])
    rgb = np.where(skin[..., None], rgb * 0.18 + grey * 0.82, rgb)
    dx, dy = (0, 0) if at is None else (round(at[0] - home[0]), round(at[1] - home[1]))
    # the eyes: white all through, a violet edge under them
    for ex, ey, w in ((60, 14, 2), (66, 14, 3)):
        for k in range(w):
            x, y = ex + k + dx, ey + dy
            rgb[y, x] = [236, 232, 255]
            rgb[y + 1, x] = np.array([150, 110, 214]) * (0.7 + 0.3 * pulse)
    m = np.roll(cracks, (dy, 0), (0, 1)) & (a[..., 3] > 0)
    glow = nd.gaussian_filter(m.astype(float), 1.1)
    rgb += (glow * (24 + 46 * pulse))[..., None] * np.array([0.9, 0.35, 1.5]) * (a[..., 3:] > 0)
    rgb[m] = np.array([126, 74, 196]) * (0.72 + 0.5 * pulse)
    a[..., :3] = np.clip(rgb, 0, 255)
    return Image.fromarray(a)


def main():
    src = Image.open(ROOT / 'jaeger_battle.png').convert('RGBA')
    out = src.copy()
    cell = lambda f, base: ((f % PER_ROW) * CELL, (base + f // PER_ROW) * CELL)
    home, _ = head_at(np.array(src.crop((0, 0, CELL, CELL))))
    cracks = crack_mask()
    for f in range(FRAMES):
        x, y = cell(f, 0)
        fr = turned(src.crop((x, y, x + CELL, y + CELL)), f, home, cracks)
        for base in (0, 2): out.paste(fr, cell(f, base))
    out.save(ROOT / 'jaeger_shackled_battle.png', optimize=True)
    print(out.size, 'face at', home)


if __name__ == '__main__':
    main()
