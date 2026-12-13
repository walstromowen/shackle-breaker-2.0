"""Small map objects cut out of scenes: the bone piles and the wheat, for every biome.

Drawn one at a time in a small box, a small object came out flat and poor beside the houses and trees: a few pixels' worth of thought, seen
from the side. Here each is drawn in a SCENE: one wide box on a lineup sheet (unified/lineup.py) beside the heroes, the stone house and the oak,
holding a patch of ground with several of them standing apart, seen from above at the houses' three-quarter angle. The model gives the scene
the care it gives a building, and each thing in it is then cut out (the scene's connected parts) and becomes a drawing of its object.

    python3 scenes.py layout <sheet>             -> ../unified/out/lineup/layout_<sheet>.png
    python3 scenes.py gen <sheet> [seed]         -> ../unified/out/lineup/<sheet>/<SCENE>.png
    python3 scenes.py redo <sheet> <seed> <SCENE>
    python3 scenes.py cut <sheet>/<SCENE>        -> out/<sheet>/<SCENE>/<k>.png and out/<sheet>_<SCENE>.png (the parts, numbered)
    python3 scenes.py pick <OID> <sheet>/<SCENE>/<k> ...   -> picks/<OID>[_<n>].png (its drawings, in order)
    python3 scenes.py install                    -> frontend/src/assets/mapObjects/all17/, main.js s17* keys, the ALL block of biomeArt.js
"""
import os, re, sys, glob, shutil
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
D = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[1:]                         # (lineup.py clears sys.argv when it is imported)
sys.path.insert(0, f'{D}/../unified'); sys.path.insert(0, f'{D}/..')
import lineup as L
import biome_art
R = L.R
ROOT, OBJ = R.ROOT, R.OBJ
DST = f'{OBJ}/all17'
OUT, PICKS_DIR = f'{D}/out', f'{D}/picks'

L.TEXT['SCENE_BONES'] = ("a patch of an old battlefield's bare ground with, lying on it well apart from each other, five separate heaps of old "
                         "weathered ivory bones, each one different: a tangle of ribs and long leg bones with a horned skull on top; a few crossed "
                         "thigh bones with a jawbone; a broken ribcage on its side with a skull beside it; a small heap of short bones and a skull; "
                         "a spine curled round a hip bone. Each heap is a low mound about as wide as a barrel, knee-high to the heroes, its bones "
                         "solid and round with light on their tops and dark gaps between them")
L.TEXT['SCENE_WHEAT'] = ("the corner of a ripe wheat field with, standing well apart from each other, five separate clumps of tall golden wheat, "
                         "each a bunch of a dozen stalks rising from one root and spreading as they rise, their heavy bearded ears nodding outward "
                         "in different directions, a few stalks bent or broken, a few long thin leaves; each clump waist-high to the heroes, its "
                         "near stalks lit and its far ones in shade so the clump is round, not flat")
L.TEXT['SCENE_BONES_S'] = ("a strip of an old battlefield's bare ground with, lying on it in a row well apart from each other, six separate SMALL "
                           "heaps of old weathered ivory bones, each one no bigger than the barrel beside this box, low and flat on the ground: "
                           "two crossed thigh bones with a skull; a skull and a jawbone with a few ribs; a small broken ribcage; a few long bones "
                           "and a hip bone; a skull on a scatter of short bones; three crossed leg bones. Few bones in each, each bone clear and "
                           "solid, with light on its top and a dark gap round it")
# the small things of the ground, drawn at the game's own size (no shrinking after: brought down, a drawing goes soft and loses its outline).
# Three shallow strips, one under the other, so the model cannot draw them big, beside the barrel, the tulips and the wheat as they are in game
L.TEXT['SCENE_STONES'] = ("a strip of bare ground with, lying on it in a row well apart from each other, seven separate SMALL scatters of grey "
                          "field stones, each smaller than the barrel beside this box: two round stones side by side with a chip; three stones "
                          "of different sizes; one flat stone with two pebbles; four little angular pebbles; a stone with moss on its top; two "
                          "stones and a pebble; a cluster of five pebbles. Each stone a solid lump with a one-pixel dark outline, a lit top face, a "
                          "darker front and right side, a crack or a speck; crisp and clear, not blurry")
