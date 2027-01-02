# tools/art/borderWorks.py: python3 tools/art/borderWorks.py   (from the repository root)
# What is left of the war at the crossings of the river between Altus and Panzeria (shared/world/borderWorks.js), drawn in PixelLab (tools/art/sources/border_works/): trebuchets aimed
# north, south, east and west (the west one is the east one mirrored), the same and the forts' ballistas as wrecks, and both kingdoms' war banners in rags. Each is made crisp and set down on
# the lowest row of its picture.
import numpy as np
from PIL import Image

SRC, OUT = 'tools/art/sources/border_works/', 'frontend/src/assets/mapObjects/'
NAMES = {'altus_banner': 'objAltusWarBanner', 'panzerian_banner': 'objPanzerianWarBanner',
         **{f'{k}_{d}': f'obj{n}{d.upper()}' for k, n in (('trebuchet', 'WarTrebuchet'), ('trebuchet_wreck', 'TrebuchetWreck'), ('ballista_wreck', 'BallistaWreck')) for d in 'nse'}}
for src, name in NAMES.items():
    a = np.asarray(Image.open(f'{SRC}{src}.png').convert('RGBA')).copy()
    a[a[..., 3] < 128] = 0
    a[..., 3][a[..., 3] > 0] = 255
    im = Image.fromarray(a)
    x0, y0, x1, y1 = im.getbbox()
    out = Image.new('RGBA', im.size)
    out.paste(im.crop((x0, y0, x1, y1)), ((im.width - (x1 - x0)) // 2, im.height - 1 - (y1 - y0)))
    out.save(f'{OUT}{name}.png', optimize=True)
    if src.endswith('_e'): out.transpose(Image.FLIP_LEFT_RIGHT).save(f'{OUT}{name[:-1]}W.png', optimize=True)
