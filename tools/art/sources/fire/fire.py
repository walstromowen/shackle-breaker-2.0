"""The fires, redrawn for every biome and interior: the standing torch (an iron brazier on tall legs, as the old one was) and the campfire.

Each is drawn BURNING on a lineup sheet (unified/lineup.py) beside the heroes, the village and the old drawing, three drawings of each
(sheets brazier and campfire_lit), so its flame is part of it: in the basket, on the logs, its light on the iron and the stones. A flame
drawn in code and laid on a drawn base had looked stuck on. Here the drawn flame is made to move over eight frames (lit_frames): its free
tongues sway and stretch, more the higher they reach, their tips breaking up on rising noise, and the coals' glow breathes, every colour
one the artist drew. Each fire's three drawings are spread over the map (and the renderer starts each fire's loop at a frame of its own).
The unlit brazier of the catacomb puzzle (BRAZIER_UNLIT, which becomes a STANDING_TORCH when lit) is the first drawing, its fire put out.

    python3 fire.py layout <sheet>             -> ../unified/out/lineup/layout_<sheet>.png
    python3 fire.py gen <sheet> [seed]
    python3 fire.py redo <sheet> <seed> <slot>...
    python3 fire.py pick <sheet/file> [n]      -> picks/<OID>[_n].png (the drawings to install: n = 2, 3 for the second and third)
    python3 fire.py preview                    -> out/preview.png (the frames, large) and out/<oid>_<n>.gif
    python3 fire.py install                    -> frontend/src/assets/mapObjects/all17/, main.js a17* keys, the ALL block of biomeArt.js
"""
import os, re, sys, shutil
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[1:]                         # (lineup.py clears sys.argv when it is imported)
sys.path.insert(0, f'{D}/../unified'); sys.path.insert(0, f'{D}/..')
import lineup as L
import biome_art
R = L.R
ROOT, OBJ = R.ROOT, R.OBJ
DST = f'{OBJ}/all17'
PICKS_DIR = f'{D}/picks'
FRAMES = 8

L.TEXT['TORCH_STAND'] = ("a tall standing torch, as tall as the heroes: a stout dark wooden post on a small wooden cross foot, bound with two "
                         "dark iron bands, carrying at its top a round open iron fire basket of a few curved bars, holding charred black logs "
                         "with a few dull red embers. It is NOT burning: no flames, no fire, no smoke, nothing above the basket")
L.TEXT['TORCH_TALL'] = ("a tall standing torch, half again as tall as the heroes, so its basket is well above their heads: a long stout dark "
                        "wooden post on a sturdy wooden cross foot, bound with three dark iron bands, carrying at its top a round open iron "
                        "fire basket of curved bars, holding charred black logs with a few dull red embers. It is NOT burning: no flames, "
                        "no fire, no smoke, nothing above the basket")
L.TEXT['TORCH_3D'] = ("a tall standing torch, half again as tall as the heroes: a round open iron fire basket of curved bars, seen from above so "
                      "its wide open top shows as an oval full of charred black logs and dull red embers, its bars curving round the front, "
                      "on a long round dark wooden post, lit on its left and shaded on its right, bound with three iron bands that wrap round "
                      "it, standing on a sturdy cross foot of two crossed beams whose arms reach back and forward in perspective. It is NOT "
                      "burning: no flames, no fire, no smoke, nothing above the basket")
L.TEXT['BRAZIER_LIT'] = ("a tall all-iron standing brazier, the same kind of thing as the old one on this sheet but drawn as finely as the "
                         "smithy: an open cage-like fire basket of dark wrought-iron bars, seen a little from above so its round open top shows, "
                         "raised high on three long thin splayed iron legs braced by an iron ring, no wood anywhere, the whole of it half again "
                         "as tall as the heroes. It is burning: a lively fire of orange and yellow flames rises out of the basket, the coals "
                         "glow red and orange through its bars, the firelight catches the iron, a spark or two above the flames")
L.TEXT['CAMPFIRE_LIT'] = ("a burning campfire, the same kind of thing as the old one on this sheet but drawn as finely as the stone house: a ring "
                          "of rough grey field stones round a few crossed charred logs, seen from above so the whole ring shows, burning with a "
                          "lively fire, orange and yellow flames rising from the logs, red and orange embers glowing under them, the firelight "
                          "warm on the inner faces of the stones")
L.TEXT['CAMPFIRE_BASE'] = ("a campfire's hearth, seen from the front and a little above: a ring of eight rough grey field stones round a few "
                           "crossed charred logs on a bed of glowing red and orange embers and grey ash. It is NOT burning: no flames, no fire, "
                           "no smoke above it")
