"""Plains rollout: the plains' map objects redrawn in look 17 at the scale chart (scale.py).

Each object is made the way the style pilot made its assets (../style_pilot/assets.py), so they are one style:
  - style_image: a 128 px crop of concept 17 at 1:1; the words for the look (LOOK) and the view (face-on);
  - target_palette: concept 17's colours, plus a few muted accents an object needs (a berry, a flower, copper) - ACCENT;
  - generated at about its drawn size (a 16 px canvas gives a ~12 px plant, 32 px a ~24 px rock), so its pixels are the game's pixels;
  - reference_images: the game's current art, for its subject and footprint only.
Then: the ground and any painted shadow taken off (objfx), lifted like the terrain (x 1.3 + 8, materialTerrain.js LIGHTEN), cropped, sized to
the chart when it is more than 12% off, and placed in its frame: a standing thing with its foot 3 px above the frame's bottom, centred on its
hitbox; a ground thing centred in its cell. (The shadow is the renderer's, one for every object.)

  python3 rollout.py gen [OID ...]     generate options      -> out/<OID>/<n>.png (raw)
  python3 rollout.py sheet [OID ...]   numbered option sheets -> out/sheet_<group>.png (each option placed, on the plains grass, beside the player)
  python3 rollout.py install           installs PICKS        -> frontend/src/assets/mapObjects/plains17/, main.js keys, shared/world/biomeArt.js
"""
import os, sys, re, json
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
SP = f'{D}/../style_pilot'
sys.path.insert(0, SP); sys.path.insert(0, D)
from pl import api, wait, images_of, b64
from objfx import strip_ground, strip_painted_shadow
from scale import target_px, FLAT
ROOT = os.path.abspath(f'{D}/../../../..')
OBJ = f'{ROOT}/frontend/src/assets/mapObjects'
OUT = f'{D}/out'
C17 = Image.open(f'{SP}/concepts/r3b_17.png').convert('RGB')
PAL = json.load(open(f'{SP}/palette17.json'))
WILD, TOWN = C17.crop((64, 0, 192, 128)), C17.crop((192, 0, 320, 128))
img = lambda im: {'type': 'base64', 'base64': b64(im)['base64']}

LOOK = ("Dystopian dark fantasy: worn, weathered and gloomy; desaturated olive and rust browns with cold soot-dark shadows. Crisp clean pixel art, "
        "hard pixels, no anti-aliasing, one pixel size, a dark outline. Straight-on top-down RPG map view: the object faces the camera, "
        "no diagonal or isometric angle. Light from the top-left. Transparent background, the object only, no ground and no shadow under it.")
ACCENT = {   # muted, so they sit in the look; only the ones an object names are added to its palette
    'blood': ['#7a2622', '#9a3a2c', '#5a1e1e'], 'rust': ['#96522a', '#b06c34', '#6e3c22'], 'bone': ['#c4bea8', '#dcd6c2', '#a8a28c'],
    'sick': ['#6a7434', '#8a9048', '#4e5628'], 'glow': ['#d6c878', '#b8a85a', '#eee4a8'], 'ghost': ['#7896a0', '#a4bcc0', '#566e78'],
    'copper': ['#96603c', '#587868', '#7c9c88'], 'tin': ['#82868a', '#a6aaae', '#5c6064'], 'coal': ['#1a1a1c', '#2c2c30', '#3e3e44'],
    'cotton': ['#d2ccb8', '#e6e0cc', '#b4ae98'], 'flint': ['#4c5058', '#6c727c', '#8a909a'], 'fur': ['#7a5438', '#9a6e48', '#c4a888'],
    'moss': ['#5c6a38', '#76844a'], 'leaf': ['#4a5a2e', '#5e6e38', '#3a4626', '#72804a'], 'pine': ['#2e3e30', '#3e5040', '#50644e', '#24302a'],
    'canvas': ['#b0a688', '#8e8670', '#cec4a4'],
}
# OID: file (current art, also the reference), gen canvas (w, h), frame cells (w, h), hitbox centre (cells from the object's left), ground?, accents,
# style, text, seeds, dw (the definition's width in cells, when the frame is wider)
S = lambda file, gen, frame=(1, 1), hx=0.5, ground=False, acc=(), style=WILD, text='', seeds=(17,), dw=None, outline=True: dict(
    file=file, gen=gen, frame=frame, hx=hx, dw=dw or frame[0], outline=outline, ground=ground, acc=acc, style=style, text=text, seeds=seeds)
