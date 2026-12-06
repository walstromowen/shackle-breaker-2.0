"""The desert's own dirt: sun-baked clay split by a net of cracks, in place of the plains' orange earth the desert's dirt sheets were copied from
(the snowy mountains have their frozen grey earth the same way). The sand rims of the sheets stay as they are.

    python3 tools/art/desertDirt.py [option] [--preview out.png]

Rewrites frontend/src/assets/tilesets/desert/secondary_floor_blob47.png and secondary_floor_on_level.png from the plains' sheets' dirt
(the orange earth is read from tools/art/sources/desert_dirt/, the original desert sheets, so it can be run again). option: 1 pale clay (default),
2 red rock, 3 dark baked mud with salt. The cracks repeat every 32 pixels (one tile), so neighbouring tiles meet seamlessly."""
import sys, os, math, random
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'tools', 'art', 'sources', 'desert_dirt')
DST = os.path.join(ROOT, 'frontend', 'src', 'assets', 'tilesets', 'desert')
SHEETS = ['secondary_floor_blob47.png', 'secondary_floor_on_level.png']

# the orange earth of the copied sheets, lightest first (the shades its edges and the on-level sheet's walls use too)
ORANGE = [(198, 114, 61), (174, 100, 53), (173, 101, 53), (152, 88, 46), (142, 82, 43), (124, 72, 38), (99, 57, 30), (86, 50, 26),
          (79, 45, 24), (69, 39, 21), (56, 32, 17), (39, 22, 12)]
BASE = (198, 114, 61)
OPTIONS = {
    1: {'base': (196, 160, 122), 'crack': (120, 88, 66), 'lip': (222, 192, 154), 'speck': None},
    2: {'base': (178, 98, 70), 'crack': (104, 52, 40), 'lip': (204, 130, 96), 'speck': None},
    3: {'base': (132, 104, 82), 'crack': (78, 58, 46), 'lip': (156, 128, 104), 'speck': (226, 220, 206)},
}

def lum(c): return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]

def crack_mask(seed=7, P=32, n=5):
    """1 on a crack, 2 on the lit lip beside it, 0 elsewhere: the edges of a periodic Voronoi net (n cells per 32 x 32 tile)"""
    rnd = random.Random(seed)
    pts = [(rnd.random() * P, rnd.random() * P) for _ in range(n)]
    allp = [(x + dx * P, y + dy * P) for x, y in pts for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
    m = [[0] * P for _ in range(P)]
    for y in range(P):
        for x in range(P):
            d = sorted(math.hypot(x + 0.5 - px, y + 0.5 - py) for px, py in allp)
            g = d[1] - d[0]
            if g < 0.9: m[y][x] = 1
    for y in range(P):
        for x in range(P):
            if m[y][x] == 0 and m[(y - 1) % P][x] == 1: m[y][x] = 2
    return m

def build(opt, sheets_in):
    o = OPTIONS[opt]
    mask = crack_mask()
    k = lum(o['base']) / lum(BASE)
    rnd = random.Random(11)
    out = []
    for im in sheets_in:
        im = im.convert('RGBA')
        px = im.load()
        W, H = im.size
        for y in range(H):
            for x in range(W):
                r, g, b, a = px[x, y]
                if a == 0 or (r, g, b) not in ORANGE: continue
                f = lum((r, g, b)) / lum(BASE)
                c = tuple(max(0, min(255, round(v * f))) for v in o['base'])
                if (r, g, b) == BASE:
                    t = mask[y % 32][x % 32]
                    if t == 1: c = o['crack']
                    elif t == 2: c = o['lip']
                    elif o['speck'] and ((x * 7 + y * 13) % 29 == 0): c = o['speck']
                px[x, y] = c + (a,)
        out.append(im)
    return out

def main():
    args = sys.argv[1:]
    opt = int(args[0]) if args and args[0].isdigit() else 1
    srcs = [Image.open(os.path.join(SRC, s)) for s in SHEETS]
    if '--preview' in args:
        path = args[args.index('--preview') + 1]
        tiles = []
        for o in OPTIONS:
            sec = build(o, [srcs[0]])[0]
            tiles.append(sec)
        W = Image.new('RGBA', (len(tiles) * 266, 192), (255, 255, 255, 255))
        for i, t in enumerate(tiles): W.paste(t, (i * 266, 0), t)
        W = W.resize((W.width * 3, W.height * 3), Image.NEAREST)
        from PIL import ImageDraw
        d = ImageDraw.Draw(W)
        for i in range(len(tiles)): d.rectangle([i * 798 + 4, 4, i * 798 + 40, 40], fill=(0, 0, 0)); d.text((i * 798 + 16, 14), str(i + 1), fill=(255, 255, 255))
        W.save(path)
        return
    for s, im in zip(SHEETS, build(opt, srcs)):
        im.save(os.path.join(DST, s))
    print('desert dirt: option', opt)

if __name__ == '__main__':
    main()
