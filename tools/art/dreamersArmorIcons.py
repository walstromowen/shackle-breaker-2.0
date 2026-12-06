# tools/art/dreamersArmorIcons.py: python3 tools/art/dreamersArmorIcons.py   (from the repository root)
# The Dreamers' armour set's icons (itemDefinitions.js dreamers_*), from PixelLab pictures in tools/art/sources/dreamers_*.png (64 x 64,
# generate-with-style on the armour sheet's own icons, modelled on Kagerou's attire: the straw kasa and mask, the dark padded coat, the wraps),
# into column 8 of icons/armor.png, a row per slot from the head to the feet, as every set is laid out there.
from PIL import Image
SHEET = 'frontend/src/assets/icons/armor.png'
sheet = Image.open(SHEET).convert('RGBA')
for row, part in enumerate(('hat', 'coat', 'wraps', 'hakama', 'tabi')):
    icon = Image.open(f'tools/art/sources/dreamers_{part}.png').convert('RGBA').resize((64, 64), Image.NEAREST)
    sheet.paste((0, 0, 0, 0), (8 * 64, row * 64, 9 * 64, (row + 1) * 64))
    sheet.alpha_composite(icon, (8 * 64, row * 64))
sheet.save(SHEET, optimize=True)
print('ok')
