"""The desert redrawn the way the plains were: lineup sheets (unified/lineup.py), one artist for the whole set, drawn beside the heroes and
beside approved plains drawings, so the desert matches the plains' style and scale.

Each object's slot is the size it will stand on screen (the scale chart, plains_rollout/scale.py: 22 px a metre up to 3 m, half that above),
so nothing is resized after; a building or fort piece fills its footprint, as the plains houses do. The fort is one set: its first sheet carries
a plains house as the style anchor, the second carries the first's gate and tower.

    python3 desert.py layout <sheet>           -> ../unified/out/lineup/layout_<sheet>.png
    python3 desert.py gen <sheet> [seed]       -> ../unified/out/lineup/sheet_<sheet>.png, ../unified/out/lineup/<sheet>/<OID>[_<k>].png
    python3 desert.py redo <sheet> <seed> <slot>...
    python3 desert.py install                  -> frontend/src/assets/mapObjects/desert17/, main.js d17* keys, the DESERT block of biomeArt.js

Kept from the plains as they are (the same objects stand in both): the grey boulders, the bone pile, the obelisk, the tombstone, and the
fort's barrels, crates and sacks. The standing torch is drawn for every biome (torch/torch.py).
"""
import os, re, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[1:]
sys.path.insert(0, f'{D}/../unified'); sys.path.insert(0, f'{D}/..')
import lineup as L
import biome_art
R = L.R
ROOT, OBJ = R.ROOT, R.OBJ
DST = f'{OBJ}/desert17'
PICKS_DIR = f'{D}/picks'                    # the installed drawings, as drawn (the lineup's out/ is not kept)

