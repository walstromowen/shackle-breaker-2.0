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
# small things low on the ground that are sized by the chart, not by FLAT: no shadow either (the renderer darkens their bottoms)
LOW = {"TULIPS_RED", "TULIPS_WHITE", "TULIPS_ORANGE", "HEALING_HERB", "INVIGORATING_HERB", "ILLUMINATING_HERB", "AFTERMATH_REMAINS"}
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
HOUSE = "seen straight from the front, face-on, flat front wall parallel to the viewer, no perspective: "
# OID: file (current art, also the reference), gen canvas (w, h), frame cells (w, h), hitbox centre (cells from the object's left), ground?, accents,
# style, text, seeds, dw (the definition's width in cells, when the frame is wider)
S = lambda file, gen, frame=(1, 1), hx=0.5, ground=False, acc=(), style=WILD, text='', seeds=(17,), dw=None, outline=True, pad=3, strip=True, like=None: dict(
    file=file, gen=gen, frame=frame, hx=hx, dw=dw or frame[0], outline=outline, pad=pad, strip=strip, like=like, ground=ground, acc=acc, style=style, text=text, seeds=seeds)
SPECS = {
    # trees and big things (frames may be taller than the definition: the renderer draws the whole image, rising above its cells)
    'OAK_TREE_1': S('objOakTree1', (112, 136), (4, 5), 1.5, acc=('leaf',), seeds=(31, 32, 33, 34), dw=3,
                    text="a large old oak tree in full leaf: a thick gnarled brown trunk with roots, a broad dense rounded crown of dark dull olive-green "
                         "leaf clumps that covers every branch, no bare or dead branches, nothing sticking out of the leaves"),
    'PINE_TREE': S('objPineTree', (64, 144), (2, 5), 1.0, acc=('pine',), seeds=(17, 18, 19),
                   text="a tall dark pine tree: a narrow conical crown of drooping dark blue-green needle layers, a short brown trunk at the bottom"),
    # three of each tree, all much alike: the pick and two drawn after it (VARIANTS)
    'OAK_V': S('objOakTree1', (112, 136), (4, 5), 1.5, acc=('leaf',), seeds=(41, 42, 43), dw=3, like='OAK_TREE_1',
               text="the same large oak tree in full leaf again, a slight variation: dense rounded crown of dark olive-green leaf clumps, no bare branches"),
    'PINE_V': S('objPineTree', (64, 144), (2, 5), 1.0, acc=('pine',), seeds=(41, 42, 43), like='PINE_TREE',
                text="the same tall dark pine tree again, a slight variation: narrow conical crown of drooping dark blue-green needle layers, short brown trunk"),
    'DEAD_V': S('objDeadTree', (96, 112), (3, 4), 1.5, seeds=(41, 42, 43), like='DEAD_TREE',
                text="the same gnarled dead leafless tree again, a slight variation: twisted trunk, exposed roots, dark bare branches"),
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
    'BOULDER_1': S('objBoulder1', (32, 32), text="a weathered grey boulder with dark cracks and a little dry moss", acc=('moss',)),
    'BOULDER_2': S('objBoulder2', (32, 32), text="a rounded rust-brown weathered boulder, cracked, a little lichen", acc=('moss',)),
    'COAL_DEPOSIT': S('objCoalDeposit', (32, 32), acc=('coal',), text="a grey rock with black shiny lumps of coal in it"),
    'COPPER_ORE_DEPOSIT': S('objCopperOreDeposit', (32, 32), acc=('copper',), text="a grey rock with veins of copper ore: orange-brown metal flecks and green verdigris"),
    'TIN_ORE_DEPOSIT': S('objTinOreDeposit', (32, 32), acc=('tin',), text="a grey rock with veins of tin ore: pale silvery-grey metal flecks"),
    'TREE_STUMP': S('objTreeStump', (32, 32), text="a small old cut tree stump with roots, its pale cut top showing rings"),
    'COTTON_PLANT': S('objCottonPlant', (32, 32), acc=('cotton',), text="a small wild cotton plant: a bushy stem with dry leaves and fluffy off-white cotton bolls"),
    # small plants (16 px canvas, ~11 px)
    'HEALING_HERB': S('objHealingHerb', (32, 32), ground=True, acc=('blood', 'sick'), text="a small leafy herb bush with sage-green leaves and clusters of bright red berries"),
    'INVIGORATING_HERB': S('objInvigoratingHerb', (32, 32), ground=True, acc=('sick',), text="a small leafy herb with broad jagged bright sage-green leaves and pale veins"),
    'ILLUMINATING_HERB': S('objIlluminatingHerb', (32, 32), ground=True, acc=('glow', 'sick'), text="a small herb with pale glowing yellow bulb flowers on thin stems"),
    # (the tulips on a smaller canvas than the other plants: a little clump, not a bush)
    'TULIPS_RED': S('objTulipsRed', (24, 24), ground=True, seeds=(17, 18), acc=('blood', 'sick'), text="a small clump of three wilted dark red tulips with green leaves"),
    'TULIPS_WHITE': S('objTulipsWhite', (24, 24), ground=True, seeds=(17, 18), acc=('bone', 'sick'), text="a small clump of three wilted off-white tulips with green leaves"),
    'TULIPS_ORANGE': S('objTulipsOrange', (24, 24), ground=True, seeds=(17, 18), acc=('rust', 'sick'), text="a small clump of three wilted rust-orange tulips with green leaves"),
    # flat ground things (16 px canvas)
    'SMALL_ROCKS_1': S('objSmallRocks1', (32, 32), ground=True, text="three small grey pebbles lying on the ground"),
    'SMALL_ROCKS_2': S('objSmallRocks2', (32, 32), ground=True, text="a few small flat grey stones lying together"),
    'SMALL_ROCKS_3': S('objSmallRocks3', (32, 32), ground=True, text="a small pile of grey pebbles"),
    'FLINT_ROCK': S('objFlintRock', (16, 16), ground=True, acc=('flint',), text="a small dark blue-grey flint stone with a sharp chipped edge"),
    'STICK': S('objStick', (16, 16), ground=True, text="a single short dry brown stick lying on the ground"),
    # grass tufts sit on nearly every cell: no outline, in the grass's own light dry colours, so they texture the ground and do not speckle it
    'GRASS_COVERAGE_1': S('objGrassCoverage1', (16, 16), ground=True, outline=False, acc=('glow',), text="a small tuft of thin pale dry yellow-olive grass blades, light colours only"),
    'GRASS_COVERAGE_2': S('objGrassCoverage2', (16, 16), ground=True, outline=False, acc=('glow',), text="a small sparse tuft of thin pale straw-coloured dry grass, light colours only"),
    'GRASS_COVERAGE_3': S('objGrassCoverage3', (16, 16), ground=True, outline=False, acc=('glow',), text="two tiny pale dry grass sprigs, light olive and straw colours only"),
    # the village: buildings fill their frames (their hitboxes and door gaps are the definitions'); a front's door is in the middle
    # (column 2, where the door object stands: its frames are cut from the house's own door, see doors())
    'ABANDONED_HOUSE_1': S('objAbandonedHouse1', (160, 160), (5, 5), 2.5, style=TOWN, pad=0, strip=False, acc=('canvas',), seeds=(17, 18, 19),
        text=f"{HOUSE}an abandoned timber-framed cottage, its gable end facing us: a steep sagging thatched roof with holes and a crooked stone chimney, "
             "dark timber and grimy plaster walls, boarded-up windows left and right, one dark wooden door at the bottom centre of the wall"),
    'ABANDONED_HOUSE_1_LEFT': S('objAbandonedHouse1Left', (160, 160), (5, 5), 2.5, style=TOWN, pad=0, strip=False, acc=('canvas',), seeds=(17, 18),
        text=f"{HOUSE}an abandoned timber cottage with its long side facing us: a long sagging thatched roof, its ridge running left to right, "
             "a stone chimney at the left end, a wall of dark vertical planks with two small boarded-up windows, no door"),
    'ABANDONED_STONE_HOUSE': S('objAbandonedStoneHouse', (160, 160), (5, 5), 2.5, style=TOWN, pad=0, strip=False, acc=('canvas', 'moss'), seeds=(17, 18, 19),
        text=f"{HOUSE}an abandoned cottage, its gable end facing us: a steep sagging mossy thatched roof with holes and a stone chimney, "
             "rough grey fieldstone lower walls with dark timber and plaster above, broken windows left and right, one dark wooden door at the bottom centre"),
    'ABANDONED_STONE_HOUSE_LEFT': S('objAbandonedStoneHouseLeft', (160, 160), (5, 5), 2.5, style=TOWN, pad=0, strip=False, acc=('canvas', 'moss'), seeds=(17, 18),
        text=f"{HOUSE}an abandoned cottage with its long side facing us: a long mossy thatched roof, ridge running left to right, a stone chimney at the "
             "left end, rough grey fieldstone walls with two small broken windows, no door"),
    'ABANDONED_SMITHY': S('objAbandonedSmithy', (160, 160), (5, 5), 2.5, style=TOWN, pad=0, strip=False, acc=('rust', 'tin'), seeds=(17, 18, 19),
        text=f"{HOUSE}an abandoned village smithy, its gable end facing us: a steep dark slate roof, a tall stone chimney, heavy grey stone walls, "
             "a window with a faint orange forge glow on the left, a wooden shutter on the right, one dark wooden door at the bottom centre"),
    'ABANDONED_SMITHY_LEFT': S('objAbandonedSmithyLeft', (160, 160), (5, 5), 2.5, style=TOWN, pad=0, strip=False, acc=('rust', 'tin'), seeds=(17, 18),
        text=f"{HOUSE}an abandoned smithy with its long side facing us: a long dark slate roof, ridge running left to right, a tall stone chimney at "
             "the left end, heavy grey stone walls with two small shuttered windows, no door"),
    'CRAFTING_HOUSE': S('objCraftingHouse', (224, 192), (7, 6), 2.5, style=TOWN, pad=0, strip=False, acc=('canvas',), seeds=(17, 18, 19),
        text=f"{HOUSE}a large old two-gabled timber workshop house: a big thatched gable on the left with a stone chimney and a smaller gable on "
             "the right, dark timber and grimy plaster walls, shuttered windows, one dark wooden door at the bottom of the left part, near its middle"),
    'CRAFTING_HOUSE_LEFT': S('objCraftingHouseLeft', (192, 192), (6, 6), 3.0, style=TOWN, pad=0, strip=False, acc=('canvas',), seeds=(17, 18, 19),
        text=f"{HOUSE}a large old timber workshop house with its long side facing us: a long thatched roof, ridge running left to right, a stone "
             "chimney at the left end, dark timber and grimy plaster walls with shuttered windows, no door"),
    'STABLE': S('objStable', (256, 160), (8, 5), 4.0, style=TOWN, pad=0, strip=False, acc=('canvas',), seeds=(17, 18, 19),
        text=f"{HOUSE}a long old wooden stable, its long side facing us: a long sagging thatched roof, ridge left to right, a small stone chimney, "
             "a row of four stall half-doors of dark planks along the front, straw on the ground"),
    'BARREL': S('objBarrel', (32, 32), style=TOWN, text="an old wooden barrel with rusted iron hoops, standing upright"),
    'CRATE': S('objCrate', (32, 32), style=TOWN, seeds=(31, 32),
               text="a battered wooden crate, planks split, seen from above at a three-quarter top-down angle: its plank lid on top clearly "
                    "visible as well as its front side, like a crate in a top-down game"),
    'SACKS': S('objSacks', (32, 32), style=TOWN, acc=('canvas',), text="a tied burlap grain sack slumped on the ground, patched and dirty"),
    'STANDING_TORCH': S('objStandingTorch', (32, 64), (1, 2), style=TOWN, acc=('rust', 'glow'), seeds=(17, 18),
        text="a tall iron torch brazier on a tripod of thin legs, a small fire burning orange in its basket at the top"),
    'PECULIAR_SCARECROW': S('objScarecrow', (48, 48), (2, 2), 1.0, acc=('canvas',), seeds=(17, 18),
        text="a creepy scarecrow on a wooden post: a sackcloth head with a stitched face, a tattered black hat and coat, arms out on a crossbar"),
    'TOMBSTONE': S('objTombstone', (32, 32), acc=('moss',), text="an old weathered grey tombstone, rounded top, cracked, a little moss"),
    # the graveyard and battlefield
    'BONE_PILE': S('objBonePile', (16, 16), ground=True, acc=('bone',), text="a small heap of old bones and a skull on the ground"),
    'AFTERMATH_REMAINS': S('objAftermath', (32, 32), acc=('bone', 'tin'), text="a dented iron helmet and a broken sword lying on a few bones"),
    'FALLEN_A': S('fallen_soldiers/objFallenSoldier1', (32, 32), (2, 2), 1.0, acc=('tin', 'blood'),
        text="a dead armoured soldier slumped sitting on the ground, head bowed, a broken sword beside him"),
    'FALLEN_B': S('fallen_soldiers/objFallenSoldier7', (32, 32), (2, 2), 1.0, acc=('tin', 'blood'),
        text="a dead soldier in dented iron armour lying on his side on the ground, a cracked shield by him"),
    'FALLEN_C': S('fallen_soldiers/objFallenSoldier12', (32, 32), (2, 2), 1.0, acc=('tin', 'blood', 'canvas'),
        text="a dead soldier in a torn tabard and mail lying face down on the ground, a spear across him"),
}
# small things are drawn on the full 32 px canvas and never resampled: below about a metre, true scale leaves too few pixels for any
# detail, so they keep the old art's resolution (about 24-30 px) instead of the chart's height
# (none left: the lineup's 'size' sheet draws the small things at the chart's height, so none is left to fill its box)
NATIVE = set()
# installed from another object's drawing: mirrored (a house's other side), or a fallen soldier from one of the three pools
MIRROR = {'CRAFTING_HOUSE_RIGHT': 'CRAFTING_HOUSE_LEFT', 'ABANDONED_HOUSE_1_RIGHT': 'ABANDONED_HOUSE_1_LEFT', 'ABANDONED_STONE_HOUSE_RIGHT': 'ABANDONED_STONE_HOUSE_LEFT',
          'ABANDONED_SMITHY_RIGHT': 'ABANDONED_SMITHY_LEFT'}
