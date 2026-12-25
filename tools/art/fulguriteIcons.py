"""The icons of the Fulgurite Construct's five abilities, in cells of their own in frontend/src/assets/icons/abilities.png (abilityDefinitions.js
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

def crooked_lash():
    im, d = new()
    d.line((58, 6, 44, 16, 48, 28, 34, 30), fill=CRUST, width=8, joint='curve')
    for tip in ((6, 26), (10, 44), (24, 58)):
        shard(d, (36, 30), tip, 5)
    return outline(im)

def wild_discharge():
    im, d = new()
    for pts in (((32, 32), (24, 20), (30, 14), (18, 4)), ((32, 32), (44, 26), (46, 16), (60, 12)), ((32, 32), (42, 42), (38, 50), (50, 60)), ((32, 32), (20, 38), (18, 50), (4, 52))):
        d.line(pts, fill=c('#5fb4cc'), width=6); d.line(pts, fill=SPARK, width=2)
    d.ellipse((24, 24, 40, 40), fill=SPARK)
    return outline(im)

def refraction():
    im, d = new()
    d.line((2, 40, 24, 34), fill=SPARK, width=4)
    for i, col in enumerate(('#e0604a', '#e8b84a', '#6ab860', '#4a90d8', '#9a6ad0')):
        d.line((36, 32, 62, 14 + i * 10), fill=c(col), width=4)
    d.polygon([(32, 6), (52, 54), (12, 54)], fill=GLASS); d.polygon([(32, 6), (32, 54), (12, 54)], fill=PALE)
    return outline(im)

def reassemble():
    im, d = new()
    for a, b in (((32, 24), (32, 4)), ((40, 32), (60, 26)), ((36, 40), (48, 60)), ((26, 40), (14, 58)), ((24, 30), (4, 22))):
        shard(d, a, b, 6)
    d.ellipse((26, 26, 38, 38), fill=SPARK)
    return outline(im)

def splinterburst():
    im, d = new()
    for k in range(9):
        t = math.radians(k * 40 + (k % 3) * 9); r = 30 if k % 2 else 24
        shard(d, (32 + 12 * math.cos(t), 32 + 12 * math.sin(t)), (32 + r * math.cos(t), 32 + r * math.sin(t)), 4)
    d.ellipse((27, 27, 37, 37), fill=CRUST)
    return outline(im)

CELLS = {crooked_lash: (17, 16), wild_discharge: (18, 16), refraction: (19, 16), reassemble: (20, 16), splinterburst: (21, 16)}

if __name__ == '__main__':
    sheet = Image.open(ICONS / 'abilities.png').convert('RGBA')
    for draw, (col, row) in CELLS.items():
        sheet.paste(draw(), (col * S, row * S))
    sheet.save(ICONS / 'abilities.png', optimize=True)
