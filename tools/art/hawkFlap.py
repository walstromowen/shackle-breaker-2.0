"""The hawk's front battle view beats its wings, as its back view does.

sources/hawk_front_flap.png is one full beat, ten frames (PixelLab /animate-with-text-v3 from its old still pose, which it starts from and comes back to).
The front view's 32 frames (rows 0-1 of the portrait sheet) are three beats, the first two resting a frame longer with the wings high so that the last
frame leads into the first. Every colour goes to the nearest the sheet already has.
  python3 tools/art/hawkFlap.py"""
import os
import numpy as np
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P, C = R + '/frontend/src/assets/sprites/hawk/hawk_portrait.png', 128
BEAT = list(range(10)); FRAMES = [0] + BEAT + [0] + BEAT + BEAT
old = Image.open(P); sheet = np.array(old.convert('RGBA')); flap = np.array(Image.open(R + '/tools/art/sources/hawk_front_flap.png').convert('RGBA'))
back = sheet[4 * C:6 * C]; pal = np.unique(back[back[..., 3] == 255][:, :3], axis=0).astype(int)
flap[flap[..., 3] < 128] = 0; m = flap[..., 3] > 0; px = flap[m][:, :3].astype(int)
flap[m] = np.c_[pal[((px[:, None] - pal[None]) ** 2 * np.array([2, 4, 3])).sum(-1).argmin(1)], np.full(len(px), 255)]
assert len(FRAMES) == 32
for i, f in enumerate(FRAMES): sheet[i // 16 * C:(i // 16 + 1) * C, i % 16 * C:(i % 16 + 1) * C] = flap[:, f * C:(f + 1) * C]
im = Image.fromarray(sheet)
im.save(P, optimize=True); print(P, os.path.getsize(P))
