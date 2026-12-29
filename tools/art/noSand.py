"""The aloe and the soldier's canvas tent stand in other lands than the desert too (the camps on the plains: landPlan.js CAMPS), so the sand they were drawn
with is taken off them: the aloe's pale ring; the tent's two mounds with their dry brush, and the pats of sand round its pegs. The tent's right corner, which the
brush hid, is its left one seen in shade. Run once on the desert's art (running it again changes nothing).

    python3 tools/art/noSand.py
"""
import os
from PIL import Image

DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../frontend/src/assets/mapObjects/')
NONE = (0, 0, 0, 0)

def sandy(p, low=0x84):
    r, g, b, a = p
    return a > 0 and r >= low and r > g * 1.08 and (r - b) / r > 0.34

aloe = Image.open(DIR + 'objAloe.png').convert('RGBA'); px = aloe.load()
for y in range(32):
    for x in range(32):
        r, g, b, a = px[x, y]
        if a and (r > g * 1.055 and r > 84 or r > 230): px[x, y] = NONE
aloe.save(DIR + 'objAloe.png', optimize=True)

tent = Image.open(DIR + 'objFortTent.png').convert('RGBA'); px = tent.load()
if any(px[x, 124][3] for x in range(160)):   # (the mounds are still there)
    # the lowest row of the canvas at each column of its left side, down to the door's post
    hem = {}
    for x in range(30, 64):
        hem[x] = 115 if x < 33 else 114 if x < 49 else round(114 + (x - 48) * 0.42) if x < 60 else 120
    for x, low in hem.items():
        for y in range(low + 1, 128): px[x, y] = NONE
        if x < 60:
            px[x, low] = (9, 5, 2, 255)   # its edge
            if sandy(px[x, low - 1], 0xb0): px[x, low - 1] = (138, 121, 94, 255)
    # the right side: its own canvas as far as it can be seen, the corner the brush hid from the left one, in shade
    for x, low in hem.items():
        m = 159 - x
        for y in range(low + 1, 128): px[m, y] = NONE
        if x < 47:
            for y in range(103, low + 1):
                r, g, b, a = px[x, y]
                px[m, y] = (int(r * 0.7), int(g * 0.68), int(b * 0.66), a) if a else NONE
        elif x < 60: px[m, low] = (9, 5, 2, 255)
    for y in range(100, 128):
        for x in list(range(0, 30)) + list(range(130, 160)):
            if y >= 116 or (x > 129 and x < 140): px[x, y] = NONE   # the mounds' ends, the brush
    # the threshold: bare ground now, whatever ground it is
    for y in range(114, 128):
        for x in range(64, 96):
            if px[x, y][3] and (sandy(px[x, y], 0x5c) or y > 116): px[x, y] = NONE
    # the pegs
    for y in range(60, 116):
        for x in list(range(0, 29)) + list(range(131, 160)):
            if sandy(px[x, y]): px[x, y] = NONE
    # no speck left over by itself
    for y in range(128):
        for x in range(160):
            if px[x, y][3] and sum(px[a, b][3] > 0 for a in range(max(0, x - 1), min(160, x + 2)) for b in range(max(0, y - 1), min(128, y + 2))) < 3: px[x, y] = NONE
tent.save(DIR + 'objFortTent.png', optimize=True)
