# The rotter on the map: python3 tools/art/rotter.py [stand]   (from the repository root). Drawn by PixelLab from the madman (sources/rotter/pixellab_prompts.py), on all fours as he is in
# battle; put together here. His death is made by deaths.py (sources/deaths/rotter.png).
#   sprites/rotter/rotter_sprite.png   rows 0-3 still (down, right, up, left), 4-7 and 8-11 crawling
# `stand`: takes the shadow PixelLab painted under him off the three poses first (raw_<n>.png -> stand_<n>.png), for the crawl and the fall to be made from.
import sys
from PIL import Image
SRC, OUT = 'tools/art/sources/rotter/', 'frontend/src/assets/sprites/'
load = lambda p: Image.open(p).convert('RGBA')
def hard(im):
    im.putalpha(im.getchannel('A').point(lambda a: 255 if a > 127 else 0)); return im
def bare(im, top=45):
    """the painted shadow: the dull dark brown low down that the outside reaches without crossing his outline"""
    px, n = im.load(), im.width; dull = lambda p: 15 < max(p[:3]) < 44 and max(p[:3]) - min(p[:3]) < 20
    todo = [(x, y) for y in range(top, n) for x in range(n) if not px[x, y][3]]; seen = set(todo)
    while todo:
        x, y = todo.pop(); px[x, y] = (0, 0, 0, 0)
        for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= a < n and top <= b < n and (a, b) not in seen and dull(px[a, b]): seen.add((a, b)); todo.append((a, b))
    return im
def edged(im, top=45):
    """his outline again, where it went with the shadow"""
    px, n = im.load(), im.width; lit = [(x, y) for y in range(top, n - 1) for x in range(1, n - 1) if px[x, y][3] and max(px[x, y][:3]) > 60]
    for x, y in lit:
        for a, b in ((x + 1, y), (x - 1, y), (x, y + 1)):
            if not px[a, b][3]: px[a, b] = (8, 7, 8, 255)
    return im
if sys.argv[1:] == ['stand']:   # (the takes were made from these as they are, without the outline)
    for i in range(3): bare(hard(load(f'{SRC}raw_{i}.png'))).save(f'{SRC}stand_{i}.png', optimize=True)
    sys.exit()

madman = load(OUT + 'madman/madman_sprite.png')
foot = lambda i: i.getchannel('A').point(lambda a: 255 if a > 200 else 0).getbbox()[3]
def cell(im, row, by, sink=0):
    """him over a soft shadow as wide as he is, his hands and knees where the madman's feet are"""
    low = foot(madman.crop((0, row * 64, 64, row * 64 + 64))); out = Image.new('RGBA', (64, 64)); sh = out.load(); b = im.getbbox(); cx, rx = (b[0] + b[2]) / 2, (b[2] - b[0]) / 2 - 1
    for y in range(64):
        for x in range(64):
            d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - low + 1.5) / 3.2) ** 2
            if d <= 1: sh[x, y] = (8, 6, 10, 92 if d < 0.72 else 46)
    him = Image.new('RGBA', (64, 64)); him.paste(im, (0, low - by)); cut = low - 14
    out.alpha_composite(him.crop((0, cut, 64, 64)), (0, cut)); out.alpha_composite(him.crop((0, 0, 64, cut)), (0, sink)); return out
stand = [edged(load(f'{SRC}stand_{r}.png')) for r in range(3)]; crawl = hard(load(SRC + 'crawl.png'))
sheet = Image.new('RGBA', (512, 768))
for row, (take, mirror) in enumerate(((0, False), (1, False), (2, False), (1, True))):
    turn = (lambda i: i.transpose(Image.FLIP_LEFT_RIGHT)) if mirror else (lambda i: i)
    for c, sink in enumerate((0, 0, 0, 1, 1, 1, 1, 0)): sheet.paste(cell(turn(stand[take]), row, foot(stand[take]), sink), (c * 64, row * 64))
    # (from behind the take gets up on his feet after five)
    frames = [bare(crawl.crop((f * 64, take * 64, f * 64 + 64, take * 64 + 64))) for f in ((1, 2, 3, 4, 5, 4, 3, 2) if take == 2 else range(1, 9))]; low = max(map(foot, frames))
    for c, im in enumerate(frames):
        for block in (4, 8): sheet.paste(cell(turn(im), row, low), (c * 64, (block + row) * 64))
sheet.save(OUT + 'rotter/rotter_sprite.png', optimize=True)
fall = load(SRC + 'fall.png')   # (his fall for deaths.py, from the same three poses)
for i, im in enumerate(stand): fall.paste(im, (0, i * 64))
fall.save('tools/art/sources/deaths/rotter.png', optimize=True); print('ok')