SPECS = {
    # trees and big things (frames may be taller than the definition: the renderer draws the whole image, rising above its cells)
    'OAK_TREE_1': S('objOakTree1', (112, 136), (4, 5), 1.5, acc=('leaf',), seeds=(21, 22, 23), dw=3,
                    text="a large old oak tree: a thick gnarled trunk with roots, a broad rounded crown of dark dull olive leaves, a few bare dead branches"),
    'PINE_TREE': S('objPineTree', (64, 144), (2, 5), 1.0, acc=('pine',), seeds=(17, 18, 19),
                   text="a tall dark pine tree: a narrow conical crown of drooping dark blue-green needle layers, a short brown trunk at the bottom"),
    'DEAD_TREE': S('objDeadTree', (96, 112), (3, 4), 1.5, seeds=(17, 18, 19),
                   text="a gnarled dead leafless tree: a thick twisted trunk with exposed roots and dark bare branches reaching out"),
    'STRANGE_OBELISK': S('objStrangeObelisk', (64, 96), (2, 3), 1.0, acc=('moss', 'ghost'), seeds=(17, 18),
                         text="a strange ancient stone obelisk: a tall rough grey standing stone on a stepped plinth, faint carved runes glowing pale blue-grey, cracks and moss"),
    'CAVE_ENTRANCE': S('objCaveEntrance', (96, 96), (3, 3), 1.5, acc=('moss',), seeds=(17, 18),
                       text="a cave entrance: a low mound of dark grey rock with a big black cave mouth in its front, facing the viewer, a few rocks and dry grass on top"),
    'RUINED_CARRIAGE': S('objRuinedCarriage', (64, 96), (2, 3), 1.0, acc=('canvas',), seeds=(17, 18),
                         text="a ruined abandoned covered wagon seen from the front: a torn grey canvas hood on bent hoops, broken wooden wheels at both sides, splintered shafts"),
    'DEER': S('objDeer', (48, 48), (2, 2), 1.0, acc=('fur',), seeds=(17, 18),
              text="a lean wild deer standing, seen from the side facing right, slender legs, brown coat with a pale belly, small antlers"),
    # rocks and deposits (32 px canvas, ~22 px)
    'BOULDER_1': S('objBoulder1', (24, 24), text="a weathered grey boulder with dark cracks and a little dry moss", acc=('moss',)),
    'BOULDER_2': S('objBoulder2', (24, 24), text="a rounded rust-brown weathered boulder, cracked, a little lichen", acc=('moss',)),
    'COAL_DEPOSIT': S('objCoalDeposit', (24, 24), acc=('coal',), text="a grey rock with black shiny lumps of coal in it"),
    'COPPER_ORE_DEPOSIT': S('objCopperOreDeposit', (24, 24), acc=('copper',), text="a grey rock with veins of copper ore: orange-brown metal flecks and green verdigris"),
    'TIN_ORE_DEPOSIT': S('objTinOreDeposit', (24, 24), acc=('tin',), text="a grey rock with veins of tin ore: pale silvery-grey metal flecks"),
    'TREE_STUMP': S('objTreeStump', (20, 20), text="a small old cut tree stump with roots, its pale cut top showing rings"),
    'COTTON_PLANT': S('objCottonPlant', (22, 22), acc=('cotton',), text="a small wild cotton plant: a bushy stem with dry leaves and fluffy off-white cotton bolls"),
    # small plants (16 px canvas, ~11 px)
    'HEALING_HERB': S('objHealingHerb', (18, 18), ground=True, acc=('blood', 'sick'), text="a small leafy herb bush with sage-green leaves and clusters of bright red berries"),
    'INVIGORATING_HERB': S('objInvigoratingHerb', (18, 18), ground=True, acc=('sick',), text="a small leafy herb with broad jagged bright sage-green leaves and pale veins"),
    'ILLUMINATING_HERB': S('objIlluminatingHerb', (18, 18), ground=True, acc=('glow', 'sick'), text="a small herb with pale glowing yellow bulb flowers on thin stems"),
    'TULIPS_RED': S('objTulipsRed', (16, 16), ground=True, acc=('blood', 'sick'), text="a small clump of three wilted dark red tulips with green leaves"),
    'TULIPS_WHITE': S('objTulipsWhite', (16, 16), ground=True, acc=('bone', 'sick'), text="a small clump of three wilted off-white tulips with green leaves"),
    'TULIPS_ORANGE': S('objTulipsOrange', (16, 16), ground=True, acc=('rust', 'sick'), text="a small clump of three wilted rust-orange tulips with green leaves"),
    # flat ground things (16 px canvas)
    'SMALL_ROCKS_1': S('objSmallRocks1', (16, 16), ground=True, text="three small grey pebbles lying on the ground"),
    'SMALL_ROCKS_2': S('objSmallRocks2', (16, 16), ground=True, text="a few small flat grey stones lying together"),
    'SMALL_ROCKS_3': S('objSmallRocks3', (16, 16), ground=True, text="a small pile of grey pebbles"),
    'FLINT_ROCK': S('objFlintRock', (16, 16), ground=True, acc=('flint',), text="a small dark blue-grey flint stone with a sharp chipped edge"),
    'STICK': S('objStick', (16, 16), ground=True, text="a single short dry brown stick lying on the ground"),
    # grass tufts sit on nearly every cell: no outline, in the grass's own light dry colours, so they texture the ground and do not speckle it
    'GRASS_COVERAGE_1': S('objGrassCoverage1', (16, 16), ground=True, outline=False, acc=('glow',), text="a small tuft of thin pale dry yellow-olive grass blades, light colours only"),
    'GRASS_COVERAGE_2': S('objGrassCoverage2', (16, 16), ground=True, outline=False, acc=('glow',), text="a small sparse tuft of thin pale straw-coloured dry grass, light colours only"),
    'GRASS_COVERAGE_3': S('objGrassCoverage3', (16, 16), ground=True, outline=False, acc=('glow',), text="two tiny pale dry grass sprigs, light olive and straw colours only"),
}
GROUPS = {'trees': ['OAK_TREE_1', 'PINE_TREE', 'DEAD_TREE'], 'big': ['STRANGE_OBELISK', 'CAVE_ENTRANCE', 'RUINED_CARRIAGE', 'DEER'],
          'rocks': ['BOULDER_1', 'BOULDER_2', 'COAL_DEPOSIT', 'COPPER_ORE_DEPOSIT', 'TIN_ORE_DEPOSIT', 'TREE_STUMP', 'COTTON_PLANT'],
          'plants': ['HEALING_HERB', 'INVIGORATING_HERB', 'ILLUMINATING_HERB', 'TULIPS_RED', 'TULIPS_WHITE', 'TULIPS_ORANGE'],
          'ground': ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3', 'FLINT_ROCK', 'STICK', 'GRASS_COVERAGE_1', 'GRASS_COVERAGE_2', 'GRASS_COVERAGE_3']}
# the chosen option of each object (out/<OID>/<n>.png); provisional until the user picks
PICKS = {'OAK_TREE_1': 3, 'PINE_TREE': 9, 'DEAD_TREE': 9, 'STRANGE_OBELISK': 6, 'CAVE_ENTRANCE': 7, 'RUINED_CARRIAGE': 2, 'DEER': 34,
         'BOULDER_1': 37, 'BOULDER_2': 27, 'COAL_DEPOSIT': 22, 'COPPER_ORE_DEPOSIT': 44, 'TIN_ORE_DEPOSIT': 36, 'TREE_STUMP': 14, 'COTTON_PLANT': 7,
         'HEALING_HERB': 14, 'INVIGORATING_HERB': 29, 'ILLUMINATING_HERB': 34, 'TULIPS_RED': 17, 'TULIPS_WHITE': 57, 'TULIPS_ORANGE': 43,
         'SMALL_ROCKS_1': 3, 'SMALL_ROCKS_2': 13, 'SMALL_ROCKS_3': 16, 'FLINT_ROCK': 9, 'STICK': 44,
         'GRASS_COVERAGE_1': 34, 'GRASS_COVERAGE_2': 23, 'GRASS_COVERAGE_3': 16}

def gen(oid):
    s = SPECS[oid]; os.makedirs(f'{OUT}/{oid}', exist_ok=True)
    pal = PAL + [c for a in s['acc'] for c in ACCENT[a]]
    ref = Image.open(f"{OBJ}/{s['file']}.png").convert('RGBA')
    n = len([f for f in os.listdir(f'{OUT}/{oid}') if f.endswith('.png')])
    for seed in s['seeds']:
        look = LOOK if s['outline'] else LOOK.replace(', a dark outline', ', no outline')
        body = {'description': f"{s['text']}. {look}", 'image_size': {'width': s['gen'][0], 'height': s['gen'][1]}, 'no_background': True, 'seed': seed,
                'style_image': {'image': img(s['style']), 'size': {'width': 128, 'height': 128}},
                'style_options': {'color_palette': False, 'outline': s['outline'], 'detail': True, 'shading': True},
                'target_palette': {'colors': pal, 'name': 'look17'},
                'reference_images': [{'image': img(ref), 'size': {'width': ref.width, 'height': ref.height},
                                      'usage_description': 'what the object is only; not its colours, size or drawing style'}]}
        r = api('POST', '/generate-image-v2', body)
        if 'background_job_id' not in r: return oid, n, r
        for im in images_of(wait(r['background_job_id'])):
            n += 1; im.save(f'{OUT}/{oid}/{n}.png')
    return oid, n, None

def lighten(im):
    a = np.asarray(im).astype(float).copy()
    a[..., :3] = np.minimum(255, a[..., :3] * 1.3 + 8)
    return Image.fromarray(a.astype(np.uint8))

def onto_grass(im):
    """a grass tuft's colours put onto the plains grass's own light tones (12th to 99.5th brightness percentiles), dark to light in the same order,
    so the tufts are the ground's grass standing up, not specks on it"""
    g = np.asarray(grass(512, 512).convert('RGB')).reshape(-1, 3).astype(float)
    lum = g @ [0.3, 0.59, 0.11]; o = np.argsort(lum)
    ramp = np.array([g[o[int(len(o) * q)]] for q in (0.12, 0.45, 0.85, 0.97, 0.995)])
    a = np.asarray(im).copy(); m = a[..., 3] > 0
    l = a[..., :3].astype(float) @ [0.3, 0.59, 0.11]
    r = np.argsort(np.argsort(l[m])) / max(1, m.sum() - 1)
    a[m, :3] = ramp[np.minimum(len(ramp) - 1, (r * len(ramp)).astype(int))].astype(np.uint8)
    return Image.fromarray(a)

def prep(oid, raw):
    """raw option -> (frame image, info): cleaned, lifted, sized and placed in the object's frame"""
    s = SPECS[oid]
    im = raw.convert('RGBA')
    a = np.asarray(im).copy(); a[a[..., 3] < 128, 3] = 0; a[a[..., 3] >= 128, 3] = 255; im = Image.fromarray(a)   # hard alpha
    if not s['ground']: im, _ = strip_ground(im)
    im, _ = strip_painted_shadow(im)
    bb = im.getbbox()
    if not bb: return None, {}
    im = lighten(im.crop(bb))
    if not s['outline']: im = onto_grass(im)
    tgt = target_px(oid) if oid not in ('RUINED_CARRIAGE', 'CAVE_ENTRANCE') else None
    fw, fh = s['frame'][0] * 32, s['frame'][1] * 32
    k = 1.0
    if tgt and oid not in FLAT and im.height / tgt > 1.12: k = tgt / im.height   # only ever made smaller: a fractional enlargement would
    # double some pixels (generate on a bigger canvas instead); flat things keep their 16 px canvas drawing
    k = min(k, fw / im.width, (fh - 3) / im.height)
    if k != 1.0: im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.NEAREST)
    out = Image.new('RGBA', (fw, fh))
    cx = s['hx'] * 32 + (fw - s['dw'] * 32) / 2     # the renderer centres a frame wider than the object's cells on them
    x = int(round(cx - im.width / 2)); x = max(0, min(fw - im.width, x))
    y = (fh - im.height) // 2 if s['ground'] else fh - 3 - im.height
    out.alpha_composite(im, (x, y))
    return out, {'h': im.height, 'k': round(k, 2), 'tgt': tgt}

