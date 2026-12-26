"""The ruined castle's ground in the colours of the blight it stands in: the pale green of its grass, and the rim of it round every patch of cobbles, was the plains'.

    python3 tools/art/castleGround.py     (run once; what is no longer green it leaves alone)
"""
import os
import numpy as np
from PIL import Image

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'frontend', 'src', 'assets', 'tilesets')
earth = np.asarray(Image.open(f'{ASSETS}/capital_blight/material/blight.png').convert('RGB')).reshape(-1, 3).mean(0)
for f in ('primary_floor_blob47', 'secondary_floor_blob47', 'secondary_floor_on_level'):
    p = f'{ASSETS}/castle_ruins_exterior/{f}.png'
    a = np.array(Image.open(p).convert('RGBA')); c = a[..., :3].astype(float); r, g, b = c[..., 0], c[..., 1], c[..., 2]
    m = (a[..., 3] > 0) & (g > r) & (g > b + 20) & (g > 110)
    if not m.any(): continue
    L = c[m] @ (0.3, 0.59, 0.11)
    a[..., :3][m] = np.clip(earth * (L / 162)[:, None] ** 0.7, 0, 255)   # (162: the grass's own lightness)
    Image.fromarray(a).save(p, optimize=True)
    print(f, int(m.sum()))
