"""The tiger's cage in the barracks of the Panzerian halls that Nikolai is kept in (NIKOLAI_CAGE, and HALLS_CAGE_OPEN once he is out): a PixelLab drawing (sources/halls_dig/cage.png),
square to the viewer like the halls' other props, its front open. For the shut one he stands in it as he stands on the map (warlordHeroSprite, facing down, at its own size), behind bars
drawn in the cage's own iron.

    python3 tools/art/hallsCage.py
"""
import numpy as np
from PIL import Image

OUT = 'frontend/src/assets/mapObjects/'
a = np.array(Image.open('tools/art/sources/halls_dig/cage.png').convert('RGBA'))
a[a[..., 3] < 128] = 0
a[a[..., 3] > 0, 3] = 255
p = Image.fromarray(a); p = p.crop(p.getbbox())
cage = Image.new('RGBA', (96, 96)); cage.paste(p, ((96 - p.width) // 2, 96 - p.height))
cage.save(f'{OUT}objHallsCageOpen.png', optimize=True)

# the man in it: his first idle frame, facing down
sheet = Image.open('frontend/src/assets/sprites/warlord_hero/warlord_hero_sprite.png').convert('RGBA')
man = sheet.crop((0, 0, 64, 64)); man = man.crop(man.getbbox())
m = np.array(man).astype(float); m[..., :3] = np.minimum(255, m[..., :3] * 1.7 + 14 * (m[..., 3:] > 0)); man = Image.fromarray(m.astype('uint8'))      # (lighter than the dark behind him)
shut = cage.copy()
LEFT, RIGHT, TOP, FLOOR = 14, 82, 20, 84          # the opening of the front, and where he stands in it
shut.alpha_composite(man, (48 - man.width // 2, FLOOR - 2 - man.height))
px = shut.load()
DARK, MID, LIGHT = (24, 24, 30, 255), (70, 72, 82, 255), (122, 126, 138, 255)
for x in range(17, RIGHT, 12):
    for y in range(TOP, FLOOR + 1):
        for d, c in ((0, DARK), (1, LIGHT), (2, MID), (3, DARK)): px[x + d, y] = c
for y0 in (62,):                                    # one band across, riveted to every bar
    for x in range(LEFT, RIGHT + 1):
        for d, c in ((0, DARK), (1, LIGHT), (2, MID), (3, MID), (4, DARK)): px[x, y0 + d] = c
shut.save(f'{OUT}objHallsCageNikolai.png', optimize=True)
print('man', man.size, 'cage', p.size)
