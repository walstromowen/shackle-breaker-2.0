"""objCaveEntrance*Tall.png: the cave mouth for a cliff two tall (shared/world/bluffs.js; CAVE_ENTRANCE_TALL). A wide, high opening set back in the rock:
round it the thickness of the wall is seen (its sides and its roof, the biome's own cliff rock in shade), then the dark, with the floor running in from the
foot of the wall. Made from the biome's cliff sheets, so its rock is the wall's; all of it lies within the wall.
    python3 tools/art/caveMouthTall.py"""
import numpy as np
from PIL import Image
ART, TILES, T = 'frontend/src/assets/mapObjects/', 'frontend/src/assets/tilesets/', 32
W, H = 96, 128                 # 3 x 4 cells: the bluff's last row, the step, the row the foot hangs into, the ground before it
FOOT = 64 + 26                 # the foot of the wall
OUT = (31, 19, FOOT)           # the opening in the wall's face: half its width, its top, its foot
IN = (22, 32, FOOT - 11)       # and where the dark begins, further in
N, NE, E, SE, S, SW, WW, NW = (1 << i for i in range(8))
KINDS = {'': ('plains', (74, 56, 40)), 'Desert': ('desert', (124, 96, 62)), 'Snow': ('snowy_mountains', (92, 98, 116)), 'Blight': ('capital_blight', (58, 50, 46)), 'Forest': ('marionette_forest', (52, 54, 38))}

def reduce(m):
    if not (m & N and m & E): m &= ~NE
    if not (m & S and m & E): m &= ~SE
    if not (m & S and m & WW): m &= ~SW
    if not (m & N and m & WW): m &= ~NW
    return m
POS = sorted({reduce(i) for i in range(256)}).index(reduce(255 & ~S))   # a straight south face
rng = np.random.default_rng(11)
CHIP = {k: rng.integers(-1, 2, 200) for k in ('l', 'r', 't')}

def arch(half, top, foot, rough):
    m = np.zeros((H, W), bool); h = foot - top
    for y in range(top - 1, foot):
        t = min(1.0, max(0.0, (foot - y) / h))
        half_y = half * max(0.0, 1 - max(0.0, (t - 0.42) / 0.58) ** 2.5) ** (1 / 2.5)      # straight sides, a round roof
        l, r = (int(CHIP[k][y // 4]) if rough else 0 for k in 'lr')
        a, b = round(48 - half_y + l), round(48 + half_y + r)
        if half_y > 3: m[y, max(0, a):b] = True
    return m

def edge(m):
    p = np.pad(m, 1); return m & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])

for kind, (biome, ground) in KINDS.items():
    sheet = {k: np.array(Image.open(f'{TILES}{biome}/cliff_blob47_{k}.png').convert('RGBA')) for k in ('wall', 'ext_step', 'ext')}
    face = np.zeros((H, W + 2 * T, 4), np.uint8)
    px, py = POS % 8 * T, POS // 8 * T
    for c in range(5):
        for row, k in enumerate(('wall', 'ext_step', 'ext')):
            face[row * T:row * T + T, c * T:c * T + T] = sheet[k][py:py + T, px + (c % 4) * 256:px + (c % 4) * 256 + T]
    face = face.astype(float)
    out = np.zeros((H, W, 4)); hole = arch(*OUT, True); deep = arch(*IN, True)
    for y in range(H):
        for x in range(W):
            if not hole[y, x]: continue
            dx = x - 47.5
            floor = y >= IN[2] and abs(dx) <= IN[0] + (OUT[0] - IN[0]) * (y - IN[2] + 1) / (FOOT - IN[2])
            if deep[y, x]:
                t = (y - IN[1]) / (IN[2] - IN[1])               # black under the roof, a little light near the floor
                c = np.array((9, 7, 11)) + np.array(ground) * 0.16 * max(0, t - 0.45) / 0.55
            elif floor:                                         # the ground runs in, darker as it goes
                t = (y - IN[2]) / (FOOT - 1 - IN[2])
                g = (rng.random() - 0.5) * 0.09
                c = np.array(ground) * (0.30 + 0.42 * round(t * 4) / 4 + g)
            else:                                               # the thickness of the wall: its rock, turned away from the light
                roof = max(0.0, (OUT[1] + 24 - y) / 24)
                sx = int(np.clip(x + T + (13 if dx < 0 else -13), 0, W + 2 * T - 1)); sy = int(np.clip(y + 9 * (roof > 0), 10, FOOT - 6))
                k = (0.66 if dx > 0 else 0.52) * (1 - 0.45 * roof)
                far = np.hypot(dx / OUT[0], 0) if y > OUT[1] + 24 else 1
                k *= 0.72 + 0.28 * far
                c = face[sy, sx, :3] * k
            out[y, x] = (*c, 255)
    dark = np.array((22, 10, 14))
    out[edge(deep) & (np.arange(H)[:, None] < IN[2] - 1)] = (12, 7, 10, 255)
    e = edge(hole); e[FOOT - 1] = False
    out[e] = (*dark, 255)
    # the lit lip of the wall right round it, a pixel wide; the wall's own shade just inside the edge
    p = np.pad(hole, 1); ring = ~hole & (p[2:, 1:-1] | p[1:-1, 2:] | p[1:-1, :-2]); ring[FOOT:] = False
    out[ring] = (255, 226, 190, 46)
    # the foot of the opening is as broken as the foot of the rock beside it
    for x in range(W):
        if hole[FOOT - 1, x] and (x // 3 * 7) % 5 < 2: out[FOOT - 1, x] = 0
    Image.fromarray(out.round().clip(0, 255).astype(np.uint8)).save(f'{ART}objCaveEntrance{kind}Tall.png'); print(biome)
