# tools/art/paludisProps.py: python3 tools/art/paludisProps.py   (from the repository root)
# What the search of Vicus Paludis needs (shared/world/paludis.js, generators/quietHouseGenerator.js), drawn in PixelLab (tools/art/sources/paludis/):
#   objPaludisCellar (2 of 64 x 64): the way down to the mansion's cellar, in the floor of a house under a rug; and the same rug dragged off bare boards
#   objPaludisTableLetter (64 x 32): the long table of a house (objTableLong) with a letter on it
#   paludis_rug (3 of 128 x 128): the encounter's pictures of the rug: as it lies, pulled aside, and off the way down
#   governors_letter (4 of 128 x 128): the encounter's pictures: the letter, and the mad lying dead, by twos
import numpy as np
from PIL import Image

SRC, MO = 'tools/art/sources/paludis/', 'frontend/src/assets/mapObjects/'


def crisp(name):
    a = np.asarray(Image.open(f'{SRC}{name}.png').convert('RGBA')).copy()
    a[a[..., 3] < 128] = 0
    a[..., 3][a[..., 3] > 0] = 255
    return Image.fromarray(a)


def ladder_and_rug():
    """Out of the picture drawn for it: the ladder in the hole, and the rug dragged off it."""
    a = np.asarray(crisp('cellar')).astype(int); r, g, b, al = (a[..., i] for i in range(4)); lum = a[..., :3].sum(-1) / 3
    green = (al > 0) & (g > r + 3) & (lum > 24); ys, xs = np.mgrid[0:64, 0:64]
    near = np.zeros_like(green)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1): near |= np.roll(np.roll(green, dy, 0), dx, 1)
    rug = green | (near & (al > 0) & (lum < 60)) | ((al > 0) & (lum > 120) & (xs < 24) & (ys < 36))   # (its folds, its outline and its fringe)
    ladder = (al > 0) & ~green & (lum > 46) & (xs >= 27) & (xs <= 48) & (ys >= 16) & (ys <= 46)
    return a, rug, ladder


def cellar():
    """The way down under a rug, 64 x 64 on a house's floor (PALUDIS_CELLAR): the hole is cut in the floor itself, so there is no frame to it. Its planks are 8 px deep and lie as the
    floor's do (house_interior), each sawn off at a length of its own, the cut end lit and the ground dark under it; the floor round it shows through."""
    out = np.zeros((64, 64, 4), int); rng = np.random.default_rng(4)
    rows = [None, (25, 45), (13, 52), (17, 56), (10, 50), (15, 57), (12, 48), None]
    hole = np.zeros((64, 64), bool)
    for i, span in enumerate(rows):
        if not span: continue
        for y in range(i * 8, i * 8 + 8):
            j0, j1 = rng.integers(0, 3), rng.integers(0, 3)   # (splintered)
            hole[y, span[0] + j0:span[1] - j1] = True
    out[hole] = (7, 5, 5, 255)
    for y in range(64):
        for x in range(64):
            if not hole[y, x]: continue
            up = next((d for d in range(1, 6) if y - d < 0 or not hole[y - d, x]), None)
            if up in (1, 2, 3): out[y, x] = ((124, 94, 62), (78, 53, 36), (42, 29, 20))[up - 1] + (255,)   # the thickness of the boards, seen on the far side
            elif not hole[y, x - 1] or not hole[y, min(63, x + 1)]: out[y, x] = (118, 88, 57, 255)       # a cut end
    a, rug, ladder = ladder_and_rug()
    for y, x in zip(*np.where(ladder)):
        v = a[y, x, :3].sum() / 3; Y = y + 5
        if Y < 64 and hole[Y, x]: out[Y, x] = (int(v * 1.5), int(v * 1.16), int(v * .8), 255)
    for y, x in zip(*np.where(rug)):
        Y, X = y - 2, x - 2
        if 0 <= Y and 0 <= X: out[Y, X] = tuple(a[y, x, :3]) + (255,)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def rug_aside():
    """The same rug dragged off bare boards (PALUDIS_RUG_ASIDE)."""
    a, rug, _ = ladder_and_rug(); out = np.zeros((64, 64, 4), np.uint8)
    for y, x in zip(*np.where(rug)):
        if y >= 2 and x >= 2: out[y - 2, x - 2] = tuple(a[y, x, :3]) + (255,)
    return Image.fromarray(out)


def fallen():
    """The mad lying as they fell, 128 x 128 each, twice the size they have on the map: the last frame of their deaths."""
    who = {n: Image.open(f'frontend/src/assets/sprites/{n}/{n}_death.png').convert('RGBA') for n in ('madman', 'madwoman')}
    pics = []
    for pair in ((('madman', 0, 30, 18), ('madwoman', 2, 2, 50)), (('madwoman', 3, 34, 20), ('madman', 1, -4, 52)), (('madman', 2, 4, 14), ('madwoman', 0, 26, 52))):
        pic = Image.new('RGBA', (128, 128))
        for name, row, x, y in pair:
            im = who[name]; n = im.width // 64; im = im.crop(((n - 1) * 64, row * 64, n * 64, row * 64 + 64)); im = im.crop(im.getbbox()); im = im.resize((im.width * 2, im.height * 2), 0)
            pic.alpha_composite(im, (max(0, min(x, 128 - im.width)), max(0, min(y, 128 - im.height))))
        pics.append(pic)
    return pics


sheet = Image.new('RGBA', (128, 64))
sheet.paste(cellar(), (0, 0)); sheet.paste(rug_aside(), (64, 0))
sheet.save(f'{MO}objPaludisCellar.png', optimize=True)

table = Image.open(f'{MO}objTableLong.png').convert('RGBA')
note = ['.#######.', '#ooooooo#', '#o.ooo.o#', '#ooooooo#', '#oo..ooo#', '#oooooRR#', '#oooooRR#', '.#######.']
ink = {'#': (58, 40, 30, 255), 'o': (238, 224, 190, 255), '.': (150, 126, 96, 255), 'R': (140, 28, 30, 255)}
for y, row in enumerate(note):
    for x, c in enumerate(row):
        if c != '.' or (0 < x < len(row) - 1 and 0 < y < len(note) - 1): table.putpixel((27 + x, 6 + y), ink[c])
table.save(f'{MO}objPaludisTableLetter.png', optimize=True)
pic = Image.new('RGBA', (4 * 128, 128))
pic.alpha_composite(crisp('letter'), (32, 32))
for i, im in enumerate(fallen()):
    pic.alpha_composite(im, ((i + 1) * 128, 0))
pic.save('frontend/src/assets/icons/encounters/story/governors_letter.png', optimize=True)
pic = Image.new('RGBA', (3 * 128, 128))
for i, im in enumerate((Image.open(f'{MO}objRugGreen.png').convert('RGBA'), rug_aside(), crisp('cellar'))):
    im = im.crop(im.getbbox()); pic.alpha_composite(im, (i * 128 + 64 - im.width // 2, 64 - im.height // 2))
pic.save('frontend/src/assets/icons/encounters/story/paludis_rug.png', optimize=True)
