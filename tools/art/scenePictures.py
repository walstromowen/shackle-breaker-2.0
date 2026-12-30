# The creatures and things that only a scene shows and that never walk (shared/story/staging/staging.js, `picture`): the hermit and his cold fire, the warrior in the ice, the Icecoil,
# spiders, locusts, a pit's blade, the war tiger, slag. One frame beside another, each 64 or 96 px square, all of them facing left or straight ahead (mapScene.js mirrors them).
# Drawn by PixelLab in the style of the map's own figures (generate-with-style-v2: the madman, the skeleton, the wolf, the bear). Here: no half-clear pixels, no pale shadow
# left under them, and each stands with its lowest pixel on the row that is its tile's bottom (a flat one lies centred on its tile).
# Run: python3 tools/art/scenePictures.py
import os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); SRC = os.path.join(R, 'tools/art/sources/scene_pictures'); OUT = os.path.join(R, 'frontend/src/assets/encounters')
FLAT = {'quicksand', 'blood'}; LIFT = {'locust': 14}      # (it hovers)
SAND = (1.55, 1.42, 1.18)                                    # the quicksand is the desert's own sand, only wetter

for f in sorted(os.listdir(SRC)):
    name = f[:-4]; im = Image.open(os.path.join(SRC, f)).convert('RGBA'); n = im.height; out = Image.new('RGBA', im.size)
    for i in range(im.width // n):
        c = im.crop((i * n, 0, i * n + n, n)); px = c.load()
        for y in range(n):
            for x in range(n):
                r, g, b, a = px[x, y]
                if name == 'quicksand': r, g, b = (min(255, int(v * k)) for v, k in zip((r, g, b), SAND))
                px[x, y] = (0, 0, 0, 0) if a < 200 else (r, g, b, 255)
        x0, y0, x1, y1 = c.getbbox(); body = c.crop((x0, y0, x1, y1))
        y = (n - body.height) // 2 if name in FLAT else n - body.height - 2 - LIFT.get(name, 0)
        out.paste(body, (i * n + (n - body.width) // 2, max(0, y)))
    out.save(os.path.join(OUT, f), optimize=True)