# OID: (its old sheet key in the desert, frame w, h in px, how it stands: 'foot' (its foot pad px above the frame's bottom) or 'ground'
#       (centred in its cell), words for it)
SPECS = {
    'MEDIUM_CACTUS_1': ('objMediumCactus1', 64, 64, 3, "a tall old saguaro cactus: a thick column with two arms bent upwards, "
                        "dusty dark green with an olive-brown shade side, its ribs drawn as broken darker lines and its lit side in "
                        "clustered light patches like the pine tree's needles (not smooth stripes), a few tiny pale spines, a little dry and scarred"),
    'SMALL_CACTUS_1': ('objSmallCactus1', 32, 64, 3, "a small barrel-shaped desert cactus: one or two short stout stems, "
                       "dusty dark green with an olive-brown shade side, its ribs drawn as broken darker lines and its lit side in clustered "
                       "light patches like the pine tree's needles (not smooth stripes), a few tiny pale spines, withered brown at its foot"),
    'ALOE_PLANT': ('objAloe', 32, 32, 3, "a small aloe plant: a rosette of thick pointed grey-green fleshy leaves with pale toothed edges"),
    'SALT_DEPOSIT': ('objSaltDeposit', 32, 32, 3, "a crusted mound of rock salt: rough off-white and grey salt crystals and slabs heaped "
                     "together, each crystal with its own outline, grey-blue shade on its right side"),
    'DESERT_SKULL': ('objDesertSkull', 32, 32, 'ground', "a sun-bleached horned animal skull lying on the ground, long curved horns, empty eye holes"),
    'SMALL_ROCKS_1': ('objSmallRocks1Desert', 32, 32, 'ground', "a little scatter of four flat weathered tan sandstone pebbles of different "
                      "sizes lying on the ground, worn smooth by the wind"),
    'SMALL_ROCKS_2': ('objSmallRocks2Desert', 32, 32, 'ground', "two rounded dusty tan sandstone stones lying side by side on the ground with "
                      "three small chips beside them"),
    'SMALL_ROCKS_3': ('objSmallRocks3Desert', 32, 32, 'ground', "a small cluster of five angular rust-brown sandstone chips lying on the ground"),
    'GREAT_SKELETON': ('objGreatSkeleton', 128, 128, 2, "the bleached skeleton of a huge long-dead beast lying on its side: a great horned skull, "
                       "a long arched spine, a cage of big curved ribs, splayed leg bones, half sunk in the ground"),
    # the fort
    'FORT_GATE': ('objFortGate', 192, 192, 0, "the gateway of a log palisade fort, seen straight from the front: two massive square gate towers of "
                  "upright sharpened logs bound with rope, one at each side, joined high up by a plank walkway with a log rail; between the towers "
                  "a wide open gap down to the ground with nothing in it, the two heavy plank gate doors swung open and lying flat back against "
                  "the towers' inner faces"),
    'FORT_TOWER': ('objFortTower', 160, 192, 0, "a wooden watchtower of a frontier fort, seen straight from the front: four tall braced log legs with "
                   "cross beams, a ladder up the middle, a plank lookout platform with a log railing, a small pitched plank roof on posts"),
    'FORT_CRAFT_TENT': ('objFortCraftTent', 224, 160, 0, "a large striped army workshop tent, seen straight from the front: faded red and sand-coloured "
                        "canvas stripes, patched, pegged down with guy ropes, a stovepipe through the roof, its front flaps tied back in the middle of "
                        "its front showing a dark open doorway at the bottom centre, an anvil and a barrel beside it"),
    'FORT_TENT': ('objFortTent', 160, 128, 0, "a plain canvas army tent, seen straight from the front: a ridge tent of worn, patched pale canvas on "
                  "poles, pegged with guy ropes either side, its front flaps tied back in the middle of its front showing a dark open doorway at "
                  "the bottom centre"),
    'FORT_RACK': ('objFortRack', 64, 64, 2, "a wooden weapon rack: a log frame holding spears, a sword and an axe upright, a round shield leaning on it"),
    'FORT_BARRICADE_1': ('objFortBarricade1', 64, 64, 2, "a spiked wooden barricade: sharpened stakes crossed in X shapes along a log, pointing outwards"),
    'FORT_BARRICADE_2': ('objFortBarricade2', 64, 64, 2, "a spiked wooden barricade: a row of sharpened stakes leaning out from a log frame, roped together"),
    'WOODEN_CHEST': ('objWoodenChest', 32, 32, 2, "a small wooden treasure chest with iron bands and a lock, its lid closed"),
    'CRATE_SACK': ('objCrateSack', 32, 32, 2, "a wooden crate with a lumpy cloth sack sitting on top of it"),
    'FORT_TREBUCHET': ('objFortTrebuchet', 128, 160, 2, "a wooden siege trebuchet seen straight from the front: a tall A-frame of braced logs, a long "
                       "throwing arm, a heavy box counterweight of stones hanging in the middle, a winch at its foot"),
    'FORT_BALLISTA_1': ('objFortBallista1', 96, 96, 2, "a large wooden siege ballista on a squat log trestle, seen from behind, aiming straight away "
                        "from the viewer: its great bow arms spread wide left and right, the bowstring drawn back, a winch at its back end"),
    'FORT_BALLISTA_2': ('objFortBallista2', 96, 96, 2, "another wooden siege ballista seen from behind, aiming straight away from the viewer, on a "
                        "heavier four-legged log frame, its bow arms spread wide left and right, a bolt loaded"),
    'FORT_BALLISTA_S': ('objFortBallistaS', 96, 96, 2, "a large wooden siege ballista on a log trestle, seen from the front, aiming straight at the "
                        "viewer: its great bow arms spread wide left and right, the iron tip of a loaded bolt pointing out of the middle"),
    'FORT_BALLISTA_E': ('objFortBallistaE', 96, 96, 2, "a large wooden siege ballista on a log trestle, seen from its left side, aiming to the right: a "
                        "long stock with a loaded bolt pointing right, its bow at the right end, a winch at the left end"),
    # (12 x 12 cells: its walls solid across the four rows above its bottom row, but for the gateway's two middle columns in the lowest of them;
    #  the bottom row is sand heaped before the walls, walked over. Stood 73 px up, so its arch opens on the gateway's row and its sand
    #  drifts reach into the row before it)
    'SAND_CASTLE': ('objSandCastle', 384, 384, 73, "the ruin of a great old castle built of packed sand and sandstone, seen straight from the front, "
                    "standing in the desert: a broad front wall with crenellations, round towers at its corners and a tall broken keep behind, "
                    "crumbling, cracked and wind-worn, sand heaped in drifts against its foot; in the middle of its front wall at the bottom a tall "
                    "dark arched gateway, open, its inside black; a few dark arched windows. Muted dusty ochre and tan, soot-dark shadows"),
    'FORT_STAKE': (None, 11, 60, 0, "one tall upright sharpened log of a palisade wall: a straight rough barked log, its top cut to a point, two bands "
                   "of rope around it, one high and one low"),
}
L.TEXT.update({o: s[4] for o, s in SPECS.items()})
LEAD = ("an object of the same harsh dry desert, drawn by the same artist who drew everything else on this sheet, in exactly the same way: "
        "the same outline, the same dark muted colours, the same level of detail, clean and readable. ")
