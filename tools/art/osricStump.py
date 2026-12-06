# cut Osric's hanging left forearm off every portrait frame: below the shoulder, everything right of the gap between coat and arm goes,
# and the sleeve's cut end is closed with the outline colour
import sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA'); px = im.load()
W, H = im.size
OUT = (14, 12, 12, 255)
for cy in range(0, H, 128):
    for cx in range(0, W, 128):
        if im.crop((cx, cy, cx + 128, cy + 128)).getbbox() is None: continue
        A = lambda x, y: px[cx + x, cy + y][3] > 0
        start = None
        for y in range(36, 66):
            row = [A(x, y) for x in range(78, 112)]
            # a gap: an empty pixel after the coat, with arm pixels to its right
            for i in range(1, len(row) - 1):
                if row[i - 1] and not row[i] and any(row[i + 1:]): break
            else: continue
            if start is None: start = y
            gx = 78 + i
            for x in range(gx, 112): px[cx + x, cy + y] = (0, 0, 0, 0)
        if start is None: print('no gap', cx, cy); continue
        # close the sleeve: under its lowest pixels (rows above the cut), right of the coat
        y = start - 1
        for x in range(84, 112):
            if A(x, y) and not A(x, y + 1):
                px[cx + x, cy + y] = OUT
        # a knot: a small tied lump just above the cut
        for (dx, dy, c) in [(0, -2, (52, 46, 40, 255)), (1, -2, (64, 57, 49, 255)), (0, -1, (40, 35, 31, 255)), (1, -1, (30, 26, 23, 255))]:
            xs = [x for x in range(84, 112) if A(x, y)]
            if xs:
                kx = (xs[0] + xs[-1]) // 2
                if A(kx + dx, y + dy): px[cx + kx + dx, cy + y + dy] = c
im.save(dst)
