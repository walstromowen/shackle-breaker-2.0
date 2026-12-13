"""The small props redrawn by PixelLab in the plains boulders' style: their dark outline, flat crisp shading lit from the top left, their
muted palette and size per pixel. The two plains boulders are the style image; each prop is generated at the size it is drawn in the game
(a 32 px canvas), so its pixels are the game's pixels.

    python3 props.py gen [PROP ...]        options -> out/<PROP>/<n>.png (raw)            (needs PixelLab generations: GET /balance)
    python3 props.py sheet [PROP ...]      numbered option sheets, on the plains grass beside the boulder -> out/sheet_<PROP>.png
    python3 props.py pick PROP n [n ...]   the options to install, in order -> picks.json
    python3 props.py install               each picked drawing written over the prop's own files (as many picks as the prop has
                                           drawings), then crisp.apply(): outlined if it lacks one, seated on the ground line

The files keep their names and loader keys, so nothing else changes.
"""
import glob, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f'{D}/../style_pilot'); sys.path.insert(0, f'{D}/..')
from pl import api, wait, images_of, b64
OBJ = os.path.normpath(f'{D}/../../../../frontend/src/assets/mapObjects')
OUT = f'{D}/out'
LOOK = ("Pixel art, top-down three-quarter view, the same style as the boulders in the style image: a one-pixel dark outline, flat crisp "
        "shading in a few colours lit from the top left, muted colours. Lying on the ground, whole, nothing cut off; no ground, no shadow")
# prop -> (its files, without .png, under mapObjects/; what it is)
PROPS = {
    'BONE_PILE': ([f'all17/objBonePile{s}' for s in ('', '_2', '_3', '_4', '_5', '_6', '_7', '_8')],
                  "a small heap of old weathered ivory bones: a skull and two crossed long bones"),
    'HEALING_HERB': (['plains17/objHealingHerb'], "a small leafy herb bush with sage-green leaves and clusters of bright red berries"),
    'INVIGORATING_HERB': (['plains17/objInvigoratingHerb'], "a small leafy herb with broad jagged sage-green leaves and pale veins"),
    'ILLUMINATING_HERB': (['plains17/objIlluminatingHerb'], "a small herb with pale glowing yellow bulb flowers on thin stems"),
    'COTTON_PLANT': (['plains17/objCottonPlant'], "a small wild cotton plant: a bushy stem with dry leaves and fluffy off-white cotton bolls"),
    'TULIPS_WHITE': (['plains17/objTulipsWhite'], "a small clump of three wilted off-white tulips with green leaves"),
    'TULIPS_RED': (['plains17/objTulipsRed'], "a small clump of three wilted dark red tulips with green leaves"),
    'TULIPS_ORANGE': (['plains17/objTulipsOrange'], "a small clump of three wilted orange tulips with green leaves"),
    'SMALL_ROCKS': ([f'all17/objSmallRocks{i}' for i in (1, 2, 3)], "a few small grey pebbles lying close together"),
    'STICK': ([f'all17/objStick{s}' for s in ('', '_2', '_3', '_4', '_5', '_6', '_7')], "a short fallen forked branch, brown bark"),
    'WHEAT_PLANT': ([f'all17/objWheatPlant{s}' for s in ('', '_2', '_3', '_4', '_5')], "a clump of ripe golden wheat stalks with full ears"),
}
SEEDS = (1, 2, 3, 4)

def style():
    """the two plains boulders side by side, 1:1"""
    s = Image.new('RGBA', (64, 64))
    for i, f in enumerate(('objBoulder1', 'objBoulder2')):
        s.alpha_composite(Image.open(f'{OBJ}/plains17/{f}.png').convert('RGBA'), (i * 32, 16))
    return s

def body(prop, seed):
    return {'description': f'{PROPS[prop][1]}. {LOOK}', 'image_size': {'width': 32, 'height': 32}, 'no_background': True, 'seed': seed,
            'style_image': {'image': b64(style()), 'size': {'width': 64, 'height': 64}},
            'style_options': {'color_palette': True, 'outline': True, 'detail': True, 'shading': True}}

def gen(prop):
    d = f'{OUT}/{prop}'; os.makedirs(d, exist_ok=True)
    n = len(glob.glob(f'{d}/*.png'))
    for seed in SEEDS:
        r = api('POST', '/generate-image-v2', body(prop, seed))
        if 'background_job_id' not in r: return prop, n, r
        for im in images_of(wait(r['background_job_id'])):
            n += 1; im.save(f'{d}/{n}.png')
    return prop, n, None

def sheet(prop):
    fs = sorted(glob.glob(f'{OUT}/{prop}/*.png'), key=lambda p: int(os.path.basename(p)[:-4]))
    if not fs: return
    Z = 4; cw = 40 * Z; grass = Image.open(f'{OBJ}/../tilesets/plains/material/grass.png').convert('RGBA')
    out = Image.new('RGBA', ((len(fs) + 1) * cw, 44 * Z))
    for y in range(0, out.height, grass.height * Z):
        for x in range(0, out.width, grass.width * Z): out.paste(grass.resize((grass.width * Z, grass.height * Z), Image.NEAREST), (x, y))
    dr = ImageDraw.Draw(out)
    for i, f in enumerate([f'{OBJ}/plains17/objBoulder1.png'] + fs):
        im = Image.open(f).convert('RGBA'); im = im.crop(im.getbbox() or (0, 0, 1, 1))
        out.alpha_composite(im.resize((im.width * Z, im.height * Z), Image.NEAREST), (i * cw + (cw - im.width * Z) // 2, out.height - 4 * Z - im.height * Z))
        dr.text((i * cw + 4, 2), 'boulder' if i == 0 else str(i), fill=(240, 230, 190))
    out.save(f'{OUT}/sheet_{prop}.png'); print(f'{OUT}/sheet_{prop}.png')

def install():
    picks = json.load(open(f'{D}/picks.json'))
    for prop, ns in picks.items():
        files = PROPS[prop][0]
        assert len(ns) == len(files), f'{prop}: {len(files)} drawings to replace, {len(ns)} picked'
        for f, n in zip(files, ns):
            im = Image.open(f'{OUT}/{prop}/{n}.png').convert('RGBA'); im = im.crop(im.getbbox())
            w, h = max(32, im.width + 2 + (im.width & 1)), max(32, im.height + 6)
            fr = Image.new('RGBA', (w, h)); fr.alpha_composite(im, ((w - im.width) // 2, h - 4 - im.height)); fr.save(f'{OBJ}/{f}.png')
            print('installed', f)
    import crisp; crisp.apply()

if __name__ == '__main__':
    cmd, args = (sys.argv[1:2] or [''])[0], sys.argv[2:]
    if cmd == 'gen':
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(4) as ex:
            for r in ex.map(gen, args or list(PROPS)): print(r)
    elif cmd == 'sheet':
        for p in args or list(PROPS): sheet(p)
    elif cmd == 'pick':
        f = f'{D}/picks.json'; picks = json.load(open(f)) if os.path.exists(f) else {}
        picks[args[0]] = [int(n) for n in args[1:]]; json.dump(picks, open(f, 'w'), indent=1); print(args[0], picks[args[0]])
    elif cmd == 'install': install()
    else: print(__doc__)
