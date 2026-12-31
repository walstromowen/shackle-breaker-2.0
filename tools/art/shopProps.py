# tools/art/shopProps.py: python3 tools/art/shopProps.py   (from the repository root)
# What a shop stands on its floor (the Crazed Shopkeeper's: generators/houseGenerator.js _furnishShop): shelves of goods, a rack of arms, tables laid out with wares.
# Drawn in PixelLab from the house furniture (tools/art/sources/shop/), set on the bottom of their tiles, with the soft shadow at their feet the furniture has.
import numpy as np
from PIL import Image

SRC, OUT = 'tools/art/sources/shop/', 'frontend/src/assets/mapObjects/'


def stand(name, w, h):
    a = np.asarray(Image.open(f'{SRC}{name}.png').convert('RGBA')).copy()
    a[a[..., 3] < 128] = 0
    a[..., 3][a[..., 3] > 0] = 255
    im = Image.fromarray(a)
    x0, y0, x1, y1 = im.getbbox()
    out, fig = Image.new('RGBA', (w, h)), im.crop((x0, y0, x1, y1))
    at = ((w - fig.width) // 2, h - 2 - fig.height)
    shade = np.zeros((h, w, 4), np.uint8)
    for i, alpha in enumerate((40, 70, 70, 34)):             # under its feet
        shade[h - 4 + i, at[0] - 1 + (i == 3):at[0] + fig.width + 1 - (i == 3)] = (12, 8, 10, alpha)
    out = Image.alpha_composite(out, Image.fromarray(shade))
    out.alpha_composite(fig, at)
    return out


for name, w, h, out in [(f'shelf_{i}', 32, 64, f'ShopShelf{i}') for i in (1, 2, 3)] + [('rack', 64, 64, 'ShopRack')] + [(f'display_{i}', 64, 32, f'ShopDisplay{i}') for i in (1, 2)]:
    stand(name, w, h).save(f'{OUT}obj{out}.png', optimize=True)
