"""Shadow demo: the pilot objects on the world-space ground (pilot/tiling_after.png), as generated (left) and cleaned with the one standard
shadow (right): strip_painted_shadow + strip_ground, then cast_shadow (objfx.py).   -> pilot/shadow_compare.png"""
import os
from PIL import Image, ImageDraw, ImageFont
from objfx import strip_ground, strip_painted_shadow, place
from mock import on_palette, hero
D = os.path.dirname(os.path.abspath(__file__)); P = f'{D}/pilot'
ground = Image.open(f'{P}/tiling_after.png').convert('RGBA').crop((0, 160, 576, 480))   # 18 x 10 tiles, below the cliff
L = [('cottage_4', 300, 10), ('dead_tree_2', 20, 0), ('dead_tree_4', 470, 190), ('gibbet_2', 190, 60), ('boulder_9', 150, 30),
     ('boulder_12', 40, 150), ('boulder_5', 400, 250), ('barrel_3', 270, 128), ('barrel_9', 470, 140), ('crate_4', 500, 132),
     ('crate_10', 276, 150)]
def scene(clean):
    out = ground.copy(); items = []
    for n, x, y in L:
        im = Image.open(f'{P}/{n}.png').convert('RGBA')
        if clean: im = strip_ground(strip_painted_shadow(im)[0])[0]
        items.append((im, x, y, True))
    items.append((on_palette(hero), 110, 190, False))           # characters keep their own oval shadow
    for im, x, y, sh in sorted(items, key=lambda o: o[2] + o[0].height):
        place(out, im, x, y, shadow=clean and sh)
    return out
if __name__ == '__main__':
    a, b = scene(False), scene(True)
    s = 2; w, h = a.width * s, a.height * s
    cmp = Image.new('RGB', (w * 2 + 30, h + 44), (20, 20, 22)); d = ImageDraw.Draw(cmp)
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
    d.text((10, 8), 'As generated (grass patches, no shadows)', fill=(230, 230, 230), font=f)
    d.text((w + 20, 8), 'Cleaned + one standard shadow', fill=(230, 230, 230), font=f)
    cmp.paste(a.convert('RGB').resize((w, h), Image.NEAREST), (10, 40)); cmp.paste(b.convert('RGB').resize((w, h), Image.NEAREST), (w + 20, 40))
    cmp.save(f'{P}/shadow_compare.png')
