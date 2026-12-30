# The madman dropping dead on the map: frontend/src/assets/sprites/madman/madman_death.png, 9 frames of 64 px a row, one row for each way he can face, in the
# order of every map sprite's sheet (down, right, up, left). Frame 0 is his standing pose; he is on the ground from frame 6 on, and frame 8 is how he lies.
# sources/madman_death/frames.png: the takes used, facing south, east and north (PixelLab /animate-with-text-v3 from his own sprite); west is east mirrored.
# Under each frame the soft shadow the map sprites carry, as wide as he is where he touches the ground.  Run: python3 tools/art/madmanDeath.py
import os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); N = 64
src = Image.open(os.path.join(R, 'tools/art/sources/madman_death/frames.png')).convert('RGBA')
out = Image.new('RGBA', (9 * N, 4 * N))
for row, (take, mirror) in enumerate(((0, False), (1, False), (2, False), (1, True))):
    for c in range(9):
        man = src.crop((c * N, take * N, c * N + N, take * N + N)); px = man.load()
        foot = [x for x in range(N) for y in range(44, N) if px[x, y][3] > 128]
        cx, rx = (min(foot) + max(foot)) / 2, max(10.5, (max(foot) - min(foot)) / 2 + 2)
        cell = Image.new('RGBA', (N, N)); sh = cell.load()
        for y in range(N):
            for x in range(N):
                d = ((x - cx) / rx) ** 2 + ((y - 51.5) / 3) ** 2
                if d <= 1.0: sh[x, y] = (8, 6, 10, 92 if d < 0.72 else 46)
        cell.alpha_composite(man)
        out.paste(cell.transpose(Image.FLIP_LEFT_RIGHT) if mirror else cell, (c * N, row * N))
out.save(os.path.join(R, 'frontend/src/assets/sprites/madman/madman_death.png'), optimize=True)
