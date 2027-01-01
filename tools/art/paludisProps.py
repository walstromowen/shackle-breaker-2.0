# tools/art/paludisProps.py: python3 tools/art/paludisProps.py   (from the repository root)
# What the search of Vicus Paludis needs (shared/world/paludis.js, generators/quietHouseGenerator.js), drawn in PixelLab (tools/art/sources/paludis/):
#   objLaidOut (6 of 32 x 64): the people of the town, laid out on their backs on a pallet, hands folded over the blanket, a cloth over the face
#   objPaludisCellar (2 of 64 x 64): the mansion's cellar, its doors open and shut
#   objPaludisTableLetter (64 x 32): the long table of a house (objTableLong) with a letter on it
#   governors_letter (4 of 128 x 128): the encounter's pictures: the letter, and the people of three houses
import numpy as np
from PIL import Image, ImageDraw

SRC, MO = 'tools/art/sources/paludis/', 'frontend/src/assets/mapObjects/'


def crisp(name):
    a = np.asarray(Image.open(f'{SRC}{name}.png').convert('RGBA')).copy()
    a[a[..., 3] < 128] = 0
    a[..., 3][a[..., 3] > 0] = 255
    return Image.fromarray(a)


def dim(im, k):
    a = np.asarray(im).astype(float); g = a[..., :3].mean(-1, keepdims=True)
    a[..., :3] = (a[..., :3] * .75 + g * .25) * k
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


BLANKETS = [(70, 62, 58), (58, 64, 78), (84, 58, 50), (62, 70, 56), (78, 68, 52), (60, 54, 70)]


def laid_out(i):
    """One of them, 32 x 64: a pale pallet with a pillow, them on it, a blanket drawn up to their folded hands, the cloth over the face."""
    im = crisp(f'laid_{i + 1}'); im = dim(im.crop(im.getbbox()), .86); im = im.crop((0, 0, im.width, min(im.height, 56)))
    out = Image.new('RGBA', (32, 64)); d = ImageDraw.Draw(out); x0, x1, y0, y1 = 4, 27, 3, 61
    d.rounded_rectangle((x0 + 1, y0 + 2, x1 + 2, y1 + 1), 2, fill=(8, 6, 8, 110))
    d.rounded_rectangle((x0, y0, x1, y1), 2, fill=(132, 122, 104, 255), outline=(34, 28, 26, 255))
    d.rounded_rectangle((x0 + 3, y0 + 2, x1 - 3, y0 + 14), 3, fill=(168, 158, 138, 255), outline=(88, 78, 66, 255))   # the pillow
    top = y0 + 2; out.alpha_composite(im, (16 - im.width // 2, top))
    a = np.asarray(out).copy(); white = (a[..., :3].min(-1) > 190) & (np.arange(64)[:, None] < top + 16)   # the cloth over the face: linen, not paper, falling over its edges
    ys, xs = np.where(white)
    if len(ys):
        l, r, t, b = xs.min(), xs.max(), ys.min(), ys.max(); d = ImageDraw.Draw(out)
        d.rounded_rectangle((l - 2, t - 1, r + 2, b + 3), 3, fill=(176, 166, 146, 255), outline=(74, 64, 56, 255))
        d.line((l, t + 3, l + 1, b + 1), fill=(150, 138, 118, 255)); d.line((r - 2, t + 1, r - 1, b), fill=(192, 184, 166, 255)); d.line((l + 4, b + 1, r - 3, b + 1), fill=(150, 138, 118, 255))
    c = BLANKETS[i]; y = top + 29; dark, lit = tuple(int(v * .62) for v in c), tuple(min(255, int(v * 1.3)) for v in c)
    d.rounded_rectangle((x0 - 1, y, x1 + 1, y1), 2, fill=(*c, 255), outline=(26, 20, 20, 255))
    d.rectangle((x0, y + 1, x1, y + 4), fill=(*lit, 255)); d.line((x0, y + 5, x1, y + 5), fill=(*dark, 255))
    for x, a0, b0 in ((12, 9, 24), (20, 9, 24), (15, 14, 20), (8, 16, 26), (24, 12, 22)): d.line((x, y + a0, x + (1 if x > 15 else -1), min(y1 - 2, y + b0)), fill=(*dark, 255))
    d.line((13, y1 - 5, 18, y1 - 5), fill=(*lit, 255))   # the feet under it
    return out


laid = Image.new('RGBA', (6 * 32, 64))
for i in range(6):
    laid.paste(laid_out(i), (i * 32, 0))
laid.save(f'{MO}objLaidOut.png', optimize=True)

cellar = Image.new('RGBA', (128, 64))
for i, n in enumerate(('cellar', 'cellar_shut')):
    im = crisp(n); im = im.crop(im.getbbox()); cellar.alpha_composite(im, (i * 64 + (64 - im.width) // 2, 64 - im.height))
cellar.save(f'{MO}objPaludisCellar.png', optimize=True)

table = Image.open(f'{MO}objTableLong.png').convert('RGBA')
note = ['.#######.', '#ooooooo#', '#o.ooo.o#', '#ooooooo#', '#oo..ooo#', '#oooooRR#', '#oooooRR#', '.#######.']
ink = {'#': (58, 40, 30, 255), 'o': (238, 224, 190, 255), '.': (150, 126, 96, 255), 'R': (140, 28, 30, 255)}
for y, row in enumerate(note):
    for x, c in enumerate(row):
        if c != '.' or (0 < x < len(row) - 1 and 0 < y < len(note) - 1): table.putpixel((27 + x, 6 + y), ink[c])
table.save(f'{MO}objPaludisTableLetter.png', optimize=True)
pic = Image.new('RGBA', (4 * 128, 128))
pic.alpha_composite(crisp('letter'), (32, 32))
for i in range(3):
    for j in (0, 1):
        pic.alpha_composite(laid_out(i * 2 + j).resize((64, 128), 0), ((i + 1) * 128 + j * 64, 0))
pic.save('frontend/src/assets/icons/encounters/story/governors_letter.png', optimize=True)
