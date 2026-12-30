# What a thing on the map looks like once an encounter has had its way with it (the scenes of shared/story/staging/staging.js, `become`): a chest opened, a grave dug up, a
# scarecrow's bare post, a fire burned out. Each is its map object redrawn by PixelLab (edit-images-v2, from the object itself on a 64 px canvas: sources/encounter_props/).
# Run: python3 tools/art/encounterProps.py
import os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); SRC = os.path.join(R, 'tools/art/sources/encounter_props'); OUT = os.path.join(R, 'frontend/src/assets/mapObjects')
CUT = {'wooden_chest_open': ('objWoodenChestOpen', (15, 14, 47, 46)), 'iron_chest_open': ('objIronChestOpen', (15, 14, 47, 46)), 'campfire_out': ('objCampfireOut', (16, 18, 48, 50)),
       'grave_dug': ('objGraveDug', (0, 0, 64, 64)), 'scarecrow_post': ('objScarecrowPost', (0, 0, 64, 64))}
for name, (out, box) in CUT.items():
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA').crop(box); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            grey = max(r, g, b) - min(r, g, b) < 14 and min(r, g, b) > 120
            px[x, y] = (0, 0, 0, 0) if a < 200 or (grey and name == 'grave_dug') else (r, g, b, 255)      # (a pale rim it left about the hole)
    im.save(os.path.join(OUT, out + '.png'), optimize=True)
