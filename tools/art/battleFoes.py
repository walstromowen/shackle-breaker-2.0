"""Battle sheets of the foes drawn and set moving by PixelLab: the Panzerian halls' Tiger, Beast Handler, Cursed Panzerian Armor (war_construct) and Slag Fiend, and the Glass
Glacier's Glass Golem and Fulgurite Construct.

Their frames are in sources/battle/foes/<name>.png, 192 px cells side by side, drawn at the size they are shown at: nothing here is resized. Each clip
begins and ends in the same pose, so it loops. The Glass Golem is one drawing, 128 px, set moving here (its glass changes colour in the animator's hands):
it breathes, the bolt caught in its ribs flickers, and a glint runs over its panes. The Cursed Panzerian Armor is one drawing and a clip of it, 128 px: only
the cape and the steam are taken from the clip (the animator dulled its fire and its eyes); its breath, its furnace and its eyes are moved here. What this does to them: hard edges, no loose specks, the feet kept on one row, and one palette for the
whole sheet (a clip's colours wander a little from frame to frame, which shimmers).

192 px frames (the Glass Golem's and the Armor's are 128), 16 to a row (entityDefinitions.js battlePortraitFramesFront says how many), facing the party; none has a back view.

    python3 tools/art/battleFoes.py [name ...]
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
SRC, OUT = ROOT / 'tools/art/sources/battle/foes', ROOT / 'frontend/src/assets/sprites'
PER_ROW, COLOURS = 16, 56
CELL = lambda name: 128 if name in ('glass_golem', 'war_construct') else 192
GROUND = lambda cell: 187 if cell == 192 else 124      # the row the feet stand on
FOES = ('tiger', 'beast_handler', 'war_construct', 'slag_fiend', 'glass_golem', 'fulgurite_construct')
SPECK = 5      # pixels: anything loose and smaller than this is dirt; sparks, steam and drops of metal are bigger


def frames(name, CELL):
    im = np.array(Image.open(SRC / f'{name}.png').convert('RGBA'))
    for i in range(im.shape[1] // CELL):
        a = im[:, i * CELL:(i + 1) * CELL].copy()
        solid = a[..., 3] > 127
        lab, n = nd.label(solid, np.ones((3, 3)))
        size = nd.sum(solid, lab, range(1, n + 1))
        for k in np.flatnonzero(size < SPECK): solid[lab == k + 1] = False
        body = lab == 1 + np.argmax(size)
        a[~solid], a[solid, 3] = 0, 255
        yield np.roll(a, GROUND(CELL) - np.flatnonzero(body.any(1)).max(), axis=0)


def breathe(cell, rise=2, hip=76, chest=44, core=(66, 48), reach=26, bolt=16):
    """32 frames of a heavy thing standing: the feet stay and the trunk comes up `rise` pixels and sinks again; the bolt in its ribs dims and flares up twice,
    lighting the glass round it; and a glint crosses the edges of its panes, from the top left down."""
    CELL = len(cell)
    y, x = np.mgrid[:CELL, :CELL]
    lift = np.clip((hip - y) / (hip - chest), 0, 1)
    away = np.hypot(x - core[0], y - core[1])
    near, light = np.clip(1 - away / reach, 0, 1), cell[..., :3].min(-1).astype(float)
    spark, edge = (light > 170) & (away < bolt), np.clip((light - 60) / 80, 0, 1) * (cell[..., 2] > cell[..., 0])      # the bolt itself; the bright rims of the glass
    flare = [1, .75, .6, .55, .5, .5, .5, .5, .55, .6, .7, 1.5, .8, 1.4, 1.2, 1.1, 1, .9, .8, .7, .6, .55, .5, .5, .55, .6, .65, .7, 1.6, 1.3, 1.2, 1.1]
    for f in range(32):
        wave = 0.5 - 0.5 * np.cos(f / 32 * 2 * np.pi)
        a = cell.astype(float)
        a[..., :3] *= np.where(spark, min(1, 0.45 + 0.5 * flare[f]), 1 + 0.35 * (flare[f] - 0.5) * near)[..., None]
        glint = np.clip(1 - np.abs(x * 0.6 + y - (f - 6) * 13) / 9, 0, 1) * edge
        a[..., :3] += glint[..., None] * np.array([70, 90, 90])
        lifted = np.rint(lift * rise * wave).astype(int)
        yield np.clip(a, 0, 255).astype(np.uint8)[np.clip(y + lifted, 0, CELL - 1), x]


def smoulder(still, clip):
    """32 frames of a suit of armour standing over its own fire, from the drawing and a 16-frame clip of it: the cape sways as in the clip, the stack steams once
    every 32, the trunk rises 2 pixels and sinks as a bellows does, and the grate in its belly and the eyes in its helm brighten and dim, not together."""
    CELL = len(still)
    y, x = np.mgrid[:CELL, :CELL]
    r, g, b = (still[..., i].astype(int) for i in range(3))
    fire = (r > 150) & (r - b > 90) & (r - g > 30)
    eyes, grate = fire & (y < 36) & (x > 48) & (x < 68), fire & (y > 50) & (y < 70)
    cape, stack = (x > 86) & (y > 44) & (y < 118) | (y > 92) & (y < 116) & (x > 38) & (x < 86), (y < 34) & (x > 72)
    lift = np.clip((82 - y) / 34, 0, 1)
    for f in range(32):
        now, a = clip[f % 16], still.copy()
        a[cape] = now[cape]
        if f < 16:
            steam = stack & (now[..., :3].min(-1) > 200)      # (off-white, shaded underneath)
            a[steam] = np.where((np.roll(steam, -1, 0)[steam])[:, None], (206, 210, 214, 255), (150, 156, 164, 255))
        t = f / 32 * 2 * np.pi
        for mask, glow in ((grate, .82 + .3 * np.sin(t * 2) + .1 * np.sin(t * 5)), (eyes, .8 + .35 * np.sin(t + 2) + .15 * np.sin(t * 7))):
            a[mask, :3] = np.clip(still[mask, :3] * [min(1.1, .55 + .5 * glow), glow, glow * .8], 0, 255)
        lifted = np.rint(lift * 2 * (0.5 - 0.5 * np.cos(t))).astype(int)
        yield a[np.clip(y + lifted, 0, CELL - 1), x]


def sheet(name):
    cell = CELL(name)
    cells = list(frames(name, cell))
    if len(cells) == 1: cells = list(breathe(cells[0]))
    if name == 'war_construct': cells = list(smoulder(cells[0], cells[1:]))
    strip = Image.fromarray(np.concatenate([c[c[..., 3] > 0][:, :3] for c in cells])[None])
    if name == 'war_construct':      # (its fire is a few pixels of the whole: counted many times over, so that the palette keeps its colours)
        px = np.array(strip)[0]
        strip = Image.fromarray(np.concatenate([px, np.repeat(px[(px[:, 0] > 150) & (px[:, 0].astype(int) - px[:, 2] > 90)], 20, 0)])[None])
    pal = strip.quantize(COLOURS, method=Image.Quantize.MEDIANCUT, kmeans=2)
    out = Image.new('RGBA', (cell * PER_ROW, cell * (len(cells) // PER_ROW)))
    for f, c in enumerate(cells):
        rgb = np.array(Image.fromarray(c[..., :3]).quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB'))
        c[..., :3] = np.where(c[..., 3:] > 0, rgb, 0)
        out.paste(Image.fromarray(c), (f % PER_ROW * cell, f // PER_ROW * cell))
    path = OUT / name / f'{name}_portrait.png'
    out.save(path, optimize=True)
    print(path.relative_to(ROOT), out.size, len(cells))


if __name__ == '__main__':
    for n in sys.argv[1:] or FOES: sheet(n)
