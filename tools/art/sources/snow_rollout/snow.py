"""The snowy mountains redrawn the way the plains and the desert were: lineup sheets (unified/lineup.py), one artist for the whole set, drawn
beside the heroes and beside approved plains drawings, so the snow matches their style and scale.

Each object's slot is the size it will stand on screen (the scale chart, plains_rollout/scale.py), so nothing is resized after. The small
things (snow-capped stones, frosted flint) are drawn as a scene at the game's own size (scenes/scenes.py), never shrunk.

    python3 snow.py layout <sheet>           -> ../unified/out/lineup/layout_<sheet>.png
    python3 snow.py gen <sheet> [seed]       -> ../unified/out/lineup/sheet_<sheet>.png, ../unified/out/lineup/<sheet>/<OID>[_<k>].png
    python3 snow.py redo <sheet> <seed> <slot>...
    python3 snow.py cut <sheet>/<SCENE>      -> ../scenes/out/... (the scene's parts, numbered)
    python3 snow.py install                  -> frontend/src/assets/mapObjects/snow17/, main.js n17* keys, the SNOWY_MOUNTAINS block of biomeArt.js

Kept from the plains as they are (the same objects stand in both): the village's houses, doors, fences, barrels, crates and sacks, the
tombstone, the obelisk and the stick; the desert's crate with a sack. The bone pile and the standing torch are drawn for every biome.
"""
import os, re, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[1:]
sys.path.insert(0, f'{D}/../unified'); sys.path.insert(0, f'{D}/..'); sys.path.insert(0, f'{D}/../scenes')
import lineup as L
import biome_art
import scenes as SC
R = L.R
ROOT, OBJ = R.ROOT, R.OBJ
DST = f'{OBJ}/snow17'
PICKS_DIR = f'{D}/picks'                    # the installed drawings, as drawn (the lineup's out/ is not kept)

# OID: (its old sheet key in the snow, frame w, h in px, how it stands: its foot pad px above the frame's bottom, or 'ground' (centred in
#       its cell), words for it)
SPECS = {
    'SNOWY_PINE_TREE': ('objPineTreeSnow', 64, 160, 3, "a tall dark green fir tree of the high mountains heavy with fresh snow: thick soft layers "
                        "of white snow lying along the tops of its drooping branches, the dark needles showing under each layer, a little snow "
                        "fallen at its foot round a short brown trunk; its snow lit pale on the left and cool blue-grey in shade on the right"),
    'SNOWY_BOULDER_1': ('objSnowyBoulder1', 32, 32, 2, "a big rounded grey granite boulder with a thick cap of snow on its top, its sides dark "
                        "and cracked, frost in its cracks"),
    'SNOWY_BOULDER_2': ('objSnowyBoulder2', 32, 32, 2, "two grey granite boulders leaning together, snow lying on their tops and drifted against "
                        "their foot, their sides dark and cracked"),
    'SNOWY_TREE_STUMP': ('objTreeStumpSnow', 32, 32, 2, "an old cut pine stump with a cap of snow on its flat top, its bark dark and cracked, "
                         "two roots reaching into the snow"),
    'IRON_ORE_DEPOSIT': ('objIronOreDepositSnow', 32, 32, 2, "a jagged outcrop of dark grey rock with veins and lumps of rusty red-brown iron ore "
                         "in it, a little snow lying on its top"),
    'ANIMAL_TRACKS': ('objAnimalTracks', 32, 32, 'ground', "a short trail of animal paw prints pressed into snow, six prints in two staggered "
                      "lines going diagonally: each print a small dark blue-grey dent of a pad and four toes. Only the prints themselves"),
    'CAVE_ENTRANCE': ('objCaveEntranceSnow', 96, 96, 0, "the same cave mouth as the one beside it, in the snow: a low mound of big grey "
                      "granite rocks seen from the front, a deep black opening at the bottom of its middle, icicles hanging from the opening's "
                      "top edge, thick snow lying on the mound's top and drifted against its sides"),
}
L.TEXT.update({o: s[4] for o, s in SPECS.items()})
LEAD = ("an object of the same cold snowy mountains, drawn by the same artist who drew everything else on this sheet, in exactly the same "
        "way: the same outline, the same chunky clustered shading, the same deep muted colours and level of detail, clean and readable; its "
        "snow white with cool blue-grey shade, never pure flat white. ")