CACTI = ("a plant of the same harsh dry desert, drawn by the same artist who drew the pine tree, the oak tree and the heroes on this sheet, "
         "in exactly the same way: the same outline, the same chunky clustered shading, the same deep muted colours and level of detail. ")
SMALL = ('an object of the same harsh dry desert, drawn by the same artist who drew the stone house and the oak tree on this sheet, with the same care and the same detail per pixel: every stone with its own dark outline, a lit top face, a darker shaded side, small cracks and specks, the same muted colours. ')
FORT = ("part of the same desert frontier fort, all of it drawn by the same artist who drew the village house and the heroes on this sheet, in "
        "exactly the same way: the same weathered timber, plank and rope textures, the same outline, the same muted colours and level of detail, "
        "clean and readable, no noisy streaks. ")
BIG = [('HERO', 40, 48), ('HERO2', 40, 48)]
# (oid, slot w, h[, where]); '=sheet/OID' an approved drawing standing beside them as the anchor of style and size
SHEETS = {
    'd_nature': [
        BIG + [('=size/BOULDER_1', 26, 22), ('=size/HEALING_HERB', 20, 16), ('=size/BARREL', 21, 22), ('MEDIUM_CACTUS_1', 44, 54),
               ('MEDIUM_CACTUS_1#2', 44, 54), ('MEDIUM_CACTUS_1#3', 44, 54), ('SMALL_CACTUS_1', 20, 33), ('SMALL_CACTUS_1#2', 20, 33),
               ('SMALL_CACTUS_1#3', 20, 33)],
        [('GREAT_SKELETON', 128, 88), ('ALOE_PLANT', 20, 16), ('SALT_DEPOSIT', 26, 22), ('DESERT_SKULL', 18, 11), ('SMALL_ROCKS_1', 16, 11),
         ('SMALL_ROCKS_2', 16, 11), ('SMALL_ROCKS_3', 16, 11), ('=size/TOMBSTONE', 24, 22), ('=1/BONE_PILE', 16, 16), ('=fit/DEER', 48, 37)],
        [('=OAK_TREE_1', 112, 136), ('=fit/STRANGE_OBELISK', 64, 74), ('=fit/DEAD_TREE', 96, 100), ('=v_house/ABANDONED_HOUSE_1', 160, 160)],
    ],
    # the cacti again, beside the plains' pine and oak (the first ones, drawn beside small things only, came out smooth, pale and striped,
    # not in the trees' hand)
    'd_cacti': [
        BIG + [('=PINE_TREE', 64, 144), ('MEDIUM_CACTUS_1', 44, 54), ('MEDIUM_CACTUS_1#2', 44, 54), ('MEDIUM_CACTUS_1#3', 44, 54),
               ('=OAK_TREE_1', 112, 136)],
        [('SMALL_CACTUS_1', 20, 33), ('SMALL_CACTUS_1#2', 20, 33), ('SMALL_CACTUS_1#3', 20, 33), ('=size/HEALING_HERB', 20, 16),
         ('=size/TREE_STUMP', 24, 17), ('=size/BOULDER_1', 26, 22), ('=fit/DEAD_TREE', 96, 100)],
    ],
    # the pebbles, the aloe and the salt again, beside the stone house and the oak, with their detail (the first pebbles were pale blobs,
    # the aloe and the salt stood on pale painted ground)
    'd_small': [
        BIG + [('=v_house/ABANDONED_STONE_HOUSE', 160, 160), ('=OAK_TREE_1', 112, 136)],
        [('SMALL_ROCKS_1', 24, 14), ('SMALL_ROCKS_2', 24, 14), ('SMALL_ROCKS_3', 24, 14), ('ALOE_PLANT', 22, 17), ('SALT_DEPOSIT', 26, 20),
         ('=d_cacti/SMALL_CACTUS_1', 20, 33), ('=size/BOULDER_1', 26, 22)],
    ],
    'd_fort1': [
        [('=v_house/ABANDONED_HOUSE_1', 160, 160), ('FORT_GATE', 192, 192)] + BIG,
        [('FORT_TOWER', 160, 192), ('FORT_CRAFT_TENT', 224, 160), ('=size/BARREL', 21, 22), ('=size/CRATE', 20, 18)],
        [('FORT_RACK', 56, 44), ('FORT_BARRICADE_1', 64, 40), ('FORT_BARRICADE_2', 64, 40), ('WOODEN_CHEST', 22, 17), ('CRATE_SACK', 22, 24),
         ('=1/STANDING_TORCH', 32, 40), ('=size/SACKS', 20, 16)],
    ],
    'd_castle': [
        [('SAND_CASTLE', 384, 384)] + BIG,
        [('=d_fort1/FORT_TOWER', 160, 96), ('=fit/STRANGE_OBELISK', 64, 74), ('=size/BARREL', 21, 22), ('=d_nature/MEDIUM_CACTUS_1', 44, 54),
         ('=v_smithy/ABANDONED_SMITHY', 160, 96)],
    ],
    'd_fort2': [
        [('=d_fort1/FORT_GATE', 192, 192), ('=d_fort1/FORT_TOWER', 160, 192)] + BIG,
        [('FORT_TENT', 160, 128), ('FORT_TREBUCHET', 128, 128), ('FORT_BALLISTA_1', 96, 72), ('=d_fort1/FORT_RACK', 56, 44)],
        [('FORT_BALLISTA_2', 96, 72), ('FORT_BALLISTA_S', 96, 72), ('FORT_BALLISTA_E', 96, 72),
         ('FORT_STAKE', 11, 60), ('FORT_STAKE#2', 11, 60), ('FORT_STAKE#3', 11, 60), ('FORT_STAKE#4', 11, 60), ('=d_fort1/FORT_BARRICADE_1', 64, 40)],
    ],
}
L.SHEETS.update(SHEETS)
L.SHEET_GAP.update({k: 8 for k in SHEETS})
L.LEAD.update({'d_nature': LEAD, 'd_cacti': CACTI, 'd_small': SMALL, 'd_fort1': FORT, 'd_fort2': FORT, 'd_castle': LEAD})
L.BARE.update({k: 'no sand' for k in SHEETS})

