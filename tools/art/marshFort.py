# tools/art/marshFort.py: python3 tools/art/marshFort.py   (from the repository root)
# The desert fort's log wall, gate and watchtower (tools/art/desertFort.py) as they stand in the Marionette Forest (Vicus Paludis, shared/world/paludis.js):
# the sand heaped about their feet is the forest's mud. Nothing else of them changes: objFort*Marsh.png beside the originals.
import numpy as np
from PIL import Image
MO = 'frontend/src/assets/mapObjects/'
STOPS = [(0, (8, 7, 6)), (95, (44, 34, 27)), (125, (60, 46, 36)), (150, (74, 57, 44)), (185, (88, 69, 53))]   # the swamp's dirt, by lightness
def mud(L): return np.stack([np.interp(L, [s[0] for s in STOPS], [s[1][ch] for s in STOPS]) for ch in range(3)], -1)
for name, low in (('objFortTower', 42), ('objFortGate', 30), ('objFortPalisade', 10)):   # (`low`: how far up from the bottom edge the sand can reach)
    a = np.array(Image.open(MO + name + '.png').convert('RGBA')).astype(float); h, w = a.shape[:2]
    rgb = a[..., :3]; L = rgb @ [0.299, 0.587, 0.114]
    sandy = (a[..., 3] > 0) & (rgb[..., 0] - rgb[..., 2] >= 40) & (L >= 82)
    sandy[:h - low] = False
    # what is joined to a broad run of it: the heaps, not the light edge of a log
    seed = np.zeros_like(sandy); run = 5
    for y in range(h):
        n = 0
        for x in range(w + 1):
            if x < w and sandy[y, x]: n += 1
            else:
                if n >= run: seed[y, x - n:x] = True
                n = 0
    while True:
        g = seed.copy(); g[1:] |= seed[:-1]; g[:-1] |= seed[1:]; g[:, 1:] |= seed[:, :-1]; g[:, :-1] |= seed[:, 1:]; g &= sandy
        if (g == seed).all(): break
        seed = g
    rgb[seed] = mud(L[seed])
    Image.fromarray(a.astype(np.uint8), 'RGBA').save(MO + name + 'Marsh.png', optimize=True)
    print(name, int(seed.sum()))
