"""The Hooded Stranger's overworld sheet: standing, walking and running, facing all four ways. (He was one still picture, facing the viewer, in every row.)

sources/hooded_stranger_steps (PixelLab): stand.png, his still facing south (the one he always had), east and north (generate-8-rotations-v3 from it);
walk_<facing>.png and run_<facing>.png, eight frames, the Nightblade's strides redrawn as him (transfer-outfit-v2). West is east mirrored.
  colours   each one goes to the nearest of his own; bare hands become dark gloves, and his face stays in the shadow of the hood
  standing  he breathes, as the heroes do (heroSteps.py breathe)
  python3 tools/art/strangerSteps.py"""
import os
import numpy as np
from PIL import Image
from heroSteps import C, R, SOLE, STEPS, breathe, grounded, lab, palette, solid, tidy

SRC = R + '/tools/art/sources/hooded_stranger_steps/'
OUT = R + '/frontend/src/assets/sprites/hooded_stranger/hooded_stranger_sprite.png'
FACE = 16                 # how far below the top of the hood his face can be

def cells(name):
    im = Image.open(SRC + name).convert('RGBA'); return [solid(im.crop((c * C, 0, c * C + C, C))) for c in range(im.width // C)]

def warm(l):              # skin: light and orange, nothing else on him is
    return (np.hypot(l[:, 1], l[:, 2]) > 17) & (l[:, 0] > 38)

def recolour(a, pal):
    m = a[..., 3] > 0; ys = np.where(m)[0]; l = lab(a[m][:, :3].astype(float)); L = lab(pal.astype(float)); skin = warm(L)
    isSkin = warm(l); face = isSkin & (ys < ys.min() + FACE)
    cloth = l.copy(); cloth[isSkin & ~face, 0] *= .45; cloth[~face, 1:] *= .55        # gloves; leather that had come out brown
    near = lambda src, p, Lp: p[((src[:, None] - Lp[None]) ** 2).sum(-1).argmin(1)]
    dim = l.copy(); dim[:, 0] *= .8
    a[m, :3] = np.where(face[:, None], near(dim, pal[skin], L[skin]), near(cloth, pal[~skin], L[~skin]))
    return a

def unshadow(a):          # the strides' painted shadow: loose rows under the soles
    m = a[..., 3] > 0
    for y in range(SOLE + 2, C): a[y] = 0
    return tidy(a)

def main():
    shadow = np.array(Image.open(STEPS + 'shadow.png').convert('RGBA'))
    stills = [grounded(a) for a in cells('stand.png')]
    pal = palette(stills[:2] + stills); sheet = np.zeros((12 * C, 8 * C, 4), np.uint8)
    def put(row, c, a):
        cell = shadow.copy(); m = a[..., 3] > 0; cell[m] = a[m]; sheet[row * C:row * C + C, c * C:c * C + C] = cell
    for row, d, mirrored in ((0, 'S', False), (1, 'E', False), (2, 'N', False), (3, 'E', True)):
        turn = (lambda a: a[:, ::-1].copy()) if mirrored else (lambda a: a)
        for f in range(8): put(row, f, turn(breathe(stills['SEN'.index(d)], d, f)))
        for block, r0 in (('walk', 4), ('run', 8)):
            for c, a in enumerate(cells(f'{block}_{d}.png')): put(r0 + row, c, turn(recolour(unshadow(a), pal)))
    Image.fromarray(sheet).save(OUT, optimize=True); print(OUT)

if __name__ == '__main__': main()
