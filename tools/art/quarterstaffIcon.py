# tools/art/quarterstaffIcon.py: python3 tools/art/quarterstaffIcon.py   (from the repository root)
# The quarterstaff on the weapons sheet (icons/weapons.png, 64 px cells), column 16 of row 0. The picture is PixelLab's (/edit-images-v2), made from the spear.
from PIL import Image
SHEET, C = 'frontend/src/assets/icons/weapons.png', 64
sheet = Image.open(SHEET).convert('RGBA')
sheet.paste(Image.open('tools/art/sources/quarterstaff_icon.png').convert('RGBA'), (16 * C, 0))
sheet.save(SHEET, optimize=True)
