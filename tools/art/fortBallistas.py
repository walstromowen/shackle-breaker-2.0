# tools/art/fortBallistas.py: python3 tools/art/fortBallistas.py   (from the repository root)
# The ballistas that aim south, east and west (the desert forts' and the Panzerian outposts'), from PixelLab pictures in tools/art/sources/:
#   objFortBallistaS/E/W.png  ballistas aiming south (at the viewer), east and west (the east one mirrored), 96 x 96 (3 x 3), their wood the
#                             palisade's
# Shadows are drawn by the game (`shadow` on the map objects). Run tools/art/speckCheck.py --fix on them after.
import numpy as np
from PIL import Image
SRC = 'tools/art/sources/'
OUT = 'frontend/src/assets/mapObjects/'
load = lambda n: Image.open(SRC + n).convert('RGBA')

def place(img, w, h):
    """cut to its pixels, scaled down to fit a w x h sheet whole (box-filtered, hard-edged), standing on its bottom row, centred"""
    img = img.crop(img.getbbox())
    k = min(w / img.width, h / img.height, 1)
    img = img.resize((round(img.width * k), round(img.height * k)), Image.BOX)
    a = np.array(img); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0); img = Image.fromarray(a, 'RGBA')
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.alpha_composite(img, ((w - img.width) // 2, h - img.height))
    return out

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
    im = place(load(n), 96, 96)
    if n != 'fort_ballista_s.png': im = Image.fromarray(match_wood(np.array(im), pal), 'RGBA')   # (the south one is drawn from the first one: its wood is theirs already)
    im.save(OUT + out, optimize=True)
    if out.endswith('E.png'): im.transpose(Image.FLIP_LEFT_RIGHT).save(OUT + 'objFortBallistaW.png', optimize=True)
print('ok')
