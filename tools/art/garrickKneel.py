# tools/art/garrickKneel.py: python3 tools/art/garrickKneel.py   (from the repository root)
# Surgeon Garrick on his knees, sawing (garrickKneelSprite): how he is on the map until he gets up and comes over (story/encounters/story/amputators.js). A character's sheet
# (512 x 768: 8 columns x 12 rows of 64 px; idle, walk, run, each DOWN RIGHT UP LEFT), every set the same: he goes nowhere on his knees.
# The three facings are PixelLab edits of his own standing frames (tools/art/sources/garrick_kneel.png: DOWN, RIGHT, UP; LEFT is RIGHT mirrored); his arms and head rock with the saw.
import numpy as np
from PIL import Image

C = 64
R = 'frontend/src/assets/sprites/amputator_garrick/'
src = np.asarray(Image.open('tools/art/sources/garrick_kneel.png').convert('RGBA')).copy()
src[..., 3] = np.where(src[..., 3] >= 128, 255, 0)
stand = np.asarray(Image.open(R + 'garrick_sprite.png').convert('RGBA'))
poses = [src[:, :C], src[:, C:2 * C], src[:, 2 * C:3 * C], src[:, C:2 * C][:, ::-1]]
ROCK = [0, 0, 1, 1, 0, 0, 1, 1]   # (the upper body a pixel down, twice in a round: the strokes of the saw)

sheet = np.zeros((C * 12, C * 8, 4), np.uint8)
for d, pose in enumerate(poses):
    ref = stand[d * C:(d + 1) * C, :C]
    feet = np.where((ref[..., 3] == 255).any(axis=1))[0].max()
    shade = np.zeros_like(ref); soft = (ref[..., 3] > 0) & (ref[..., 3] < 255)
    for y in np.where(soft.any(axis=1))[0]:                       # his own shadow, filled in under where he stood
        xs = np.where(soft[y])[0]; shade[y, xs.min():xs.max() + 1] = ref[y, xs[ref[y, xs, 3].argmax()]]
    ys, xs = np.where(pose[..., 3] > 0)
    dy, dx = feet - ys.max(), C // 2 - round((xs.min() + xs.max()) / 2)
    pose = np.roll(pose, (dy, dx), (0, 1)); top = ys.min() + dy; waist = top + int((feet - top) * 0.62)
    for f, k in enumerate(ROCK):
        out = shade.copy(); body = np.zeros_like(pose); body[waist:] = pose[waist:]
        upper = np.zeros_like(pose); upper[k:waist + k] = pose[:waist]
        for part in (body, upper): m = part[..., 3] > 0; out[m] = part[m]
        for s in range(3): sheet[(s * 4 + d) * C:(s * 4 + d + 1) * C, f * C:(f + 1) * C] = out
Image.fromarray(sheet).save(R + 'garrick_kneel.png', optimize=True)
