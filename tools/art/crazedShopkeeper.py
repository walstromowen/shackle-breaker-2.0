# tools/art/crazedShopkeeper.py: python3 tools/art/crazedShopkeeper.py   (from the repository root)
# The Crazed Shopkeeper (story/encounters/crazedShopkeeper.js), drawn by PixelLab from the madman (sources/crazed_shopkeeper/pixellab_prompts.py): on the map
# the madman's own standing frames turned into him (edit-images-v2), so he is his size and hand; in the encounter one man four times, redrawn from the
# madman's own battle portrait (edit-images-v2 again), so he has that figure's build, light and grit; no counter, no wall behind him.
#   icons/encounters/crazed_shopkeeper.png   (0,0) act 1 terrified  (1,0) act 2 fraying  (2,0) act 4 mad  (3,0) act 3 unravelling
#   sprites/crazed_shopkeeper/crazed_shopkeeper_sprite.png   his overworld sheet: he only ever stands and breathes, so the walk rows are the same frames
from PIL import Image, ImageEnhance
SRC, OUT = 'tools/art/sources/crazed_shopkeeper/', 'frontend/src/assets/'
muted = lambda im: Image.merge('RGBA', (*ImageEnhance.Brightness(ImageEnhance.Color(im.convert('RGB')).enhance(0.88)).enhance(0.9).split(), im.getchannel('A')))

sheet = Image.new('RGBA', (512, 512))
for i, scene in enumerate(['terrified', 'fraying', 'mad', 'unravelling']):
    figure = muted(Image.open(f'{SRC}{scene}.png').convert('RGBA'))
    px = figure.load()                              # stray specks about his hair: a pixel with next to nothing beside it goes
    for y in range(128):
        for x in range(128):
            if px[x, y][3] and sum(1 for v in range(-1, 2) for u in range(-1, 2) if (u or v) and 0 <= x + u < 128 and 0 <= y + v < 128 and px[x + u, y + v][3] > 127) < 2: px[x, y] = (0, 0, 0, 0)
    sheet.paste(figure, (i * 128, 0))
sheet.save(OUT + 'icons/encounters/crazed_shopkeeper.png', optimize=True)

madman = Image.open(OUT + 'sprites/madman/madman_sprite.png').convert('RGBA')
WAIST, BREATH = 35, [0, 0, 0, 1, 1, 1, 1, 0]      # the row his chest sinks into, and how far, frame by frame
sheet = Image.new('RGBA', (512, 768))
for row in range(4):                                # down, right, up, left, as the madman's sheet has them
    body = muted(Image.open(f'{SRC}overworld_{row}.png').convert('RGBA'))
    body.putalpha(body.getchannel('A').point(lambda a: 255 if a > 127 else 0))
    under = madman.crop((0, row * 64, 64, row * 64 + 64))         # the shadow at the madman's feet: all of his frame that is see-through
    under.putalpha(under.getchannel('A').point(lambda a: a if a < 200 else 0))
    for col, sink in enumerate(BREATH):
        cell = under.copy()
        cell.alpha_composite(body.crop((0, WAIST, 64, 64)), (0, WAIST))
        cell.alpha_composite(body.crop((0, 0, 64, WAIST)), (0, sink))
        for k in range(3): sheet.paste(cell, (col * 64, (row + 4 * k) * 64))
sheet.save(OUT + 'sprites/crazed_shopkeeper/crazed_shopkeeper_sprite.png', optimize=True)
print('ok')
