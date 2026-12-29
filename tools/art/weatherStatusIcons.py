# tools/art/weatherStatusIcons.py: python3 tools/art/weatherStatusIcons.py   (from the repository root)
# The weather's own status icons (statusEffectDefinitions.js, weather: true), each its own motif: drawn by PixelLab (generate-image-v2) at 32 px, the size
# the game shows a status at, and put on the sheet's 64 px cells doubled, so that not a pixel is lost when a cell is drawn at half its size.
#   (3,4) snowbound  (4,4) fogbound  (5,4) sandblasted  (6,4) eye of the storm      (wet, the rain's, is (5,0))
# And Living Bomb's (2,4), whose cell was empty.
from PIL import Image
SHEET = 'frontend/src/assets/icons/status_effects.png'
sheet = Image.open(SHEET).convert('RGBA')
for col, name in enumerate(['living_bomb', 'snowbound', 'fogbound', 'sandblasted', 'eye_of_the_storm'], 2):
    art = Image.open(f'tools/art/sources/weather_status/{name}.png').convert('RGBA')
    assert art.size == (32, 32), name
    art.putalpha(art.getchannel('A').point(lambda a: 255 if a > 127 else 0))
    sheet.paste(art.resize((64, 64), Image.NEAREST), (col * 64, 4 * 64))
sheet.save(SHEET, optimize=True)
print('ok')
