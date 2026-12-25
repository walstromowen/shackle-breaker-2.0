"""The icons of the Fulgurite Construct's two abilities, in cells of their own in frontend/src/assets/icons/abilities.png (abilityDefinitions.js
`icon`). Touches no other cell.

    python3 tools/art/fulguriteIcons.py
"""
import math
import sys
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from missingAbilityIcons import c, outline, new, ICONS, S  # noqa: E402

# crooked glass and the lightning in it
GLASS, PALE, CRUST, SPARK = c('#1f5a60'), c('#7fc0c4'), c('#cbbfa2'), c('#e6fbff')

def shard(d, a, b, w):
    """A splinter of glass from its butt `a` to its point `b`, one side lit."""
    n = math.hypot(b[0] - a[0], b[1] - a[1]); ox, oy = -(b[1] - a[1]) / n * w, (b[0] - a[0]) / n * w
    d.polygon([(a[0] + ox, a[1] + oy), b, (a[0] - ox, a[1] - oy)], fill=GLASS)
    d.polygon([(a[0] + ox, a[1] + oy), b, a], fill=PALE)

def wild_discharge():
    im, d = new()
    for pts in (((32, 32), (24, 20), (30, 14), (18, 4)), ((32, 32), (44, 26), (46, 16), (60, 12)), ((32, 32), (42, 42), (38, 50), (50, 60)), ((32, 32), (20, 38), (18, 50), (4, 52))):
        d.line(pts, fill=c('#5fb4cc'), width=6); d.line(pts, fill=SPARK, width=2)
    d.ellipse((24, 24, 40, 40), fill=SPARK)
    return outline(im)

def splinterburst():
    im, d = new()
    for k in range(9):
        t = math.radians(k * 40 + (k % 3) * 9); r = 30 if k % 2 else 24
        shard(d, (32 + 12 * math.cos(t), 32 + 12 * math.sin(t)), (32 + r * math.cos(t), 32 + r * math.sin(t)), 4)
    d.ellipse((27, 27, 37, 37), fill=CRUST)
    return outline(im)

CELLS = {wild_discharge: (17, 16), splinterburst: (18, 16)}

if __name__ == '__main__':
    sheet = Image.open(ICONS / 'abilities.png').convert('RGBA')
    for draw, (col, row) in CELLS.items():
        sheet.paste(draw(), (col * S, row * S))
    sheet.save(ICONS / 'abilities.png', optimize=True)
