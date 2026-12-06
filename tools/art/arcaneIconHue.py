"""Recolour arcane ability icons to the colour of their battle animations (frontend/src/assets/icons/abilities.png, 64 px cells).

Arcane Dart's and Arcane Blast's icons were drawn purple while their animations (abilityAnimations/arcane_dart.png, arcane_blast.png) are blue:
each icon's coloured pixels are turned to the animation's hue, keeping their own saturation and brightness (whites and dark outlines stay).
The icons before: tools/art/sources/ability_icons/abilities_before_arcane_recolor.png (the script always works from it, so it can be rerun).

    python3 tools/art/arcaneIconHue.py
"""
import colorsys, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'tools/art/sources/ability_icons/abilities_before_arcane_recolor.png')
OUT = os.path.join(ROOT, 'frontend/src/assets/icons/abilities.png')
CELL = 64

def main_hue(img):
    """The animation's hue (degrees): the circular mean of its coloured pixels."""
    import math
    x = y = 0.0
    for r, g, b, a in img.getdata():
        if a < 128: continue
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        if s > 0.35 and v > 0.25:
            x += math.cos(h * 2 * math.pi) * s; y += math.sin(h * 2 * math.pi) * s
    return (math.degrees(math.atan2(y, x)) + 360) % 360

# (icon col, row) -> the animation whose colour it takes
ICONS = {(0, 9): 'arcane_dart', (4, 9): 'arcane_blast'}

def recolor(sheet, col, row, target):
    import math
    cell = sheet.crop((col * CELL, row * CELL, (col + 1) * CELL, (row + 1) * CELL))
    src = main_hue(cell)
    shift = ((target - src + 180) % 360 - 180) / 360
    px = cell.load()
    for j in range(CELL):
        for i in range(CELL):
            r, g, b, a = px[i, j]
            if not a: continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if s < 0.12: continue                       # whites, greys and black outlines stay as they are
            nr, ng, nb = colorsys.hsv_to_rgb((h + shift) % 1, s, v)
            px[i, j] = (round(nr * 255), round(ng * 255), round(nb * 255), a)
    sheet.paste(cell, (col * CELL, row * CELL))
    return src

if __name__ == '__main__':
    sheet = Image.open(SRC).convert('RGBA')
    for (c, r), anim in ICONS.items():
        target = main_hue(Image.open(os.path.join(ROOT, f'frontend/src/assets/abilityAnimations/{anim}.png')).convert('RGBA'))
        src = recolor(sheet, c, r, target)
        print(f'{anim}: icon hue {src:.0f} -> {target:.0f}')
    sheet.save(OUT)
