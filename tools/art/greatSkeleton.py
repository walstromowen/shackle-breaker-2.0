# tools/art/greatSkeleton.py: python3 tools/art/greatSkeleton.py   (from the repository root)
# objGreatSkeleton.png: the bones of a great horned beast, long dead in the desert (GREAT_SKELETON, 128 x 128: four cells wide, four tall, lying on
# the bottom rows), from the PixelLab picture in tools/art/sources/great_skeleton.png: cut to its bones, centred, standing on the sheet's bottom row.
from PIL import Image
im = Image.open('tools/art/sources/great_skeleton.png').convert('RGBA')
im = im.crop(im.getbbox())
out = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
out.alpha_composite(im, ((128 - im.width) // 2, 128 - im.height))
out.save('frontend/src/assets/mapObjects/objGreatSkeleton.png', optimize=True)
print('ok', im.size)