BIG = [('HERO', 40, 48), ('HERO2', 40, 48)]
SHEETS = {
    'sn_nature': [
        BIG + [('=PINE_TREE', 64, 144), ('SNOWY_PINE_TREE', 64, 144), ('SNOWY_PINE_TREE#2', 64, 144), ('SNOWY_PINE_TREE#3', 64, 144)],
        [('=size/BOULDER_1', 26, 22), ('SNOWY_BOULDER_1', 28, 24), ('SNOWY_BOULDER_2', 28, 24), ('=size/TREE_STUMP', 24, 17),
         ('SNOWY_TREE_STUMP', 24, 18), ('=size/COPPER_ORE_DEPOSIT', 26, 22), ('IRON_ORE_DEPOSIT', 26, 22), ('=size/BARREL', 21, 22),
         ('ANIMAL_TRACKS', 28, 20)],
        [('=1/CAVE_ENTRANCE', 96, 96), ('CAVE_ENTRANCE', 96, 96), ('=v_house/ABANDONED_STONE_HOUSE', 160, 160)],
    ],
}
L.SHEETS.update(SHEETS)
L.SHEET_GAP.update({k: 8 for k in SHEETS})
L.LEAD.update({'sn_nature': LEAD})
L.VIEW.update({'sn_nature': L.TOPVIEW})
L.BARE.update({'sn_nature': 'no snowy ground round it'})

# the small things, as a scene at the game's own size (scenes.py), beside the barrel, the plains' stones and the heroes
L.TEXT['SCENE_SNOW_STONES'] = ("a strip of bare frozen ground with, lying on it in a row well apart from each other, seven separate SMALL scatters "
                               "of grey granite stones, each smaller than the barrel beside this box, each stone with a little cap of white snow on "
                               "its top: two round stones side by side; three stones of different sizes; one flat stone with two pebbles; four "
                               "little angular pebbles; a stone with frost on it; two stones and a pebble; a cluster of five pebbles. Each stone a "
                               "solid lump with a one-pixel dark outline, its snow cap lit white on the left and cool blue-grey on the right, its "
                               "sides dark grey; crisp and clear, not blurry")
L.TEXT['SCENE_SNOW_FLINT'] = ("a strip of bare frozen ground with, lying on it in a row well apart from each other, five separate SMALL dark blue-"
                              "grey flint stones, each with sharp chipped faces, a pale glint on one edge and white frost on its top, each no "
                              "bigger than the tombstone beside this box; crisp and clear, not blurry")
L.SHEETS['sn_small'] = [SC.ROW1, [('SCENE_SNOW_STONES', 320, 22), ('=size/BARREL', 21, 22), ('=scene_small/SCENE_STONES', 120, 22)],
                        [('SCENE_SNOW_FLINT', 240, 20), ('=size/TOMBSTONE', 24, 22)]]
L.SHEET_GAP['sn_small'] = 8; L.LEAD['sn_small'] = SC.SCENE_LEAD; L.VIEW['sn_small'] = L.TOPVIEW; L.BARE['sn_small'] = 'no ground, no snow drifts'
L.SCENES.update({'SCENE_SNOW_STONES', 'SCENE_SNOW_FLINT'})
SMALL = {'SMALL_ROCKS_1': 'objSmallRocks1Snow', 'SMALL_ROCKS_2': 'objSmallRocks2Snow', 'SMALL_ROCKS_3': 'objSmallRocks3Snow',
         'FLINT_ROCK': 'objFlintRockSnow'}
LIFT_SMALL = (1.15, 6)                       # (as the plains' stones)

# what is installed: object -> its drawings ('sheet/file' under the lineup's out/), variant 1 first; the small things -> their scene parts
PICKS = {
    'SNOWY_PINE_TREE': ['sn_nature/SNOWY_PINE_TREE', 'sn_nature/SNOWY_PINE_TREE_2', 'sn_nature/SNOWY_PINE_TREE_3'],
    **{o: [f'sn_nature/{o}'] for o in ('SNOWY_BOULDER_1', 'SNOWY_BOULDER_2', 'SNOWY_TREE_STUMP', 'IRON_ORE_DEPOSIT', 'ANIMAL_TRACKS',
                                       'CAVE_ENTRANCE')},
}
SMALL_PICKS = {}                             # filled in once the scene is cut: {'SMALL_ROCKS_1': ['sn_small/SCENE_SNOW_STONES/4', ...], ...}
FLAT = {'ANIMAL_TRACKS'} | set(SMALL)
# the plains' drawings of the objects both biomes have (their PLAINS keys, read at install), and the desert's crate with a sack
SHARED_PLAINS = ['objBarrel', 'objCrate', 'objSacks', 'objTombstone', 'objStrangeObelisk', 'objWoodenFence', 'objStick', 'objHouseDoorWooden',
                 'objBlacksmithDoor'] + [b + s for b in ('objAbandonedHouse1', 'objAbandonedStoneHouse', 'objAbandonedSmithy', 'objCraftingHouse')
                                         for s in ('', 'Left', 'Right')] + ['objStable']