def score(oid, raw):
    a = np.asarray(raw.convert('RGBA'))[..., 3] > 128
    if a.sum() < 6: return -9
    from scipy import ndimage
    lab, n = ndimage.label(a)
    sizes = np.bincount(lab.ravel())[1:]
    frag = 1 - sizes.max() / sizes.sum()                       # how much is in loose bits
    ys, xs = np.nonzero(a); h = ys.max() - ys.min() + 1; w = xs.max() - xs.min() + 1
    edge = (ys.min() == 0) + (xs.min() == 0) + (xs.max() == a.shape[1] - 1)   # cut off at the canvas edge
    fill = a.sum() / (h * w)
    return -frag * 3 - edge * 1.5 + min(fill, 0.7) + (h / a.shape[0]) * 0.5

GRASS = None
def grass(w, h):
    global GRASS
    if GRASS is None: GRASS = lighten(Image.open(f'{ROOT}/frontend/src/assets/tilesets/plains/material/grass.png').convert('RGBA'))
    out = Image.new('RGBA', (w, h))
    for x in range(0, w, GRASS.width):
        for y in range(0, h, GRASS.height): out.alpha_composite(GRASS, (x, y))
    return out
HERO = Image.open(f'{ROOT}/frontend/src/assets/sprites/hooded_stranger/hooded_stranger_sprite.png').convert('RGBA').crop((0, 0, 64, 64)).crop((16, 0, 48, 64))

