"""The salt deposit (objSaltDeposit): drawn by PixelLab in the style of the tin, copper and coal deposits (sources/salt_deposit.png). Here its stone is muted a
little, so the salt is the brightest thing on it, the outline is closed where a crystal breaks it, and it gets the shadow the other ores have (taken from the tin, whose footprint it shares).

    python3 tools/art/saltDeposit.py"""
import os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '../../frontend/src/assets/mapObjects/')
STONE = (0.9, 0.82, 0.8)   # darker, and warmer than the drawing's
im = Image.open(os.path.join(HERE, 'sources/salt_deposit.png')).convert('RGBA'); px = im.load()
tin = Image.open(D + 'objTinOreDeposit.png').convert('RGBA'); tx = tin.load()
for y in range(im.height):
    for x in range(im.width):
        r, g, b, a = px[x, y]
        if a < 255: px[x, y] = tx[x, y] if tx[x, y][3] < 255 else (0, 0, 0, 0)
        elif r - b > 24: px[x, y] = (*(round(v * k) for v, k in zip((r, g, b), STONE)), 255)
solid = {(x, y): px[x, y] for x in range(im.width) for y in range(im.height) if px[x, y][3] == 255}
for (x, y), c in solid.items():
    if sum(c[:3]) > 60:
        for n in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if n not in solid: px[n] = (0, 0, 0, 255)
im.save(D + 'objSaltDeposit.png', optimize=True)
