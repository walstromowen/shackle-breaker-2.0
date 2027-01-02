# tools/art/borderWorks.py: python3 tools/art/borderWorks.py   (from the repository root)
# What is left of the war at the crossings of the river between Altus and Panzeria (shared/world/borderWorks.js), drawn in PixelLab (tools/art/sources/border_works/): the forts' ballistas
# and trebuchet as wrecks, both kingdoms' war banners in rags, and heaps of their walls' stone. Each is made crisp and set down on the lowest row of its picture.
import numpy as np
from PIL import Image

SRC, OUT = 'tools/art/sources/border_works/', 'frontend/src/assets/mapObjects/'
NAMES = {'ballista_wreck': 'objBallistaWreck', 'ballista_wreck_s': 'objBallistaWreckS', 'trebuchet_wreck': 'objTrebuchetWreck', 'altus_banner': 'objAltusWarBanner', 'panzerian_banner': 'objPanzerianWarBanner',
         'altus_rubble_1': 'objAltusRubble1', 'altus_rubble_2': 'objAltusRubble2', 'panzerian_rubble_1': 'objPanzerianRubble1', 'panzerian_rubble_2': 'objPanzerianRubble2'}
for src, name in NAMES.items():
    a = np.asarray(Image.open(f'{SRC}{src}.png').convert('RGBA')).copy()
    a[a[..., 3] < 128] = 0
    a[..., 3][a[..., 3] > 0] = 255
    im = Image.fromarray(a)
    x0, y0, x1, y1 = im.getbbox()
    out = Image.new('RGBA', im.size)
    out.paste(im.crop((x0, y0, x1, y1)), ((im.width - (x1 - x0)) // 2, im.height - 1 - (y1 - y0)))
    out.save(f'{OUT}{name}.png', optimize=True)
