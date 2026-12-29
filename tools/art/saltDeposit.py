"""The salt deposit, one of the ore boulders: the big boulder (objBoulder2) in the sand's colours, with cubes of rock salt broken open on a vein of them: a bright top, a pale face, a shaded side, and white grains round them.

    python3 tools/art/saltDeposit.py"""
import os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../frontend/src/assets/mapObjects/')
TOP, FACE, SIDE, DEEP = (255, 252, 244, 255), (232, 222, 220, 255), (190, 173, 181, 255), (92, 72, 66, 255)
SAND = [(98, 74, 58), (136, 106, 82), (178, 147, 114)]     # the boulder's three planes, dark to light
# the cubes: x, y of the top left corner, width, rows of the top, rows of the face
CUBES = [(13, 6, 5, 2, 3), (9, 10, 5, 2, 4), (18, 9, 4, 1, 4), (13, 12, 7, 2, 5), (20, 14, 5, 2, 3), (6, 19, 3, 1, 2), (17, 21, 4, 1, 3), (23, 21, 2, 1, 1), (22, 7, 2, 1, 1)]
GRAINS = [(10, 8), (20, 7), (7, 15), (11, 18), (26, 17), (5, 22), (14, 21), (12, 24), (22, 24), (8, 23), (25, 12), (15, 5)]

im = Image.open(D + 'objBoulder2.png').convert('RGBA'); px = im.load()
stone = lambda x, y: 0 <= x < 32 and 0 <= y < 32 and px[x, y][3] == 255 and sum(px[x, y][:3]) > 60
inside = {(x, y) for x in range(32) for y in range(32) if stone(x, y)}
for x, y in inside:
    s = sum(px[x, y][:3]); px[x, y] = (*SAND[0 if s < 275 else 1 if s < 400 else 2], 255)
def dot(x, y, c):
    if (x, y) in inside: px[x, y] = c
for x, y in GRAINS: dot(x, y, FACE)
for x, y, w, t, h in CUBES:
    for a in range(x, x + w + 1): dot(a, y + t + h, DEEP)          # the stone's shade under it and down its right
    for b in range(y + 1, y + t + h): dot(x + w, b, DEEP)
    for b in range(y, y + t + h):
        for a in range(x, x + w): dot(a, b, TOP if b < y + t else SIDE if a >= x + w - (2 if w > 4 else 1) else FACE)
    dot(x, y + t, TOP)
im.save(D + 'objSaltDeposit.png', optimize=True)
