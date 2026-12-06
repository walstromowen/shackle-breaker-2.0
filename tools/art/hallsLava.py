# tools/art/hallsLava.py: python3 tools/art/hallsLava.py   (from the repository root; after tools/art/panzerianHalls.py)
# The flowing lava of the Panzerian halls (biomeDefinitions.js PANZERIAN_HALLS_INTERIOR `waterField`). It is one field eight tiles square that
# repeats without a seam, its blobs of molten rock swelling, drifting and sinking over a loop of 32 frames, with sparks of bright glint that come
# and go on it, as the water's do. Every lava cell shows the tile of the field its place in the 8 x 8 grid asks for, all on the same frame, so the
# whole sea flows as one (blobTerrainRenderer.js).
#   tilesets/panzerian_halls/lava_field_anim.png   64 columns (tile tx + 8 * ty of the field) x 32 rows (the frames), 32 px tiles
#   tilesets/panzerian_halls/water_blob47_rim.png  the shore's rocky rim alone (water_blob47_anim.png without its water): drawn over the field
#                                                  where the lava meets the stone, the shore sheet itself only saying where the lava is
import numpy as np
from PIL import Image
ROOT = 'frontend/src/assets/tilesets/panzerian_halls/'
TAU = 2 * np.pi
T, K = 32, 8                 # a tile, and the field's width in tiles
N, F = T * K, 32             # the field in px, and its frames
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
rng = np.random.default_rng(23)

# the swell: waves of whole periods across the field (so it repeats every N px) and whole periods over the loop (so frame F is frame 0), the
# space they run in itself warped by a slow wave, so the blobs bend and stretch as they go rather than slide
WAVES = []
while len(WAVES) < 16:
    kx, ky = int(rng.integers(-6, 7)), int(rng.integers(-6, 7))
    if abs(kx) + abs(ky) < 2: continue
    WAVES.append((kx, ky, int(rng.choice([-1, 1])), rng.uniform(0, TAU), 1 / np.hypot(kx, ky) ** 0.5))
while len(WAVES) < 24:
    kx, ky = int(rng.integers(-12, 13)), int(rng.integers(-12, 13))
    if abs(kx) + abs(ky) < 10: continue
    WAVES.append((kx, ky, int(rng.choice([-2, 2])), rng.uniform(0, TAU), 0.18))
def swell(f):
    ph = TAU * f / F
    wx = 7 * np.sin(TAU * (4 * yy + 2 * xx) / N + 1.0 + ph) + 5 * np.sin(TAU * (3 * xx - 5 * yy) / N + 0.4 - ph)
    wy = 7 * np.sin(TAU * (4 * xx - 2 * yy) / N + 2.0 - ph) + 5 * np.sin(TAU * (5 * xx + 3 * yy) / N + 2.9 + ph)
    s = np.zeros((N, N), np.float32)
    for kx, ky, m, p, a in WAVES: s += a * np.sin(TAU * (kx * (xx + wx) + ky * (yy + wy)) / N + p - m * ph)
    return s
S = np.array([swell(f) for f in range(F)])
S = (S - S.min()) / (S.max() - S.min())

# flat bands of colour, as the pixel-art water is: cooling crust in the troughs, white-hot on the crests
TONES = [(0.00, (70, 12, 6)), (0.20, (128, 24, 6)), (0.36, (184, 46, 8)), (0.56, (228, 92, 14)), (0.74, (250, 146, 30)), (0.87, (255, 210, 90))]
# glints: short dashes that flare up, drift a few px with the flow and go out, each on its own beat of the loop
GLINTS = [(int(rng.integers(0, N)), int(rng.integers(0, N)), int(rng.integers(0, F)), int(rng.integers(3, 6))) for _ in range(160)]
def frame(f):
    rgb = np.zeros((N, N, 3), np.float32)
    for t, c in TONES: rgb[S[f] >= t] = c
    for x0, y0, k0, L in GLINTS:
        age = (f - k0) % F
        if age > 7: continue
        hot = 2 <= age <= 5
        for i in range(L if hot else max(1, L - 2)): rgb[y0, (x0 + age // 2 + i) % N] = (255, 236, 150) if hot else (255, 186, 70)
    return rgb

sheet = np.zeros((T * F, T * K * K, 4), np.uint8)
sheet[..., 3] = 255
for f in range(F):
    fr = frame(f).astype(np.uint8)
    for ty in range(K):
        for tx in range(K):
            v = tx + K * ty
            sheet[f * T:(f + 1) * T, v * T:(v + 1) * T, :3] = fr[ty * T:(ty + 1) * T, tx * T:(tx + 1) * T]
Image.fromarray(sheet, 'RGBA').save(ROOT + 'lava_field_anim.png', optimize=True)

# the rim alone: the shore sheet with its water taken out (the water there is the molten field panzerianHalls.py painted, its rim a dark crust)
shore = np.asarray(Image.open(ROOT + 'water_blob47_anim.png').convert('RGBA')).copy()
cave = np.asarray(Image.open('frontend/src/assets/tilesets/cave_interior/water_blob47_anim.png').convert('RGBA'))
r, g, b = (cave[..., i].astype(int) for i in range(3))
water = (cave[..., 3] > 0) & (b > r + 6)
shore[water, 3] = 0
Image.fromarray(shore, 'RGBA').save(ROOT + 'water_blob47_rim.png', optimize=True)
print('ok', sheet.shape, shore.shape)