FILE_OF = {'CRAFTING_HOUSE_RIGHT': 'objCraftingHouseRight', 'ABANDONED_HOUSE_1_RIGHT': 'objAbandonedHouse1Right', 'ABANDONED_STONE_HOUSE_RIGHT': 'objAbandonedStoneHouseRight',
           'ABANDONED_SMITHY_RIGHT': 'objAbandonedSmithyRight', **{f'FALLEN_SOLDIER_{i}': f'fallen_soldiers/objFallenSoldier{i}' for i in range(1, 16)}}
GROUPS = {'trees': ['OAK_TREE_1', 'PINE_TREE', 'DEAD_TREE'], 'big': ['STRANGE_OBELISK', 'CAVE_ENTRANCE', 'RUINED_CARRIAGE', 'DEER'],
          'rocks': ['BOULDER_1', 'BOULDER_2', 'COAL_DEPOSIT', 'COPPER_ORE_DEPOSIT', 'TIN_ORE_DEPOSIT', 'TREE_STUMP', 'COTTON_PLANT'],
          'plants': ['HEALING_HERB', 'INVIGORATING_HERB', 'ILLUMINATING_HERB', 'TULIPS_RED', 'TULIPS_WHITE', 'TULIPS_ORANGE'],
          'ground': ['SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3', 'FLINT_ROCK', 'STICK', 'GRASS_COVERAGE_1', 'GRASS_COVERAGE_2', 'GRASS_COVERAGE_3'],
          'houses': ['ABANDONED_HOUSE_1', 'ABANDONED_HOUSE_1_LEFT', 'ABANDONED_STONE_HOUSE', 'ABANDONED_STONE_HOUSE_LEFT', 'ABANDONED_SMITHY', 'ABANDONED_SMITHY_LEFT'],
          'halls': ['CRAFTING_HOUSE', 'CRAFTING_HOUSE_LEFT', 'STABLE'],
          'props': ['BARREL', 'CRATE', 'SACKS', 'STANDING_TORCH', 'PECULIAR_SCARECROW', 'TOMBSTONE', 'BONE_PILE', 'AFTERMATH_REMAINS'],
          'fallen': ['FALLEN_A', 'FALLEN_B', 'FALLEN_C']}
