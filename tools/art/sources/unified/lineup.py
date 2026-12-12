"""A lineup sheet of the plains: every natural object drawn on ONE 512 px picture beside the real heroes, one at a time.

The sheet starts with the hooded stranger and the warlord (darkened by the map lift, as the objects are drawn dark and lifted) and
nothing else. Each object then gets a slot the size of its canvas and is inpainted into it (inpaint-v3: only the slot is drawn, the
rest of the sheet is kept), so it is drawn looking at the heroes and at every object already on the sheet: one style, one density,
nothing overlapping, each cut out by its slot.

    python3 lineup.py gen [seed]     -> out/lineup/sheet_<seed>.png, out/lineup/<seed>/<OID>.png
    python3 lineup.py compare [seed] -> out/lineup_compare_<seed>.png   (now | rebuild pick | lineup, each beside the hero)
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

def layout():
    """slot boxes (x0, y0, x1, y1), each row left to right on its baseline"""
    boxes, y = {}, 8
    for row in ROWS:
        h = max(s[2] for s in row); x = 8
        for oid, w, sh in row:
            boxes[oid] = (x, y + h - sh, x + w, y + h); x += w + GAP
        assert x <= W, (row, x)
        y += h + GAP
    assert y <= W, y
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
    cmd = ARGS[0] if ARGS else 'gen'; seed = int(ARGS[1]) if len(ARGS) > 1 else 1
    os.makedirs(OUT, exist_ok=True)
    if cmd == 'gen': gen(seed)
    elif cmd == 'compare': compare(seed)
    elif cmd == 'layout':
        boxes = layout(); im = Image.new('RGBA', (W, W), (30, 30, 30, 255)); heroes(im, boxes); d = ImageDraw.Draw(im)
        for k, b in boxes.items(): d.rectangle((b[0], b[1], b[2] - 1, b[3] - 1), outline=(200, 200, 80))
        im.save(f'{OUT}/layout.png'); print(len(boxes))
