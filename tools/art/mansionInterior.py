# tools/art/mansionInterior.py: python3 tools/art/mansionInterior.py   (from the repository root)
# The tileset of the governor's mansion in Vicus Paludis (biome MANSION_INTERIOR): a royal house gone to ruin. Drawn here from nothing but the castle sheets' shapes and stone (which
# cell of a sheet is which piece of wall: tilesets/castle_ruins_exterior), so it fits the same renderer.
#   the walls   one face, 44 px tall: a walnut cornice with a dull gilded bead, stained crimson damask, a rail, walnut wainscot, on a course of stone
#               (cliff wall = its top 16 px, the lower half of a cell; cliff ext = the 28 px under it). In five looks of the eight the panelling has come off the stone behind it
#   the floor   oak parquet in a basket weave: squares of four strips, across and along by turns, grey with dust, a strip gone here and there
# and, lying on it, where the parquet has given way to the flagstones under it (objBrokenFloor: 3 drawings, 96 x 64), and the royal carpet that runs up the hall to the
# throne (objRugRoyal: 3 drawings, 96 x 64, unbroken from one to the next: worn, torn, burnt through).
import os
import numpy as np
from PIL import Image

CASTLE, OUT, MO = 'frontend/src/assets/tilesets/castle_ruins_exterior/', 'frontend/src/assets/tilesets/mansion_interior/', 'frontend/src/assets/mapObjects/'
os.makedirs(OUT, exist_ok=True)
VARIANTS = 8
rng = np.random.default_rng(7)
hexes = lambda *h: [tuple(int(x[i:i + 2], 16) for i in (0, 2, 4)) for x in h]
WOOD = hexes('17100d', '251811', '36241a', '473023', '58402f', '6c5340')          # walnut, dark to lit, dusty
GOLD = hexes('41301a', '6a5126', '92733a', 'b89a5c')
RED = hexes('2b1014', '3b151b', '4a1c22', '59272b')
OAK = hexes('33251b', '453325', '503c2c', '5b4634', '685240')
STONE_IN = 0.8                                                                    # the castle's stone, in here: in the dark