# the chosen option of each object (out/<OID>/<n>.png); provisional until the user picks
# a list: several drawings of the object, one chosen per cell (biomeArt.js); a tuple: from another object's options (a pool, a variant run)
PICKS = {'OAK_TREE_1': [7, 14, 12], 'PINE_TREE': [9, ('PINE_V', 1), ('PINE_V', 10)], 'DEAD_TREE': [9, ('DEAD_V', 10), ('DEAD_V', 12)], 'STRANGE_OBELISK': 6, 'RUINED_CARRIAGE': 2, 'DEER': 34,
         'BOULDER_1': 209, 'BOULDER_2': 210, 'COAL_DEPOSIT': 7, 'COPPER_ORE_DEPOSIT': 35, 'TIN_ORE_DEPOSIT': 11, 'TREE_STUMP': 5, 'COTTON_PLANT': 5,
         'HEALING_HERB': 2, 'INVIGORATING_HERB': 7, 'ILLUMINATING_HERB': 51, 'TULIPS_RED': 33, 'TULIPS_WHITE': 42, 'TULIPS_ORANGE': 101,
         'SMALL_ROCKS_1': 3, 'SMALL_ROCKS_2': 13, 'SMALL_ROCKS_3': 16, 'FLINT_ROCK': 9, 'STICK': 44,
         'GRASS_COVERAGE_1': 34, 'GRASS_COVERAGE_2': 23, 'GRASS_COVERAGE_3': 16,
         'ABANDONED_HOUSE_1': 4, 'ABANDONED_HOUSE_1_LEFT': 6, 'ABANDONED_STONE_HOUSE': 3, 'ABANDONED_STONE_HOUSE_LEFT': 4,
         'ABANDONED_SMITHY': 6, 'ABANDONED_SMITHY_LEFT': 4, 'CRAFTING_HOUSE': 1, 'CRAFTING_HOUSE_LEFT': 3, 'STABLE': 2,
         'BARREL': 20, 'CRATE': 65, 'SACKS': 6, 'STANDING_TORCH': 28, 'TOMBSTONE': 10,
         'BONE_PILE': 10, 'AFTERMATH_REMAINS': 20}