SHARED_DESERT = ['objCrateSack']

# Until their drawings are made (the sheets above), each is the approved plains drawing with snow laid on it in code (snowify.py): the three
# pines snow-laden, a snow cap on the boulders, the stump, the stones, the flint and the cave's mound, the copper deposit's ore turned to
# rusty iron; the animal tracks drawn in code
import snowify as SN
P17, A17 = f'{OBJ}/plains17', f'{OBJ}/all17'
def _variants(d, base): return sorted([p for p in os.listdir(d) if re.fullmatch(rf'{base}(_\d+)?\.png', p)],
                                      key=lambda p: int(re.search(r'_(\d+)\.png$', p).group(1)) if '_' in p else 1)
def _open(d, f): return Image.open(f'{d}/{f}').convert('RGBA')
DERIVED = {
    'SNOWY_PINE_TREE': lambda: [SN.foliage(_open(P17, f), share=0.38, seed=i) for i, f in enumerate(_variants(P17, 'objPineTree'))],
    'SNOWY_BOULDER_1': lambda: [SN.cap(_open(P17, 'objBoulder1.png'))],
    'SNOWY_BOULDER_2': lambda: [SN.cap(SN.grey(_open(P17, 'objBoulder2.png')), seed=1)],
    'SNOWY_TREE_STUMP': lambda: [SN.cap(_open(P17, 'objTreeStump.png'), 0.4)],
    'IRON_ORE_DEPOSIT': lambda: [SN.cap(SN.grey(SN.rust(_open(P17, 'objCopperOreDeposit.png')), 0.6), 0.22)],
    'ANIMAL_TRACKS': lambda: [SN.tracks()],
    'CAVE_ENTRANCE': lambda: [SN.cap(_open(P17, 'objCaveEntrance.png'), 0.18, maxd=8)],
    **{o: (lambda b=b, k=k: [SN.cap(_open(A17, f), k, seed=i) for i, f in enumerate(_variants(A17, b))])
       for o, b, k in (('SMALL_ROCKS_1', 'objSmallRocks1', 0.35), ('SMALL_ROCKS_2', 'objSmallRocks2', 0.35),
                       ('SMALL_ROCKS_3', 'objSmallRocks3', 0.35), ('FLINT_ROCK', 'objFlintRock', 0.3))},
}

def key_of(file): return 'n17' + file[3:]