L.TEXT['SCENE_STICKS'] = ("a strip of bare ground with, lying on it in a row well apart from each other, five separate fallen sticks and two flint "
                          "stones, all SMALL, each no longer than the tombstone beside this box is wide: a forked brown stick; a straight stick with "
                          "a knot; a bent twig with a stub; a short broken branch with bark peeling; a stick lying across a smaller one; then two "
                          "dark blue-grey flint stones with sharp chipped faces and a pale glint on one edge. Each with a one-pixel dark outline, "
                          "a lit top and a shaded underside, so it is round and lies on the ground; crisp and clear, not blurry")
L.TEXT['SCENE_BONES_T'] = ("a strip of an old battlefield's bare ground with, lying on it in a row well apart from each other, six separate SMALL "
                           "heaps of old weathered ivory bones, each about as wide as the crate beside this box and lower than it: two crossed "
                           "thigh bones with a skull; a skull and a jawbone with two ribs; a small broken ribcage; two long bones and a hip bone; "
                           "a skull on three short bones; three crossed leg bones. Few bones in each, each bone a solid shape with a one-pixel dark "
                           "outline, light on its top and a dark gap round it; crisp and clear, not blurry")
L.TEXT['SCENE_BONES_XS'] = ("a strip of an old battlefield's bare ground with, lying on it in a row well apart from each other, six separate TINY "
                            "heaps of old weathered ivory bones, each smaller than the crate above this box, flat on the ground: a skull lying on "
                            "its side with its jawbone; two long bones crossed; a small ribcage; a skull and one long bone; a hip bone and two short "
                            "bones; a jawbone and three ribs. Two or three bones in each, each bone a solid shape with a one-pixel dark outline and "
                            "light on its top; crisp and clear, not blurry")
SCENE_LEAD = ("drawn by the same artist who drew the stone house and the oak tree on this sheet, with the same care and the same detail per "
              "pixel, the same outline and the same muted colours: ")
ROW1 = [('HERO', 40, 48), ('HERO2', 40, 48), ('=v_house/ABANDONED_STONE_HOUSE', 160, 160), ('=OAK_TREE_1', 112, 136)]
L.SHEETS['scene_bones'] = [ROW1, [('SCENE_BONES', 300, 110), ('=size/BARREL', 21, 22), ('=size/TOMBSTONE', 24, 22)]]
# the bones again, small from the start (the first scene's heaps were bigger than a barrel, and brought down they lost their bones): a
# shallow box, each heap barrel-wide
L.SHEETS['scene_bones_s'] = [ROW1, [('SCENE_BONES_S', 300, 40), ('=size/BARREL', 21, 22), ('=size/TOMBSTONE', 24, 22)]]
L.SHEETS['scene_wheat'] = [ROW1, [('SCENE_WHEAT', 300, 100), ('=size/BARREL', 21, 22), ('=size/SACKS', 20, 16)]]
L.SHEETS['scene_small'] = [ROW1, [('SCENE_STONES', 320, 22), ('=size/BARREL', 21, 22), ('=size/TULIPS_RED', 24, 24), ('=ref/WHEAT', 28, 30)],
                           [('SCENE_STICKS', 320, 20), ('=size/TOMBSTONE', 24, 22), ('=size/TREE_STUMP', 26, 22)],
                           [('SCENE_BONES_T', 320, 24), ('=size/SACKS', 20, 16), ('=size/CRATE', 22, 22)],
                           [('SCENE_BONES_XS', 320, 16)]]                    # (the heaps again, smaller: drawn after the rest)
for s in ('scene_bones', 'scene_bones_s', 'scene_wheat', 'scene_small'):
    L.SHEET_GAP[s] = 8; L.LEAD[s] = SCENE_LEAD; L.VIEW[s] = L.TOPVIEW; L.BARE[s] = 'no grass, no ground, no soil'
L.SCENES.update({'SCENE_BONES', 'SCENE_BONES_S', 'SCENE_WHEAT', 'SCENE_STONES', 'SCENE_STICKS', 'SCENE_BONES_T', 'SCENE_BONES_XS'})

# what each object is installed as: its old sheet key; the block of biomeArt.js it goes in (ALL: everywhere; PLAINS: the plains' own small
# rocks, stick and flint); its frame (at least); whether it lies flat (throws no cast shadow); its lift (x a + b: the lineup's objects are
# drawn dark and lifted x 1.3 + 8, and so are the stones and sticks drawn beside them; the bones came out pale, the wheat light already); its
# scale (1: as drawn; the wheat was drawn nearly the heroes' height and brought down to two thirds); and whether the pale grey the bones were
# drawn lying on is taken off (never on grey stones)
def _o(base, biome='ALL', lift=(1.3, 8), scale=1, unground=False, frame=(32, 32), flat=False):
    return dict(base=base, biome=biome, lift=lift, scale=scale, unground=unground, frame=frame, flat=flat)