# (the fallen legionaries and the scarecrow keep their old art, by choice; their redrawn options: FALLEN_A/B/C, PECULIAR_SCARECROW)
# the redraw at the characters' density (unified/rebuild.py) picks from its own pools, <OID>_HF, when its picks are there
if os.path.exists(f'{D}/picks_house.json'):
    for _o, _v in json.load(open(f'{D}/picks_house.json')).items():
        _v = [tuple(x) for x in _v]; PICKS[_o] = _v if len(_v) > 1 else _v[0]

def gen(oid):
    s = SPECS[oid]; os.makedirs(f'{OUT}/{oid}', exist_ok=True)
    pal = PAL + [c for a in s['acc'] for c in ACCENT[a]]
    # a variant is drawn after the picked drawing (picks/<like>.png): the same tree again, a little different
    ref = Image.open(f"{D}/picks/{s['like']}.png" if s['like'] else f"{OBJ}/{s['file']}.png").convert('RGBA')
    use = ('the tree to draw again: the same kind, shape, size, colours and style, with small differences in its branches and leaves'
           if s['like'] else 'what the object is only; not its colours, size or drawing style')
    n = len([f for f in os.listdir(f'{OUT}/{oid}') if f.endswith('.png')])
    for seed in s['seeds']:
        look = LOOK if s['outline'] else LOOK.replace(', a dark outline', ', no outline')
        body = {'description': f"{s['text']}. {look}", 'image_size': {'width': s['gen'][0], 'height': s['gen'][1]}, 'no_background': True, 'seed': seed,
                'style_image': {'image': img(s['style']), 'size': {'width': 128, 'height': 128}},
                'style_options': {'color_palette': False, 'outline': s['outline'], 'detail': True, 'shading': True},
                'target_palette': {'colors': pal, 'name': 'look17'},
                'reference_images': [{'image': img(ref), 'size': {'width': ref.width, 'height': ref.height},
                                      'usage_description': use}]}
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

def chart(oid):
    oid = SPECS.get(oid, {}).get('like') or oid     # a variant pool is sized like the tree it copies
    return target_px('FALLEN_SOLDIER' if oid.startswith('FALLEN') else oid)

# the foliage brought to the plains' tone (the grass on screen is hue 0.17, saturation 0.30): a hue shift, saturation and value
# factors on the leaves only (green or teal pixels), the bark untouched. Measured on screen beside the grass.
LEAF_TONE = {'OAK_TREE_1': (-0.02, 0.88, 0.95), 'PINE_TREE': (-0.26, 1.08, 0.86)}

def is_leaf(a):
    """green or teal pixels of an RGBA array (bark, wood and stone are browns and greys)"""
    rgb = a[..., :3].astype(float) / 255; mx = rgb.max(2); mn = rgb.min(2); d = np.maximum(mx - mn, 1e-6)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    return (a[..., 3] > 0) & (h > 0.13) & (h < 0.6) & (s > 0.18)

