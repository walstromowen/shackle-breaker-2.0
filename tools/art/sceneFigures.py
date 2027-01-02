# The creatures and people who are only on the map while an encounter is acted out there (shared/story/staging/staging.js `cast`): the wolf, the skeleton, the shackled spirit,
# the hollow harvester, Darius, the shackled steed, the grim stag, the Poacher's Nightmare; in the altar's vision the king and Darius as he was; and the carriage's dead merchant.
# Each has a map sheet laid out as every character's is (8 frames across; rows idle, walk, run, each facing down, right, up, left) and a death (tools/art/deaths.py).
# Darius is never off his knees: his standing pose kneels, and he crawls.
# Drawn by PixelLab from a figure of the map that was there already (edit-images-v2: the madman, the dog, the deer, the bear), then set walking (animate-with-text-v3).
# sources/scene_figures/<name>.png: 9 frames a row, south, east, north; frame 0 the standing pose (one with no walk of its own has only that frame). West is east mirrored.
# Run: python3 tools/art/sceneFigures.py && python3 tools/art/deaths.py
import os
from PIL import Image
from deaths import specks
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); SRC = os.path.join(R, 'tools/art/sources/scene_figures')
LOW = {'shackled_steed': 60, 'grim_stag': 60, 'poachers_nightmare': 112, 'darius': 81}      # the row they stand on; the others' is 52


def shaded(im, n, foot, wide):
    out = Image.new('RGBA', (n, n)); px = out.load(); ry = 3 * n / 64
    for y in range(n):
        for x in range(n):
            d = ((x + 0.5 - n / 2) / wide) ** 2 + ((y + 0.5 - foot) / ry) ** 2
            if d <= 1: px[x, y] = (8, 6, 10, 92 if d < 0.72 else 46)
    out.alpha_composite(im)
    return out


def breath(im, k):
    """the standing pose, breathing: for half the time what is above the belt stands a pixel lower"""
    if k < 4: return im
    b = im.getbbox(); mid = (b[1] + b[3]) // 2; out = im.copy(); w = im.width
    out.paste((0, 0, 0, 0), (0, 0, w, mid)); out.paste(im.crop((0, 0, w, mid - 1)), (0, 1))
    return out


if __name__ == '__main__':
    for f in sorted(os.listdir(SRC)):
        name = f[:-4]; src = Image.open(os.path.join(SRC, f)).convert('RGBA'); n = src.height // 3; frames = src.width // n
        out = Image.new('RGBA', (8 * n, 12 * n)); foot = LOW.get(name, 52)
        for d, (take, flip) in enumerate(((0, False), (1, False), (2, False), (1, True))):
            cells = [specks(src.crop((i * n, take * n, i * n + n, take * n + n))) for i in range(frames)]
            if flip: cells = [c.transpose(Image.FLIP_LEFT_RIGHT) for c in cells]
            wide = (17 if name in ('shackled_steed', 'grim_stag') and take == 1 else (33 if take != 1 else 44) if name == 'poachers_nightmare' else 13 if name == 'wolf' and take == 1 else 22 if name == 'darius' else 10)
            for i in range(8):
                step = cells[i + 1] if frames > 1 else cells[0]
                for row, im in ((d, breath(cells[0], i)), (d + 4, step), (d + 8, step)): out.paste(shaded(im, n, foot, wide), (i * n, row * n))
        os.makedirs(os.path.join(R, 'frontend/src/assets/sprites', name), exist_ok=True)
        out.save(os.path.join(R, 'frontend/src/assets/sprites', name, f'{name}_sprite.png'), optimize=True)
