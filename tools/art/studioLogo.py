# tools/art/studioLogo.py: python3 tools/art/studioLogo.py   (from the repository root)
# The studio's monkey, cross-legged under his straw hat, meditating (frontend/src/assets/screens/studio_logo.png, shown by screens/boot/studioSplash.js) as a silhouette with smooth edges:
# two cells of 1024 px, his shape in the dark, and black against the light that comes up behind him, with a thin line of it along his edge. He is drawn here, in curves, on a
# grid of 128 (x from the middle of him, y down), after tools/art/sources/studio_logo/monkey_meditating.png.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CELL, OVER, GRID = 1024, 3, 128
N = CELL * OVER
Z = N / GRID


def curve(points, steps=24):
    """a closed curve through the points (centripetal Catmull-Rom); a point given with True is a sharp corner"""
    pts = [np.array(p[:2], float) for p in points]
    sharp = [len(p) > 2 for p in points]
    out, n = [], len(pts)
    for i in range(n):
        p1, p2 = pts[i], pts[(i + 1) % n]
        p0 = pts[i - 1] if not sharp[i] else 2 * p1 - p2
        p3 = pts[(i + 2) % n] if not sharp[(i + 1) % n] else 2 * p2 - p1
        d1, d2, d3 = (max(1e-6, np.linalg.norm(b - a)) ** 0.5 for a, b in ((p0, p1), (p1, p2), (p2, p3)))
        m1 = p2 - p1 + d2 * ((p1 - p0) / d1 - (p2 - p0) / (d1 + d2))
        m2 = p2 - p1 + d2 * ((p3 - p2) / d3 - (p3 - p1) / (d2 + d3))
        for t in np.linspace(0, 1, steps, endpoint=False):
            out.append((2 * t**3 - 3 * t**2 + 1) * p1 + (t**3 - 2 * t**2 + t) * m1 + (3 * t**2 - 2 * t**3) * p2 + (t**3 - t**2) * m2)
    return out


mask = Image.new('L', (N, N), 0)
pen = ImageDraw.Draw(mask)
put = lambda pts, on: pen.polygon([((x + 64) * Z, y * Z) for x, y in pts], fill=255 if on else 0)


def both(points, on=True):
    c = curve(points)
    put(c, on)
    put([(-x, y) for x, y in c], on)


def whole(half):
    """a shape that is the same on both sides, from its right half, top to bottom"""
    left = [(-p[0], *p[1:]) for p in reversed(half) if p[0]]
    return curve(half + left)


# his tail, up in a crook at his side: thick where it leaves him, thinner to its tip
tail = curve([(-30, 92, 1), (-36, 86), (-38.2, 79), (-36.6, 71), (-32.4, 63.5), (-30.6, 55), (-33.4, 49.6), (-39.5, 48), (-45, 51.4), (-46, 57.4), (-42.6, 61.8, 1)], 60)[:-60]
for i, (x, y) in enumerate(tail):
    r = (3.3 - 0.9 * i / len(tail)) * Z
    pen.ellipse([(x + 64) * Z - r, y * Z - r, (x + 64) * Z + r, y * Z + r], fill=255)
# head, neck, shoulders, back
put(whole([(0, 30), (22.6, 36, 1), (22.8, 42), (21, 47.4), (17.2, 51), (15, 54), (16, 57), (20.4, 60.2), (23.4, 65), (21, 80), (17, 96), (0, 100)]), True)
# the arms, out to the knees
both([(16, 58), (21, 60.6), (23.8, 66), (24.8, 74), (27.6, 81.4), (33.6, 87), (40, 91), (39, 97), (32, 96.6), (24, 92.6), (18.4, 86), (15, 76)])
# the legs, one over the other
put(whole([(0, 91), (14, 92.4), (28, 91.6), (36.4, 95), (39, 101), (36, 107), (28, 111), (18, 113.6), (9, 113.8), (0, 111.4)]), True)
# the light between arm and body
both([(16.2, 76.6, 1), (17.4, 83), (20.4, 88), (25.2, 91.4, 1), (19, 92), (14.6, 90.6), (15.4, 84)], False)
# the hands on the knees: finger and thumb closed to a ring, the others let hang
both([(34, 91), (39, 88.8), (44.4, 88.8), (47.4, 91.8), (47.2, 96.4), (46.2, 98.8), (50.4, 102.6), (49.6, 104.8), (45.4, 105.2), (40.4, 104.6), (36.4, 101.4)])
both([(41.4, 92.8), (43.2, 92.6), (43.8, 94.6), (42.6, 96), (41, 95)], False)
# the straw hat, wide, over his eyes
put(whole([(0, 15.4), (3, 16.2), (17, 24.6), (33.2, 33), (34, 34.8), (32.6, 36.2), (23, 40.6), (12, 43), (0, 43.8)]), True)

size = (CELL, CELL)
small = mask.resize(size, Image.LANCZOS)
shape = np.asarray(small, float) / 255
blurred = lambda by: np.asarray(small.filter(ImageFilter.GaussianBlur(by * CELL / GRID)), float) / 255
# the light on him: a line along his edge, brightest where he is topped by it
gy, gx = np.gradient(blurred(0.8))
top = np.clip(gy / (np.hypot(gx, gy) + 1e-6), 0, 1)     # (1: he is below it)
line = np.clip(1.15 - (blurred(0.55) - 0.5) / 0.38, 0, 1) ** 1.6
out = np.zeros((CELL, CELL * 2, 4), np.uint8)
dark, black = np.array([13, 12, 16.0]), np.array([5, 4, 6.0])
glow = np.array([140, 84, 40.0]) * (1 - top[..., None]) + np.array([240, 178, 98.0]) * top[..., None]
out[:, :CELL, :3] = dark
out[:, CELL:, :3] = np.clip(black * (1 - line[..., None]) + glow * line[..., None], 0, 255)
out[..., 3] = np.tile((shape * 255).round().astype(np.uint8), 2)
out[out[..., 3] == 0] = 0
Image.fromarray(out).save('frontend/src/assets/screens/studio_logo.png', optimize=True)