def leaf_tone(im, dh, ks, kv):
    import colorsys
    a = np.asarray(im).copy(); m = is_leaf(a)
    for y, x in zip(*np.nonzero(m)):
        h, s, v = colorsys.rgb_to_hsv(*(a[y, x, :3] / 255))
        a[y, x, :3] = np.round(np.array(colorsys.hsv_to_rgb((h + dh) % 1, min(1, s * ks), min(1, v * kv))) * 255)
    return Image.fromarray(a)

def prep(oid, raw, clean=True):
    """raw option -> (frame image, info): cleaned, lifted, sized and placed in the object's frame.
    clean=False skips stripping painted ground and shadow (a lineup drawing has none, and the strip took a pine's brown trunk for ground)"""
    s = SPECS[oid]
    im = raw.convert('RGBA')
    a = np.asarray(im).copy(); a[a[..., 3] < 128, 3] = 0; a[a[..., 3] >= 128, 3] = 255; im = Image.fromarray(a)   # hard alpha
    if s['strip'] and clean:
        if not s['ground']: im, _ = strip_ground(im)
        im, _ = strip_painted_shadow(im)
    if im.height >= 96: im = despeckle(im)
    bb = im.getbbox()
    if not bb: return None, {}
    im = lighten(im.crop(bb))
    if oid in LEAF_TONE: im = leaf_tone(im, *LEAF_TONE[oid])
    if not s['outline']: im = onto_grass(im)
    tgt = None if oid in NATIVE else chart(oid)
    fw, fh = s['frame'][0] * 32, s['frame'][1] * 32
    k = 1.0
    if tgt and oid not in FLAT and im.height / tgt > 1.12: k = tgt / im.height   # only ever made smaller: a fractional enlargement would
    # double some pixels (generate on a bigger canvas instead); flat things keep their 16 px canvas drawing
    k = min(k, fw / im.width, (fh - s['pad']) / im.height)
    if k != 1.0: im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.NEAREST)
    out = Image.new('RGBA', (fw, fh))
    cx = s['hx'] * 32 + (fw - s['dw'] * 32) / 2     # the renderer centres a frame wider than the object's cells on them
    x = int(round(cx - im.width / 2)); x = max(0, min(fw - im.width, x))
    y = (fh - im.height) // 2 if s['ground'] else fh - s['pad'] - im.height
    out.alpha_composite(im, (x, y))
    if oid in TUCK: out = tuck_foot(out, int(cx - TUCK[oid] * 16), int(cx + TUCK[oid] * 16), fh - 32)
    return out, {'h': im.height, 'k': round(k, 2), 'tgt': tgt}

# a tree whose foot spreads wider than the cells that block (its hitbox, cells wide): its roots pulled in to them (tuck_foot). None now: the
# oak's and dead tree's roots spread as drawn, and the game draws them under whoever walks beside the tree (mapObjectDefinitions.js rootBand)
TUCK = {}

def tuck_foot(im, x0, x1, top):
    """the rows from `top` down (the blocking row of cells) kept within x0..x1 (frame px), a pixel in from each side: the foot drawn again
    narrower, squeezed toward the middle of x0..x1, each row by as much as the widest row above it (so the squeeze only grows downward and
    the roots keep their shape, tapering into the trunk's own cell); a foot already inside is left alone"""
    a = np.asarray(im.convert('RGBA')).copy(); w = a.shape[1]; c = (x0 + x1 - 1) / 2; half = (x1 - x0) / 2 - 1.5
    reach = half
    for y in range(top, a.shape[0]):
        xs = np.nonzero(a[y, :, 3])[0]
        if len(xs): reach = max(reach, c - xs.min(), xs.max() - c)
        if reach <= half: continue
        s = half / reach; row = a[y].copy(); a[y] = 0
        for x in range(x0, x1):
            sx = int(round(c + (x - c) / s))
            if 0 <= sx < w: a[y, x] = row[sx]
    return Image.fromarray(a)

def despeckle(im, under=3):
    """drop loose specks of a pixel or two that float clear of a big drawing (trees)"""
    from scipy import ndimage
    a = np.asarray(im).copy()
    lab, n = ndimage.label(a[..., 3] > 0, structure=np.ones((3, 3)))
    sizes = np.bincount(lab.ravel())
    small = sizes < under; small[0] = False
    a[small[lab], 3] = 0
    return Image.fromarray(a)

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
        pk = PICKS.get(oid); pk = pk if isinstance(pk, list) else [pk] if pk is not None else []
        pk = [p for p in pk if p in raws]
        best = pk + [n for n in best if n not in pk][:per - len(pk)]
        rows.append((oid, [(n, prep(oid, raws[n])[0]) for n in best]))
    if not rows: return
    cw = max(max(im.width for _, im in r) for _, r in rows) + 8
    W = 40 + per * cw
    hs = [max(im.height for _, im in r) + 22 for _, r in rows]
    out = Image.new('RGBA', (W, sum(hs) + 4), (24, 24, 26, 255)); dr = ImageDraw.Draw(out)
    y = 4
    for (oid, r), h in zip(rows, hs):
        dr.text((4, y), f'{oid}  (chart {chart(oid)} px)' + ('  pick %s' % (PICKS[oid],) if oid in PICKS else ''), fill=(230, 220, 190))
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

