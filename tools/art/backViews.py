# tools/art/backViews.py: python3 tools/art/backViews.py [who ...]   (from the repository root; no names: all of them)
# Back views for enemies that can fight on the party's side (the Skirmish's squads, story/encounters/skirmish.js): rows 4-5 of their battle sheets,
# the 32-frame loop seen on the party's side as every hero's, so they are seen from behind as the party is, not from the front.
# The frames are PixelLab's (tools/art/sources/<who>_back/00..31.png, 128 x 128): the fighter's first front frame turned to the north-east
# (generate-8-rotations-v3), then animated as a seamless idle (animate-with-text-v3: 16 frames out, 16 guided back to the first), breathing,
# the weapon shifting in the hand. Each loop is set on the sheet with its feet on the same row as the front loop's.
import sys
import numpy as np
from PIL import Image

WHO = ['frostbitten_warrior', 'legionary', 'watchman', 'frozen_trapper']
F = 128
for who in sys.argv[1:] or WHO:
    path = f'frontend/src/assets/sprites/{who}/{who}_portrait.png'
    src = f'tools/art/sources/{who}_back/'
    sheet = Image.open(path).convert('RGBA')
    front = np.array(sheet.crop((0, 0, F, F)))[..., 3]
    foot = int(np.nonzero(front.any(1))[0].max())          # the front loop's feet, the row they stand on
    frames = [Image.open(f'{src}{i:02d}.png').convert('RGBA') for i in range(32)]
    a0 = np.array(frames[0])[..., 3]
    dy = foot - int(np.nonzero(a0.any(1))[0].max())         # one shift for the whole loop (from its first frame), so it does not jump
    sheet.paste((0, 0, 0, 0), (0, 4 * F, 16 * F, 6 * F))
    for i, im in enumerate(frames):
        a = np.array(im); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
        sheet.alpha_composite(Image.fromarray(a), ((i % 16) * F, (4 + i // 16) * F + dy))
    sheet.save(path, optimize=True)
    print(who, 'ok', dy)
