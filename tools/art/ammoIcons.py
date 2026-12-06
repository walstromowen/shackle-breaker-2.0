# tools/art/ammoIcons.py: python3 tools/art/ammoIcons.py   (from the repository root)
# The arrows for the ammo slot (itemDefinitions.js "AMMO", items/ammo.js), on the weapons sheet (icons/weapons.png, 64 px cells), row 1 from
# column 9. The pictures are PixelLab (pixflux, 64 x 64) takes in sources/ammo/<kind>_opt1..2.png (sources/ammo/pixellab_prompts.py made them);
# PICK says which take of each is used.
from PIL import Image
SHEET = 'frontend/src/assets/icons/weapons.png'
ORDER = ['hunting', 'broadhead', 'bodkin', 'fire', 'venom', 'frost']   # columns 9 .. 14
PICK = {'hunting': 1, 'broadhead': 1, 'bodkin': 1, 'fire': 2, 'venom': 2, 'frost': 1}
sheet = Image.open(SHEET).convert('RGBA')
for i, k in enumerate(ORDER):
    im = Image.open(f'tools/art/sources/ammo/{k}_opt{PICK[k]}.png').convert('RGBA')
    x, y = (9 + i) * 64, 64
    sheet.paste(Image.new('RGBA', (64, 64), (0, 0, 0, 0)), (x, y))
    bb = im.getbbox()
    im = im.crop(bb)
    sheet.paste(im, (x + (64 - im.size[0]) // 2, y + (64 - im.size[1]) // 2), im)
sheet.save(SHEET, optimize=True)
print('ok')