# what is installed: object -> its drawings ('sheet/file' under the lineup's out/), variant 1 first
PICKS = {
    **{o: [f'd_cacti/{o}', f'd_cacti/{o}_2', f'd_cacti/{o}_3'] for o in ('MEDIUM_CACTUS_1', 'SMALL_CACTUS_1')},
    **{o: [f'd_nature/{o}'] for o in ('DESERT_SKULL', 'GREAT_SKELETON')},
    **{o: [f'd_small/{o}'] for o in ('ALOE_PLANT', 'SALT_DEPOSIT', 'SMALL_ROCKS_1')},
    # (the stones one picks up: all three kinds the one smallest drawing, the first, so a pickup never reads as a boulder)
    **{o: ['d_small/SMALL_ROCKS_1'] for o in ('SMALL_ROCKS_2', 'SMALL_ROCKS_3')},
    **{o: [f'd_fort1/{o}'] for o in ('FORT_GATE', 'FORT_TOWER', 'FORT_CRAFT_TENT', 'FORT_RACK', 'FORT_BARRICADE_1', 'FORT_BARRICADE_2',
                                     'WOODEN_CHEST', 'CRATE_SACK')},
    **{o: [f'd_fort2/{o}'] for o in ('FORT_TENT', 'FORT_TREBUCHET', 'FORT_BALLISTA_1', 'FORT_BALLISTA_2', 'FORT_BALLISTA_S', 'FORT_BALLISTA_E')},
    'SAND_CASTLE': ['d_castle/SAND_CASTLE'],
    'FORT_STAKE': ['d_fort2/FORT_STAKE', 'd_fort2/FORT_STAKE_2', 'd_fort2/FORT_STAKE_3', 'd_fort2/FORT_STAKE_4'],
}
MIRROR = {'FORT_BALLISTA_W': ('FORT_BALLISTA_E', 'objFortBallistaW')}     # the west-facing ballista is the east one turned round
FLAT = {'DESERT_SKULL', 'SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3'}
# the plains' drawings of the objects both biomes have
SHARED = {f: 'p17' + f[3:] for f in ('objBoulder1', 'objBoulder2', 'objBonePile', 'objStrangeObelisk', 'objTombstone', 'objBarrel', 'objCrate',
                                     'objSacks')}

