# The madwoman (MAD_WOMAN; story/encounters/weepingWoman.js): python3 tools/art/madwoman.py   (from the repository root). Drawn by PixelLab from the madman, so she is his size and
# hand (sources/madwoman/pixellab_prompts.py); put together here. Her fall is made by deaths.py (sources/deaths/madwoman.png).
#   sprites/madwoman/madwoman_portrait.png   in battle, laid out as the madman's: rows 0-1 facing, 4-5 from behind; each 17 frames there and 15 back
#   sprites/madwoman/madwoman_sprite.png     on the map: rows 0-3 standing (down, right, up, left), 4-7 and 8-11 running
#   sprites/madwoman/madwoman_kneel.png      on her knees, rocking what she holds; every row the same four ways
#   icons/encounters/weeping_woman.png       (0,0) weeping (1,0) pleading (2,0) smiling (3,0) at you  (0,1) dead (1,1) what was in the blanket
from PIL import Image
SRC, OUT = 'tools/art/sources/madwoman/', 'frontend/src/assets/'
load = lambda p: Image.open(p).convert('RGBA')

loops = load(SRC + 'loops.png'); sheet = Image.new('RGBA', (2048, 1024)); order = [*range(17), *range(15, 0, -1)]
for view, top in enumerate((0, 4)):
    for i, f in enumerate(order): sheet.paste(loops.crop((f * 128, view * 128, f * 128 + 128, view * 128 + 128)), (i % 16 * 128, (top + i // 16) * 128))
sheet.save(OUT + 'sprites/madwoman/madwoman_portrait.png', optimize=True)

madman = load(OUT + 'sprites/madman/madman_sprite.png')
def hard(im):
    im.putalpha(im.getchannel('A').point(lambda a: 255 if a > 127 else 0)); return im
stand, kneel = ([hard(load(f'{SRC}{n}_{r}.png')) for r in range(4)] for n in ('stand', 'kneel'))
colours = sorted({p[:3] for im in stand for p in im.get_flattened_data() if p[3]})
def hers(im):
    """the takes drift in colour as they go: every pixel is given the nearest of the colours she stands in"""
    px, near = im.load(), {}
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p[3]: px[x, y] = (*near.setdefault(p[:3], min(colours, key=lambda c: sum((a - b) ** 2 for a, b in zip(c, p)))), 255)
    return im
def shadow(row):
    im = madman.crop((0, row * 64, 64, row * 64 + 64)); im.putalpha(im.getchannel('A').point(lambda a: a if a < 200 else 0)); return im
def settled(im, row):
    """her feet (or knees) where the madman's feet are"""
    foot = lambda i: i.getchannel('A').point(lambda a: 255 if a > 200 else 0).getbbox()[3]
    out = Image.new('RGBA', (64, 64)); out.paste(im, (0, foot(madman.crop((0, row * 64, 64, row * 64 + 64))) - foot(im))); return out
def breathing(im, row, waist, sinks):
    for sink in sinks:
        cell = shadow(row); cell.alpha_composite(im.crop((0, waist, 64, 64)), (0, waist)); cell.alpha_composite(im.crop((0, 0, 64, waist)), (0, sink)); yield cell

run = load(SRC + 'run.png'); still, moving, down = Image.new('RGBA', (512, 256)), Image.new('RGBA', (512, 256)), Image.new('RGBA', (512, 256))
for row, (take, mirror) in enumerate(((0, False), (1, False), (2, False), (1, True))):
    for c, cell in enumerate(breathing(settled(stand[row], row), row, 36, [0, 0, 0, 1, 1, 1, 1, 0])): still.paste(cell, (c * 64, row * 64))
    for c, cell in enumerate(breathing(settled(kneel[row], row), row, 40, [0, 0, 1, 1, 2, 2, 1, 1])): down.paste(cell, (c * 64, row * 64))
    for c, f in enumerate((1, 1, 2, 3, 4, 4, 5, 6) if take == 1 else range(1, 9)):   # (from the side the take comes round after six, and turns dark)
        her = hers(hard(run.crop((f * 64, take * 64, f * 64 + 64, take * 64 + 64)))); cell = shadow(row)
        cell.alpha_composite(her.transpose(Image.FLIP_LEFT_RIGHT) if mirror else her); moving.paste(cell, (c * 64, row * 64))
for name, rows in (('sprite', (still, moving, moving)), ('kneel', (down, down, down))):
    sheet = Image.new('RGBA', (512, 768))
    for i, part in enumerate(rows): sheet.paste(part, (0, i * 256))
    sheet.save(OUT + f'sprites/madwoman/madwoman_{name}.png', optimize=True)

sheet = Image.new('RGBA', (512, 256))
for i, name in enumerate(('weeping', 'pleading', 'smiling', 'front', 'dead', 'teeth')): sheet.paste(load(f'{SRC}{name}.png'), (i % 4 * 128, i // 4 * 128))
sheet.save(OUT + 'icons/encounters/weeping_woman.png', optimize=True)
print('ok')
