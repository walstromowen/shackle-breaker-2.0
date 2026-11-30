# tools/art/snowFort.py: python3 tools/art/snowFort.py   (from the repository root)
# The snowy stone fort's tents (structures.js SNOWY_FORT), from PixelLab pictures in tools/art/sources/snowfort_*.png, and the ballistas that aim
# south, east and west (both forts). (Its walls are the terrain's and its towers and gatehouse the castle's under snow: tools/art/snowCastleTileset.py.)
#   objSnowFortTent.png       a tent under snow, 224 x 160 (7 x 5); objSnowFortCraftTent.png the crafting tent, 224 x 192 (7 x 6)
#   objFortBallistaS/E/W.png  ballistas aiming south (at the viewer), east and west (the east one mirrored), 128 x 128 (4 x 4), their wood the
#                             palisade's
# Shadows are drawn by the game (`shadow` on the map objects). Run tools/art/speckCheck.py --fix on them after.
import numpy as np
from PIL import Image
SRC = 'tools/art/sources/'
OUT = 'frontend/src/assets/mapObjects/'
load = lambda n: Image.open(SRC + n).convert('RGBA')

def place(img, w, h):
    img = img.crop(img.getbbox())
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.alpha_composite(img, ((w - img.width) // 2, h - img.height))
    return out

place(load('snowfort_tent.png'), 224, 160).save(OUT + 'objSnowFortTent.png', optimize=True)
place(load('snowfort_craft_tent.png'), 224, 192).save(OUT + 'objSnowFortCraftTent.png', optimize=True)

# ---- the ballistas that aim south, east and west, their wood the palisade's (as the first two are)
def wood_mask(a):
    rgb = a[..., :3].astype(float); L = rgb @ [0.299, 0.587, 0.114]
    sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1)
    return (a[..., 3] > 0) & (L < 150) & ~((sat > 0.3) & (L > 110))
def match_wood(a, ref):
    """as desertFort.py's: a's wood given ref's wood colours, rank for rank by lightness"""
    a = a.copy(); m, r = wood_mask(a), wood_mask(ref)
    src = a[..., :3][m].astype(float); dst = ref[..., :3][r].astype(float)
    Ls, Ld = src @ [0.299, 0.587, 0.114], dst @ [0.299, 0.587, 0.114]
    q = np.argsort(np.argsort(Ls)) / max(len(Ls) - 1, 1)
    order = np.argsort(Ld)
    pick = order[np.clip((q * (len(Ld) - 1)).round().astype(int), 0, len(Ld) - 1)]
    a[..., :3][m] = np.clip(dst[pick] * 0.85 + src * 0.15 * (dst[pick].mean() / max(src.mean(), 1)), 0, 255).astype(np.uint8)
    return a
pal = np.array(Image.open(OUT + 'objFortPalisade.png').convert('RGBA'))
for n, out in (('fort_ballista_s.png', 'objFortBallistaS.png'), ('fort_ballista_e.png', 'objFortBallistaE.png')):
    im = Image.fromarray(match_wood(np.array(place(load(n), 128, 128)), pal), 'RGBA')
    im.save(OUT + out, optimize=True)
    if out.endswith('E.png'): im.transpose(Image.FLIP_LEFT_RIGHT).save(OUT + 'objFortBallistaW.png', optimize=True)
print('ok')