def prep(oid, raw):
    """a drawing, hard-edged, cropped, lifted like the terrain (x 1.3 + 8) and placed in its frame"""
    _, fw, fh, stand, _ = SPECS[oid]
    a = np.asarray(raw.convert('RGBA')).copy(); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
    im = Image.fromarray(a)
    if im.height >= 96: im = R.despeckle(im)
    im = R.lighten(im.crop(im.getbbox()))
    pad = 0 if stand == 'ground' else stand
    k = min(1.0, fw / im.width, (fh - pad) / im.height)
    if k < 1: im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.NEAREST); print('  shrunk', oid, round(k, 2))
    out = Image.new('RGBA', (fw, fh))
    y = (fh - im.height) // 2 if stand == 'ground' else fh - pad - im.height
    out.alpha_composite(im, ((fw - im.width) // 2, y))
    return out

def prep_small(raw):
    a = np.asarray(raw.convert('RGBA')).copy(); im = Image.fromarray(a); im = im.crop(im.getbbox())
    b = np.asarray(im).copy(); b[..., :3] = np.clip(b[..., :3].astype(float) * LIFT_SMALL[0] + LIFT_SMALL[1], 0, 255).astype(np.uint8)
    im = Image.fromarray(b); fw, fh = max(32, im.width + (im.width & 1)), max(32, im.height + (im.height & 1))
    out = Image.new('RGBA', (fw, fh)); out.alpha_composite(im, ((fw - im.width) // 2, (fh - im.height) // 2)); return out

def install():
    os.makedirs(DST, exist_ok=True); os.makedirs(PICKS_DIR, exist_ok=True)
    text = open(biome_art.FILE).read(); blocks = biome_art._blocks(text)
    plains, _ = biome_art._read(blocks['PLAINS']); desert, _ = biome_art._read(blocks['DESERT'])
    art = {**{f: plains[f] for f in SHARED_PLAINS if f in plains}, **{f: desert[f] for f in SHARED_DESERT if f in desert}}
    files, flat = {}, []
    def put(oid, base, ims):
        names = [base + (f'_{i + 1}' if i else '') for i in range(len(ims))]
        for n, im in zip(names, ims): im.save(f'{DST}/{n}.png'); files[key_of(n)] = n
        art[base] = [key_of(n) for n in names] if len(names) > 1 else key_of(names[0])
        if oid in FLAT: flat.extend(key_of(n) for n in names)
    for oid, picks in PICKS.items():
        ims = []
        for i, p in enumerate(picks):
            kept = f'{PICKS_DIR}/{oid}' + (f'_{i + 1}' if i else '') + '.png'
            if os.path.exists(f'{L.OUT}/{p}.png'): raw = Image.open(f'{L.OUT}/{p}.png'); raw.save(kept)
            elif os.path.exists(kept): raw = Image.open(kept)
            else: print('  not drawn yet:', p); continue
            ims.append(prep(oid, raw))
        if not ims: ims = DERIVED[oid](); print('  snow laid on the plains drawing:', oid, len(ims))
        put(oid, SPECS[oid][0], ims)
    for oid, parts in SMALL_PICKS.items():
        ims = []
        for i, p in enumerate(parts):
            kept = f'{PICKS_DIR}/{oid}' + (f'_{i + 1}' if i else '') + '.png'
            src = f'{SC.OUT}/{p}.png'
            if os.path.exists(src): raw = Image.open(src); raw.save(kept)
            else: raw = Image.open(kept)
            ims.append(prep_small(raw))
        put(oid, SMALL[oid], ims)
    for oid in set(SMALL) - set(SMALL_PICKS):
        ims = DERIVED[oid](); print('  snow laid on the plains drawing:', oid, len(ims)); put(oid, SMALL[oid], ims)
    # main.js: each key loaded beside the old sheet's; what is no longer made goes
    main = open(f'{ROOT}/frontend/src/main.js').read()
    main = '\n'.join(l for l in main.split('\n') if not (re.match(r"\s+n17\w+: '\./assets/mapObjects/snow17/", l) and l.split(':')[0].strip() not in files))
    for k, n in sorted(files.items()):
        if f'    {k}:' in main: continue
        old = re.sub(r'_\d+$', '', n)
        main, c = re.subn(rf"(\n\s*{old}: [^\n]*\n)", lambda m: m.group(1) + f"    {k}: './assets/mapObjects/snow17/{n}.png',\n", main, count=1)
        assert c, n
    open(f'{ROOT}/frontend/src/main.js', 'w').write(main)
    for f in os.listdir(DST):
        if key_of(f[:-4]) not in files: os.remove(f'{DST}/{f}'); print('removed', f)
    shared_flat = [k for f in SHARED_PLAINS if f in art for k in (art[f] if isinstance(art[f], list) else [art[f]]) if k.startswith('s17')]
    biome_art.write('SNOWY_MOUNTAINS', art, flat + shared_flat)
    print(len(files), 'snow drawings installed')

if __name__ == '__main__':
    cmd = ARGS[0] if ARGS else ''
    if cmd == 'gen': L.gen_sheet(ARGS[1], int(ARGS[2]) if len(ARGS) > 2 else 1)
    elif cmd == 'redo': L.gen_sheet(ARGS[1], 1, set(ARGS[3:]), int(ARGS[2]))
    elif cmd == 'layout':
        from PIL import ImageDraw
        rows = L.SHEETS[ARGS[1]]; boxes = L.layout(rows, 8); im = Image.new('RGBA', (L.W, L.W), (30, 30, 30, 255)); L.heroes(im, boxes)
        for row in rows:
            for oid, w, h, *_ in row:
                if oid.startswith('='): im.alpha_composite(L.reference(oid[1:], w, h), boxes[oid][:2])
        d = ImageDraw.Draw(im)
        for b in boxes.values(): d.rectangle((b[0], b[1], b[2] - 1, b[3] - 1), outline=(200, 200, 80))
        im.save(f'{L.OUT}/layout_{ARGS[1]}.png'); print(f'{L.OUT}/layout_{ARGS[1]}.png')
    elif cmd == 'cut': SC.cut(ARGS[1])
    elif cmd == 'install': install(); sys.path.insert(0, f'{D}/..'); import crisp; crisp.apply()   # (then whatever it wrote soft made crisp: crisp.py)
    else: print(__doc__)
