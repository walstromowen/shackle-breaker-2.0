# tools/art/panzerianArmorIcons.py: python3 tools/art/panzerianArmorIcons.py   (from the repository root)
# The Panzerian Warriors' armour set's icons (itemDefinitions.js panzerian_*), from PixelLab pictures in tools/art/sources/panzerian_*.png
# (64 x 64, modelled on the warlord hero's plate: blackened steel, fur, a horned great helm), into column 7 of icons/armor.png, a row per slot
# from the head to the feet, as every set is laid out there.
from PIL import Image
SHEET = 'frontend/src/assets/icons/armor.png'
sheet = Image.open(SHEET).convert('RGBA')
for row, part in enumerate(('helm', 'cuirass', 'gauntlets', 'greaves', 'sabatons')):
    icon = Image.open(f'tools/art/sources/panzerian_{part}.png').convert('RGBA').resize((64, 64), Image.NEAREST)
    sheet.paste((0, 0, 0, 0), (7 * 64, row * 64, 8 * 64, (row + 1) * 64))
    sheet.alpha_composite(icon, (7 * 64, row * 64))
sheet.save(SHEET, optimize=True)
print('ok')