def key_of(file): return 'd17' + file[3:]
# toned down toward grey (1 keeps the drawing's own colour): the workshop tent's red stripes were louder than anything on the plains
SAT = {'FORT_CRAFT_TENT': 0.72}
# a little darker: the bleached bones were the brightest thing on the screen
DIM = {'GREAT_SKELETON': 0.9, 'DESERT_SKULL': 0.9,
       'MEDIUM_CACTUS_1': 0.9, 'SMALL_CACTUS_1': 0.9}       # (the cacti, a touch darker than drawn: the sand round them is dark)

# drawn standing on a pad of pale painted sand (with a dark rim), which comes off: the tan pixels flooded from the drawing's foot (sand_pad)
PADS = {'MEDIUM_CACTUS_1', 'SMALL_CACTUS_1', 'ALOE_PLANT'}

def sand_pad(a, depth=12, lum_min=120):
    """the painted sand at a drawing's foot: bright tan pixels (not green, not grey) flooded from its lowest three rows, within `depth` rows"""
    from collections import deque
    al = a[..., 3] > 0; rgb = a[..., :3].astype(float); L = rgb @ [0.3, 0.59, 0.11]; mx, mn = rgb.max(2), rgb.min(2)
    ok = al & (L > lum_min) & (rgb[..., 0] >= rgb[..., 1]) & (rgb[..., 1] >= rgb[..., 2]) & ((mx - mn) / np.maximum(mx, 1) > 0.12)
    bot = np.nonzero(al.any(1))[0].max(); ok[:bot - depth] = False
    m = np.zeros_like(al); q = deque()
    for y in range(bot - 2, bot + 1):
        for x in np.nonzero(ok[y])[0]: m[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for Y, X in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= Y < a.shape[0] and 0 <= X < a.shape[1] and ok[Y, X] and not m[Y, X]: m[Y, X] = True; q.append((Y, X))
    return m

# the sand castle's drifts were far brighter than the ground's sand, though the same hue: their brights are pressed down (a tone curve on
# luminance) so the drifts come out as light as the sand drifts' (DUNES) crests, and the walls keep a little lift (the pebbles had it too,
# until they were redrawn on d_small without their pale sand)
TONE = {'SAND_CASTLE': ((0, 0), (100, 94), (150, 122), (195, 140), (255, 175))}

def tone(a, pts):
    rgb = a[..., :3].astype(float); L = rgb @ [0.3, 0.59, 0.11]
    xs, ys = zip(*pts); rgb *= (np.interp(L, xs, ys) / np.maximum(L, 1))[..., None]
    a[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    return a

# drawn lying on a painted patch of pale grey ground (a shadow), which comes off: grey (saturation under 0.1), neither dark nor white
UNPATCH = {'GREAT_SKELETON'}

def unpatch(a):
    rgb = a[..., :3].astype(float); mx, mn = rgb.max(2), rgb.min(2); L = rgb.mean(2)
    a[(a[..., 3] > 0) & ((mx - mn) / np.maximum(mx, 1) < 0.1) & (L > 140) & (L < 200), 3] = 0
    return a

# near-white specks of painted ground left at a drawing's foot (round a tent's pegs, under a barricade): grey-white pixels in its lowest
# third come off. Not for the things that are white themselves (bones, salt)
SPECKS = {o for o in SPECS if o.startswith('FORT_')} | {'WOODEN_CHEST', 'CRATE_SACK', 'MEDIUM_CACTUS_1', 'SMALL_CACTUS_1', 'SAND_CASTLE'}

def unspeck(a):
    ys = np.nonzero(a[..., 3].any(1))[0]
    if not len(ys): return a
    rgb = a[..., :3].astype(float); mx, mn = rgb.max(2), rgb.min(2)
    low = np.zeros(a.shape[:2], bool); low[ys.max() - (ys.max() - ys.min()) // 3:] = True
    a[low & (a[..., 3] > 0) & (rgb.mean(2) > 160) & ((mx - mn) / np.maximum(mx, 1) < 0.12), 3] = 0
    return a

def unstray(a):
    """drop a small piece below a gap of 8+ empty rows (a scrap of the sheet's next slot): the cast shadow starts from the lowest pixel"""
    while True:
        rows = np.nonzero(a[..., 3].any(1))[0]
        if len(rows) < 2: return a
        gaps = np.nonzero(np.diff(rows) >= 9)[0]
        if not len(gaps): return a
        cut = rows[gaps[-1]] + 1
        if (a[cut:, :, 3] > 0).sum() > 0.05 * (a[..., 3] > 0).sum(): return a
        a[cut:, :, 3] = 0; print('  dropped a stray piece below row', cut)

def desaturate(im, k):
    a = np.asarray(im).astype(float).copy(); L = (a[..., :3] @ [0.3, 0.59, 0.11])[..., None]
    a[..., :3] = L + (a[..., :3] - L) * k
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def prep(oid, raw):
    """a drawing, hard-edged, cropped, lifted like the terrain (x 1.3 + 8) and placed in its frame"""
    _, fw, fh, stand, _ = SPECS[oid]
    a = np.asarray(raw.convert('RGBA')).copy(); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
    if oid in UNPATCH: a = unpatch(a)
    if oid in SPECKS: a = unspeck(a)
    if stand != 'ground': a = unstray(a)
    if oid in PADS: a[sand_pad(a), 3] = 0
    if oid in TONE: a = tone(a, TONE[oid])
    im = Image.fromarray(a)
    if im.height >= 96 or oid in UNPATCH: im = R.despeckle(im)
    im = R.lighten(im.crop(im.getbbox()))
    if oid in SAT: im = desaturate(im, SAT[oid])
    if oid in DIM:
        b = np.asarray(im).copy(); b[..., :3] = (b[..., :3] * DIM[oid]).astype(np.uint8); im = Image.fromarray(b)
    pad = 0 if stand == 'ground' else stand
    k = min(1.0, fw / im.width, (fh - pad) / im.height)
    if k < 1: im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.NEAREST); print('  shrunk', oid, round(k, 2))
    out = Image.new('RGBA', (fw, fh))
    y = (fh - im.height) // 2 if stand == 'ground' else fh - pad - im.height
    out.alpha_composite(im, ((fw - im.width) // 2, y))
    return out

# the sand pickups: little drifts of wind-blown sand drawn in code from the desert sand's own colour (ground.py SAND), so they are the ground
# heaped up, not specks on it: a low rounded heap lit on its left slope, shaded on its lee, a bright crest
DUNES = {'objSandDune1': (20, 8, 0.4, 1), 'objSandDune2': (15, 6, 0.55, 2), 'objSandDune3': (24, 9, 0.45, 3)}   # width, height, crest across, seed

def dune(w, h, cx, seed):
    import importlib.util                                # (by path: the plains' ground.py is 'ground' on this path)
    s = importlib.util.spec_from_file_location('desert_ground', f'{D}/ground.py'); g = importlib.util.module_from_spec(s); s.loader.exec_module(g)
    base = np.array(g.SAND, float); rng = np.random.default_rng(seed)
    out = np.zeros((32, 32, 4), np.uint8); x0, y0 = (32 - w) // 2, 16 - h // 2
    Y, X = np.mgrid[0:h + 2, 0:w]
    u = X / (w - 1)
    top = h * np.sqrt(np.clip(1 - ((u - 0.5) * 2) ** 2, 0, 1)) * 0.9       # a low rounded heap, its crest leaning with the wind
    inside = (h - Y) <= top
    crest = inside & ~np.roll(inside, 1, 0)
    lit = inside & (u < cx + (Y / h) * 0.15)
    f = np.where(lit, 1.16, 0.84)
    f = np.where(crest, 1.3, f)
    f = np.where(inside & (Y >= h - 1) & ~lit, 0.74, f)                     # the lee's foot, in its own shade
    f = f * (0.97 + 0.06 * rng.random(f.shape))
    for y, x in zip(*np.nonzero(inside)):
        if y0 + y < 32: out[y0 + y, x0 + x, :3] = np.minimum(255, base * f[y, x] * 1.3 + 8); out[y0 + y, x0 + x, 3] = 255
    return Image.fromarray(out)

def palisade(logs):
    """the wall's 32 frames from the four stakes (desertFort.py's composition): frame n = N 1 + E 2 + S 4 + W 8 for the sides the wall goes on,
    + 16 for the logs in another order. A wall running W or E adds a stake on that side; one running N adds the next stake behind, half a cell up."""
    logs = [np.asarray(l) for l in logs]; logs += [l[:, ::-1] for l in logs]
    W, H = 32, 96
    def stamp(c, log, x, dy):
        c.alpha_composite(Image.fromarray(np.ascontiguousarray(log)), (x, H - log.shape[0] - dy)) if x >= 0 else \
            c.alpha_composite(Image.fromarray(np.ascontiguousarray(log[:, -x:])), (0, H - log.shape[0] - dy))
    orders = ([0, 1, 2, 3, 5], [6, 7, 4, 5, 1])
    sheet = Image.new('RGBA', (W * 32, H))
    for v in range(2):
        for conn in range(16):
            o = orders[v]; c = Image.new('RGBA', (W, H)); n, e, s_, w = conn & 1, conn & 2, conn & 4, conn & 8
            if n: stamp(c, logs[o[3]], 10, 16)
            if not ((n or s_) and not (e or w)):
                if w: stamp(c, logs[o[0]], -1, 0)
                if e: stamp(c, logs[o[2]], 21, 0)
            stamp(c, logs[o[1]], 10, 0)
            sheet.alpha_composite(c, ((v * 16 + conn) * W, 0))
    return sheet

def wall_into(gate, pal):
    """the gate with the palisade running on into it: a straight run of the wall (frame E + W) behind its outer cells, so the wall's last
    stake meets the gate tower (the drawing stops a few pixels short of its cells' edges, which left a gap of sand on each side)"""
    run = pal.crop((10 * 32, 0, 11 * 32, 96)); out = Image.new('RGBA', gate.size)
    for x in (0, gate.width - 32): out.alpha_composite(run, (x, gate.height - 96))
    out.alpha_composite(gate); return out

def install():
    os.makedirs(DST, exist_ok=True); os.makedirs(PICKS_DIR, exist_ok=True)
    art, made, files = dict(SHARED), {}, {}
    for oid, picks in PICKS.items():
        ims = []
        for i, p in enumerate(picks):
            kept = f'{PICKS_DIR}/{oid}' + (f'_{i + 1}' if i else '') + '.png'
            if not os.path.exists(f'{L.OUT}/{p}.png'): raw = Image.open(kept); print('  (not drawn yet, the kept one:', p, ')')   # a sheet still drawing
            else: raw = Image.open(f'{L.OUT}/{p}.png'); raw.save(kept)
            ims.append(prep(oid, raw))
        made[oid] = ims
    logs = [im.crop(im.getbbox()) for im in made['FORT_STAKE']]
    pal = palisade(logs)
    made['FORT_GATE'] = [wall_into(im, pal) for im in made['FORT_GATE']]
    for oid, ims in made.items():
        if oid == 'FORT_STAKE': continue
        base = SPECS[oid][0]
        names = [base + (f'_{i + 1}' if i else '') for i in range(len(ims))]
        for n, im in zip(names, ims): im.save(f'{DST}/{n}.png'); files[key_of(n)] = n
        art[base] = [key_of(n) for n in names] if len(names) > 1 else key_of(names[0])
    for oid, (src, base) in MIRROR.items():
        made[src][0].transpose(Image.FLIP_LEFT_RIGHT).save(f'{DST}/{base}.png'); files[key_of(base)] = base; art[base] = key_of(base)
    # the palisade from the four stakes (cut to the stake itself, standing on the frame's bottom row)
    pal.save(f'{DST}/objFortPalisade.png'); files['d17FortPalisade'] = 'objFortPalisade'; art['objFortPalisade'] = 'd17FortPalisade'
    for base, args in DUNES.items():
        dune(*args).save(f'{DST}/{base}.png'); files[key_of(base)] = base; art[base] = key_of(base)
    # main.js: each key loaded beside the old sheet's; what is no longer made goes
    main = open(f'{ROOT}/frontend/src/main.js').read()
    main = '\n'.join(l for l in main.split('\n') if not (re.match(r"\s+d17\w+: '\./assets/mapObjects/desert17/", l) and l.split(':')[0].strip() not in files))
    for k, n in sorted(files.items()):
        if f'    {k}:' in main: continue
        old = re.sub(r'_\d+$', '', n)
        main, c = re.subn(rf"(\n\s*{old}: [^\n]*\n)", lambda m: m.group(1) + f"    {k}: './assets/mapObjects/desert17/{n}.png',\n", main, count=1)
        assert c, n
    open(f'{ROOT}/frontend/src/main.js', 'w').write(main)
    for f in os.listdir(DST):
        if key_of(f[:-4]) not in files: os.remove(f'{DST}/{f}'); print('removed', f)
    biome_art.write('DESERT', art, [key_of(SPECS[o][0]) for o in FLAT] + [key_of(b) for b in DUNES])
    print(len(files), 'desert drawings installed')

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
    elif cmd == 'install': install(); sys.path.insert(0, f'{D}/..'); import crisp; crisp.apply()   # (then whatever it wrote soft made crisp: crisp.py)
    else: print(__doc__)
