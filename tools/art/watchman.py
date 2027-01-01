# The watchman on the map (WATCHMAN_PATROL, the streets of Vicus Paludis): python3 tools/art/watchman.py   (from the repository root). Drawn by PixelLab from the legionary on patrol
# (sources/watchman/pixellab_prompts.py), put together here as the legionary's sheet is: rows 0-3 standing (down, right, up, left), 4-7 and 8-11 walking.
# His fall is made by deaths.py (sources/deaths/watchman.png).
from PIL import Image
SRC, OUT = 'tools/art/sources/watchman/', 'frontend/src/assets/sprites/'
load = lambda p: Image.open(p).convert('RGBA')
legionary = load(OUT + 'legionary/legionary_patrol_sprite.png')
def hard(im):
    im.putalpha(im.getchannel('A').point(lambda a: 255 if a > 127 else 0)); return im
foot = lambda i: i.getchannel('A').point(lambda a: 255 if a > 200 else 0).getbbox()[3]
def shadow(row):
    im = legionary.crop((0, row * 64, 64, row * 64 + 64)); im.putalpha(im.getchannel('A').point(lambda a: a if a < 200 else 0)); return im
def settled(im, row):
    out = Image.new('RGBA', (64, 64)); out.paste(im, (0, foot(legionary.crop((0, row * 64, 64, row * 64 + 64))) - foot(im))); return out
walk, still, moving = load(SRC + 'walk.png'), Image.new('RGBA', (512, 256)), Image.new('RGBA', (512, 256))
for row, (take, mirror) in enumerate(((0, False), (1, False), (2, False), (1, True))):
    turn = lambda im: im.transpose(Image.FLIP_LEFT_RIGHT) if mirror else im
    him = settled(turn(hard(load(f'{SRC}stand_{take}.png'))), row)
    for c, sink in enumerate([0, 0, 0, 1, 1, 1, 1, 0]):
        cell = shadow(row); cell.alpha_composite(him.crop((0, 36, 64, 64)), (0, 36)); cell.alpha_composite(him.crop((0, 0, 64, 36)), (0, sink)); still.paste(cell, (c * 64, row * 64))
    for c, f in enumerate((1, 1, 2, 3, 4, 4, 5, 6) if take == 1 else range(1, 9)):   # (from the side the take comes round after six, and turns red)
        cell = shadow(row); cell.alpha_composite(turn(hard(walk.crop((f * 64, take * 64, f * 64 + 64, take * 64 + 64))))); moving.paste(cell, (c * 64, row * 64))
sheet = Image.new('RGBA', (512, 768))
for i, part in enumerate((still, moving, moving)): sheet.paste(part, (0, i * 256))
sheet.save(OUT + 'watchman/watchman_sprite.png', optimize=True)
print('ok')
