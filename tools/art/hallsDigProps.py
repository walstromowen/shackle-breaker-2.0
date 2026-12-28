"""The great forge, the old cistern and the Maulwurf's tunnel of the Panzerian halls (HALLS_FORGE, HALLS_CISTERN, MAULWURF_TUNNEL): PixelLab drawings
(sources/halls_dig/), each square to the viewer like the halls' other props (hallsProps.py) and at the size it is shown at. Hard edges, and each
stood on the bottom row of its cells, in the middle.

    python3 tools/art/hallsDigProps.py
"""
import numpy as np
from PIL import Image

SRC, OUT = 'tools/art/sources/halls_dig/', 'frontend/src/assets/mapObjects/'
PROPS = {'forge': ('objHallsForge', 4, 4), 'cistern': ('objHallsCistern', 4, 3), 'tunnel': ('objHallsTunnel', 6, 4)}      # its sheet, cells wide, cells high

for name, (sheet, cw, ch) in PROPS.items():
    a = np.array(Image.open(f'{SRC}{name}.png').convert('RGBA'))
    a[a[..., 3] < 128] = 0
    a[a[..., 3] > 0, 3] = 255
    p = Image.fromarray(a)
    p = p.crop(p.getbbox())
    out = Image.new('RGBA', (cw * 32, ch * 32))
    assert p.width <= out.width and p.height <= out.height, (name, p.size)
    out.paste(p, ((out.width - p.width) // 2, out.height - p.height))
    out.save(f'{OUT}{sheet}.png', optimize=True)
    print(sheet, out.size, 'drawn', p.size)
