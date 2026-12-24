"""The mountains of the Sea of Glass (biome SEA_OF_GLASS): crags of dark, glazed rock burst up through the glass, all blades and splinters.

    python3 tools/art/glassCrags.py [--preview out.png]

Each is a cluster of spires, the tallest at the back, drawn in code at the game's scale (32 px a tile), lit from the upper left: a spire is a fan of flat
facets about a crooked ridge, its sides broken into steps, with fused glass run over its tip. -> frontend/src/assets/mapObjects/objGlassCrag*.png
(MAP_OBJECTS_DEFINITIONS.GLASS_CRAG_*: keep the sizes and the foot rows in step with their hitboxes).
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OBJ = f'{ROOT}/frontend/src/assets/mapObjects'
EDGE = (9, 13, 21)
LIT = [(104, 128, 141), (88, 111, 125), (73, 95, 110), (60, 80, 95)]
DARK = [(47, 64, 79), (38, 53, 67), (30, 43, 56), (23, 34, 46)]
GLAZE = [(196, 240, 236), (136, 196, 199), (92, 154, 162), (58, 108, 120)]

def spire(im, rng, bx, by, w, h, lean, far=0.0, glaze=1.0):
    """one spire: its foot's middle (bx, by), w px across there, h tall, its tip `lean` px to the side; far: 0..1, how much it sinks into the haze"""
    n = max(3, int(round(h / 24)) + 1)
    ts = np.concatenate([[0], np.sort((np.arange(1, n) + rng.uniform(-0.35, 0.35, n - 1)) / n), [1]])
    tip = np.array([bx + lean, by - h])
    mid = lambda t: np.array([bx + lean * (1 - t), by - h * (1 - t)])
    ridge = [tip]
    for k, t in enumerate(ts[1:]): ridge.append(mid(t) + [w * rng.uniform(0.04, 0.15) * (-1) ** k * min(1, t * 1.4) + w * 0.05 * t, 3 if t == 1 else 0])
    # its two sides: a sheer drop, then a ledge out, again and again, at other heights on each side; one side is much steeper than the other
    def side(s, bulge):
        m = max(2, int(round(h / rng.uniform(15, 24)))); pts = [tip]; cut = np.sort(rng.uniform(0.06, 0.97, m)); share = rng.dirichlet(np.full(m + 1, 1.3))
        out = 0.0; reach = w / 2 * bulge; foot = (bx + s * reach - tip[0]) * s
        for c, q in zip(cut, share):
            y = tip[1] + h * c; out += foot * q * 0.3; pts.append(np.array([tip[0] + s * out, y]))              # the drop
            out += foot * q * 0.7; pts.append(np.array([tip[0] + s * out, y + rng.uniform(1, 5)]))              # the ledge
        pts.append(np.array([tip[0] + s * foot, by + rng.uniform(-3, 0)]))
        return pts
    b = rng.uniform(0.85, 1.15); left, right = side(-1, b), side(1, 2 - b)
    haze = np.array([44, 74, 88])
    tone = lambda c: tuple(int(v) for v in np.array(c) * (1 - far) + haze * far) + (255,)
    layer = Image.new('RGBA', im.size); d = ImageDraw.Draw(layer)
    def face(edge, tones):
        # facets between an edge and the ridge: each ridge point fans to the edge points beside it
        ey = [p[1] for p in edge]; m = len(ridge); i = 0; prev = None
        for a in range(len(edge) - 1):
            while i < m - 2 and ridge[i + 1][1] < (ey[a] + ey[a + 1]) / 2:
                d.polygon([tuple(ridge[i]), tuple(ridge[i + 1]), tuple(edge[a])], fill=tone(tones[pick(prev)])); i += 1
            prev = pick(prev)
            d.polygon([tuple(edge[a]), tuple(edge[a + 1]), tuple(ridge[i])], fill=tone(tones[prev]))
            d.polygon([tuple(edge[a + 1]), tuple(ridge[i]), tuple(ridge[i + 1])], fill=tone(tones[prev]))
        while i < m - 1: d.polygon([tuple(ridge[i]), tuple(ridge[i + 1]), tuple(edge[-1])], fill=tone(tones[pick(prev)])); i += 1
    def pick(prev):
        c = [k for k in range(4) if k != prev]; return int(rng.choice(c))
    face(right, DARK); face(left, LIT)
    body = np.asarray(layer)[..., 3].copy()
    # broken flutes down the faces: thin splinters of light and dark that follow the slope
    for _ in range(int(h * w / 420) + 2):
        t = rng.uniform(0.2, 0.95); s = rng.choice([-1, 1]); u = rng.uniform(0.15, 0.85); L = rng.uniform(5, 15)
        c = mid(t) + [s * u * w / 2 * t, 0]; dirv = np.array([s * u * w / 2 - lean * 0.8, h]); dirv = dirv / np.hypot(*dirv)
        e = c + dirv * L
        if s < 0: d.line([tuple(c), tuple(e)], fill=tone(LIT[0] if rng.random() < 0.5 else DARK[1]))
        else: d.line([tuple(c), tuple(e)], fill=tone(DARK[3] if rng.random() < 0.6 else LIT[3]))
    d.line([tuple(p) for p in ridge], fill=tone(LIT[0]))
    # a rim of glass along the lit side's edges and ledges, broken; a little of it run down below the tip
    a = np.asarray(layer).copy(); a[..., 3] = body; solid = body > 0
    if glaze:
        lum = a[..., :3] @ [0.3, 0.59, 0.11]; keep = 0; on = True
        for x in range(a.shape[1]):
            ys = np.flatnonzero(solid[:, x])
            if not len(ys): continue
            if keep <= 0: on = rng.random() < 0.62; keep = rng.integers(2, 9)
            keep -= 1; y0 = ys[0]; lit = lum[min(y0 + 2, a.shape[0] - 1), x] > 66
            deep = (rng.integers(3, 8) if y0 < by - h + h * 0.13 * glaze else 2) if on else 0
            for k in range(min(deep, len(ys))): a[y0 + k, x, :3] = tone((GLAZE[0] if k == 0 and lit else GLAZE[1] if k < 2 and lit else GLAZE[2] if lit else GLAZE[3]))[:3]
    # a dark line about it
    e = np.zeros_like(solid)
    e[1:] |= solid[:-1]; e[:-1] |= solid[1:]; e[:, 1:] |= solid[:, :-1]; e[:, :-1] |= solid[:, 1:]
    a[e & ~solid] = tuple(EDGE) + (255,)
    im.alpha_composite(Image.fromarray(a))

