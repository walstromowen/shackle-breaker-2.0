#!/usr/bin/env python3
"""Darius on his feet: the sheets of his second phase (shared/battle/bossPhases.js), from sources/darius_rage (pixellab_prompts.py).

darius_rage_portrait.png   8 frames, one row: he stands and screams
darius_rage_rise.png       9 frames, one row: from his knees to his feet, played once as the phase changes (`transition`)

Both in 288 px cells, drawn about the same point of the field as the kneeling man's 192 px ones: his knees and, later, his feet are on the same
spot, so nothing jumps when the sheet changes. Usage: python3 tools/art/dariusRage.py"""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'sources', 'darius_rage')
OUT = os.path.join(HERE, '..', '..', 'frontend', 'src', 'assets', 'sprites', 'darius_the_groveler')
CELL, DX, FLOOR = 288, 16, 238   # FLOOR: the row under his lowest pixel (190 of 192 in the kneeling sheet, 48 further down here)


def sheet(folder, count, name):
    out = Image.new('RGBA', (CELL * count, CELL))
    for i in range(count):
        im = Image.open(os.path.join(SRC, folder, f'{i:02d}.png')).convert('RGBA')
        im.putalpha(im.getchannel('A').point(lambda a: 255 if a > 127 else 0))
        # (every frame on the floor: the generator lifts him a little as he gets a foot under him)
        cell = Image.new('RGBA', (CELL, CELL))
        cell.paste(im, (DX, FLOOR - im.getbbox()[3]))
        out.paste(cell, (i * CELL, 0))
    out.quantize(128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(os.path.join(OUT, name), optimize=True)


if __name__ == '__main__':
    sheet('idle', 8, 'darius_rage_portrait.png')   # (the ninth is the first again)
    sheet('rise', 9, 'darius_rage_rise.png')
