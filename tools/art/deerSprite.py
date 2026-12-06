# tools/art/deerSprite.py: python3 tools/art/deerSprite.py   (from the repository root)
# The wild deer on the map (mapObjectDefinitions.js DEER, 2 x 2 tiles: 64 px), drawn by PixelLab (generate-with-style-v2, the game's overworld sprites
# as the style; the prompt is 'deer' in sources/crazed_shopkeeper/pixellab_prompts.py). Options in sources/deer/deer_opt<n>.png; PICK is the one used.
# Its feet are set on the bottom of the picture (the anchor row), centred, with a soft shadow under them.
from PIL import Image, ImageDraw
PICK = 1
im = Image.open(f'tools/art/sources/deer/deer_opt{PICK}.png').convert('RGBA')
im = im.crop(im.getbbox())
out = Image.new('RGBA', (64, 64))
shadow = Image.new('RGBA', (64, 64)); ImageDraw.Draw(shadow).ellipse((32 - im.width // 2 + 2, 57, 32 + im.width // 2 - 2, 63), fill=(0, 0, 0, 70))
out.alpha_composite(shadow)
out.alpha_composite(im, ((64 - im.width) // 2, 62 - im.height))
out.save('frontend/src/assets/mapObjects/objDeer.png', optimize=True)
print('ok')
