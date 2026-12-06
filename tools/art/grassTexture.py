"""The plains' grass: a texture of its own for the plains (and the ruined castles' grounds, which share it), and the plains' ground sheet in
VARIANTS copies so the same tile is never repeated on a grid.

    python3 tools/art/grassTexture.py [--preview out.png]

The sheets as they were drawn (one flat grass colour, BASE) are kept in tools/art/sources/plains_grass/. Every BASE pixel is given a texture:
fine shade noise and a few short blades of grass, light-tipped. A tile's texture depends only on its place in its own tile (x mod 32, y mod 32)
and on the variant, and the blades stay a pixel off the tile's edges, so any two tiles meet without a seam and no line of the grid shows. The
ground sheet (primary_floor_blob47.png) holds VARIANTS blob sets side by side, each with its own texture: the renderer gives each cell the one
its place picks (blobTerrainRenderer.js, floor variants). The plateau tops (cliff_blob47_floor.png, 8 variants already) get one texture each,
the dirt-on-level sheet the first one. Run tools/art/blightTileset.py after this: the blight round the capital is made from these sheets."""
import os, sys, random
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'tools', 'art', 'sources', 'plains_grass')
TILES = os.path.join(ROOT, 'frontend', 'src', 'assets', 'tilesets')
BASE = (156, 168, 122)
VARIANTS = 8
T = 32
SHADES = [(BASE, 0.62), ((150, 162, 117), 0.2), ((161, 173, 126), 0.14), ((143, 156, 111), 0.04)]
BLADE, BLADE_DARK, TIP = (128, 143, 97), (112, 127, 85), (176, 187, 136)

def texture(v):
    """32 x 32 colours for variant v"""
    rnd = random.Random(1000 + v)
    tex = [[None] * T for _ in range(T)]
    for y in range(T):
        for x in range(T):
            r, acc = rnd.random(), 0
            for col, w in SHADES:
                acc += w
                if r < acc: tex[y][x] = col; break
            else: tex[y][x] = BASE
    # blades: 2-5 px, some upright, some leaning over in a slant (a stroke of grass blown flat), darker at the root and light at the tip; never on
    # the tile's outer pixel ring
    for _ in range(rnd.randint(9, 13)):
        x, y = rnd.randint(2, T - 3), rnd.randint(5, T - 2)
        lean = rnd.choice([-1, 0, 1, 1])
        h = rnd.randint(2, 3) if lean == 0 else rnd.randint(3, 5)
        for k in range(h):
            xx, yy = x + (lean * k if lean else 0), y - k
            if 1 <= xx <= T - 2 and 1 <= yy <= T - 2:
                tex[yy][xx] = TIP if k == h - 1 else (BLADE_DARK if k == 0 else BLADE)
    return tex

TEX = [texture(v) for v in range(VARIANTS)]

def paint(im, variant_of):
    im = im.convert('RGBA'); p = im.load()
    for y in range(im.height):
        for x in range(im.width):
            c = p[x, y]
            if c[3] and c[:3] == BASE:
                t = TEX[variant_of(x, y)][y % T][x % T]
                p[x, y] = (*t, c[3])
    return im

def main():
    for pack, pre in [('plains', 'plains_'), ('castle_ruins_exterior', 'castle_')]:
        ground = Image.open(os.path.join(SRC, pre + 'primary_floor_blob47.png')).convert('RGBA')
        out = Image.new('RGBA', (ground.width * VARIANTS, ground.height))
        for v in range(VARIANTS): out.paste(paint(ground, lambda x, y, v=v: v), (v * ground.width, 0))
        out.save(os.path.join(TILES, pack, 'primary_floor_blob47.png'), optimize=True)
        cliff = Image.open(os.path.join(SRC, pre + 'cliff_blob47_floor.png'))
        block = 8 * T
        paint(cliff, lambda x, y: (x // block) % VARIANTS).save(os.path.join(TILES, pack, 'cliff_blob47_floor.png'), optimize=True)
        paint(Image.open(os.path.join(SRC, pre + 'secondary_floor_on_level.png')), lambda x, y: (x // T + 3 * (y // T)) % VARIANTS).save(
            os.path.join(TILES, pack, 'secondary_floor_on_level.png'), optimize=True)
        print(pack)
    if '--preview' in sys.argv:
        # a field of 24 x 14 tiles, each picking its variant by the renderer's hash
        g = Image.open(os.path.join(TILES, 'plains', 'primary_floor_blob47.png')).convert('RGBA')
        inner = (7 * T, 5 * T)   # (any tile that is all grass will do: found below)
        for ty in range(6):
            for tx in range(8):
                tile = g.crop((tx * T, ty * T, tx * T + T, ty * T + T))
                if tile.getchannel('A').getextrema() == (255, 255): inner = (tx * T, ty * T); break
            else: continue
            break
        W, H = 24, 14
        f = Image.new('RGBA', (W * T, H * T))
        for r in range(H):
            for c in range(W):
                v = (((c * 73856093) ^ (r * 19349663)) & 0xffffffff) % VARIANTS
                f.paste(g.crop((v * 8 * T + inner[0], inner[1], v * 8 * T + inner[0] + T, inner[1] + T)), (c * T, r * T))
        f.resize((f.width * 2, f.height * 2), Image.NEAREST).save(sys.argv[sys.argv.index('--preview') + 1])

if __name__ == '__main__':
    main()
