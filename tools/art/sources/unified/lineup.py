"""A lineup sheet of the plains: every natural object drawn on ONE 512 px picture beside the real heroes, one at a time.

The sheet starts with the hooded stranger and the warlord (darkened by the map lift, as the objects are drawn dark and lifted) and
nothing else. Each object then gets a slot the size of its canvas and is inpainted into it (inpaint-v3: only the slot is drawn, the
rest of the sheet is kept), so it is drawn looking at the heroes and at every object already on the sheet: one style, one density,
nothing overlapping, each cut out by its slot.

    python3 lineup.py gen [seed]     -> out/lineup/sheet_<seed>.png, out/lineup/<seed>/<OID>.png
    python3 lineup.py gen <sheet>    -> one of the follow-up SHEETS: out/lineup/sheet_<sheet>.png, out/lineup/<sheet>/<OID>[_<k>].png
    python3 lineup.py compare [seed] -> out/lineup_compare_<seed>.png   (now | rebuild pick | lineup, each beside the hero)
    python3 lineup.py redo <sheet> <seed> <slot>...  -> draw those slots again with another seed (the old drawing is kept as _was<seed>)
    python3 lineup.py install        -> picks_house.json from the lineup drawings (LINEUP_PICKS), then run rollout.py install

The follow-up sheets carry the heroes and REFERENCE drawings ('=OID': the sheet-1 lineup drawing, else the current pick) so what is
drawn on them matches sheet 1: a second and third tree of each kind ('OID#k'), and the buildings, each drawn beside its current
drawing so its layout, door and windows stay where the game expects them.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
sys.argv, ARGS = sys.argv[:1], sys.argv[1:]
sys.path.insert(0, D)
import rebuild as B
H, R = B.H, B.R
from pl import api, wait, images_of

OUT = f'{H.OUT}/lineup'
W = 512
# rows of (oid, slot w, slot h); a slot is the object's canvas. Each row stands on a baseline; the heroes stand at the left of rows 1 and 4
ROWS = [
    [('HERO', 40, 48), ('OAK_TREE_1', 112, 136), ('PINE_TREE', 64, 144), ('DEAD_TREE', 96, 112), ('STRANGE_OBELISK', 64, 96), ('TREE_STUMP', 32, 32)],
    [('BOULDER_1', 32, 32), ('BOULDER_2', 32, 32), ('COAL_DEPOSIT', 32, 32), ('COPPER_ORE_DEPOSIT', 32, 32), ('TIN_ORE_DEPOSIT', 32, 32),
     ('COTTON_PLANT', 32, 32), ('HEALING_HERB', 32, 32), ('INVIGORATING_HERB', 32, 32), ('ILLUMINATING_HERB', 32, 32)],
    [('TULIPS_RED', 24, 24), ('TULIPS_WHITE', 24, 24), ('TULIPS_ORANGE', 24, 24), ('SMALL_ROCKS_1', 16, 16), ('SMALL_ROCKS_2', 16, 16),
     ('SMALL_ROCKS_3', 16, 16), ('FLINT_ROCK', 16, 16), ('STICK', 16, 16), ('BONE_PILE', 16, 16), ('DEER', 48, 48)],
    [('HERO2', 40, 48), ('CAVE_ENTRANCE', 96, 96), ('RUINED_CARRIAGE', 64, 96), ('BARREL', 32, 32), ('CRATE', 32, 32), ('SACKS', 32, 32),
     ('TOMBSTONE', 32, 32), ('STANDING_TORCH', 32, 40), ('AFTERMATH_REMAINS', 32, 32)],
]
GAP = 10
SMALL = [('=BOULDER_1', 32, 32), ('=BARREL', 32, 32), ('=CRATE', 32, 32), ('=TREE_STUMP', 32, 32), ('=COTTON_PLANT', 32, 32),
         ('=TOMBSTONE', 32, 32), ('=STANDING_TORCH', 32, 40)]
# follow-up sheets: (oid, w, h[, where its reference stands]); '=OID' pastes a reference, 'OID#k' is the k-th drawing of OID
def _house(o):
    return [[('=' + o, 160, 160), (o, 160, 160, 'left'), ('HERO', 40, 48), ('HERO2', 40, 48), ('=BARREL', 32, 32)],
            [('=' + o + '_LEFT', 160, 160), (o + '_LEFT', 160, 160, 'left')] + SMALL[3:]]
SHEETS = {
    'trees': [[('HERO', 40, 48), ('=OAK_TREE_1', 112, 136), ('OAK_TREE_1#2', 112, 136), ('OAK_TREE_1#3', 112, 136), ('=PINE_TREE', 64, 144)],
              [('PINE_TREE#2', 64, 144), ('PINE_TREE#3', 64, 144), ('=DEAD_TREE', 96, 112), ('DEAD_TREE#2', 96, 112), ('DEAD_TREE#3', 96, 112),
               ('HERO2', 40, 48)],
              SMALL],
    'house': _house('ABANDONED_HOUSE_1'), 'stone': _house('ABANDONED_STONE_HOUSE'), 'smithy': _house('ABANDONED_SMITHY'),
    'crafting': [[('=CRAFTING_HOUSE', 224, 192), ('CRAFTING_HOUSE', 224, 192, 'left')],
                 [('=CRAFTING_HOUSE_LEFT', 192, 192), ('CRAFTING_HOUSE_LEFT', 192, 192, 'left'), ('HERO', 40, 48), ('HERO2', 40, 48)],
                 SMALL],
    'stable': [[('=STABLE', 256, 160), ('HERO', 40, 48), ('HERO2', 40, 48), ('=OAK_TREE_1', 112, 136)],
               [('STABLE', 256, 160, 'above')] + SMALL[:5]],
    # beside its old drawing a building is copied, streaks and all: these draw the coarse old ones fresh, among approved houses
    'crafting2': [[('CRAFTING_HOUSE', 224, 192), ('=ABANDONED_HOUSE_1', 160, 160), ('HERO', 40, 48), ('HERO2', 40, 48)],
                  [('=CRAFTING_HOUSE_LEFT', 192, 192), ('=ABANDONED_STONE_HOUSE_LEFT', 160, 160)] + SMALL[1:4]],
    # drawn at the scale chart's size (a drawing taller than the chart is shrunk on install, which changes its pixel size): beside
    # its approved drawing, an object is redrawn the same, smaller
    'fit': [[('=DEAD_TREE', 96, 112), ('DEAD_TREE', 96, 100, 'left'), ('DEAD_TREE#2', 96, 100), ('DEAD_TREE#3', 96, 100), ('HERO', 40, 48)],
            [('=STRANGE_OBELISK', 64, 96), ('STRANGE_OBELISK', 64, 74, 'left'), ('=DEER', 48, 48), ('DEER', 48, 37, 'left'), ('HERO2', 40, 48)],
            [x for o in ('BARREL', 'CRATE', 'SACKS', 'TOMBSTONE') for x in (('=' + o, 32, 32), (o, 32, 29, 'left'))]],
    # the village by one artist: the fresh crafting house and stable set the hand, every other building is drawn fresh after them
    # (never beside its own old drawing), each sheet carrying the houses finished before it; a house's side view shares its sheet
    'v_house': [[('=crafting2/CRAFTING_HOUSE', 224, 192), ('ABANDONED_HOUSE_1', 160, 160), ('HERO', 40, 48), ('HERO2', 40, 48)],
                [('ABANDONED_HOUSE_1_LEFT', 160, 160), ('ABANDONED_STONE_HOUSE', 160, 160), ('ABANDONED_STONE_HOUSE_LEFT', 160, 160)],
                SMALL[:5]],
    'v_smithy': [[('=crafting2/CRAFTING_HOUSE', 224, 192), ('=v_house/ABANDONED_STONE_HOUSE', 160, 160), ('HERO', 40, 48), ('HERO2', 40, 48)],
                 [('ABANDONED_SMITHY', 160, 160), ('ABANDONED_SMITHY_LEFT', 160, 160), ('=v_house/ABANDONED_HOUSE_1_LEFT', 160, 160)]],
    'v_craft': [[('CRAFTING_HOUSE_LEFT', 192, 192), ('=crafting2/CRAFTING_HOUSE', 224, 192), ('HERO', 40, 48)],
                [('=stable2/STABLE', 256, 160), ('=v_smithy/ABANDONED_SMITHY', 160, 160), ('HERO2', 40, 48)]],
    'size': None,                                            # (built below)
    'stable2': [[('STABLE', 256, 160), ('HERO', 40, 48), ('HERO2', 40, 48), ('=BARREL', 32, 32), ('=CRATE', 32, 32)],
                [('=ABANDONED_HOUSE_1_LEFT', 160, 160), ('=ABANDONED_SMITHY_LEFT', 160, 160), ('=OAK_TREE_1', 112, 136)]],
}
# the small things at the scale chart's height (they had been left to fill their 32 px box: sacks 29 px tall where the chart says 16):
# (object, its approved drawing, slot w, chart height), each redrawn beside its approved drawing
_SIZE = [('SACKS', 'fit/SACKS', 20, 16), ('CRATE', 'fit/CRATE', 20, 18), ('BARREL', 'fit/BARREL', 21, 22), ('TOMBSTONE', 'fit/TOMBSTONE', 24, 22),
         ('BOULDER_1', '1/BOULDER_1', 26, 22), ('BOULDER_2', '1/BOULDER_2', 24, 20),
         ('COAL_DEPOSIT', '1/COAL_DEPOSIT', 24, 22), ('COPPER_ORE_DEPOSIT', '1/COPPER_ORE_DEPOSIT', 26, 22), ('TIN_ORE_DEPOSIT', '1/TIN_ORE_DEPOSIT', 26, 22),
         ('TREE_STUMP', '1/TREE_STUMP', 24, 17), ('COTTON_PLANT', '1/COTTON_PLANT', 23, 20), ('HEALING_HERB', '1/HEALING_HERB', 20, 16),
         ('INVIGORATING_HERB', '1/INVIGORATING_HERB', 20, 16), ('ILLUMINATING_HERB', '1/ILLUMINATING_HERB', 17, 16),
         ('TULIPS_RED', '1/TULIPS_RED', 15, 13), ('TULIPS_WHITE', '1/TULIPS_WHITE', 15, 13), ('TULIPS_ORANGE', '1/TULIPS_ORANGE', 16, 13),
         ('AFTERMATH_REMAINS', '1/AFTERMATH_REMAINS', 17, 13)]
SHEETS['size'] = [[('HERO', 40, 48), ('HERO2', 40, 48), ('=OAK_TREE_1', 112, 136), ('=fit/DEER', 48, 37)]] + \
    [[x for o, f, w, h in _SIZE[i:i + 6] for x in (('=' + f, 32, 32), (o, w, h, 'left'))] for i in range(0, len(_SIZE), 6)]
# the pebbles again, beside the stone house and the oak, with their detail: the first ones came out pale smooth blobs at 16 px (a scatter
# of a few stones, each drawn, 24 x 14)
SHEETS['pebbles'] = [[('HERO', 40, 48), ('HERO2', 40, 48), ('=v_house/ABANDONED_STONE_HOUSE', 160, 160), ('=OAK_TREE_1', 112, 136)],
                     [('SMALL_ROCKS_1', 24, 14), ('SMALL_ROCKS_2', 24, 14), ('SMALL_ROCKS_3', 24, 14), ('=size/BOULDER_1', 26, 22),
                      ('=size/TREE_STUMP', 24, 17), ('=size/BARREL', 21, 22)]]
SHEET_GAP = {k: 8 for k in SHEETS}
# other sets register their sheets here (desert_rollout/desert.py): the words for their objects (TEXT, else the plains' SPECS), the sheets whose
# referenced slots are redrawn at a smaller size (FIT), words put before every slot's own (LEAD), and what the box must not hold (BARE)
TEXT, LEAD, BARE = {}, {}, {}
# VIEW: the angle a sheet's things are drawn from (else straight on from the front and a little above); SCENES: slots that hold a scene
# of several small things, cut apart afterwards (python3 lineup.py cut <sheet>/<SCENE>)
VIEW, SCENES = {}, set()
TOPVIEW = ("seen from above at a three-quarter angle, as the houses and the oak on this sheet are: its top and its front both showing, "
           "round things drawn round and solid, with light on their tops and shade on their right and under them, so it has depth and volume "
           "like the bigger objects, not a flat cut-out seen from the side")
LEAD['pebbles'] = ('drawn by the same artist who drew the stone house and the oak tree on this sheet, with the same care and the same detail per pixel: every stone with its own dark outline, a lit top face, a darker shaded side, small cracks and specks, the same muted colours. ')
TEXT.update({'SMALL_ROCKS_1': "a little scatter of four grey field stones of different sizes lying flat on the ground, a speck of moss on one; all of it small, well inside its space with bare ground all round (the first ran off its edges)",
             'SMALL_ROCKS_2': "two rounded grey stones lying side by side on the ground with three small chips beside them; all of it small, well inside its space with bare ground all round",
             'SMALL_ROCKS_3': "a small cluster of five angular grey-brown pebbles lying on the ground, one larger than the rest"})
FIT = {'fit', 'size'}

def layout(rows=None, gap=GAP):
    """slot boxes (x0, y0, x1, y1), each row left to right on its baseline"""
    boxes, y = {}, 8
    for row in rows or ROWS:
        h = max(s[2] for s in row); x = 8
        for oid, w, sh, *_ in row:
            boxes[oid] = (x, y + h - sh, x + w, y + h); x += w + gap
        assert x - gap <= W - 4, (row, x)
        y += h + gap
    assert y - gap <= W - 4, y
    return boxes

def heroes(sheet, boxes):
    for k, hero in (('HERO', B.HEROES[0]), ('HERO2', B.HEROES[1])):
        f = B.unlift(hero.crop(hero.getbbox())); x0, y0, x1, y1 = boxes[k]
        sheet.alpha_composite(f, (x0 + (x1 - x0 - f.width) // 2, y1 - f.height))

def gen(seed):
    boxes = layout(); os.makedirs(f'{OUT}/{seed}', exist_ok=True)
    path = f'{OUT}/sheet_{seed}.png'
    sheet = Image.open(path).convert('RGBA') if os.path.exists(path) else Image.new('RGBA', (W, W))
    if not os.path.exists(path): heroes(sheet, boxes)
    for row in ROWS:
        for oid, w, h in row:
            if oid.startswith('HERO') or os.path.exists(f'{OUT}/{seed}/{oid}.png'): continue
            s = R.SPECS[oid]; x0, y0, x1, y1 = boxes[oid]
            mask = Image.new('RGB', (W, W), (0, 0, 0)); ImageDraw.Draw(mask).rectangle((x0, y0, x1 - 1, y1 - 1), fill=(255, 255, 255))
            desc = (f"{s['text']}, one single map object standing in its box for a top-down RPG, filling the box, its foot on the box's "
                    "bottom edge. Drawn exactly like the characters and objects already on this sheet: the same pixel size, one-pixel dark "
                    "outline, flat shading in a few tones, features a couple of pixels across, the same dark muted colours, light from the "
                    "top-left, seen straight on from the front and a little above. Nothing else in the box: no ground, no shadow, no grass")
            body = {'description': desc[:2000], 'seed': seed, 'no_background': True, 'crop_to_mask': True,
                    'inpainting_image': {'image': R.img(sheet), 'size': {'width': W, 'height': W}},
                    'mask_image': {'image': R.img(mask), 'size': {'width': W, 'height': W}}}
            r = api('POST', '/inpaint-v3', body)
            if 'background_job_id' not in r: print(oid, str(r)[:300], flush=True); continue
            ims = images_of(wait(r['background_job_id']))
            if not ims: print(oid, 'no image', flush=True); continue
            got = ims[0].convert('RGBA')
            if got.size != (W, W): got = got.resize((W, W), Image.NEAREST)
            cut = got.crop((x0, y0, x1, y1)); a = np.asarray(cut).copy(); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0); cut = Image.fromarray(a)
            cut.save(f'{OUT}/{seed}/{oid}.png')
            blank = Image.new('RGBA', (x1 - x0, y1 - y0)); sheet.paste(blank, (x0, y0)); sheet.alpha_composite(cut, (x0, y0))
            sheet.save(path); print(oid, 'ok', flush=True)
    print('sheet', path)

def reference(oid, w, h):
    """a drawing the sheet is matched to: the sheet-1 lineup drawing, else the current pick; bottom-centred in its slot"""
    p = f'{OUT}/{oid}.png' if '/' in oid else f'{OUT}/1/{oid}.png'          # 'sheet/OID': a drawing from another lineup sheet
    im = Image.open(p if os.path.exists(p) else f'{R.D}/picks/{oid}.png').convert('RGBA')
    a = np.asarray(im).copy(); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0); im = Image.fromarray(a)
    im = im.crop(im.getbbox()); c = Image.new('RGBA', (w, h))
    c.alpha_composite(im.crop((max(0, (im.width - w) // 2), max(0, im.height - h), max(0, (im.width - w) // 2) + min(w, im.width), im.height)),
                      (max(0, (w - im.width) // 2), max(0, h - im.height)))
    return c

def gen_sheet(name, seed=1, redo=(), redo_seed=2):
    """redo: slots to draw again (their drawing is dropped from the sheet first), with redo_seed"""
    rows = SHEETS[name]; boxes = layout(rows, SHEET_GAP.get(name, GAP)); tag = name if seed == 1 else f'{name}_{seed}'
    os.makedirs(f'{OUT}/{tag}', exist_ok=True); path = f'{OUT}/sheet_{tag}.png'
    if os.path.exists(path): sheet = Image.open(path).convert('RGBA')
    else:
        sheet = Image.new('RGBA', (W, W)); heroes(sheet, boxes)
        for row in rows:
            for oid, w, h, *_ in row:
                if oid.startswith('='): sheet.alpha_composite(reference(oid[1:], w, h), boxes[oid][:2])
        sheet.save(path)
    for row in rows:
        for oid, w, h, *where in row:
            if oid.startswith('HERO') or oid.startswith('='): continue
            base, k = (oid.split('#') + ['1'])[:2]; fn = f'{OUT}/{tag}/{base}' + ('' if k == '1' else f'_{k}') + '.png'
            x0, y0, x1, y1 = boxes[oid]; sd = seed
            if oid in redo:
                sheet.paste(Image.new('RGBA', (x1 - x0, y1 - y0)), (x0, y0)); sd = redo_seed
                if os.path.exists(fn): os.rename(fn, fn[:-4] + f'_was{redo_seed}.png')
            if os.path.exists(fn): continue
            text = TEXT.get(base) or R.SPECS[base]['text']
            mask = Image.new('RGB', (W, W), (0, 0, 0)); ImageDraw.Draw(mask).rectangle((x0, y0, x1 - 1, y1 - 1), fill=(255, 255, 255))
            if where and name in FIT:
                lead = (f"the same object as the one in the box {where} this box, redrawn to fit this smaller box: the same design, its parts "
                        f"in the same places, filling this box, drawn exactly like the characters on this sheet. It is: ")
            elif name.startswith('v_'):
                lead = ("a building of the same village as the buildings on this sheet, drawn by the same artist in exactly the same way: "
                        "the same thatch, timber, plaster, stone and plank textures, the same outline, the same colours and level of detail, "
                        "clean and readable, no noisy streaks. It is: ")
            elif where: lead = (f"the same building as the one in the box {where} this box, redrawn: the same building, the same shape, its door "
                                f"and windows in the same places, the same size in its box, but drawn exactly like the characters on this sheet. It is: ")
            elif k != '1': lead = ("another one of the same kind as the one beside it on this sheet, but a different individual: a different shape and "
                                   "different details, not a copy, the same size in its box. It is: ")
            else: lead = ''
            lead = LEAD.get(name, '') + lead
            view = VIEW.get(name, 'seen straight on from the front and a little above')
            style = ("Drawn exactly like the characters and objects already on this sheet: the same pixel size, one-pixel dark outline, flat "
                     f"shading in a few tones, features a couple of pixels across, the same dark muted colours, light from the top-left, {view}. ")
            if base in SCENES:                                  # a scene: several small things in one box, each cut out of it afterwards (cut)
                desc = (f"{lead}{text}. A scene for a top-down RPG, each thing in it a map object at its real size beside the heroes, standing "
                        f"well apart from the others with bare space between them, none touching the box's edges. {style}Nothing else in the "
                        f"box: no ground, no shadows, {BARE.get(name, 'no grass')}")
            else:
                desc = (f"{lead}{text}, one single map object standing in its box for a top-down RPG, filling the box, its foot on the box's "
                        f"bottom edge. {style}Nothing else in the box: no ground, no shadow, {BARE.get(name, 'no grass')}")
            body = {'description': desc[:2000], 'seed': sd, 'no_background': True, 'crop_to_mask': True,
                    'inpainting_image': {'image': R.img(sheet), 'size': {'width': W, 'height': W}},
                    'mask_image': {'image': R.img(mask), 'size': {'width': W, 'height': W}}}
            r = api('POST', '/inpaint-v3', body)
            if 'background_job_id' not in r: print(oid, str(r)[:300], flush=True); continue
            ims = images_of(wait(r['background_job_id']))
            if not ims: print(oid, 'no image', flush=True); continue
            got = ims[0].convert('RGBA')
            if got.size != (W, W): got = got.resize((W, W), Image.NEAREST)
            cut = got.crop((x0, y0, x1, y1)); a = np.asarray(cut).copy(); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0); cut = Image.fromarray(a)
            cut.save(fn)
            sheet.paste(Image.new('RGBA', (x1 - x0, y1 - y0)), (x0, y0)); sheet.alpha_composite(cut, (x0, y0))
            sheet.save(path); print(oid, 'ok', flush=True)
    print('sheet', path)

# what is installed: object -> its drawings in order (variant 1 first), each 'sheet/file' under out/lineup
_ONE = [o for row in ROWS for o, *_ in row if not o.startswith('HERO')]
LINEUP_PICKS = {**{o: [f'1/{o}'] for o in _ONE},
                **{t: [f'1/{t}', f'trees/{t}_2', f'trees/{t}_3'] for t in ('OAK_TREE_1', 'PINE_TREE', 'DEAD_TREE')},
                # the village, one artist (sheets v_house, v_smithy, v_craft after crafting2 and stable2)
                **{o + s: [f'{sh}/{o}{s}'] for sh, o in (('v_house', 'ABANDONED_HOUSE_1'), ('v_house', 'ABANDONED_STONE_HOUSE'),
                                                         ('v_smithy', 'ABANDONED_SMITHY')) for s in ('', '_LEFT')},
                'CRAFTING_HOUSE': ['crafting2/CRAFTING_HOUSE'], 'CRAFTING_HOUSE_LEFT': ['v_craft/CRAFTING_HOUSE_LEFT'], 'STABLE': ['stable2/STABLE'],
                # redrawn at the scale chart's size (sheet 'fit')
                'DEAD_TREE': ['fit/DEAD_TREE', 'fit/DEAD_TREE_2', 'fit/DEAD_TREE_3'],
                **{o: [f'fit/{o}'] for o in ('STRANGE_OBELISK', 'DEER')},
                **{o: [f'size/{o}'] for o, *_ in _SIZE},
                **{o: [f'pebbles/{o}'] for o in ('SMALL_ROCKS_1', 'SMALL_ROCKS_2', 'SMALL_ROCKS_3')}}                 # the small things at the chart's height (sheet 'size')

def install():
    picks = {}
    for oid, files in LINEUP_PICKS.items():
        os.makedirs(f'{R.OUT}/{oid}_L', exist_ok=True)
        for k, f in enumerate(files, 1): Image.open(f'{OUT}/{f}.png').save(f'{R.OUT}/{oid}_L/{k}.png')
        picks[oid] = [[f'{oid}_L', k] for k in range(1, len(files) + 1)]
    old = json.load(open(B.PICKS_FILE)) if os.path.exists(B.PICKS_FILE) else {}
    old.update(picks); json.dump(old, open(B.PICKS_FILE, 'w'), indent=1); print(len(picks), 'lineup picks ->', B.PICKS_FILE)

def compare(seed):
    chosen = json.load(open(B.PICKS_FILE)) if os.path.exists(B.PICKS_FILE) else {}
    hero = R.HERO; cells = []
    for row in ROWS:
        for oid, w, h in row:
            if oid.startswith('HERO') or not os.path.exists(f'{OUT}/{seed}/{oid}.png'): continue
            old = os.environ.get('OLD_PICKS')                    # the picks from before the rebuild, when kept
            cur = R.prep(oid, Image.open(f'{old}/{oid}.png'))[0] if old and os.path.exists(f'{old}/{oid}.png') else None
            reb = Image.open(f'{R.OBJ}/plains17/{(R.FILE_OF.get(oid) or R.SPECS[oid]["file"]).split("/")[-1]}.png').convert('RGBA')
            lin, _ = R.prep(oid, Image.open(f'{OUT}/{seed}/{oid}.png'))
            cells.append((oid, [('before', cur), ('rebuild', reb), ('lineup', lin)]))
    cw = max(im.width for _, cs in cells for _, im in cs if im is not None) + 6
    per = 3; Wd = 4 * (40 + per * cw + 12); colw = 40 + per * cw + 12
    rows = [cells[i:i + 4] for i in range(0, len(cells), 4)]
    hs = [max(im.height for _, cs in r for _, im in cs if im is not None) + 30 for r in rows]
    out = Image.new('RGBA', (Wd, sum(hs) + 4), (24, 24, 26, 255)); d = ImageDraw.Draw(out); y = 4
    for r, h in zip(rows, hs):
        bh = h - 22; out.alpha_composite(R.grass(Wd, bh), (0, y + 12))
        for j, (oid, cs) in enumerate(r):
            x0 = j * colw; d.text((x0 + 4, y), oid, fill=(230, 220, 190)); out.alpha_composite(hero, (x0 + 4, y + 12 + bh - 64 + 4))
            for i, (lab, im) in enumerate(cs):
                if im is None: continue
                x = x0 + 40 + i * cw; out.alpha_composite(im, (x, y + 12 + bh - im.height))
                s = H.stats(None, im=im); d.text((x, y + 12 + bh), f'{lab} c{s[2]:.1f} b{s[3]:.2f}', fill=(200, 220, 160))
        y += h
    out = out.resize((out.width * 2, out.height * 2), Image.NEAREST); out.save(f'{H.OUT}/lineup_compare_{seed}.png'); print('compare', out.size)

if __name__ == '__main__':
    cmd = ARGS[0] if ARGS else 'gen'
    os.makedirs(OUT, exist_ok=True)
    if cmd == 'gen' and len(ARGS) > 1 and ARGS[1] in SHEETS: gen_sheet(ARGS[1], int(ARGS[2]) if len(ARGS) > 2 else 1)
    elif cmd == 'redo':                      # redo <sheet> <redo seed> <slot> [<slot> ...]
        gen_sheet(ARGS[1], 1, set(ARGS[3:]), int(ARGS[2]))
    elif cmd == 'install': install()
    elif cmd == 'layout' and len(ARGS) > 1 and ARGS[1] in SHEETS:
        rows = SHEETS[ARGS[1]]; boxes = layout(rows, SHEET_GAP.get(ARGS[1], GAP)); im = Image.new('RGBA', (W, W), (30, 30, 30, 255)); heroes(im, boxes)
        for row in rows:
            for oid, w, h, *_ in row:
                if oid.startswith('='): im.alpha_composite(reference(oid[1:], w, h), boxes[oid][:2])
        d = ImageDraw.Draw(im)
        for k, b in boxes.items(): d.rectangle((b[0], b[1], b[2] - 1, b[3] - 1), outline=(200, 200, 80))
        im.save(f'{OUT}/layout_{ARGS[1]}.png'); print(len(boxes))
    elif cmd == 'gen': gen(int(ARGS[1]) if len(ARGS) > 1 else 1)
    elif cmd == 'compare': compare(int(ARGS[1]) if len(ARGS) > 1 else 1)
    elif cmd == 'layout':
        boxes = layout(); im = Image.new('RGBA', (W, W), (30, 30, 30, 255)); heroes(im, boxes); d = ImageDraw.Draw(im)
        for k, b in boxes.items(): d.rectangle((b[0], b[1], b[2] - 1, b[3] - 1), outline=(200, 200, 80))
        im.save(f'{OUT}/layout.png'); print(len(boxes))
