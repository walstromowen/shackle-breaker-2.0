"""The cave mouth: a dark opening cut into a south-facing cliff face (WorldManager._isCaveMouth puts it in a straight face), not a thing
standing in front of it. Drawn over the face, so its rim is see-through black stepped in flat bands: the cliff's own texture shows through
the rim darkened, whatever the biome's rock, and the opening reads as a hole in that rock.

    python3 cave_mouth.py           -> frontend/src/assets/mapObjects/objCaveEntrance{,Desert,Snow}.png (96 x 96: the 3 x 3 cells)
                                       and the way out from inside, objCaveExit{,Ice,Desert}.png: the same opening in the cave's wall
                                       with the daylight seen through it, in flat bands (the sky, the bright haze, the ground outside)

The sprite's rows are the plateau edge (the face hangs from FACE_TOP = 4 px into it), the face row and the ground row in front: the face
runs y 4 .. 64 (FACE_H = 60, materialTerrain.js), so the opening runs from a little under the face's top down to its foot, y = 64, and stops
there: nothing is drawn on the ground in front (no shadow; the face's own foot shadow is already there).
"""
import os
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(f'{D}/../../../frontend/src/assets/mapObjects')
W = H = 96
FOOT = 64                      # the face's foot: the opening's floor
TOP = 16                       # the top of the arch
CX = 48                        # the doorway cell's middle (the cell the hero walks into: col + 1)
HALF = 17                      # half the opening's width at the foot (the hero is 40 px tall, about 20 wide)
# per biome: the dark inside, deepest first (top of the arch) to the floor just inside (a touch lighter, it catches the daylight)
INSIDE = {'': [(10, 9, 14), (14, 12, 17), (20, 17, 21)],
          'Desert': [(14, 9, 8), (20, 13, 11), (29, 20, 15)],
          'Snow': [(9, 11, 17), (13, 16, 23), (19, 23, 30)]}
RIM = [150, 205]               # the two bands round the opening, outermost first: black this opaque over the face
# per cave: the daylight seen through the way out, top to bottom (the sky, the haze, the ground outside: grass, snow, sand), as the shares
# of the opening's height each takes
DAYLIGHT = {'': [(200, 214, 226), (226, 234, 240), (152, 168, 116)],
            'Ice': [(196, 212, 230), (228, 236, 244), (212, 222, 232)],
            'Desert': [(214, 210, 196), (238, 230, 210), (206, 176, 128)]}
BANDS = [0.5, 0.78]            # where the haze starts, and the ground outside

def _shape():
    """the opening: an arch (straight sides leaning in a little, a round top), its edge chipped by a 2-px step so it reads as broken rock"""
    rng = np.random.default_rng(7)
    m = np.zeros((H, W), bool)
    chip = {y: int(rng.integers(-1, 2)) for y in range(0, H, 2)}
    for y in range(TOP, FOOT):
        t = (y - TOP) / (FOOT - TOP)                    # 0 at the top of the arch, 1 at the floor
        half = HALF - 2 * (1 - t)                       # the sides lean in going up
        if t < 0.42: half *= np.sqrt(max(0.0, 1 - ((0.42 - t) / 0.42) ** 2))   # the round top
        half = round(half) + chip[y & ~1]
        if half > 0: m[y, CX - half:CX + half] = True
    return m

def _ring(m):
    p = np.pad(m, 1); return ~m & (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:])

def draw(inside):
    hole = _shape()
    a = np.zeros((H, W, 4), np.uint8)
    # the inside in three flat bands, deepest at the top of the arch
    ys = np.nonzero(hole)[0]
    for y in range(ys.min(), ys.max() + 1):
        band = 0 if y < TOP + (FOOT - TOP) * 0.55 else 1 if y < FOOT - 5 else 2
        a[y, hole[y]] = (*inside[band], 255)
    # the rim: the face darkened in two steps round it, never on the ground below the foot
    inner = _ring(hole); outer = _ring(hole | inner)
    for ring, al in ((outer, RIM[0]), (inner, RIM[1])):
        ring = ring.copy(); ring[FOOT:] = False
        a[ring] = (*inside[0], al)
    # the lit top edge of the arch: the rock lip right over the opening catches the sky, one row of it, just above the rim
    lip = _ring(hole | inner | outer); lip[TOP + 10:] = False
    a[lip] = (255, 255, 255, 38)
    return Image.fromarray(a)

def draw_exit(day):
    """the way out: the opening's rim as the mouth's, the daylight in flat bands inside it"""
    a = np.asarray(draw(INSIDE[''])).copy(); hole = _shape()
    for y in range(TOP, FOOT):
        t = (y - TOP) / (FOOT - TOP)
        a[y, hole[y]] = (*day[0 if t < BANDS[0] else 1 if t < BANDS[1] else 2], 255)
    return Image.fromarray(a)

if __name__ == '__main__':
    for suffix, inside in INSIDE.items():
        p = f'{OUT}/objCaveEntrance{suffix}.png'; draw(inside).save(p); print(os.path.relpath(p, OUT))
    for suffix, day in DAYLIGHT.items():
        p = f'{OUT}/objCaveExit{suffix}.png'; draw_exit(day).save(p); print(os.path.relpath(p, OUT))
