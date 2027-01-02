# tools/art/mansionProps.py: python3 tools/art/mansionProps.py   (from the repository root)
# The things in the governor's mansion (MansionGenerator) and the pictures of the scene played there, all drawn in PixelLab (tools/art/sources/mansion_royal/):
#   objKingsThrone (96 x 128, a plain old oak chair on two steps of cracked stone): what the altar's ids wear in that hall, objDariusLedger (32 x 32),
#   objRoyalArmor (3 of 32 x 64, two of them broken), objMansionRubble (3 of 64 x 64), objTableBroken (64 x 64), objRoyalBanner (2, one in rags) and
#   objRoyalPainting (32 x 64, the two rows of a wall's face, whose picture is 44 px of it, from the 16th down); all of it dimmed by years of dust (DUST)
#   the encounter pictures (128 x 128): Darius on his knees, bareheaded (his back to you, and turned to you with his empty eyes: the first drawings of him, at the altar, with the altar and his
#   crown taken away; and beaten); in battle stance, like every hero's portrait, as he was before
#   (the same mantle and armour, whole) and the king

import numpy as np
from PIL import Image

SRC, MO, EN = 'tools/art/sources/mansion_royal/', 'frontend/src/assets/mapObjects/', 'frontend/src/assets/icons/encounters/story/'


def crisp(name):
    a = np.asarray(Image.open(f'{SRC}{name}.png').convert('RGBA')).copy()
    a[a[..., 3] < 128] = 0
    a[..., 3][a[..., 3] > 0] = 255
    return Image.fromarray(a)


def dusty(im, k):
    a = np.asarray(im).astype(float); grey = a[..., :3].mean(-1, keepdims=True)
    a[..., :3] = ((a[..., :3] * .68 + grey * .32) * np.array([.97, 1, .98]) * k)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def put(names, out, w, h, bottom, dust=1.0):
    """each drawing centred in a w x h frame, the lowest of it `bottom` px above the frame's foot"""
    sheet = Image.new('RGBA', (w * len(names), h))
    for i, n in enumerate(names):
        im = crisp(n); im = im.crop(im.getbbox())
        sheet.alpha_composite(im, (i * w + (w - im.width) // 2, max(0, h - bottom - im.height)))
    (dusty(sheet, dust) if dust < 1 else sheet).save(f'{MO}{out}.png', optimize=True)


put(['throne'], 'objKingsThrone', 96, 128, 2)
put(['ledger'], 'objDariusLedger', 32, 32, 3)
put(['armor', 'armor_broken_1', 'armor_broken_2'], 'objRoyalArmor', 32, 64, 2, .84)
put(['banner', 'banner_torn'], 'objRoyalBanner', 32, 64, 5, .84)
put(['painting_1', 'painting_2'], 'objRoyalPainting', 32, 64, 19, .8)
put(['rubble_1', 'rubble_2', 'rubble_3'], 'objMansionRubble', 64, 64, 2, .84)
put(['table_broken'], 'objTableBroken', 64, 64, 4, .9)
for n in ('darius_approach', 'darius_kneeling', 'darius_defeated', 'darius_young', 'king'): crisp(n).save(f'{EN}{n}.png', optimize=True)