VILLAGE = ("a thing of the same village as the {} on this sheet, drawn by the same artist in exactly the same way and with the same detail "
           "per pixel: the same timber, stone and iron, the same outline, the same muted colours, clean and readable. ")
L.SHEETS['torch'] = [
    [('HERO', 40, 48), ('HERO2', 40, 48), ('=v_smithy/ABANDONED_SMITHY', 160, 160), ('TORCH_STAND', 26, 54), ('TORCH_STAND#2', 26, 54),
     ('TORCH_STAND#3', 26, 54)],
    [('=size/BARREL', 21, 22), ('=size/CRATE', 20, 18), ('=size/SACKS', 20, 16), ('=d_fort1/FORT_RACK', 56, 44), ('=size/TOMBSTONE', 24, 22)],
]
L.SHEETS['torch_tall'] = [                   # the first stand read as too small beside the forts and houses: taller, the heroes' 1.6 times
    [('HERO', 40, 48), ('HERO2', 40, 48), ('=v_smithy/ABANDONED_SMITHY', 160, 160), ('TORCH_TALL', 32, 78), ('TORCH_TALL#2', 32, 78),
     ('TORCH_TALL#3', 32, 78)],
    [('=size/BARREL', 21, 22), ('=size/CRATE', 20, 18), ('=d_fort1/FORT_RACK', 56, 44), ('=torch/TORCH_STAND', 26, 54), ('=size/TOMBSTONE', 24, 22)],
]
L.SHEETS['torch3d'] = [                      # the tall stand read as flat, seen from the side: seen from above, as the houses are
    [('HERO', 40, 48), ('HERO2', 40, 48), ('=v_smithy/ABANDONED_SMITHY', 160, 160), ('TORCH_3D', 34, 80), ('TORCH_3D#2', 34, 80),
     ('TORCH_3D#3', 34, 80)],
    [('=size/BARREL', 21, 22), ('=size/CRATE', 20, 18), ('=d_fort1/FORT_RACK', 56, 44), ('=size/TOMBSTONE', 24, 22)],
]
# the fires drawn burning, their flames part of the drawing (a flame laid on in code looked stuck on, not in the basket or on the logs);
# the torch an iron brazier on tall legs again, as the old one was
L.SHEETS['brazier'] = [
    [('HERO', 40, 48), ('HERO2', 40, 48), ('=v_smithy/ABANDONED_SMITHY', 160, 160), ('=ref/OLD_TORCH', 32, 64), ('BRAZIER_LIT', 36, 84),
     ('BRAZIER_LIT#2', 36, 84), ('BRAZIER_LIT#3', 36, 84)],
    [('=size/BARREL', 21, 22), ('=d_fort1/FORT_RACK', 56, 44), ('=size/TOMBSTONE', 24, 22)],
]
L.SHEETS['campfire_lit'] = [
    [('HERO', 40, 48), ('HERO2', 40, 48), ('=v_house/ABANDONED_STONE_HOUSE', 160, 160), ('=OAK_TREE_1', 112, 136)],
    [('=ref/OLD_CAMPFIRE', 32, 32), ('CAMPFIRE_LIT', 38, 36), ('CAMPFIRE_LIT#2', 38, 36), ('CAMPFIRE_LIT#3', 38, 36),
     ('=size/BOULDER_1', 26, 22), ('=size/TREE_STUMP', 24, 17), ('=size/BARREL', 21, 22)],
]
L.SHEETS['campfire'] = [
    [('HERO', 40, 48), ('HERO2', 40, 48), ('=v_house/ABANDONED_STONE_HOUSE', 160, 160), ('=OAK_TREE_1', 112, 136)],
    [('CAMPFIRE_BASE', 30, 18), ('CAMPFIRE_BASE#2', 30, 18), ('CAMPFIRE_BASE#3', 30, 18), ('=torch/TORCH_STAND', 26, 54),
     ('=size/BOULDER_1', 26, 22), ('=size/TREE_STUMP', 24, 17), ('=size/BARREL', 21, 22)],
]
for s, by in (('torch', 'smithy'), ('torch_tall', 'smithy'), ('torch3d', 'smithy'), ('campfire', 'stone house and the oak')):
    L.SHEET_GAP[s] = 8; L.LEAD[s] = VILLAGE.format(by); L.BARE[s] = 'no grass, no fire, no flames'
L.VIEW['torch3d'] = L.TOPVIEW
for s, by in (('brazier', 'smithy'), ('campfire_lit', 'stone house and the oak')):
    L.SHEET_GAP[s] = 8; L.LEAD[s] = VILLAGE.format(by); L.BARE[s] = 'no grass, no ground, no smoke'; L.VIEW[s] = L.TOPVIEW

