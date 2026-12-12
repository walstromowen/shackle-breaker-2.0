"""The caves' map objects in the overworld's look: each kind of cave takes the redrawn art of the land above it (the plains' boulders and
ores, the snowy mountains' boulders and stones, the desert's), so nothing in a cave is left in the old style. Two objects found only
underground are made from the redrawn ones (no new drawings): the iron ore (the plains' copper deposit, its ore turned to rusty iron and its
rock grey) and the iron chest (the desert's wooden chest, its wood turned to dark iron).

    python3 cave.py   -> frontend/src/assets/mapObjects/cave17/*.png, c17 keys in main.js, the CAVE_INTERIOR, ICE_CAVE_INTERIOR and
                         DESERT_CAVE_INTERIOR blocks of shared/world/biomeArt.js
"""
import os, re, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f'{D}/..'); sys.path.insert(0, f'{D}/../snow_rollout')
import biome_art
from snowify import grey, rust
ROOT = biome_art.ROOT
OBJ = f'{ROOT}/frontend/src/assets/mapObjects'
DST = f'{OBJ}/cave17'

# what each cave takes from which biome's block (the sheet keys as the definitions resolve them in that cave)
NATURAL = ['objBoulder1', 'objBoulder2', 'objCoalDeposit', 'objCopperOreDeposit', 'objTinOreDeposit']
TAKE = {
    'CAVE_INTERIOR': {'PLAINS': NATURAL + ['objSmallRocks1', 'objSmallRocks2', 'objSmallRocks3', 'objFlintRock'],
                      'DESERT': ['objWoodenChest', 'objSaltDeposit', 'objDesertSkull']},
    'ICE_CAVE_INTERIOR': {'PLAINS': NATURAL,
                          'SNOWY_MOUNTAINS': ['objSnowyBoulder1', 'objSnowyBoulder2', 'objIronOreDepositSnow', 'objSmallRocks1Snow',
                                              'objSmallRocks2Snow', 'objSmallRocks3Snow', 'objFlintRockSnow'],
                          'DESERT': ['objWoodenChest']},
    'DESERT_CAVE_INTERIOR': {'PLAINS': ['objCoalDeposit', 'objCopperOreDeposit', 'objTinOreDeposit', 'objFlintRock'],
                             'DESERT': ['objBoulder1', 'objBoulder2', 'objSaltDeposit', 'objDesertSkull', 'objWoodenChest',
                                        'objSmallRocks1Desert', 'objSmallRocks2Desert', 'objSmallRocks3Desert']},
}

def iron_chest(im):
    """the wooden chest's planks (its brown) turned to dark blued iron, its bands and lock kept"""
    a = np.asarray(im.convert('RGBA')).astype(float).copy(); rgb = a[..., :3]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    wood = (a[..., 3] > 0) & (r > b + 12) & (r >= g)
    L = (rgb @ [0.3, 0.59, 0.11])[..., None]
    a[wood, :3] = (L * np.array([0.82, 0.88, 0.98]) * 0.92)[wood]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

MADE = {   # (file, key, from, how)
    'objIronOreDeposit': ('objIronOreDeposit', 'plains17/objCopperOreDeposit.png', lambda im: grey(rust(im), 0.6)),
    'objIronChest': ('objIronChest', 'desert17/objWoodenChest.png', iron_chest),
}
def key_of(file): return 'c17' + file[3:]

if __name__ == '__main__':
    os.makedirs(DST, exist_ok=True)
    files = {}
    for sheet, (f, src, how) in MADE.items():
        how(Image.open(f'{OBJ}/{src}')).save(f'{DST}/{f}.png'); files[key_of(f)] = f
    main = open(f'{ROOT}/frontend/src/main.js').read()
    for k, f in files.items():
        if f'    {k}:' in main: continue
        main, c = re.subn(rf"(\n\s*{f}: [^\n]*\n)", lambda m: m.group(1) + f"    {k}: './assets/mapObjects/cave17/{f}.png',\n", main, count=1)
        assert c, f
    open(f'{ROOT}/frontend/src/main.js', 'w').write(main)
    blocks = biome_art._blocks(open(biome_art.FILE).read())
    src = {b: biome_art._read(blocks[b]) for b in ('PLAINS', 'DESERT', 'SNOWY_MOUNTAINS')}
    for cave, take in TAKE.items():
        art, flat = {}, []
        for b, sheets in take.items():
            a, fl = src[b]
            for s in sheets:
                if s not in a: print(f'  {cave}: {b} has no {s}'); continue
                art[s] = a[s]
                flat += [k for k in (a[s] if isinstance(a[s], list) else [a[s]]) if k in fl]
        for sheet, (f, _, _) in MADE.items(): art[sheet] = key_of(f)
        biome_art.write(cave, art, flat)
        print(cave, len(art), 'objects')
