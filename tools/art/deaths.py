# Everyone met on the map, and everyone a scene there shows lying, kneeling or getting up, dropping dead: <their folder>/<name>_death.png, 9 frames a row, one row for each way they can face, in the order of every map sheet
# (down, right, up, left). Frame 0 is the standing pose; from frame 6 on they are on the ground, and frame 8 is how they lie (shared/story/staging/staging.js DEATH).
# sources/deaths/<name>.png: the takes used, facing south, east and north (one row where the sheet has only one), by PixelLab /animate-with-text-v3 from their own sprite;
# west is east mirrored. Under each frame the soft shadow the map sprites carry, as wide as they are where they touch the ground.
# Run: python3 tools/art/deaths.py            (main.js loads each under the key of its map sheet + "Death")
import os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); SRC = os.path.join(R, 'tools/art/sources/deaths')
FOLDER = {'osric': 'amputator_osric', 'garrick': 'amputator_garrick', 'legionary_hero_female': 'legionary_hero', 'warlord_hero_female': 'warlord_hero', 'nightblade_hero_female': 'nightblade_hero',
          'legionary_patrol': 'legionary', 'german_sheepherd': 'dogs'}


def specks(im, least=14):
    """takes away the loose crumbs a take leaves about the body, and any painted shadow (see-through pixels)"""
    px, (w, h) = im.load(), im.size; seen = set(); parts = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] < 200: px[x, y] = (0, 0, 0, 0)
    for y in range(h):
        for x in range(w):
            if (x, y) in seen or not px[x, y][3]: continue
            part, todo = [], [(x, y)]; seen.add((x, y))
            while todo:
                a, b = todo.pop(); part.append((a, b))
                for c in range(a - 1, a + 2):
                    for d in range(b - 1, b + 2):
                        if 0 <= c < w and 0 <= d < h and (c, d) not in seen and px[c, d][3]: seen.add((c, d)); todo.append((c, d))
            parts.append(part)
    for part in parts:
        if len(part) < least and len(part) < max(map(len, parts)):
            for p in part: px[p] = (0, 0, 0, 0)
    return im


def cell(im, n):
    im = specks(im); px, k = im.load(), n / 64
    box = im.getbbox()
    if not box: return im
    low = box[3]; foot = [x for x in range(n) for y in range(max(0, low - round(9 * k)), low) if px[x, y][3]]
    cx, rx, cy, ry = (min(foot) + max(foot)) / 2, max(10.5 * k, (max(foot) - min(foot)) / 2 + 2), max(51.5 * k, low - 1.5), 3 * k
    out = Image.new('RGBA', (n, n)); sh = out.load()
    for y in range(n):
        for x in range(n):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if d <= 1.0: sh[x, y] = (8, 6, 10, 92 if d < 0.72 else 46)
    out.alpha_composite(im)
    return out


if __name__ == '__main__':
    for f in sorted(os.listdir(SRC)):
        name = f[:-4]; src = Image.open(os.path.join(SRC, f)).convert('RGBA'); n = src.width // 9; takes = src.height // n
        out = Image.new('RGBA', (9 * n, 4 * n))
        for row, (take, mirror) in enumerate(((0, False), (1, False), (2, False), (1, True)) if takes == 3 else ((0, False),) * 4):
            for c in range(9):
                im = cell(src.crop((c * n, take * n, c * n + n, take * n + n)), n)
                out.paste(im.transpose(Image.FLIP_LEFT_RIGHT) if mirror else im, (c * n, row * n))
        out.save(os.path.join(R, 'frontend/src/assets/sprites', FOLDER.get(name, name), f'{name}_death.png'), optimize=True)
