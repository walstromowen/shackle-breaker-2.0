"""
tools/art/interfaceIcons.py
The pictures beside attributes, stats and damage types, and the menu tabs' badges (frontend/src/assets/icons/ui_icons.png, read by frontend/src/ui/statIcons.js).
Each was made by PixelLab at about the size it is shown at and is never resized: the drawing itself is 26 px or so beside a number, 28 in the battle summary, 30 to 40 where
attributes and tabs are bigger, 58 on the menu button. The takes they were chosen from are in
sources/interface_icons/ (8 to a row); here each chosen take is put in the middle of its 64 px cell.

    python3 tools/art/interfaceIcons.py
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'frontend/src/assets/icons/ui_icons.png'
CELL, COLS = 64, 16

# sheet row -> [(name, take file, its number), ...]: the same rows and order as ROWS in statIcons.js
ROWS = [
    [('menu', 'r64', 0)],
    [('party', 'm48', 0), ('character', 'm48', 1), ('journal', 'm48', 2), ('crafting', 'm48', 3), ('system', 'm48', 4), ('map', 'm48', 5), ('levelup', 'm48', 6)],
    [('levelup', 'm28', 2), ('journal', 'm28', 3)],
    [('vigor', 'f28', 0), ('strength', 'f28', 1), ('dexterity', 'f28', 2), ('intelligence', 'f28', 3), ('attunement', 'f28', 5), ('hp', 's28', 5), ('stamina', 's28', 6), ('insight', 's28', 7),
     ('speed', 'f28', 32), ('accuracy', 's28', 9), ('evasion', 's28', 10), ('critical', 's28', 11), ('atk', 's28', 12), ('def', 's28', 13), ('res', 's28', 14)],
    # (none of these is the picture of an ability: warhammer, shortsword, arrowhead, coals, icicles, crossed bolts, drops, mountain, feather, sun, eclipse, meteorite)
    [(name, 'd28', i) for i, name in enumerate(('blunt', 'slash', 'pierce', 'fire', 'ice', 'lightning', 'water', 'earth', 'wind', 'light', 'dark'))] + [('arcane', 'c28', 0)],
    [('vigor', 'f36', 0), ('strength', 'f36', 1), ('dexterity', 'f36', 2), ('intelligence', 'f36', 3), ('attunement', 'f36', 4)],
    [('vigor', 'f48', 0), ('strength', 'f48', 1), ('dexterity', 'f48', 2), ('intelligence', 'f48', 3), ('attunement', 'f48', 4)],
]

# (the feather, paler: a green one is a leaf)
LIFT = {'arcane': (1.6, 80), 'dark': (1.75, 150), 'fire': (1.5, 90)}
RAMPS = {'wind': [(0, (6, 10, 10)), (60, (40, 82, 66)), (110, (112, 186, 146)), (170, (168, 226, 190)), (255, (236, 253, 241))]}
GOLD = [(0, (8, 6, 6)), (50, (34, 24, 18)), (105, (116, 84, 50)), (150, (178, 146, 86)), (200, (226, 202, 144)), (255, (244, 230, 186))]

def on_ramp(v, ramp):
    (v0, c0), (v1, c1) = next((p, q) for p, q in zip(ramp, ramp[1:]) if v <= q[0])
    return [m + (n - m) * (v - v0) / (v1 - v0) for m, n in zip(c0, c1)]

def recolour(im, ramp):
    out = im.copy()
    out.putdata([(*(round(c) for c in on_ramp((r + g + b) / 3, ramp)), a) for r, g, b, a in im.getdata()])
    return out

def tarnish(im):
    """The attributes' figures, whatever gold each size came in, on one tarnished ramp, darker towards the feet. The heart and the flame keep their colours."""
    im, px = im.copy(), im.load()
    lit = sorted(sum(px[x, y][:3]) / 3 for y in range(im.height) for x in range(im.width) if px[x, y][3] > 200 and px[x, y][0] > 110)
    k = 172 / lit[len(lit) * 3 // 4]   # (the same brightness for what is lit)
    out = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a or b > r + 12 or r > 2.2 * max(g, 1) and r > 90:
                continue
            shade = 1.06 - 0.3 * y / im.height
            out[x, y] = (*(min(255, round(c * shade)) for c in on_ramp(min(255, (r + g + b) / 3 * k), GOLD)), a)
    return im

def main():
    out = Image.new('RGBA', (CELL * COLS, CELL * len(ROWS)), (0, 0, 0, 0))
    takes = {}
    for r, row in enumerate(ROWS):
        for c, (name, src, n) in enumerate(row):
            sheet = takes.setdefault(src, Image.open(HERE / f'sources/interface_icons/{src}.png').convert('RGBA'))
            k = sheet.width // 8
            im = sheet.crop((n % 8 * k, n // 8 * k, n % 8 * k + k, n // 8 * k + k))
            if src[0] == 'f' and name != 'speed':
                im = tarnish(im)
            if name in RAMPS:
                im = recolour(im, RAMPS[name])
            if name in LIFT:   # near black on a dark panel: its rock, its corona, its bowl; not the crystals or the outline
                k, most = LIFT[name]
                im.putdata([(*(min(255, round(v * k + 8)) for v in (r, g, b)), a) if a and 24 < max(r, g, b) < most and r - g < 60 else (r, g, b, a) for r, g, b, a in im.getdata()])
            box = im.getbbox()   # the drawing itself in the middle, not the take's square
            im = im.crop(box)
            out.paste(im, (c * CELL + (CELL - im.width) // 2, r * CELL + (CELL - im.height) // 2))
    out.save(OUT, optimize=True)

if __name__ == '__main__':
    main()
