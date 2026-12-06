# tools/art/crazedShopkeeper.py: python3 tools/art/crazedShopkeeper.py   (from the repository root)
# The Crazed Shopkeeper (story/encounters/crazedShopkeeper.js), drawn by PixelLab (generate-with-style-v2 with the game's own art as the style:
# sources/crazed_shopkeeper/pixellab_prompts.py) and kept as options in sources/crazed_shopkeeper/ (<scene>_opt<n>.png). PICK says which is used.
#   icons/encounters/crazed_shopkeeper.png   (0,0) act 1 terrified  (1,0) act 2 fraying  (2,0) act 4 mad  (3,0) act 3 unravelling
#   sprites/crazed_shopkeeper/crazed_shopkeeper_sprite.png   his overworld sheet, made from one front frame by overworldSheetFromFrame.py
import subprocess
from PIL import Image
SRC = 'tools/art/sources/crazed_shopkeeper/'
CELLS = [('terrified', 1, (0, 0)), ('fraying', 1, (1, 0)), ('mad', 4, (2, 0)), ('fraying', 4, (3, 0))]
OVERWORLD = 1
sheet = Image.new('RGBA', (512, 512))
for scene, pick, (c, r) in CELLS:
    art = Image.open(f'{SRC}{scene}_opt{pick}.png').convert('RGBA').resize((128, 128), Image.NEAREST)
    sheet.paste(art, (c * 128, r * 128), art)
sheet.save('frontend/src/assets/icons/encounters/crazed_shopkeeper.png', optimize=True)
subprocess.run(['python3', 'tools/art/overworldSheetFromFrame.py', f'{SRC}overworld_opt{OVERWORLD}.png',
                'frontend/src/assets/sprites/warlord_hero/warlord_hero_sprite.png',
                'frontend/src/assets/sprites/crazed_shopkeeper/crazed_shopkeeper_sprite.png', '64', '--fit'], check=True)
print('ok')