def sheet(group, oids, per=16, z=2):
    from PIL import ImageFont
    rows = []
    for oid in oids:
        d = f'{OUT}/{oid}'
        if not os.path.isdir(d): continue
        opts = sorted((int(f[:-4]) for f in os.listdir(d) if f.endswith('.png')))
        raws = {n: Image.open(f'{d}/{n}.png') for n in opts}
        best = sorted(opts, key=lambda n: -score(oid, raws[n]))[:per]
        if oid in PICKS and PICKS[oid] not in best: best = [PICKS[oid]] + best[:-1]
        rows.append((oid, [(n, prep(oid, raws[n])[0]) for n in best]))
    if not rows: return
    cw = max(max(im.width for _, im in r) for _, r in rows) + 8
    W = 40 + per * cw
    hs = [max(im.height for _, im in r) + 22 for _, r in rows]
    out = Image.new('RGBA', (W, sum(hs) + 4), (24, 24, 26, 255)); dr = ImageDraw.Draw(out)
    y = 4
    for (oid, r), h in zip(rows, hs):
        dr.text((4, y), f'{oid}  (chart {target_px(oid)} px)' + ('  pick %d' % PICKS[oid] if oid in PICKS else ''), fill=(230, 220, 190))
        bh = h - 14
        bg = grass(W, bh); out.alpha_composite(bg, (0, y + 12))
        out.alpha_composite(HERO, (4, y + 12 + bh - 4 - 64 + 8))
        for i, (n, im) in enumerate(r):
            if im is None: continue
            x = 40 + i * cw
            out.alpha_composite(im, (x, y + 12 + bh - im.height))
            dr.text((x + 1, y + 13), str(n), fill=(255, 255, 255) if PICKS.get(oid) != n else (255, 220, 90))
        y += h
    out = out.resize((out.width * z, out.height * z), Image.NEAREST)
    out.save(f'{OUT}/sheet_{group}.png'); print('sheet', group, out.size)

