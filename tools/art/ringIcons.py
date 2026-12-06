# tools/art/ringIcons.py: python3 tools/art/ringIcons.py   (from the repository root)
# The five elemental rings (itemDefinitions.js ELEMENTAL RINGS) on the armor sheet (icons/armor.png, 64 px cells), row 6 from column 10. The
# pictures are PixelLab (pixflux, 64 x 64) takes in sources/rings/<kind>_opt1..2.png (sources/rings/pixellab_prompts.py made them); PICK says
# which take of each is used. The sheet's unused cells are filled white: each cell is cleared before its ring goes in.
from PIL import Image
SHEET = 'frontend/src/assets/icons/armor.png'
ORDER = ['poison', 'burning', 'frozen', 'gusting', 'shocking']   # columns 10 .. 14
PICK = {'poison': 2, 'burning': 2, 'frozen': 2, 'gusting': 1, 'shocking': 2}
sheet = Image.open(SHEET).convert('RGBA')
for i, k in enumerate(ORDER):
    im = Image.open(f'tools/art/sources/rings/{k}_opt{PICK[k]}.png').convert('RGBA')
    x, y = (10 + i) * 64, 6 * 64
    sheet.paste(Image.new('RGBA', (64, 64), (0, 0, 0, 0)), (x, y))
    im = im.crop(im.getbbox())
    sheet.paste(im, (x + (64 - im.size[0]) // 2, y + (64 - im.size[1]) // 2), im)
sheet.save(SHEET, optimize=True)
print('ok')
