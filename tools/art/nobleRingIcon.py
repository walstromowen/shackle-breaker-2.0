# tools/art/nobleRingIcon.py: python3 tools/art/nobleRingIcon.py   (from the repository root)
# The Noble's Ring (itemDefinitions.js nobles_ring; the ruined carriage's ring) on the armor sheet (icons/armor.png, 64 px cells), row 6 column 3.
# Its text and the carriage scene call it a gold signet ring set with a blue stone: the old icon was a silver ring with a red gem. The pictures are
# PixelLab (pixflux, 64 x 64) takes in sources/noble_ring/opt1..4.png (sources/noble_ring/pixellab_prompts.py made them); PICK is the one used.
from PIL import Image
SHEET = 'frontend/src/assets/icons/armor.png'
PICK = 1
sheet = Image.open(SHEET).convert('RGBA')
im = Image.open(f'tools/art/sources/noble_ring/opt{PICK}.png').convert('RGBA')
x, y = 3 * 64, 6 * 64
sheet.paste(Image.new('RGBA', (64, 64), (0, 0, 0, 0)), (x, y))
im = im.crop(im.getbbox())
sheet.paste(im, (x + (64 - im.size[0]) // 2, y + (64 - im.size[1]) // 2), im)
sheet.save(SHEET, optimize=True)
print('ok')