def key_of(file): return 'p17' + file.split('/')[-1][3:]
EXTRA_ART = {}
# the door sheets: each door stands on the door cell of houses whose own drawing has its door painted there
DOORS = {'objHouseDoorWooden': ['ABANDONED_HOUSE_1', 'ABANDONED_STONE_HOUSE'], 'objBlacksmithDoor': ['ABANDONED_SMITHY', 'CRAFTING_HOUSE']}
FENCE_WOOD = [(38, 30, 27), (62, 48, 41), (84, 66, 55), (102, 80, 64), (120, 94, 72), (136, 108, 83)]   # the oak trunk's browns
WOOD = [(26, 25, 26), (41, 35, 33), (52, 45, 39), (64, 57, 47), (81, 73, 58), (94, 86, 74)]   # concept 17's fence, darkest to lightest

def door_rect(im):
    """the painted door on a house's door cell (x 64-96, its bottom 64 rows): from its foot up to the pale wall above it, and out to the
    pale wall either side (a door's dark ledges and planks stop a grown patch early). Falls back to the grown patch on a wall that is not pale."""
    a = np.asarray(im).astype(int); h = a.shape[0]
    L = np.where(a[..., 3] > 0, a[..., :3].mean(2), -1)
    PALE = 130
    rowmean = lambda y: L[y, 70:88][L[y, 70:88] >= 0].mean() if (L[y, 70:88] >= 0).any() else 0
    top = next((y + 1 for y in range(h - 2, h - 65, -1) if rowmean(y) > PALE), None)
    if top is not None and h - top >= 20:
        band = L[top + 3: top + (h - top) // 2]                  # the door's upper half: wall beside it, not the footing
        col = lambda x: band[:, x][band[:, x] >= 0].mean() if (band[:, x] >= 0).any() else 0
        left = next((x + 1 for x in range(78, 59, -1) if col(x) > PALE), 64); right = next((x for x in range(80, 101) if col(x) > PALE), 96)
        return max(64, left), h - top, min(96, right)
    return door_rect_grown(a, h)

def door_rect_grown(a, h):
    seed = a[h - 6, 78:83, :3].mean(0)
    from collections import deque
    seen = np.zeros(a.shape[:2], bool); q = deque([(78, h - 6)]); seen[h - 6, 78] = True; box = [78, h - 6, 78, h - 6]
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 64 <= nx < 96 and h - 64 <= ny < h and not seen[ny, nx] and a[ny, nx, 3] > 0 and np.abs(a[ny, nx, :3] - seed).sum() < 70:
                seen[ny, nx] = True; q.append((nx, ny))
                box = [min(box[0], nx), min(box[1], ny), max(box[2], nx), max(box[3], ny)]
    return max(64, box[0] - 1), h - box[1] + 1, min(96, box[2] + 2)    # (left, height above the frame's foot, right)

# a stump for each kind of tree, cut from that tree's own drawing: its trunk and roots up to the cut, so it has the trunk's very width and bark,
# and an axe-cut face on top (light heartwood in rings, the pith, a crack), lit from the upper left like everything else.
# The cut is just above the root flare, where the trunk is narrowest (oak 23 px, pine 12, dead 18), measured on the bark only.
# (tree drawn, cut height above its foot, frame width, where the trunk's middle goes in that frame, face colours: outline, rim, ring, wood, light)
STUMPS = {
    'objOakStump': ('OAK_TREE_1_2', 22, 64, 32, [(38, 30, 27), (92, 70, 56), (124, 96, 70), (152, 120, 86), (172, 140, 100)]),
    # the pine's stump stands on the left of its two cells (where the cut pine's hitbox began): the trunk's middle is that cell's right edge
    'objPineStump': ('PINE_TREE', 16, 64, 48, [(38, 30, 27), (96, 74, 58), (138, 110, 76), (166, 138, 96), (184, 158, 112)]),
    'objDeadStump': ('DEAD_TREE', 18, 32, 18, [(34, 30, 28), (84, 76, 66), (112, 102, 88), (136, 126, 110), (154, 144, 126)]),
}

def stump(tree, hc, fw, mx, pal):
    a = np.asarray(tree).copy(); op = (a[..., 3] > 0) & ~is_leaf(a)       # the bark only: low branches and leaves never widen a stump
    H, W = op.shape; bot = np.nonzero(op.any(1))[0].max(); yc = bot - hc
    xs = np.nonzero(op[yc])[0]; c = xs[np.argmin(abs(xs - W // 2))]
    l = r = c
    while l > 0 and op[yc, l - 1]: l -= 1
    while r < W - 1 and op[yc, r + 1]: r += 1
    from scipy import ndimage
    keep = op.copy(); keep[:yc] = False                      # the trunk and roots below the cut, joined to the trunk
    lab, _ = ndimage.label(keep, structure=np.ones((3, 3))); keep = lab == lab[yc, c]
    cx, rx = (l + r) / 2, (r - l + 1) / 2; ry = max(2.0, round(rx * 0.32))
    Y, X = np.mgrid[0:H, 0:W]
    # roots that spread wider than the stump's frame end inside an oval round the trunk's foot, not cut off at the frame's edge
    half = fw / 2 - 1
    keep &= ((X - cx) / half) ** 2 + ((Y - bot) / (hc + 3)) ** 2 <= 1.0
    a[~keep, 3] = 0
    d = ((X - cx) / rx) ** 2 + ((Y - yc) / ry) ** 2
    face = d <= 1.0
    edge = face & ~(np.roll(face, 1, 0) & np.roll(face, -1, 0) & np.roll(face, 1, 1) & np.roll(face, -1, 1))
    rr = np.sqrt(d)
    lit = ((X - cx) / rx - (Y - yc) / ry) * -0.5            # upper left lighter
    col = np.zeros((H, W, 3))
    out_, rim, ring, wood, light = [np.array(p, float) for p in pal]
    col[:] = wood
    col[(rr > 0.42) & (rr <= 0.56)] = ring                   # growth rings
    col[(rr > 0.18) & (rr <= 0.26)] = ring
    col[rr > 0.8] = rim                                      # the sapwood and bark at the cut
    col[(lit > 0.18) & (rr <= 0.8) & (abs(rr - 0.49) > 0.07) & (abs(rr - 0.22) > 0.04)] = light
    col[(abs(Y - yc) < 0.6) & (abs(X - cx) < 0.6)] = ring    # the pith
    # a crack from the pith out to the lower right
    for t in np.linspace(0.15, 0.85, 12):
        x, y = int(round(cx + t * rx * 0.75)), int(round(yc + t * ry * 0.7))
        if 0 <= y < H and 0 <= x < W and face[y, x]: col[y, x] = out_ * 0.6 + ring * 0.4
    col[edge] = out_
    a[face, :3] = col[face].astype(np.uint8); a[face, 3] = 255
    im = Image.fromarray(a); bb = im.getbbox(); im = im.crop(bb)
    fh = 32 if im.height + (H - 1 - bot) <= 32 else 64
    out = Image.new('RGBA', (fw, fh))
    x = int(round(mx - (cx - bb[0]))); foot = H - 1 - bot
    out.alpha_composite(im.crop((max(0, -x), 0, im.width - max(0, x + im.width - fw), im.height)), (max(0, x), fh - foot - im.height))
    return out

def extras(dst, made):
    import tufts; tufts.make(dst)                            # the grass blades are drawn in code (tufts.py), not generated
    for sheet, (tree, hc, fw, mx, pal) in STUMPS.items():
        if tree in made: stump(made[tree], hc, fw, mx, pal).save(f'{dst}/{sheet}.png'); EXTRA_ART[sheet] = key_of(sheet)
    for sheet, houses in DOORS.items():
        rects = [door_rect(made[o]) for o in houses if o in made]
        if not rects: continue
        # (the wall's planks are the door's wood too, so the grown patch can run past the door: the doorway is its middle 24 px, at most 46 high)
        x0, dh, x1 = max(68, min(r[0] for r in rects)), min(46, max(r[1] for r in rects)), min(92, max(r[2] for r in rects))
        src = made[houses[0]]; H = src.height
        y0, y1 = H - dh, H
        leaf = src.crop((x0, y0, x1, y1))
        out = Image.new('RGBA', (128, 64))
        # frame 0 is empty: the house's own painted door is the closed door. Then it swings in: the dark room behind, the leaf narrowing
        for f, k in ((1, 0.62), (2, 0.34), (3, 0.12)):
            fr = Image.new('RGBA', (32, 64)); dd = ImageDraw.Draw(fr)
            ox, oy = x0 - 64, 64 - (y1 - y0)
            dd.rectangle((ox, oy, ox + (x1 - x0) - 1, 63), fill=tuple(int(v * 1.3 + 8) for v in (12, 13, 16)) + (255,))
            lw = max(2, round((x1 - x0) * k))
            fr.alpha_composite(leaf.resize((lw, y1 - y0), Image.NEAREST), (ox, oy))
            out.alpha_composite(fr, (f * 32, 0))
        out.save(f'{dst}/{sheet}.png'); EXTRA_ART[sheet] = key_of(sheet)
        print('door', sheet, (x0, y0, x1, y1))
    # the carriage: streaks of near-white painted ground between its wheels come off (its lower half)
    if 'RUINED_CARRIAGE' in made:
        c = np.asarray(made['RUINED_CARRIAGE']).copy(); wb = (c[..., 3] > 0) & (c[..., :3].min(2) > 225); wb[:c.shape[0] // 2] = False
        c[wb, 3] = 0; Image.fromarray(c).save(f'{dst}/objRuinedCarriage.png')
    # the torch (drawn for every biome now: fire/fire.py): its flame flickers over 4 frames (the flame's pixels lifted and swayed, its colours rolled)
    if 'STANDING_TORCH' in made:
        t = np.asarray(made['STANDING_TORCH']).copy()
        # (the drawing stands on a blob of near-white painted ground: it comes off)
        wb = (t[..., 3] > 0) & (t[..., :3].min(2) > 225); wb[:t.shape[0] * 3 // 4] = False; t[wb, 3] = 0
        hot = (t[..., 3] > 0) & (t[..., 0] > 120) & (t[..., 0] > t[..., 2] + 50)
        ys, xs = np.nonzero(hot)
        out = np.zeros((64, 128, 4), np.uint8)
        cols = sorted({tuple(int(v) for v in t[y, x, :3]) for y, x in zip(ys, xs)}, key=sum)
        for f in range(4):
            fr = t.copy(); fr[hot] = 0
            top = ys.min() if len(ys) else 0
            for y, x in zip(ys, xs):
                up = 1 if (f % 2 and y < top + (ys.max() - top) * 0.6) else 0
                sway = (0, 1, 0, -1)[f] if y < top + (ys.max() - top) * 0.4 else 0
                c = cols[min(len(cols) - 1, cols.index(tuple(int(v) for v in t[y, x, :3])) + (1 if f in (1, 3) else 0))]
                yy, xx = y - up, min(31, max(0, x + sway))
                fr[yy, xx, :3] = c; fr[yy, xx, 3] = 255
            out[:, f * 32:(f + 1) * 32] = fr
        Image.fromarray(out).save(f'{dst}/objStandingTorch.png')
    # the fence: its 32 connection frames as drawn, their wood put onto the warm brown of the oak trunk and the crate's frame
    # (the barrel and crate boards alone read grey-beige), dark to light in the same order (the darkest stays its outline)
    f = np.asarray(Image.open(f'{OBJ}/objWoodenFence.png').convert('RGBA')).copy()
    m = f[..., 3] > 0
    lum = f[..., :3].astype(float) @ [0.3, 0.59, 0.11]
    r = np.argsort(np.argsort(lum[m])) / max(1, m.sum() - 1)
    ramp = np.array(FENCE_WOOD, float)
    f[m, :3] = ramp[np.minimum(len(ramp) - 1, (r * len(ramp)).astype(int))].astype(np.uint8)
    Image.fromarray(f).save(f'{dst}/objWoodenFence.png'); EXTRA_ART['objWoodenFence'] = key_of('objWoodenFence')

def install():
    dst = f'{OBJ}/plains17'; os.makedirs(dst, exist_ok=True); os.makedirs(f'{D}/picks', exist_ok=True)
    main = open(f'{ROOT}/frontend/src/main.js').read()
    art = {}
    made = {}
    todo = [(o, v, i) for o, n in PICKS.items() for i, v in enumerate(n if isinstance(n, list) else [n])] + [(o, None, 0) for o in MIRROR]
    for oid, n, vi in todo:
        sfx = f'_{vi + 1}' if vi else ''
        if n is None: im, info, n = made[MIRROR[oid]].transpose(Image.FLIP_LEFT_RIGHT), 'mirrored', MIRROR[oid]
        else:
            pool, n = n if isinstance(n, tuple) else (oid, n)
            raw = Image.open(f'{OUT}/{pool}/{n}.png'); raw.save(f'{D}/picks/{oid}{sfx}.png')   # (the picked drawings are kept; out/ is not)
            im, info = prep(oid if pool.endswith('_V') or pool not in SPECS else pool, raw, clean=not pool.endswith('_L'))
        made[oid + sfx] = im
        file = FILE_OF.get(oid) or SPECS[oid]['file']; base0 = file.split('/')[-1]; base = base0 + sfx
        im.save(f"{dst}/{base}.png")
        k = key_of(file) + sfx
        if not vi: art[base0] = k
        line = f"    {k}: './assets/mapObjects/plains17/{base}.png',"
        if f'    {k}:' not in main:
            main, c = re.subn(rf"(\n\s*{key_of(file) + (f'_{vi}' if vi > 1 else '') if vi else base0}: [^\n]*\n)", lambda m: m.group(1) + line + '\n', main, count=1)
            assert c, base
        print(oid, n, info)
    for o, n in PICKS.items():
        if isinstance(n, list):
            b = (FILE_OF.get(o) or SPECS[o]['file']).split('/')[-1]
            art[b] = [key_of(b) + (f'_{i + 1}' if i else '') for i in range(len(n))]
    extras(dst, made)
    open(f'{ROOT}/frontend/src/main.js', 'w').write(main)
    flat = [key_of(SPECS[o]['file']) for o in sorted(PICKS) if o in FLAT or o in LOW]
    art.update(EXTRA_ART)
    # what is no longer picked goes: its file and its loader key (it falls back to the old art)
    keep = {x for k in art.values() for x in (k if isinstance(k, list) else [k])}
    main = '\n'.join(l for l in main.split('\n') if not (re.match(r"\s+p17\w+: '\./assets/mapObjects/plains17/", l) and l.split(':')[0].strip() not in keep))
    for f in os.listdir(dst):
        if key_of(f[:-4]) not in keep: os.remove(f'{dst}/{f}'); print('removed', f)
    for base, k in EXTRA_ART.items():
        if f'    {k}:' not in main:
            main, c = re.subn(rf"(\n\s*{base}: [^\n]*\n)", lambda m: m.group(1) + f"    {k}: './assets/mapObjects/plains17/{base}.png',\n", main, count=1)
            assert c, base
    open(f'{ROOT}/frontend/src/main.js', 'w').write(main)
    sys.path.insert(0, f'{D}/..'); import biome_art
    theirs, their_flat = biome_art.owned('PLAINS', 's17')     # the small things scenes/scenes.py drew in a scene stay its own
    biome_art.write('PLAINS', {**art, **theirs}, flat + their_flat)   # (only the plains' block of biomeArt.js: the other biomes' stay)

if __name__ == '__main__':
    cmd, ids = (sys.argv[1:2] or ['sheet'])[0], sys.argv[2:]
    if cmd == 'gen':
        with ThreadPoolExecutor(8) as ex:
            for r in ex.map(gen, ids or list(SPECS)): print(r)
    elif cmd == 'sheet':
        for g, o in GROUPS.items():
            if not ids or set(ids) & set(o) or g in ids: sheet(g, o)
    elif cmd == 'install': install(); sys.path.insert(0, f'{D}/..'); import crisp; crisp.apply()   # (then whatever it wrote soft made crisp: crisp.py)