def crag(tw, th, seed, tall, small, mouth=None):
    """tw x th tiles. tall: [(x 0..1, height 0..1, width in tiles, lean px)] from the back to the front; small: how many splinters stand about its foot;
    mouth: the tile column of a cave mouth in its foot"""
    rng = np.random.default_rng(seed); W, H = tw * 32, th * 32; im = Image.new('RGBA', (W, H))
    n = len(tall)
    for i, (x, h, w, lean) in enumerate(tall):
        f = i / max(1, n - 1)                                            # 0 the back, 1 the front
        by = H - 5 - (1 - f) * min(34, H * 0.16)
        spire(im, rng, x * W, by, w * 32, h * (H - 12) - (1 - f) * min(34, H * 0.16), lean, far=0.3 * (1 - f))
    if mouth is not None: cave(im, rng, mouth * 32 + 16, H - 2)
    for i in range(small):
        x = rng.uniform(0.07, 0.93) * W
        if mouth is not None and abs(x - mouth * 32 - 16) < 30: continue
        spire(im, rng, x, H - 3 - rng.uniform(0, 5), rng.uniform(14, 26), rng.uniform(13, 34), rng.uniform(-9, 9) + (x / W - 0.5) * 12, glaze=0.7)
    return im

def cave(im, rng, cx, by):
    """a cave mouth: a cleft between two leaning slabs, black inside"""
    spire(im, rng, cx - 25, by - 1, 34, 58, 13, glaze=0.4); spire(im, rng, cx + 26, by - 1, 34, 67, -14, glaze=0.4)
    d = ImageDraw.Draw(im)
    hole = [(cx - 14, by + 1), (cx - 15, by - 14), (cx - 10, by - 27), (cx - 11, by - 33), (cx - 2, by - 47), (cx + 2, by - 40), (cx + 9, by - 31), (cx + 9, by - 24), (cx + 15, by - 12), (cx + 14, by + 1)]
    d.polygon([(x + (2 if x > cx else -2), y - (2 if y < by - 30 else 0)) for x, y in hole], fill=EDGE + (255,))
    d.polygon(hole, fill=(5, 7, 12, 255))
    d.line([(cx - 15, by - 14), (cx - 11, by - 27)], fill=LIT[1] + (255,)); d.line([(cx - 12, by - 33), (cx - 3, by - 47)], fill=GLAZE[1] + (255,))
    for k in range(3): d.line([(cx - 12 + k, by - k * 2), (cx + 12 - k, by - k * 2)], fill=((40, 62, 72, 255), (24, 38, 47, 255), (13, 21, 28, 255))[k])

