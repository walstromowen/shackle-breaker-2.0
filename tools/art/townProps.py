# tools/art/townProps.py: python3 tools/art/townProps.py   (from the repository root)
# The well, the wheelbarrows and the helmet with the sword through it, drawn in PixelLab (tools/art/sources/town_props/) after the cottages (objAbandonedHouse1): the same thatch,
# timber and fieldstone, seen square from the front, and to the scale of the people and the doors beside them (a grown man is 40 px tall, a cottage's door 42).
#   objMarketWell (64 x 96), objWheelbarrow1..3 (64 x 64: heaped with stones, a load of sacks, empty), objAftermath (32 x 32)
# Each was asked of /generate-image-v2 (sources/style_pilot/pl.py) with a piece of objAbandonedHouse1 as the style and a rough layout of itself as the reference, and the best taken.
import numpy as np
from PIL import Image

SRC, MO = 'tools/art/sources/town_props/', 'frontend/src/assets/mapObjects/'


def crisp(path):
    """No soft edges, and no stray specks: pixels (by eights) that hang on nothing, and the white dots a wheel's gaps can come back with."""
    a = np.asarray(Image.open(path).convert('RGBA')).copy()
    a[a[..., 3] < 128] = 0; a[..., 3][a[..., 3] > 0] = 255
    a[(a[..., :3].min(-1) > 225)] = 0
    left, best = {tuple(p) for p in np.argwhere(a[..., 3] > 0)}, []
    while left:
        part, todo = [], [left.pop()]
        while todo:
            y, x = todo.pop(); part.append((y, x))
            for n in [(y + i, x + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]:
                if n in left: left.remove(n); todo.append(n)
        best = max(best, part, key=len)
    out = np.zeros_like(a)
    for y, x in best: out[y, x] = a[y, x]
    im = Image.fromarray(out); return im.crop(im.getbbox())


if __name__ == '__main__':
    for name, file, size, foot in [('well', 'objMarketWell', (64, 96), 3), ('barrow1', 'objWheelbarrow1', (64, 64), 3), ('barrow2', 'objWheelbarrow2', (64, 64), 3),
                                   ('barrow3', 'objWheelbarrow3', (64, 64), 3), ('helmet', 'objAftermath', (32, 32), 1)]:
        im = crisp(f'{SRC}{name}.png'); pic = Image.new('RGBA', size)
        pic.alpha_composite(im, ((size[0] - im.width) // 2, size[1] - foot - im.height)); pic.save(f'{MO}{file}.png', optimize=True); print(file, im.size)