def ragged(w, h, seed, hole):
    """a ragged hole: `hole`(x, y) under 1 inside it, its edge eaten away by noise four px wide"""
    r = np.random.default_rng(seed); n = r.random((h // 4 + 2, w // 4 + 2)); m = np.zeros((h, w), bool)
    for y in range(h):
        for x in range(w): m[y, x] = hole(x, y) + (n[y // 4, x // 4] - .5) * .9 < 1
    return m


# where the panelling is gone, look by look (x, y in the 32 x 44 face)
GONE = {1: lambda x, y: ((x - 17) / 11) ** 2 + ((y - 32) / 9) ** 2, 3: lambda x, y: ((x - 13) / 10) ** 2 + ((y - 12) / 8) ** 2, 4: lambda x, y: ((x - 16) / 14) ** 2 + ((y - 27) / 17) ** 2,
        6: lambda x, y: ((x - 20) / 8) ** 2 + ((y - 14) / 7) ** 2, 7: lambda x, y: ((x - 15) / 13) ** 2 + ((y - 36) / 7) ** 2}


def broken(f, v, stone):
    """the face with the castle's stone showing where its panelling has come away, and a course of stone along its foot"""
    stone = np.clip(stone * STONE_IN, 0, 255).astype(np.uint8); out = f.copy()
    if v in GONE:
        m = ragged(32, 44, 40 + v, GONE[v]); m[:, :2] = m[:, -2:] = False; m[:3] = False
        out[m] = stone[m]
        up = np.zeros_like(m); up[1:] = m[1:] & ~m[:-1]; left = np.zeros_like(m); left[:, 1:] = m[:, 1:] & ~m[:, :-1]
        out[up | left] = WOOD[0]                                                    # the shade of what is left of the panelling
        rim = np.zeros_like(m); rim[:-1] = m[:-1] & ~m[1:]; out[rim] = WOOD[5] if v % 2 else WOOD[4]
    r = np.random.default_rng(90 + v)
    for _ in range(3):                                                              # damp, run down the cloth
        x, y, n = int(r.integers(2, 30)), int(r.integers(6, 10)), int(r.integers(4, 11))
        c = out[y:y + n, x]; out[y:y + n, x] = (c * .72).astype(np.uint8)
    out[38:] = stone[38:]; out[38] = WOOD[0]
    return out


def face(v):
    """one look of the wall, 32 x 44"""
    f = np.zeros((44, 32, 3), np.uint8)
    f[0], f[1], f[2], f[3], f[4] = WOOD[1], WOOD[4], WOOD[3], GOLD[2], GOLD[0]     # the cornice
    f[3, ::4] = GOLD[3]
    f[5:21] = RED[1]                                                                # damask: a small lily in every 16 x 16, woven a shade lighter
    lily = ['.......#........', '......###.......', '......###.......', '...#...#...#....', '..##..###..##...', '..#.#.###.#.#...', '...#.#####.#....', '.....#####......',
            '...#########....', '......###.......', '.....#.#.#......', '....##.#.##.....', '.......#........', '................', '................', '................']
    for y in range(16):
        for x in range(32):
            if lily[y][x % 16] == '#': f[5 + y, x] = RED[2] if (x + y) % 5 else RED[3]
    f[5] = RED[0]
    f[:21, 0] = np.where(np.arange(21)[:, None] > 4, RED[0], f[:21, 0])             # a seam between two lengths of it
    f[21], f[22], f[23] = GOLD[1], GOLD[3], WOOD[0]                                 # the rail
    f[24:40] = WOOD[3]                                                              # the wainscot: two raised panels to a cell
    for px in (0, 16):
        f[24:40, px] = WOOD[1]; f[24:40, px + 1] = WOOD[4]
        f[26:38, px + 3:px + 14] = WOOD[1]
        f[27:38, px + 4:px + 14] = WOOD[4]
        f[27:37, px + 4:px + 13] = WOOD[2]
        f[28:36, px + 5:px + 12] = WOOD[3]
        for _ in range(3):                                                          # the grain
            x, y, n = px + 5 + int(rng.integers(0, 7)), 28 + int(rng.integers(0, 5)), int(rng.integers(2, 4))
            f[y:y + n, x] = WOOD[2] if rng.random() < .6 else WOOD[4]
        if (v + px // 16) % 3 == 0: f[31:33, px + 8] = GOLD[1]; f[32, px + 7:px + 10] = GOLD[2]
    f[39], f[40], f[41], f[42], f[43] = WOOD[1], WOOD[5], WOOD[4], WOOD[2], WOOD[0]    # the skirting
    return f


def walls():
    sheets = {n: np.asarray(Image.open(CASTLE + n).convert('RGBA')) for n in ('cliff_blob47_wall.png', 'cliff_blob47_ext.png')}
    top, low = sheets['cliff_blob47_wall.png'], sheets['cliff_blob47_ext.png']
    for name, part in (('cliff_blob47_wall.png', 'top'), ('cliff_blob47_ext.png', 'low')):
        a = np.asarray(Image.open(CASTLE + name).convert('RGBA'))[:, :256 * VARIANTS].copy()
        for v in range(VARIANTS):
            stone = np.concatenate([top[16:32, v * 256 + 32:v * 256 + 64, :3], low[:28, v * 256 + 32:v * 256 + 64, :3]])
            f = broken(face(v), v, stone)
            for cy in range(a.shape[0] // 32):
                for cx in range(8):
                    cell = a[cy * 32:cy * 32 + 32, v * 256 + cx * 32:v * 256 + cx * 32 + 32]
                    if not cell[..., 3].any(): continue
                    cell[:] = 0
                    if part == 'top': cell[16:, :, :3], cell[16:, :, 3] = f[:16], 255
                    else: cell[:28, :, :3], cell[:28, :, 3] = f[16:], 255
        Image.fromarray(a).save(OUT + name, optimize=True)
    a = np.asarray(Image.open(CASTLE + 'cliff_blob47_floor.png').convert('RGBA'))[:, :256 * VARIANTS].copy()    # the tops of the walls (void, inside)
    L = (a[..., :3] @ np.array([.3, .59, .11])) / 255
    for c in range(3): a[..., c] = np.clip(WOOD[0][c] + (WOOD[3][c] - WOOD[0][c]) * L, 0, 255)
    Image.fromarray(a).save(OUT + 'cliff_blob47_floor.png', optimize=True)
    Image.open(CASTLE + 'cliff_blob47_shadow.png').save(OUT + 'cliff_blob47_shadow.png', optimize=True)


def parquet(r):
    t = np.zeros((32, 32, 3), np.uint8)
    for qy in (0, 16):
        for qx in (0, 16):
            sq = np.zeros((16, 16, 3), np.uint8)
            for s in range(4):
                tone = int(r.choice([1, 2, 2, 2, 3]))
                sq[s * 4:s * 4 + 4] = OAK[tone]
                sq[s * 4] = OAK[tone + 1]
                sq[s * 4 + 3] = OAK[0] if s == 3 else OAK[max(0, tone - 1)]
                for _ in range(1):
                    x, n = int(r.integers(1, 10)), int(r.integers(3, 6))
                    sq[s * 4 + 1 + int(r.integers(0, 2)), x:x + n] = OAK[max(1, tone - 1)]
            if r.random() < .05: q = int(r.integers(0, 4)); x = int(r.integers(0, 9)); sq[q * 4:q * 4 + 4, x:x + 7] = WOOD[0]; sq[q * 4 + 3, x:x + 7] = OAK[0]   # a piece of a strip gone
            sq[:, 15] = OAK[0]
            t[qy:qy + 16, qx:qx + 16] = sq if (qx == qy) else sq.transpose(1, 0, 2)
    return t


def floors():
    r = np.random.default_rng(3)
    looks = [parquet(r) for _ in range(6)]
    for name in ('primary_floor_blob47.png', 'secondary_floor_blob47.png'):
        a = np.zeros((192, 256 * 6, 4), np.uint8); a[..., 3] = 255
        for cy in range(6):
            for cx in range(48): a[cy * 32:cy * 32 + 32, cx * 32:cx * 32 + 32, :3] = looks[cx // 8]
        Image.fromarray(a).save(OUT + name, optimize=True)
    a = np.asarray(Image.open('frontend/src/assets/tilesets/house_interior/secondary_floor_on_level.png').convert('RGBA')).copy()
    for cy in range(a.shape[0] // 32):
        for cx in range(a.shape[1] // 32): a[cy * 32:cy * 32 + 32, cx * 32:cx * 32 + 32, :3] = looks[0]
    a[a[..., 3] == 0] = 0
    Image.fromarray(a).save(OUT + 'secondary_floor_on_level.png', optimize=True)


def carpet():
    """the runner, three cells wide: crimson, a gilded band along either edge, a lozenge in gold thread every 32 px; worn, torn along an edge, burnt through"""
    c = np.zeros((64, 96, 4), np.uint8)
    x0, x1 = 9, 87
    c[:, x0:x1, :3], c[:, x0:x1, 3] = RED[2], 255
    for y in range(64): c[y, x0 + 12:x1 - 12, :3] = RED[3] if y % 2 else RED[2]
    for e, d in ((x0, 1), (x1 - 1, -1)):
        for i, col in enumerate((RED[0], GOLD[0], GOLD[2], GOLD[3], GOLD[1], RED[0], RED[1], RED[1], RED[1], RED[0], GOLD[1], RED[0])): c[:, e + i * d, :3] = col
        for y in range(3, 64, 8): c[y:y + 2, e + 7 * d, :3] = GOLD[2]
    for cy in (16, 48):
        for y in range(-11, 12):
            for x in range(-15, 16):
                m = abs(x) / 15 + abs(y) / 11
                if .86 < m <= 1: c[cy + y, 48 + x, :3] = GOLD[1]
                elif .74 < m <= .86: c[cy + y, 48 + x, :3] = RED[0]
                elif .3 < m <= .42: c[cy + y, 48 + x, :3] = GOLD[2]
                elif m <= .14: c[cy + y, 48 + x, :3] = GOLD[3]
        for x in (28, 67): c[(cy + 16) % 64 - 1:(cy + 16) % 64 + 1, x:x + 2, :3] = GOLD[1]
    r = np.random.default_rng(5); out = np.concatenate([c] * 3, axis=1)
    for i in range(3):
        d = out[:, i * 96:i * 96 + 96]
        for _ in range(26):                                                         # worn to the thread, and stained
            x, y, w, h = int(r.integers(x0 + 10, x1 - 16)), int(r.integers(1, 58)), int(r.integers(3, 9)), int(r.integers(1, 4))
            d[y:y + h, x:x + w, :3] = (d[y:y + h, x:x + w, :3] * r.choice([.7, .8, .88])).astype(np.uint8)
        holes = [[], [(ragged(96, 64, 61, lambda x, y: ((x - 86) / 17) ** 2 + ((y - 30) / 15) ** 2), RED[0])],
                 [(ragged(96, 64, 67, lambda x, y: ((x - 36) / 15) ** 2 + ((y - 32) / 13) ** 2), (20, 14, 12)), (ragged(96, 64, 71, lambda x, y: ((x - 8) / 9) ** 2 + ((y - 50) / 8) ** 2), RED[0])]][i]
        for m, rim in holes:
            near = m.copy()
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)): near |= np.roll(m, (dy, dx), (0, 1))
            edge = near & ~m & (d[..., 3] > 0); d[edge, :3] = rim; d[m] = 0
    Image.fromarray(out).save(MO + 'objRugRoyal.png', optimize=True)


def gaps():
    """the parquet fallen in: the flagstones the house was built on, whole strips of oak broken off round them"""
    flags = np.asarray(Image.open(CASTLE + 'secondary_floor_blob47.png').convert('RGBA'))
    full = [(x, y) for y in range(0, flags.shape[0], 32) for x in range(0, flags.shape[1], 32) if (flags[y:y + 32, x:x + 32, 3] == 255).all()]
    out = np.zeros((64, 96 * 3, 4), np.uint8); r = np.random.default_rng(12)
    for i, (w, h) in enumerate(((40, 24), (30, 20), (34, 15))):
        g = np.zeros((64, 96, 3), np.uint8)
        for y in (0, 32):
            for x in (0, 32, 64): fx, fy = full[int(r.integers(0, len(full)))]; g[y:y + 32, x:x + 32] = flags[fy:fy + 32, fx:fx + 32, :3]
        g = np.clip(g * .72, 0, 255).astype(np.uint8); m = np.zeros((64, 96), bool)
        for qy in range(4):                                                         # strip by strip, as they were laid
            for qx in range(6):
                for s in range(4):
                    across = (qx + qy) % 2 == 0; x, y, a, b = (qx * 16, qy * 16 + s * 4, 16, 4) if across else (qx * 16 + s * 4, qy * 16, 4, 16)
                    d = ((x + a / 2 - 48) / w) ** 2 + ((y + b / 2 - 32) / h) ** 2
                    if d + r.random() * .5 > 1.15: continue
                    cut = int(r.integers(0, 9)) if d > .5 else 0                     # snapped short
                    if across: m[y:y + 4, x + (cut if x < 48 else 0):x + 16 - (cut if x >= 48 else 0)] = True
                    else: m[y + (cut if y < 32 else 0):y + 16 - (cut if y >= 32 else 0), x:x + 4] = True
        t = out[:, i * 96:i * 96 + 96]; t[m, :3], t[m, 3] = g[m], 255
        for k, col in ((1, (14, 9, 8)), (2, (26, 18, 15))):                          # the boards stand higher than the stone: their shade on it
            sh = m & ~np.roll(m, k, 0); t[sh, :3] = col
        t[m & ~np.roll(m, 1, 1), :3] = (18, 12, 10)
        for _ in range(9):                                                          # splinters
            x, y = int(r.integers(8, 84)), int(r.integers(8, 56)); n = int(r.integers(3, 8))
            if m[y, x]: t[y, x:x + n, :3], t[y, x:x + n, 3] = OAK[4], 255; t[y + 1, x:x + n, :3], t[y + 1, x:x + n, 3] = OAK[0], 255
    Image.fromarray(out).save(MO + 'objBrokenFloor.png', optimize=True)


def cold():
    """what burns in here now: the candelabra with a pale cold flame, and the hearth long out"""
    a = np.asarray(Image.open(MO + 'objCandelabra.png').convert('RGBA')).copy().astype(int)
    fire = (a[..., 3] > 0) & (a[..., 0] > 120) & (a[..., 0] - a[..., 2] > 60)
    l = a[..., :3].mean(-1)[fire] / 255
    a[fire, 0], a[fire, 1], a[fire, 2] = 40 + 170 * l, 130 + 125 * l, 120 + 120 * l
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(MO + 'objCandelabraCold.png', optimize=True)
    a = np.asarray(Image.open(MO + 'objFireplace.png').convert('RGBA'))[:, :64].copy().astype(int)
    warm = np.zeros(a.shape[:2], bool); warm[24:56, 14:50] = True; warm &= (a[..., 0] - a[..., 2] > 28)
    l = a[..., :3].mean(-1)[warm]
    for c, t in enumerate((.2, .18, .18)): a[warm, c] = 8 + l * t
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(MO + 'objFireplaceDead.png', optimize=True)


walls(); floors(); carpet(); gaps(); cold()
