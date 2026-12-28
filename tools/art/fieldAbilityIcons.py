"""
tools/art/fieldAbilityIcons.py
The pictures of what everyone can do on the map (Cut Tree, Mine, Forage: shared/abilities/abilityDefinitions.js), put together from the item icons already in the game: the tool in front
of what it is for (an axe over a log, a pickaxe over a rock, a hand's worth of herbs over plant fibres). Light Torch keeps the torch's own picture.
Each goes to a fixed cell of frontend/src/assets/icons/abilities.png, so running this again changes nothing else.

    python3 tools/art/fieldAbilityIcons.py
"""
from pathlib import Path
from PIL import Image

ICONS = Path(__file__).resolve().parents[2] / 'frontend/src/assets/icons'
S = 64
OUT = (20, 18, 28, 255)

# ability -> its cell on the sheet, and its layers from the back: (sheet, col, row, dx, dy, how bright)
ICONS_OF = {
    'cut_tree': ((19, 16), [('materials', 0, 0, -2, 7, 0.8), ('weapons', 2, 0, 2, -2, 1)]),
    'mine': ((20, 16), [('materials', 5, 2, -4, 7, 0.8), ('weapons', 13, 0, 0, -1, 1)]),
    'forage': ((21, 16), [('materials', 0, 3, -7, 4, 0.8), ('consumables', 0, 0, 7, 3, 1)]),
}

def cell(sheet, col, row):
    return sheet.crop((col * S, row * S, col * S + S, row * S + S))

def layer(img, dx, dy, light):
    """one item's picture moved over, dimmed, with a dark edge all round so it stands off what is behind it"""
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    r, g, b, a = img.split()
    dim = Image.merge('RGBA', [c.point(lambda v: int(v * light)) for c in (r, g, b)] + [a])
    out.paste(dim, (dx, dy))
    px, src = out.load(), out.copy().load()
    for y in range(S):
        for x in range(S):
            if src[x, y][3] < 40 and any(0 <= x + i < S and 0 <= y + j < S and src[x + i, y + j][3] > 200 for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = OUT
    return out

def main():
    sheet = Image.open(ICONS / 'abilities.png').convert('RGBA')
    items = {k: Image.open(ICONS / f'{k}.png').convert('RGBA') for k in ('weapons', 'materials', 'consumables')}
    for name, ((col, row), layers) in ICONS_OF.items():
        img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        for src, c, r, dx, dy, light in layers:
            img.alpha_composite(layer(cell(items[src], c, r), dx, dy, light))
        sheet.paste(img, (col * S, row * S))
    sheet.save(ICONS / 'abilities.png', optimize=True)

if __name__ == '__main__':
    main()
