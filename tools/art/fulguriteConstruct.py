"""The Fulgurite Construct's battle sheet (FULGURITE_CONSTRUCT, the Sea of Glass).

Six contortions of one creature in one picture (sources/battle/fulgurite_construct/poses.webp, an image model's, transparent), brought to its battle size
and strung into a loop that never settles: it holds a pose for a moment, long or short, comes apart into splinters, and is another pose. The lightning
caught in its chest flickers all the while and leaps out along its limbs. The order is dice, but fixed ones (SEED): the same sheet every time.

192 px frames, 16 to a row, FRAMES of them (entityDefinitions.js battlePortraitFramesFront), all facing the party; it has no back view.

    python3 tools/art/fulguriteConstruct.py
"""
import random
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools/art/sources/battle/fulgurite_construct/poses.webp'
OUT = ROOT / 'frontend/src/assets/sprites/fulgurite_construct/fulgurite_construct_portrait.png'
CELL, PER_ROW, FRAMES, SEED = 192, 16, 64, 11
SCALE = 4.4          # pixels of the picture to one of the sheet
GROUND = 184         # the row its feet stand on
CORE_X = 100         # the column its chest is kept to
ARC, ARC_HOT = (120, 190, 214, 255), (236, 250, 255, 255)


def poses():
    """The six figures, cut out, scaled, on one palette: [(RGBA array CELL x CELL, chest (x, y))]."""
    big = Image.open(SRC).convert('RGBA')
    a = np.array(big)
    lab, n = nd.label(a[..., 3] > 128, np.ones((3, 3)))
    sizes = nd.sum(a[..., 3] > 128, lab, range(1, n + 1))
    boxes = nd.find_objects(lab)
    keep = sorted(np.argsort(-sizes)[:6], key=lambda i: (boxes[i][0].start > 580, boxes[i][1].start))
    cut = []
    for i in keep:
        one = a.copy()
        one[lab != i + 1] = 0
        sy, sx = boxes[i]
        im = Image.fromarray(one[sy, sx]).convert('RGBa')
        im = im.resize((round(im.width / SCALE), round(im.height / SCALE)), Image.BOX).convert('RGBA')
        cut.append(np.array(im))
    # one palette for all of them, hard edges
    strip = np.concatenate([c[..., :3][c[..., 3] > 110] for c in cut])[None]
    pal = Image.fromarray(strip).quantize(40, method=Image.Quantize.MEDIANCUT, kmeans=2)
    out = []
    for c in cut:
        solid = c[..., 3] > 110
        rgb = np.array(Image.fromarray(c[..., :3]).quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')).astype(int)
        edge = solid & ~nd.binary_erosion(solid)
        rgb[edge] = rgb[edge] * 0.45                       # its dark outline, a pixel wide, which the scaling thinned
        bright = solid & (rgb.min(2) > 185) & (rgb[..., 2] >= rgb[..., 0])
        lb, k = nd.label(nd.binary_dilation(bright, iterations=2))
        core = lb == 1 + int(np.argmax(nd.sum(bright, lb, range(1, k + 1))))
        cy, cx = (int(v) for v in nd.center_of_mass(core & bright))
        h, w = solid.shape
        x0 = max(2, min(CELL - 2 - w, CORE_X - cx))
        if w > CELL - 20:
            x0 = (CELL - w) // 2
        y0 = GROUND - h + 1
        cell = np.zeros((CELL, CELL, 4), np.uint8)
        cell[y0:y0 + h, x0:x0 + w] = np.dstack([rgb, solid * 255]).astype(np.uint8) * solid[..., None]
        out.append((cell, (cx + x0, cy + y0)))
    return out


def flicker(cell, core, level):
    """The light in its chest at `level` (1: as drawn)."""
    out = cell.astype(float)
    y, x = np.mgrid[:CELL, :CELL]
    near = np.clip(1 - np.hypot(x - core[0], y - core[1]) / 26, 0, 1)
    cold = (out[..., 2] > out[..., 0]) & (out[..., 3] > 0)
    out[..., :3] *= np.where(cold, 1 + (level - 1) * near, 1)[..., None]
    return np.clip(out, 0, 255).astype(np.uint8)


def splinters(cell, core, reach, rng):
    """The figure in pieces, each thrown up to `reach` pixels away from its chest."""
    ys, xs = np.nonzero(cell[..., 3])
    seeds = [rng.randrange(len(ys)) for _ in range(26)]
    sy, sx = ys[seeds], xs[seeds]
    of = np.argmin((ys[:, None] - sy) ** 2 + (xs[:, None] - sx) ** 2, 1)
    out = np.zeros_like(cell)
    for k in range(len(seeds)):
        d = np.hypot(sx[k] - core[0], sy[k] - core[1]) + 1
        r = reach * (0.35 + rng.random())
        dx, dy = round((sx[k] - core[0]) / d * r), round((sy[k] - core[1]) / d * r * 0.8)
        m = of == k
        y, x = np.clip(ys[m] + dy, 0, CELL - 2), np.clip(xs[m] + dx, 0, CELL - 1)
        out[y, x] = cell[ys[m], xs[m]]
    return out


def arc(cell, core, rng):
    """Lightning from its chest to somewhere on it, crooked."""
    ys, xs = np.nonzero(cell[..., 3])
    far = [i for i in (rng.randrange(len(ys)) for _ in range(30)) if 34 < np.hypot(xs[i] - core[0], ys[i] - core[1])]
    if not far:
        return
    ex, ey = int(xs[far[0]]), int(ys[far[0]])
    steps = max(4, int(np.hypot(ex - core[0], ey - core[1]) / 8))
    pts = [core] + [(core[0] + (ex - core[0]) * t / steps + rng.randint(-5, 5), core[1] + (ey - core[1]) * t / steps + rng.randint(-5, 5)) for t in range(1, steps)] + [(ex, ey)]
    line = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = int(max(abs(bx - ax), abs(by - ay))) + 1
        line += [(round(ax + (bx - ax) * i / n), round(ay + (by - ay) * i / n)) for i in range(n + 1)]
    for (x, y) in line:
        if 0 <= x < CELL - 1 and 0 <= y < CELL:
            cell[y, x + 1] = ARC
    for (x, y) in line:
        if 0 <= x < CELL and 0 <= y < CELL:
            cell[y, x] = ARC_HOT


def main():
    rng, figures = random.Random(SEED), poses()
    # the loop: (pose, frames it holds) until FRAMES are filled; it never goes back into the pose it left, and every pose turns up
    while True:
        plan, left, last = [], FRAMES, None
        while left > 0:
            p = rng.choice([i for i in range(6) if i != last])
            n = min(left, rng.choice([3, 3, 4, 5, 7, 9]))
            if left - n < 3:
                n = left
            plan.append((p, n)); left -= n; last = p
        if plan[0][0] != plan[-1][0] and len({p for p, _ in plan}) == 6:
            break
    sheet, f = Image.new('RGBA', (CELL * PER_ROW, CELL * (FRAMES // PER_ROW))), 0
    for p, n in plan:
        cell, core = figures[p]
        for k in range(n):
            level = rng.choice([0.55, 0.8, 1, 1, 1.25, 1.6]) if 0 < k < n - 1 else 1.7
            fr = flicker(cell, core, level)
            if k == 0:
                fr = splinters(fr, core, 5, rng)           # falling into place
            elif k == n - 1:
                fr = splinters(fr, core, 11, rng)          # coming apart
            elif rng.random() < 0.3:
                fr = np.roll(fr, rng.choice([-1, 1]), 1)   # a twitch
            if k in (0, n - 1) or rng.random() < 0.3:
                arc(fr, core, rng)
            sheet.paste(Image.fromarray(fr), ((f % PER_ROW) * CELL, (f // PER_ROW) * CELL))
            f += 1
    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT, optimize=True)
    print(OUT.relative_to(ROOT), sheet.size, plan)


if __name__ == '__main__':
    main()
