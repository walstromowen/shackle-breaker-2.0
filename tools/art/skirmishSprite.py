# tools/art/skirmishSprite.py: python3 tools/art/skirmishSprite.py   (from the repository root)
# The Skirmish before a Panzerian outpost's gate on the map (map object SKIRMISH, story/encounters/skirmish.js): two legionaries of the assaulting
# Alterian legion facing right against a horned frozen warrior and a frozen trapper of the outpost's garrison facing left, at close quarters,
# shuffling as they fight. Made from the game's own walking sheets (64 px frames, rows 0-3 standing facing down / right / up / left, rows 4-7
# walking the same way), so they are the people met elsewhere on the map: the legionary on patrol, the outposts' frozen warrior and the trapper.
#   objSkirmish.png   8 frames of 160 x 64 (5 x 2 tiles) side by side, the figures walking in place
#   (and the encounter's pictures, at the end)
import numpy as np
from PIL import Image

S = 'frontend/src/assets/sprites/'
OUT = 'frontend/src/assets/mapObjects/objSkirmish.png'
F = 64
sheet = lambda p: Image.open(S + p).convert('RGBA')
legion = sheet('legionary/legionary_patrol_sprite.png')
trapper = sheet('frozen_trapper/frozen_trapper_sprite.png')
warrior = sheet('frostbitten_warrior/frostbitten_warrior_sprite.png')
RIGHT, LEFT = 4 + 1, 4 + 3                  # the walking rows, facing right and facing left
# (who, row, x of the frame's left edge, y, frame offset so they do not step in time)
FIGHTERS = [(legion, RIGHT, -2, 0, 0), (legion, RIGHT, 26, -4, 3), (warrior, LEFT, 64, -4, 5), (trapper, LEFT, 94, 0, 2)]
W, H, N = 160, 64, 8
out = Image.new('RGBA', (W * N, H), (0, 0, 0, 0))
for f in range(N):
    frame = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for who, row, x, y, off in sorted(FIGHTERS, key=lambda t: t[3]):   # (the one further back first)
        k = (f + off) % 8
        frame.alpha_composite(who.crop((k * F, row * F, (k + 1) * F, (row + 1) * F)), (max(0, x), y if y >= 0 else 0) if x >= 0 else (0, 0),
                              (max(0, -x), max(0, -y), F, F))
    out.alpha_composite(frame, (f * W, 0))
a = np.array(out)
a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
Image.fromarray(a).save(OUT, optimize=True)
print('ok')

# The encounter's pictures (icons/encounters/skirmish.png, `encounter_skirmish`): 4 cells of 128 in a row, from PixelLab pictures in tools/art/sources:
# the clash, the Alterians' victory, the Panzerians' victory, the fallen
ENC = 'frontend/src/assets/icons/encounters/skirmish.png'
enc = Image.new('RGBA', (512, 128), (0, 0, 0, 0))
for i, n in enumerate(('clash', 'alterians', 'panzerians', 'fallen')):
    enc.alpha_composite(Image.open(f'tools/art/sources/skirmish_{n}.png').convert('RGBA').resize((128, 128), Image.NEAREST), (i * 128, 0))
enc.save(ENC, optimize=True)
print('ok')
