# tools/art/paludisProps.py: python3 tools/art/paludisProps.py   (from the repository root)
# What the search of Vicus Paludis needs (shared/world/paludis.js, generators/quietHouseGenerator.js), drawn in PixelLab (tools/art/sources/paludis/):
#   objPaludisCellar (2 of 64 x 64): the way down to the mansion's cellar, a trapdoor in the floor of a house under a rug; and the same rug dragged off bare boards
#   objPaludisSteps (96 x 96): the steps up at either end of the cellar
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


def way_down():
    """The way down under a rug (PALUDIS_CELLAR), 64 x 64 on a house's floor: a trapdoor thrown open behind its steps, the rug in a heap at its corner. It was drawn with floorboards of its
    own round it; those go, so that the house's floor comes right up to it."""
    a = np.asarray(crisp('trapdoor')).astype(int); r, g, b = (a[..., i] for i in range(3)); ys, xs = np.mgrid[0:64, 0:64]
    green = (a[..., 3] > 0) & (g > r + 3) & (ys > 36) & (xs < 40); rug = green.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1): rug |= np.roll(np.roll(green, dy, 0), dx, 1) & (a[..., :3].sum(-1) < 120) & (ys > 36)   # (its outline)
    door = (xs >= 17) & (xs <= 52) & (ys >= 1) & (ys <= 52) & (a[..., 3] > 0)
    board = door & ~rug & (a[..., :3].sum(-1) > 90)   # (lighter and warmer, as the floor is, or it is lost in a dark house)
    a[board, :3] = (a[board, :3] * (1.5, 1.38, 1.25)).clip(0, 255).astype(int)
    a[green, :3] = (a[green, :3] * (.84, .86, 1)).astype(int)   # (the green of the rug it was: objRugGreen)
    return a, rug, door


def cut(rug_only=False):
    """The way down, and the same rug dragged off bare boards (PALUDIS_RUG_ASIDE)."""
    a, rug, door = way_down(); out = np.zeros((64, 64, 4), np.uint8); keep = rug if rug_only else rug | door
    out[keep] = a[keep]; out[keep, 3] = 255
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
sheet.paste(cut(), (0, 0)); sheet.paste(cut(rug_only=True), (64, 0))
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
for i, im in enumerate((Image.open(f'{MO}objRugGreen.png').convert('RGBA'), cut(rug_only=True), cut())):
    im = im.crop(im.getbbox()); pic.alpha_composite(im, (i * 128 + 64 - im.width // 2, 64 - im.height // 2))
pic.save('frontend/src/assets/icons/encounters/story/paludis_rug.png', optimize=True)

# the steps up at either end of the cellar (generators/cellarGenerator.js): the catacombs' way up, in the castle's stone
a = np.asarray(Image.open(f'{MO}objCatacombsExit.png').convert('RGBA')).astype(np.float32)
light = (a[..., :3] @ np.array([0.299, 0.587, 0.114]) / 255 / 0.4)[..., None]
a[..., :3] = np.array([13, 12, 10]) + np.array([146, 138, 118]) * light
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{MO}objPaludisSteps.png', optimize=True)