def key_of(file): return 'p17' + file[3:]
def install():
    dst = f'{OBJ}/plains17'; os.makedirs(dst, exist_ok=True)
    main = open(f'{ROOT}/frontend/src/main.js').read()
    art = {}
    for oid, n in PICKS.items():
        s = SPECS[oid]
        im, info = prep(oid, Image.open(f'{OUT}/{oid}/{n}.png'))
        im.save(f"{dst}/{s['file']}.png")
        k = key_of(s['file']); art[s['file']] = k
        line = f"    {k}: './assets/mapObjects/plains17/{s['file']}.png',"
        if f'    {k}:' not in main:
            main = re.sub(rf"(\n\s*{s['file']}: [^\n]*\n)", lambda m: m.group(1) + line + '\n', main, count=1)
        print(oid, n, info)
    open(f'{ROOT}/frontend/src/main.js', 'w').write(main)
    body = ',\n'.join(f"        {f}: '{k}'" for f, k in sorted(art.items()))
    flat = ', '.join(f"'{key_of(SPECS[o]['file'])}'" for o in sorted(PICKS) if o in FLAT)
    open(f'{ROOT}/shared/world/biomeArt.js', 'w').write(
        "/* Art redrawn for one biome (tools/art/sources/plains_rollout/rollout.py): a map object's sheet key, as its definition resolves it,\n"
        "   swapped for the biome's own drawing. Everywhere else the object keeps its old sheet. */\n"
        "export const BIOME_ART = {\n    PLAINS: {\n" + body + "\n    }\n};\n"
        "/* the flat ones (grass, pebbles, a stick): they lie on the ground, so they throw no cast shadow */\n"
        "export const FLAT_ART = new Set([" + flat + "]);\n")

if __name__ == '__main__':
    cmd, ids = (sys.argv[1:2] or ['sheet'])[0], sys.argv[2:]
    if cmd == 'gen':
        with ThreadPoolExecutor(8) as ex:
            for r in ex.map(gen, ids or list(SPECS)): print(r)
    elif cmd == 'sheet':
        for g, o in GROUPS.items():
            if not ids or set(ids) & set(o) or g in ids: sheet(g, o)
    elif cmd == 'install': install()