# (the bones, stones, sticks and flint lie flat: no shadow, the renderer darkens their bottoms instead)
OBJECTS = {'BONE_PILE': _o('objBonePile', lift=(1.15, 6), unground=True, flat=True, scale=0.75), 'WHEAT_PLANT': _o('objWheatPlant', lift=(1.05, 8), scale=0.66, unground=True),
           # (the stones drawn a little paler than the tombstone: lifted less, to the boulders' grey; the stones one picks up all the one
           # smallest drawing, the same for the three kinds, so a pickup never reads as a boulder)
           **{f'SMALL_ROCKS_{i}': _o(f'objSmallRocks{i}', 'PLAINS', lift=(1.15, 6), flat=True) for i in (1, 2, 3)},
           # (the flint brought down to seven tenths: it read as big as a fist beside the stones)
           'STICK': _o('objStick', 'PLAINS', flat=True), 'FLINT_ROCK': _o('objFlintRock', 'PLAINS', flat=True, scale=0.45)}

def cut(path, min_px=40):
    """a scene's parts: its pixels grouped by touching (bridged over a 2 px gap, so a bone lying a pixel off its heap stays with it), each cut
    to its own box, the biggest first; specks under min_px dropped"""
    sheet, scene = path.split('/')
    a = np.asarray(Image.open(f'{L.OUT}/{sheet}/{scene}.png').convert('RGBA')).copy(); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
    on = a[..., 3] > 0
    lab, n = ndimage.label(ndimage.binary_dilation(on, iterations=2))
    parts = []
    for i in range(1, n + 1):
        m = (lab == i) & on
        if m.sum() < min_px: continue
        ys, xs = np.nonzero(m); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        p = a[y0:y1, x0:x1].copy(); p[~m[y0:y1, x0:x1], 3] = 0
        parts.append((x0, Image.fromarray(p)))
    parts.sort(key=lambda t: t[0])
    d = f'{OUT}/{sheet}/{scene}'; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    for k, (_, p) in enumerate(parts, 1): p.save(f'{d}/{k}.png')
    # the contact sheet: each part lifted as it will be (x 1.3 + 8), on grass, x4, numbered
    sc = 4; cw = max(p.width for _, p in parts) * sc + 12; ch = max(p.height for _, p in parts) * sc + 24
    out = Image.new('RGBA', (cw * len(parts), ch), (58, 72, 52, 255)); dr = ImageDraw.Draw(out)
    for k, (_, p) in enumerate(parts):
        q = R.lighten(p); q = q.resize((q.width * sc, q.height * sc), Image.NEAREST)
        out.alpha_composite(q, (k * cw + 6, ch - q.height - 4)); dr.text((k * cw + 6, 2), str(k + 1), fill=(240, 230, 190))
    out.save(f'{OUT}/{sheet}_{scene}.png'); print(len(parts), 'parts ->', f'{OUT}/{sheet}_{scene}.png')

def pick(oid, parts):
    os.makedirs(PICKS_DIR, exist_ok=True)
    for f in glob.glob(f'{PICKS_DIR}/{oid}*.png'): os.remove(f)
    for n, p in enumerate(parts):
        shutil.copy(f'{OUT}/{p}.png', f'{PICKS_DIR}/{oid}' + (f'_{n + 1}' if n else '') + '.png')
    print(oid, len(parts), 'drawings')

def unground(a):
    """the pale grey the scene's things stood on (pure neutral greys, where the things are warm), wherever it reaches the outside: off"""
    rgb = a[..., :3].astype(int); grey = (a[..., 3] > 0) & (rgb.max(2) - rgb.min(2) < 12) & (rgb.mean(2) > 140)
    out = ndimage.binary_dilation(a[..., 3] == 0)
    lab, n = ndimage.label(grey)
    for i in set(np.unique(lab[grey & out])) - {0}: a[lab == i, 3] = 0
    return a

def shrink(im, k):
    """pixel art brought down by k: each new pixel the colour of the old pixels it covers, averaged, then snapped to the drawing's own colours
    (so no new in-between colours), kept where at least half of it was drawn"""
    a = np.asarray(im).astype(float); h, w = a.shape[:2]; W, H = max(1, round(w * k)), max(1, round(h * k))
    pal = np.unique(a[a[..., 3] > 0][:, :3], axis=0)
    out = np.zeros((H, W, 4), np.uint8)
    for y in range(H):
        for x in range(W):
            blk = a[int(y / k):max(int(y / k) + 1, int((y + 1) / k)), int(x / k):max(int(x / k) + 1, int((x + 1) / k))].reshape(-1, 4)
            on = blk[:, 3] > 0
            if on.mean() < 0.5: continue
            c = blk[on, :3].mean(0); out[y, x, :3] = pal[((pal - c) ** 2).sum(1).argmin()]; out[y, x, 3] = 255
    return Image.fromarray(out)

