"""The plains grass blades, drawn by hand (in code) rather than generated: the ground (ground.py) has no blades of its own, so these map
objects (GRASS_COVERAGE_1..3) are the grass. Thin one-pixel blades, dark at the root and light at the tip, so they read clearly on the
flat floor. Hard alpha, colours final (the floor is lightened x1.3+8 when baked; these are drawn to sit on that).

    python3 tufts.py [out_dir]     (rollout.py install calls make())
"""
import math, os, random, sys
from PIL import Image

ROOT_C = (52, 56, 30)
RAMP = [(70, 76, 38), (96, 104, 50), (124, 130, 62), (152, 156, 80), (182, 178, 106)]
DRY = [(92, 84, 46), (122, 110, 60), (150, 136, 76), (178, 162, 98), (204, 188, 124)]

def blade(px, x0, y0, h, lean, ramp, rng, W=32, H=32):
    """One blade from (x0, y0) up h pixels, bending by lean (pixels at the tip)."""
    for i in range(h + 1):
        t = i / max(1, h)
        x = int(round(x0 + lean * t * t)); y = y0 - i
        if not (0 <= x < W and 0 <= y < H): continue
        k = min(len(ramp) - 1, int(t * (len(ramp) - 0.01)))
        if t > 0.9 and rng.random() < 0.6: k = len(ramp) - 1
        px[x, y] = ramp[k] + (255,)
        # (a blade that bends far takes a second pixel on the bend, so it is unbroken)
        if i and abs(lean * t * t - lean * ((i - 1) / h) ** 2) > 0.6:
            xp = int(round(x0 + lean * ((i - 1) / h) ** 2))
            if 0 <= xp < W: px[xp, y] = ramp[max(0, k - 1)] + (255,)

def tuft(seed, n, spread, hmin, hmax, dry=0.2):
    rng = random.Random(seed)
    im = Image.new('RGBA', (32, 32)); px = im.load()
    base = 27
    # the roots: a short dark smudge the blades stand in
    for dx in range(-spread // 2, spread // 2 + 1):
        if rng.random() < 0.7: px[16 + dx, base + 1] = ROOT_C + (255,)
    blades = []
    for _ in range(n):
        x0 = 16 + rng.randint(-spread + 1, spread - 1)
        h = rng.randint(hmin, hmax) - abs(x0 - 16) // 2
        lean = (x0 - 16) * 0.9 + rng.uniform(-3, 3)
        blades.append((h, x0, lean))
    # tall ones at the back, drawn first, a shade darker; short ones in front
    for j, (h, x0, lean) in enumerate(sorted(blades, reverse=True)):
        ramp = DRY if rng.random() < dry else RAMP
        if j < len(blades) // 3: ramp = ramp[:1] + ramp[:-1]
        blade(px, x0, base, h, lean, ramp, rng)
    return im

def make(dst):
    for i, im in enumerate((tuft(11, 12, 7, 8, 14), tuft(23, 7, 6, 10, 16, 0.35), tuft(37, 5, 4, 6, 10)), 1):
        im.save(f'{dst}/objGrassCoverage{i}.png')

if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '../../../../frontend/src/assets/mapObjects/plains17')
    make(d)
