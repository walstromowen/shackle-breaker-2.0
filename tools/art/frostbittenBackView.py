# tools/art/frostbittenBackView.py: python3 tools/art/frostbittenBackView.py   (from the repository root)
# The Frostbitten Warrior's back view: rows 4-5 of his battle sheet (the 32-frame loop seen on the party's side, as every hero's), so a frozen
# warrior fighting beside the party (the Skirmish, story/encounters/skirmish.js) is seen from behind, as the party is, not from the front.
# The frames are PixelLab's (tools/art/sources/frostbitten_warrior_back/00..31.png, 128 x 128): his first front frame turned to the north-east
# (generate-8-rotations-v3), then animated as a seamless idle (animate-with-text-v3: 16 frames out, 16 guided back to the first), breathing heavy
# under the ice, the flail swaying on its chain. Each is set on the sheet with its feet on the same row as the front loop's.
import numpy as np
from PIL import Image

SHEET = 'frontend/src/assets/sprites/frostbitten_warrior/frostbitten_warrior_portrait.png'
SRC = 'tools/art/sources/frostbitten_warrior_back/'
F = 128
sheet = Image.open(SHEET).convert('RGBA')
front = np.array(sheet.crop((0, 0, F, F)))[..., 3]
foot = int(np.nonzero(front.any(1))[0].max())          # the front loop's feet, the row they stand on
frames = [Image.open(f'{SRC}{i:02d}.png').convert('RGBA') for i in range(32)]
# one shift for the whole loop (from its first frame), so the loop does not jump
a0 = np.array(frames[0])[..., 3]
dy = foot - int(np.nonzero(a0.any(1))[0].max())
sheet.paste((0, 0, 0, 0), (0, 4 * F, 16 * F, 6 * F))
for i, im in enumerate(frames):
    a = np.array(im); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
    sheet.alpha_composite(Image.fromarray(a), ((i % 16) * F, (4 + i // 16) * F + dy))
sheet.save(SHEET, optimize=True)
print('ok', dy)