def prep(oid, im):
    """a part with its ground off, brought to its scale, lifted (x lift + 8) and centred in its frame (at least the object's, even sized)"""
    o = OBJECTS[oid]; (fw, fh), (la, lb), k = o['frame'], o['lift'], o['scale']
    a = np.asarray(im.convert('RGBA')).copy()
    if o['unground']: a = unground(a)
    im = Image.fromarray(a); im = im.crop(im.getbbox())
    if k != 1: im = shrink(im, k)
    b = np.asarray(im).copy(); b[..., :3] = np.clip(b[..., :3].astype(float) * la + lb, 0, 255).astype(np.uint8); im = Image.fromarray(b)
    fw, fh = max(fw, im.width + (im.width & 1)), max(fh, im.height + (im.height & 1))
    out = Image.new('RGBA', (fw, fh)); out.alpha_composite(im, ((fw - im.width) // 2, (fh - im.height) // 2)); return out

def key_of(name): return 's17' + name[3:]

def install():
    os.makedirs(DST, exist_ok=True)
    main = f'{ROOT}/frontend/src/main.js'; js = open(main).read()
    js = re.sub(r"    s17\w+: '[^']*',\n", '', js)
    files, art, flat = {}, {}, {}
    for oid, o in OBJECTS.items():
        base = o['base']
        picks = sorted(glob.glob(f'{PICKS_DIR}/{oid}.png') + glob.glob(f'{PICKS_DIR}/{oid}_*.png'),
                       key=lambda p: int(re.search(r'_(\d+)\.png$', p).group(1)) if re.search(r'_(\d+)\.png$', p) else 1)
        if not picks: continue
        keys = []
        for n, p in enumerate(picks):
            name = base + (f'_{n + 1}' if n else ''); prep(oid, Image.open(p).convert('RGBA')).save(f'{DST}/{name}.png')
            files[name] = key_of(name); keys.append(key_of(name))
        art.setdefault(o['biome'], {})[base] = keys if len(keys) > 1 else keys[0]
        if o['flat']: flat.setdefault(o['biome'], []).extend(keys)
        print('installed', oid, len(keys))
    for f, key in sorted(files.items(), reverse=True):          # each after its old sheet's line (the drawings in order)
        m = re.search(rf"^ +{re.sub(r'_[0-9]+$', '', f)}: [^\n]*\n", js, re.M)
        js = js[:m.end()] + f"    {key}: './assets/mapObjects/all17/{f}.png',\n" + js[m.end():]
    open(main, 'w').write(js)
    for b in art: biome_art.write(b, art[b], flat.get(b, []), merge=True)

if __name__ == '__main__':
    cmd = ARGS[0] if ARGS else ''
    if cmd == 'gen': L.gen_sheet(ARGS[1], int(ARGS[2]) if len(ARGS) > 2 else 1)
    elif cmd == 'redo': L.gen_sheet(ARGS[1], 1, set(ARGS[3:]), int(ARGS[2]))
    elif cmd == 'layout':
        rows = L.SHEETS[ARGS[1]]; boxes = L.layout(rows, 8); im = Image.new('RGBA', (L.W, L.W), (30, 30, 30, 255)); L.heroes(im, boxes)
        for row in rows:
            for oid, w, h, *_ in row:
                if oid.startswith('='): im.alpha_composite(L.reference(oid[1:], w, h), boxes[oid][:2])
                elif not oid.startswith('HERO'): ImageDraw.Draw(im).rectangle(tuple(boxes[oid][:2]) + (boxes[oid][2] - 1, boxes[oid][3] - 1), outline=(200, 200, 60))
        im.save(f'{L.OUT}/layout_{ARGS[1]}.png'); print(f'{L.OUT}/layout_{ARGS[1]}.png')
    elif cmd == 'cut': cut(ARGS[1])
    elif cmd == 'pick': pick(ARGS[1], ARGS[2:])
    elif cmd == 'install': install(); sys.path.insert(0, f'{D}/..'); import crisp; crisp.apply()   # (then whatever it wrote soft made crisp: crisp.py)
    else: print(__doc__)
