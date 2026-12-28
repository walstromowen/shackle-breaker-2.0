"""Battle sheets of the foes drawn and set moving by PixelLab: the Panzerian halls' Tiger, Beast Handler, War Construct and Slag Fiend, and the Glass
Glacier's Glass Golem and Fulgurite Construct.

Their frames are in sources/battle/foes/<name>.png, 192 px cells side by side, drawn at the size they are shown at: nothing here is resized. Each clip
begins and ends in the same pose, so it loops. The Glass Golem is one drawing, and breathes here: it is too heavy to do more. What this does to them: hard edges, no loose specks, the feet kept on one row, and one palette for the
whole sheet (a clip's colours wander a little from frame to frame, which shimmers).

192 px frames, 16 to a row (entityDefinitions.js battlePortraitFramesFront says how many), facing the party; none has a back view.

    python3 tools/art/battleFoes.py [name ...]
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
SRC, OUT = ROOT / 'tools/art/sources/battle/foes', ROOT / 'frontend/src/assets/sprites'
CELL, PER_ROW, GROUND, COLOURS = 192, 16, 187, 56
FOES = ('tiger', 'beast_handler', 'war_construct', 'slag_fiend', 'glass_golem', 'fulgurite_construct')
SPECK = 5      # pixels: anything loose and smaller than this is dirt; sparks, steam and drops of metal are bigger


def frames(name):
    im = np.array(Image.open(SRC / f'{name}.png').convert('RGBA'))
    for i in range(im.shape[1] // CELL):
        a = im[:, i * CELL:(i + 1) * CELL].copy()
        solid = a[..., 3] > 127
        lab, n = nd.label(solid, np.ones((3, 3)))
        size = nd.sum(solid, lab, range(1, n + 1))
        for k in np.flatnonzero(size < SPECK): solid[lab == k + 1] = False
        body = lab == 1 + np.argmax(size)
        a[~solid], a[solid, 3] = 0, 255
        yield np.roll(a, GROUND - np.flatnonzero(body.any(1)).max(), axis=0)


def breathe(cell, rise=2, hip=112, chest=60, core=(84, 70), reach=34, glow=0.4):
    """32 frames of a heavy thing standing: the feet stay, the trunk comes up `rise` pixels and sinks again, and the light in its chest swells after it."""
    y, x = np.mgrid[:CELL, :CELL]
    lift = np.clip((hip - y) / (hip - chest), 0, 1)
    near = np.clip(1 - np.hypot(x - core[0], y - core[1]) / reach, 0, 1)
    for f in range(32):
        wave = lambda late: 0.5 - 0.5 * np.cos((f - late) / 32 * 2 * np.pi)
        a = cell.astype(float)
        a[..., :3] *= (1 + glow * wave(4) * near)[..., None]
        yield np.clip(a, 0, 255).astype(np.uint8)[np.clip(y + np.rint(lift * rise * wave(0)).astype(int), 0, CELL - 1), x]


def sheet(name):
    cells = list(frames(name))
    if len(cells) == 1: cells = list(breathe(cells[0]))
    strip = Image.fromarray(np.concatenate([c[c[..., 3] > 0][:, :3] for c in cells])[None])
    pal = strip.quantize(COLOURS, method=Image.Quantize.MEDIANCUT, kmeans=2)
    out = Image.new('RGBA', (CELL * PER_ROW, CELL * (len(cells) // PER_ROW)))
    for f, c in enumerate(cells):
        rgb = np.array(Image.fromarray(c[..., :3]).quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB'))
        c[..., :3] = np.where(c[..., 3:] > 0, rgb, 0)
        out.paste(Image.fromarray(c), (f % PER_ROW * CELL, f // PER_ROW * CELL))
    path = OUT / name / f'{name}_portrait.png'
    out.save(path, optimize=True)
    print(path.relative_to(ROOT), out.size, len(cells))


if __name__ == '__main__':
    for n in sys.argv[1:] or FOES: sheet(n)
