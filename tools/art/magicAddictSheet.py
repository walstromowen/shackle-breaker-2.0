# tools/art/magicAddictSheet.py: python3 tools/art/magicAddictSheet.py   (from the repository root)
# The magic addict on the map (the prologue's convoy: screens/encounter/convoyScene.js), 512 x 768 in the hero sheets' layout. PixelLab (edit-images-v2) turned
# sixteen of the madman's own frames into him, so he has that man's size, stoop and step: sources/magic_addict/frames.png, 4 x 4 of 64 px: standing down, right,
# up, left; the eight steps down; steps 0, 2, 4 and 6 to the right. To the left he is mirrored; walking away his back stands on the madman's walking legs.
import numpy as np
from PIL import Image
OUT = 'frontend/src/assets/sprites/'
src = np.asarray(Image.open('tools/art/sources/magic_addict/frames.png').convert('RGBA'))
mad = np.asarray(Image.open(OUT + 'madman/madman_sprite.png').convert('RGBA'))
cell = lambda a, c, r: a[r * 64:r * 64 + 64, c * 64:c * 64 + 64].copy()
solid = lambda a: a[..., 3] > 200

def clean(a):
    a[~solid(a)] = 0
    ys = [y for y in range(64) if solid(a)[y].sum() >= 4]          # a stray pixel or two hanging under his boots
    a[ys[-1] + 1:] = 0
    return a

def away(c, step):                                                    # his back, on the madman's legs of that step
    legs, back = cell(mad, c, step), clean(cell(src, 2, 0))
    top = lambda a: int(np.where(solid(a).any(1))[0][0])
    back = np.roll(back, top(legs) - top(cell(mad, 0, 2)), 0)
    legs[~solid(legs)] = 0; legs[:42] = 0; back[45:] = 0
    return np.where(solid(back)[..., None], back, legs)

sheet = np.zeros((768, 512, 4), np.uint8)
for c in range(8):
    stand = [clean(cell(src, r, 0)) for r in range(4)]
    right = clean(cell(src, c // 2, 3))
    walk = [clean(cell(src, c % 4, 1 + c // 4)), right, away(c, 6), right[:, ::-1]]
    for r in range(12):
        a, m = (stand if r < 4 else walk)[r % 4], cell(mad, c, r)
        if r < 4 and c in (3, 4, 5, 6): a[1:38] = a[:37].copy()       # breathing, with the madman
        shade = np.where(((m[..., 3] > 0) & ~solid(m))[..., None], m, 0)   # the madman's shadow under him
        sheet[r * 64:r * 64 + 64, c * 64:c * 64 + 64] = np.where(solid(a)[..., None], a, shade)
Image.fromarray(sheet).save(OUT + 'magic_addict/magic_addict_sprite.png', optimize=True)