# ---- the fire's movement ----
def _noise(h, w, cell, seed):
    """smooth value noise, wrapping in both directions"""
    g = np.random.default_rng(seed).random((h // cell, w // cell))
    y = np.arange(h) / cell; x = np.arange(w) / cell
    y0, x0 = np.floor(y).astype(int), np.floor(x).astype(int); fy, fx = y - y0, x - x0
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    gy0, gy1 = y0 % g.shape[0], (y0 + 1) % g.shape[0]; gx0, gx1 = x0 % g.shape[1], (x0 + 1) % g.shape[1]
    a = g[gy0][:, gx0] * (1 - fx) + g[gy0][:, gx1] * fx
    b = g[gy1][:, gx0] * (1 - fx) + g[gy1][:, gx1] * fx
    return a * (1 - fy)[:, None] + b * fy[:, None]

NOISE = 0.65 * _noise(32, 32, 4, 7) + 0.35 * _noise(32, 32, 2, 8)     # 32 rows: rising 4 a frame it comes round in the 8 frames
# ---- the fires drawn burning ----
# The flame laid on in code looked stuck on, not in the basket or on the logs: now the artist draws each fire burning (sheets brazier and
# campfire_lit, three drawings each), and the drawn flame itself is moved: the tongues in the open above the basket or the logs sway and
# stretch, more the higher they reach, their tips breaking up on noise that rises through them, and the coals' glow breathes. Every colour
# stays one the artist drew.
# lift: how much all but the fire is lifted (the terrain's is x 1.3 + 8; the campfire's grey stones came out near white with it)
# height: the drawing brought down to this many px (its legs shortened: see shorten), so the torch stands just over two tiles tall
LIT = {'STANDING_TORCH': dict(pick='BRAZIER_LIT', lift=(1.15, 6), fw=40, fh=96, pad=2, amp=1.6, height=70, file='objStandingTorch', key='a17StandingTorch',
                              unlit=('objBrazierUnlit', 'a17BrazierUnlit')),
       'CAMPFIRE': dict(pick='CAMPFIRE_LIT', lift=(1.0, 0), fw=40, fh=40, pad=3, amp=1.3, file='objCampfire', key='a17Campfire')}

def flame_mask(a):
    """the drawing's fire: red to yellow, strong, bright (and the near-white core beside it)"""
    rgb = a[..., :3].astype(float) / 255; mx, mn = rgb.max(2), rgb.min(2); sat = (mx - mn) / np.maximum(mx, 1e-6)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    hot = (a[..., 3] > 0) & (r >= g) & (g >= b - 0.02) & (sat > 0.45) & (mx > 0.55) & (r > 0.6)
    core = (a[..., 3] > 0) & (r > 0.9) & (g > 0.78) & (b < g) & (r >= g)
    from scipy import ndimage
    return hot | (core & ndimage.binary_dilation(hot, iterations=2))

def shorten(a, fire, height):
    """the drawing `height` px tall, every pixel as drawn: rows taken out of its legs (under the basket, above the feet) one at a time, each
    time the row whose neighbours join best (the legs' straight runs), and not beside one already taken where another will do"""
    op = a[..., 3] > 0; cnt = op.sum(1); h = a.shape[0]
    if h <= height: return a, fire
    wide = np.nonzero(cnt >= 0.6 * cnt.max())[0].max()           # the basket's last wide row
    lo, hi = wide + 3, h - 4                                       # the legs, the feet kept whole
    keep = list(range(h)); gone = set()
    for _ in range(h - height):
        best, bc = None, 1e18
        for k in range(1, len(keep) - 1):
            r = keep[k]
            if not (lo <= r < hi): continue
            p, n = keep[k - 1], keep[k + 1]
            c = (op[p] != op[n]).sum() * 1000 + np.abs(a[p, :, :3].astype(int) - a[n, :, :3].astype(int))[op[p] & op[n]].sum()
            if r - 1 in gone or r + 1 in gone: c += 1500
            if c < bc: best, bc = k, c
        if best is None: break
        gone.add(keep[best]); del keep[best]
    return a[keep], fire[keep]

def lit_drawing(oid, var):
    """a fire's burning drawing: hard-edged, its painted ground off, cropped; everything but the fire lifted (LIT's lift)"""
    p = f"{PICKS_DIR}/{LIT[oid]['pick']}" + (f'_{var + 1}' if var else '') + '.png'
    a = np.asarray(Image.open(p).convert('RGBA')).copy(); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
    rgb = a[..., :3].astype(float); mx, mn = rgb.max(2), rgb.min(2); bot = np.nonzero(a[..., 3].any(1))[0].max()
    sp = (a[..., 3] > 0) & (rgb.mean(2) > 150) & ((mx - mn) / np.maximum(mx, 1) < 0.15); sp[:bot - 5] = False; a[sp, 3] = 0
    ys, xs = np.nonzero(a[..., 3]); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
    fire = flame_mask(a)
    if LIT[oid].get('height'): a, fire = shorten(a, fire, LIT[oid]['height'])
    rest = (a[..., 3] > 0) & ~fire
    k, c = LIT[oid]['lift']; a[rest, :3] = np.clip(a[rest, :3].astype(float) * k + c, 0, 255).astype(np.uint8)
    return a, fire

def lit_frames(oid, var):
    F = LIT[oid]; FW, FH = F['fw'], F['fh']
    a, fire = lit_drawing(oid, var); h, w = a.shape[:2]
    # the free flame: fire with nothing but fire (or air) above it in its column; the rest of the fire is glow behind bars, on logs
    solid = (a[..., 3] > 0) & ~fire
    above = np.maximum.accumulate(solid, axis=0)
    free = fire & ~above
    ys = np.nonzero(free.any(1))[0]
    out = []
    pal = np.unique(a[fire][:, :3], axis=0).astype(float)
    snap = lambda c: pal[((pal - c) ** 2).sum(1).argmin()]
    if not len(ys): return [a] * FRAMES, a
    top, root = ys.min(), ys.max(); Hm = max(1, root - top)
    base = a.copy(); base[free, 3] = 0
    glow = fire & ~free
    x0, y0 = (FW - w) // 2, FH - F['pad'] - h
    for f in range(FRAMES):
        t = f / FRAMES; ph = 0.37 * var
        fr = np.zeros((FH, FW, 4), np.uint8); b = base.copy()
        k = 0.9 + 0.2 * (0.5 + 0.5 * np.sin(2 * np.pi * (t * 2 + ph)))                 # the coals breathe
        for y, x in zip(*np.nonzero(glow)): b[y, x, :3] = snap(np.clip(b[y, x, :3] * k, 0, 255))
        fr[y0:y0 + h, x0:x0 + w] = b
        s = 1 + 0.10 * np.sin(2 * np.pi * (t + ph))                                     # the whole flame stretches and settles
        for Y in range(max(0, y0 + top - 6), y0 + root + 1):
            hh = (y0 + root) - Y
            if hh < 0: continue
            hs = hh / s; ys_ = int(round(root - hs))
            if ys_ < 0 or ys_ > root: continue
            q = hs / Hm
            dx = F['amp'] * q ** 1.2 * np.sin(2 * np.pi * t + hh * 0.45 + ph * 6) + 0.6 * q * np.sin(4 * np.pi * t + hh * 0.9)
            for X in range(FW):
                xs_ = int(round(X - x0 - dx))
                if not (0 <= xs_ < w) or not free[ys_, xs_]: continue
                n = NOISE[(int(hh) + f * 4) % 32, (xs_ + 13 + 5 * var) % 32]
                if q > 0.45 and n < (q - 0.45) * 1.1: continue                          # the tips break up as the noise rises through
                c = a[ys_, xs_, :3].astype(float) * (0.94 + 0.12 * n)
                fr[Y, X, :3] = snap(np.clip(c, 0, 255)); fr[Y, X, 3] = 255
        out.append(fr)
    # unlit: the free flame gone, the glow gone to dead coals
    unlit = np.zeros((FH, FW, 4), np.uint8); u = base.copy()
    g = u[glow, :3].astype(float) @ [0.3, 0.59, 0.11]
    u[glow, :3] = np.stack([g * 0.34 + 10, g * 0.30 + 8, g * 0.28 + 8], 1).astype(np.uint8)
    unlit[y0:y0 + h, x0:x0 + w] = u
    return out, unlit

VARIANTS = 3                                                    # drawings of each fire

def ready():
    return [o for o, F in LIT.items() if all(os.path.exists(f"{PICKS_DIR}/{F['pick']}" + (f'_{v + 1}' if v else '') + '.png') for v in range(VARIANTS))]

def preview():
    os.makedirs(f'{D}/out', exist_ok=True); strips = []
    for oid, var in ((o, v) for o in ready() for v in range(VARIANTS)):
        fr, unlit = lit_frames(oid, var); FH, FW = fr[0].shape[:2]
        if var: unlit = None
        strip = np.concatenate(fr + ([unlit] if unlit is not None else []), 1)
        bg = np.zeros(strip.shape, np.uint8); bg[..., :3] = (58, 72, 52); bg[..., 3] = 255
        im = Image.alpha_composite(Image.fromarray(bg), Image.fromarray(strip)); strips.append(im.resize((im.width * 4, im.height * 4), Image.NEAREST))
        gif = [Image.alpha_composite(Image.fromarray(bg[:, :FW]), Image.fromarray(x)).resize((FW * 6, FH * 6), Image.NEAREST) for x in fr]
        gif[0].save(f'{D}/out/{oid.lower()}_{var + 1}.gif', save_all=True, append_images=gif[1:], duration=100, loop=0)
    out = Image.new('RGBA', (max(s.width for s in strips), sum(s.height + 8 for s in strips)), (20, 20, 20, 255)); y = 0
    for s in strips: out.paste(s, (0, y)); y += s.height + 8
    out.save(f'{D}/out/preview.png'); print(f'{D}/out/preview.png')

def install():
    os.makedirs(DST, exist_ok=True)
    main = f'{ROOT}/frontend/src/main.js'; js = open(main).read()
    js = re.sub(r"    a17\w+: '[^']*',\n", '', js)
    files, art = {}, {}                                         # file -> its key; the old sheet -> its key (or its variants' keys)
    for oid in ready():
        F = LIT[oid]
        for var in range(VARIANTS):
            fr, unlit = lit_frames(oid, var); sfx = f'_{var + 1}' if var else ''
            Image.fromarray(np.concatenate(fr, 1)).save(f"{DST}/{F['file']}{sfx}.png"); files[F['file'] + sfx] = F['key'] + sfx
            art.setdefault(F['file'], []).append(F['key'] + sfx)
            if F.get('unlit') and not var:
                Image.fromarray(unlit).save(f"{DST}/{F['unlit'][0]}.png"); files[F['unlit'][0]] = F['unlit'][1]; art[F['unlit'][0]] = F['unlit'][1]
        print('installed', oid, VARIANTS, 'x', len(fr), 'frames')
    for f, key in sorted(files.items(), reverse=True):          # each after its old sheet's line (the variants in order)
        m = re.search(rf"^    {re.sub(r'_[0-9]+$', '', f)}: [^\n]*\n", js, re.M)
        js = js[:m.end()] + f"    {key}: './assets/mapObjects/all17/{f}.png',\n" + js[m.end():]
    open(main, 'w').write(js)
    biome_art.write('ALL', art, [], merge=True)
    import crisp; crisp.apply(quiet=True)                       # (its soft shading brought to flat clusters, as all the map art is)

if __name__ == '__main__':
    cmd = ARGS[0] if ARGS else ''
    if cmd == 'gen': L.gen_sheet(ARGS[1], int(ARGS[2]) if len(ARGS) > 2 else 1)
    elif cmd == 'redo': L.gen_sheet(ARGS[1], 1, set(ARGS[3:]), int(ARGS[2]))
    elif cmd == 'layout':
        rows = L.SHEETS[ARGS[1]]; boxes = L.layout(rows, 8); im = Image.new('RGBA', (L.W, L.W), (30, 30, 30, 255)); L.heroes(im, boxes)
        from PIL import ImageDraw
        for row in rows:
            for oid, w, h, *_ in row:
                if oid.startswith('='): im.alpha_composite(L.reference(oid[1:], w, h), boxes[oid][:2])
                elif not oid.startswith('HERO'): ImageDraw.Draw(im).rectangle(tuple(boxes[oid][:2]) + (boxes[oid][2] - 1, boxes[oid][3] - 1), outline=(200, 200, 60))
        im.save(f'{L.OUT}/layout_{ARGS[1]}.png'); print(f'{L.OUT}/layout_{ARGS[1]}.png')
    elif cmd == 'pick':                                       # pick sheet/file [n]: that drawing becomes its object's n-th
        f = ARGS[1]; oid = f.split('/')[-1].rsplit('_', 1)[0] if f.split('/')[-1][-2:-1] == '_' else f.split('/')[-1]
        n = int(ARGS[2]) if len(ARGS) > 2 else 1; dst = f'{PICKS_DIR}/{oid}' + (f'_{n}' if n > 1 else '') + '.png'
        os.makedirs(PICKS_DIR, exist_ok=True); shutil.copy(f'{L.OUT}/{f}.png', dst); print('picked', f, '->', dst.split('/')[-1])
    elif cmd == 'preview': preview()
    elif cmd == 'install': install()
    else: print(__doc__)
