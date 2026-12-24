"""The blight round the capital (biome CAPITAL_BLIGHT): the plains' tile set and grass tufts with their green withered.

    python3 tools/art/blightTileset.py [option] [--preview out.png]

Writes frontend/src/assets/tilesets/capital_blight/ (every sheet of the plains' set, green pixels recoloured, the rest as it is) and
frontend/src/assets/mapObjects/objBlightGrass{1,2,3}.png (the plains' grass tufts, withered the same way). The grass keeps the plains' texture (tools/art/grassTexture.py: run that first), withered; the dirt is half ashed.
option: 1 dark ashen olive (default), 2 withered straw, 3 sickly violet-grey. A pixel is grass when its green leads its red and blue; it keeps its
lightness, so the sheets' shading and edges carry over."""
import sys, os, shutil
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PLAINS = os.path.join(ROOT, 'frontend', 'src', 'assets', 'tilesets', 'plains')
OUT = os.path.join(ROOT, 'frontend', 'src', 'assets', 'tilesets', 'capital_blight')
OBJ = os.path.join(ROOT, 'frontend', 'src', 'assets', 'mapObjects')
# dark, middle, light: what a grass pixel's lightness (0..255) is mapped onto
OPTIONS = {
    1: [(40, 38, 31), (98, 92, 70), (152, 142, 106)],
    2: [(60, 48, 30), (140, 116, 70), (204, 180, 118)],
    3: [(46, 40, 50), (106, 96, 104), (164, 152, 150)],
}

def wither(px, opt, x=0, y=0):
    r, g, b, a = px
    if a == 0: return px
    if r > g + 30 and r > b + 30:   # the dirt: half ashed (greyed at its own lightness)
        L = 0.299 * r + 0.587 * g + 0.114 * b
        return (round(r * 0.55 + L * 0.45), round(g * 0.55 + L * 0.45), round(b * 0.55 + L * 0.45), a)
    if not (g > r + 6 and g > b + 6): return px
    L = 0.299 * r + 0.587 * g + 0.114 * b
    lo, mid, hi = OPTIONS[opt]
    t = min(1.0, max(0.0, (L - 40) / 150))
    if t < 0.5: u = t / 0.5; c = [lo[i] + (mid[i] - lo[i]) * u for i in range(3)]
    else: u = (t - 0.5) / 0.5; c = [mid[i] + (hi[i] - mid[i]) * u for i in range(3)]
    return (round(c[0]), round(c[1]), round(c[2]), a)

def convert(im, opt):
    im = im.convert('RGBA')
    p = im.load()
    for y in range(im.height):
        for x in range(im.width):
            p[x, y] = wither(p[x, y], opt, x, y)
    return im

def litter(im):
    """what lies about: the plains' blades, twigs and petals gone grey; its pale clumps of clover dropped, its bare patches thin stains of black earth"""
    im = im.convert('RGBA')
    for cell in (14, 15): im.paste(im.crop(((cell - 14) * 32, 0, (cell - 13) * 32, 32)), (cell * 32, 0))
    p = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = p[x, y]
            if not a: continue
            if y >= 64: p[x, y] = (44, 38, 35, a * 2 // 5); continue
            L = 0.299 * r + 0.587 * g + 0.114 * b
            u = min(1.0, max(0.0, (L - 40) / 190))
            p[x, y] = tuple(round(lo + (hi - lo) * u) for lo, hi in zip((38, 34, 30), (142, 132, 108))) + (a,)
    return im

def main():
    args = sys.argv[1:]
    opt = int(args[0]) if args and args[0].isdigit() else 1
    if '--preview' in args:
        path = args[args.index('--preview') + 1]
        src = [Image.open(os.path.join(PLAINS, f)) for f in ['primary_floor_blob47.png', 'secondary_floor_blob47.png', 'cliff_blob47_floor.png']]
        from PIL import ImageDraw
        rows = []
        for o in [0] + list(OPTIONS):
            ims = [s.convert('RGBA') if o == 0 else convert(s, o) for s in src]
            row = Image.new('RGBA', (sum(i.width for i in ims) + 20, max(i.height for i in ims)), (255, 255, 255, 255))
            x = 0
            for i in ims: row.paste(i, (x, 0), i); x += i.width + 10
            rows.append(row)
        W = Image.new('RGBA', (rows[0].width, sum(r.height + 10 for r in rows)), (255, 255, 255, 255))
        y = 0
        for r in rows: W.paste(r, (0, y)); y += r.height + 10
        W = W.resize((W.width * 2, W.height * 2), Image.NEAREST)
        d = ImageDraw.Draw(W)
        y = 0
        for i, r in enumerate(rows):
            d.rectangle([4, y + 4, 60, y + 30], fill=(0, 0, 0)); d.text((10, y + 10), 'plains' if i == 0 else str(i), fill=(255, 255, 255)); y += (r.height + 10) * 2
        W.save(path)
        return
    os.makedirs(OUT, exist_ok=True)
    for f in sorted(os.listdir(PLAINS)):
        if not f.endswith('.png'): continue
        if f.startswith('water'):   # (the water is the plains' own)
            shutil.copyfile(os.path.join(PLAINS, f), os.path.join(OUT, f)); continue
        im = Image.open(os.path.join(PLAINS, f))
        (litter(im) if f == 'litter.png' else convert(im, opt)).save(os.path.join(OUT, f))
    for n in (1, 2, 3):
        convert(Image.open(os.path.join(OBJ, f'objGrassCoverage{n}.png')), opt).save(os.path.join(OBJ, f'objBlightGrass{n}.png'))
    print('blight tile set: option', opt)

if __name__ == '__main__':
    main()
