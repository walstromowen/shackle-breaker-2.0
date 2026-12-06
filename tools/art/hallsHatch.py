# The hatch into the Panzerian halls (map object HALLS_HATCH): a round, riveted iron hatch set flat in the yard of the outpost by Mentoras's camp,
# a pouncing tiger's head on its lid, rimed with frost. 64 x 64 (2 x 2 cells), from a PixelLab option (tools/art/sources/halls_hatch_opt1-4.png,
# the numbered sheet halls_hatch_options.png):
#   python3 tools/art/hallsHatch.py tools/art/sources/halls_hatch_opt4.png frontend/src/assets/mapObjects/objHallsHatch.png
import sys
from PIL import Image, ImageDraw
src = Image.open(sys.argv[1]).convert('RGBA')
hatch = src.crop(src.getbbox())
# fit within 60 x 60, centred, with a soft shadow under its lower rim (it lies flat on the cobbles)
k = min(60 / hatch.width, 60 / hatch.height, 1)
if k < 1: hatch = hatch.resize((round(hatch.width * k), round(hatch.height * k)), Image.NEAREST)
out = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
x, y = (64 - hatch.width) // 2, (64 - hatch.height) // 2
ImageDraw.Draw(out).ellipse([x + 2, y + 4, x + hatch.width - 2, y + hatch.height + 1], fill=(0, 0, 0, 70))
out.alpha_composite(hatch, (x, y))
out.save(sys.argv[2])
