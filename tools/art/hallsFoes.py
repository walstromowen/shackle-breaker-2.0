"""The battle sheets of the Panzerian halls' foes: the Tiger, the Beast Handler, the War Construct and the Slag Fiend.

Each is one figure (sources/battle/halls/<name>.webp, an image model's, transparent) brought to its battle size and set breathing: the feet do not
move, the trunk rises and sinks on them, what hangs or swings (a tail, a chain, an arm) comes after it, and whatever is hot in it (coals, molten
cracks, an eye slit) swells and dims. The construct does not breathe: it idles, shuddering on its pistons.

192 px frames, 16 to a row, 32 of them (entityDefinitions.js battlePortraitFramesFront), facing the party; none has a back view.

    python3 tools/art/hallsFoes.py [name ...]
"""
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
SRC, OUT = ROOT / 'tools/art/sources/battle/halls', ROOT / 'frontend/src/assets/sprites'
CELL, PER_ROW, FRAMES, GROUND = 192, 16, 32, 187

# size: its height on the sheet. hip / chest: the rows of the picture (0 .. 1024) between which the legs give way to the trunk. rise: how far the chest
# comes up. parts: what moves after it, [polygon in the picture, (sideways, up) in pixels, how late]. glow: how much its fire swells.
FOES = {
    'tiger': dict(sheet='tiger/tiger_portrait.png', size=136, hip=640, chest=420, rise=2.0, glow=0,
                  parts=[([(840, 60), (1024, 60), (1024, 320), (860, 320)], (3.0, 0.0), 0.9)]),
    'handler': dict(sheet='beast_handler/beast_handler_portrait.png', size=132, hip=600, chest=400, rise=1.6, glow=0,
                    parts=[([(870, 500), (1024, 500), (1024, 880), (870, 880)], (2.0, 0.0), 0.8)]),
    'construct': dict(sheet='war_construct/war_construct_portrait.png', size=160, hip=600, chest=480, rise=1.0, glow=0.55, beat=4, parts=[]),
    'slag': dict(sheet='slag_fiend/slag_fiend_portrait.png', size=154, hip=640, chest=400, rise=2.2, glow=0.6,
                 parts=[([(0, 480), (380, 480), (380, 840), (0, 840)], (0.0, -1.0), 1.0)]),
}


def figure(name, size):
    im = Image.open(SRC / f'{name}.webp').convert('RGBA')
    a = np.array(im)
    solid = a[..., 3] > 128
    lab, n = nd.label(solid, np.ones((3, 3)))
    solid = lab == 1 + np.argmax(nd.sum(solid, lab, range(1, n + 1)))      # the figure, without stray specks
    a[~solid] = 0
    im = Image.fromarray(a)
    box = im.getbbox()
    k = size / (box[3] - box[1])
    small = im.crop(box).convert('RGBa')
    small = np.array(small.resize((round(small.width * k), size), Image.BOX).convert('RGBA'))
    solid = small[..., 3] > 120
    strip = Image.fromarray(small[..., :3][solid][None])
    pal = strip.quantize(56, method=Image.Quantize.MEDIANCUT, kmeans=2)
    rgb = np.array(Image.fromarray(small[..., :3]).quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')).astype(float)
    edge = solid & ~nd.binary_erosion(solid)
    rgb[edge] *= 0.45
    h, w = solid.shape
    assert w <= CELL, (name, w)
    x0, y0 = (CELL - w) // 2, GROUND - h + 1
    cell = np.zeros((CELL, CELL, 4))
    cell[y0:y0 + h, x0:x0 + w] = np.dstack([rgb, solid * 255]) * solid[..., None]
    return cell, lambda x, y: ((x - box[0]) * k + x0, (y - box[1]) * k + y0)


def sheet(name):
    o = FOES[name]
    cell, to = figure(name, o['size'])
    y, x = np.mgrid[:CELL, :CELL]
    hip, chest = to(0, o['hip'])[1], to(0, o['chest'])[1]
    lift = np.clip((hip - y) / (hip - chest), 0, 1)                       # 0 at the legs, 1 from the chest up
    r, g, b = cell[..., 0], cell[..., 1], cell[..., 2]
    hot = np.clip((r - 150) / 70, 0, 1) * np.clip((r - b - 90) / 60, 0, 1) if o['glow'] else np.zeros((CELL, CELL))
    near = nd.gaussian_filter(hot, 2.2)
    parts = []
    for poly, move, late in o['parts']:
        m = Image.new('L', (CELL, CELL))
        ImageDraw.Draw(m).polygon([to(*p) for p in poly], fill=1)
        top, bottom = to(0, min(p[1] for p in poly))[1], to(0, max(p[1] for p in poly))[1]
        parts.append((np.array(m) > 0, move, late, np.clip((y - top) / (bottom - top), 0, 1)))
    out = Image.new('RGBA', (CELL * PER_ROW, CELL * (FRAMES // PER_ROW)))
    for f in range(FRAMES):
        t = f / FRAMES * math.tau
        wave = lambda late=0.0: 0.5 - 0.5 * math.cos(t - late)
        up = o['rise'] * (wave() if 'beat' not in o else (math.sin(t * o['beat']) > 0.2))
        dy, dx = np.rint(lift * up).astype(int), np.zeros((CELL, CELL), int)
        for mask, (sx, sy), late, hang in parts:
            # a tail swings from its root at the bottom, a chain from the hand at the top; an arm sinks as the chest comes up
            swing = (1 - hang) if name == 'tiger' else hang
            dx = np.where(mask, np.rint(sx * math.sin(t - late) * swing), dx).astype(int)
            if sy: dy = np.where(mask, np.rint(sy * wave(late)), dy).astype(int)
        frame = cell.copy()
        if o['glow']:
            flick = 0.12 * math.sin(3 * t + 1) if 'beat' in o else 0
            swell = o['glow'] * (wave(0.4) - 0.45 + flick)
            frame[..., :3] *= (1 + hot * swell)[..., None]
            frame[..., :3] += (near * max(0, swell) * 70)[..., None] * np.array([1, 0.42, 0.1]) * (cell[..., 3:] > 0)
        frame = frame[np.clip(y + dy, 0, CELL - 1), np.clip(x - dx, 0, CELL - 1)]
        out.paste(Image.fromarray(np.clip(frame, 0, 255).astype(np.uint8)), ((f % PER_ROW) * CELL, (f // PER_ROW) * CELL))
    path = OUT / o['sheet']
    path.parent.mkdir(parents=True, exist_ok=True)
    out.save(path, optimize=True)
    print(path.relative_to(ROOT), out.size)


if __name__ == '__main__':
    for n in sys.argv[1:] or FOES: sheet(n)
