"""The great forge, the old cistern and the Maulwurf's tunnel of the Panzerian halls (HALLS_FORGE, HALLS_CISTERN, MAULWURF_TUNNEL), from one picture of
the three (sources/halls_dig_props.webp, an image model's, transparent), each square to the viewer like the halls' other props (hallsProps.py): cut
out, brought to its cells with a box filter, kept to a small palette, its outline darkened, standing on its bottom row.

    python3 tools/art/hallsDigProps.py
"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC, OUT = 'tools/art/sources/halls_dig_props.webp', 'frontend/src/assets/mapObjects/'
# name: (its box in the picture, cells wide, cells high, its width in pixels)
PROPS = {'objHallsForge': ((0, 0, 512, 456), 4, 4, 126), 'objHallsCistern': ((514, 0, 1024, 456), 4, 3, 126), 'objHallsTunnel': ((0, 458, 1024, 1024), 6, 4, 190)}

im = Image.open(SRC).convert('RGBA')
for name, (box, cw, ch, width) in PROPS.items():
    a = np.array(im.crop(box))
    a[a[..., 3] < 128] = 0
    p = Image.fromarray(a)
    p = p.crop(p.getbbox())
    h = round(p.height * width / p.width)
    s = np.array(p.convert('RGBa').resize((width, h), Image.BOX).convert('RGBA'))
    solid = s[..., 3] > 118
    pal = Image.fromarray(s[..., :3][solid][None]).quantize(48, method=Image.Quantize.MEDIANCUT, kmeans=2)
    rgb = np.array(Image.fromarray(s[..., :3]).quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')).astype(float)
    rgb[solid & ~nd.binary_erosion(solid)] *= 0.5
    W, H = cw * 32, ch * 32
    assert h <= H, (name, h, H)
    out = np.zeros((H, W, 4), np.uint8)
    y, x = H - h, (W - width) // 2
    out[y:, x:x + width] = np.dstack([rgb, solid * 255]) * solid[..., None]
    Image.fromarray(out).save(f'{OUT}{name}.png', optimize=True)
    print(name, (W, H), 'drawn', (width, h))