CRAGS = {
    'objGlassCrag1': lambda: crag(7, 9, 21, [(0.27, 0.66, 2.9, -22), (0.74, 0.74, 2.8, 20), (0.50, 1.0, 3.6, 12), (0.17, 0.36, 2.2, -14), (0.83, 0.34, 2.2, 16), (0.36, 0.50, 2.7, -16), (0.62, 0.30, 2.6, 14)], 4),
    'objGlassCrag2': lambda: crag(9, 8, 36, [(0.36, 0.80, 3.2, -18), (0.66, 1.0, 3.5, 20), (0.19, 0.55, 2.9, -26), (0.50, 0.62, 3.0, 6), (0.85, 0.47, 2.5, 18), (0.12, 0.27, 2.0, -10), (0.37, 0.36, 3.0, -16), (0.68, 0.40, 2.9, 14)], 5),
    'objGlassCrag3': lambda: crag(4, 7, 55, [(0.66, 0.62, 2.1, 12), (0.45, 1.0, 2.5, -14), (0.27, 0.38, 1.9, -8), (0.68, 0.30, 2.0, 10)], 3),
    'objGlassCrag4': lambda: crag(5, 5, 74, [(0.33, 0.80, 2.4, -18), (0.62, 1.0, 2.6, 16), (0.80, 0.45, 1.8, 12), (0.20, 0.36, 1.8, -10), (0.50, 0.44, 2.4, -6)], 3),
    'objGlassCragCave': lambda: crag(7, 8, 93, [(0.25, 0.76, 2.9, -20), (0.76, 0.62, 2.7, 22), (0.52, 1.0, 3.6, -10), (0.15, 0.38, 2.0, -12), (0.86, 0.36, 2.0, 12), (0.50, 0.55, 3.8, 8)], 4, mouth=3),
}

def main():
    out = {k: f() for k, f in CRAGS.items()}
    out['objGlassCragMouth'] = out['objGlassCragCave'].crop((96, 224, 128, 256))   # (the cell of its cave mouth, walked into)
    for k, im in out.items(): im.save(f'{OBJ}/{k}.png', optimize=True)
    if '--preview' in sys.argv:
        W = Image.new('RGBA', (2300, 640), (56, 97, 107, 255)); x = 20
        for im in out.values(): b = im.resize((im.width * 2, im.height * 2), 0); W.alpha_composite(b, (x, 620 - b.height)); x += b.width + 20
        W.save(sys.argv[sys.argv.index('--preview') + 1])

if __name__ == '__main__': main()
