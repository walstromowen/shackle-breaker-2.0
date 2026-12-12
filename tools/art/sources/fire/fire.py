"""The fires, redrawn for every biome and interior: the standing torch and the campfire. Each base (the torch's stand, the campfire's ring of
stones and logs) is drawn on a lineup sheet (unified/lineup.py) beside the heroes and approved village drawings, unlit; the fire is drawn here
in code over eight frames, so it moves and loops cleanly.

The plains' first redraw of the torch had lost its fire (a bare tripod), and every other place still had the old brazier and the old
campfire. The torch's stand is as tall as the heroes and its fire rises above it, so its picture is taller than the object's two cells (art
drawn to the one scale stands on its cells whatever its height). The unlit brazier of the catacomb puzzle (BRAZIER_UNLIT, which becomes a
STANDING_TORCH when lit) is the same stand with its embers dead.

    python3 fire.py layout <torch|campfire>    -> ../unified/out/lineup/layout_<sheet>.png
    python3 fire.py gen <torch|campfire> [seed]
    python3 fire.py redo <torch|campfire> <seed> <slot>...
    python3 fire.py pick <sheet/file>          -> picks/<OID>.png (the drawing to install)
    python3 fire.py preview                    -> out/preview.png (the frames, large) and out/<oid>.gif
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
L.SHEETS['campfire'] = [
    [('HERO', 40, 48), ('HERO2', 40, 48), ('=v_house/ABANDONED_STONE_HOUSE', 160, 160), ('=OAK_TREE_1', 112, 136)],
    [('CAMPFIRE_BASE', 30, 18), ('CAMPFIRE_BASE#2', 30, 18), ('CAMPFIRE_BASE#3', 30, 18), ('=torch/TORCH_STAND', 26, 54),
     ('=size/BOULDER_1', 26, 22), ('=size/TREE_STUMP', 24, 17), ('=size/BARREL', 21, 22)],
]
for s, by in (('torch', 'smithy'), ('torch_tall', 'smithy'), ('torch3d', 'smithy'), ('campfire', 'stone house and the oak')):
    L.SHEET_GAP[s] = 8; L.LEAD[s] = VILLAGE.format(by); L.BARE[s] = 'no grass, no fire, no flames'
L.VIEW['torch3d'] = L.TOPVIEW

# ---- the fire ----
# Each fire has a flame of its own kind (FLAMES: a torch's is tall, narrow and quick, licking up from its basket; a campfire's broad, lower and
# redder, rolling slowly over its logs with more sparks), and each object comes in three drawings, the same fire with its own noise and beat,
# so no two fires in sight burn alike (the renderer also starts each fire's loop at a frame of its own).
PAL = [(150, 42, 24), (214, 78, 26), (247, 148, 40), (255, 214, 90), (255, 246, 190)]   # dark red edge .. pale core (as shown)
CUTS = [0.10, 0.30, 0.55, 0.80]
FLAMES = {
    'torch': dict(pal=PAL, cuts=CUTS, cells=(4, 2), sway=1.4, stretch=0.14, beat=2, rise=4, sparks=((-3, 0), (2, 4)), grain=0.5),
    'camp': dict(pal=[(124, 30, 20), (190, 58, 24), (236, 118, 32), (252, 190, 74), (255, 236, 170)], cuts=[0.08, 0.27, 0.52, 0.80],
                 cells=(8, 4), sway=0.9, stretch=0.22, beat=1, rise=4, sparks=((-5, 0), (1, 3), (5, 6)), grain=0.65),
}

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

def flame(f, tongues, H, W=32, kind='torch', var=0):
    """frame f's fire: an (H + 2) x W RGBA picture whose bottom row is the fire's root, centred: a few tongues ((offset from the centre,
    height, half width at the root, sway phase)), each leaning and stretching on its own beat, broken up by noise that rises through them
    (32 rows, rising 4 a frame: it comes round in the eight frames), and its sparks. `kind` the flame's look (FLAMES), `var` which of its drawings"""
    K = FLAMES[kind]; PAL, CUTS = K['pal'], K['cuts']
    c0, c1 = K['cells']
    NOISE = 0.65 * _noise(32, 32, c0, 7 + 10 * var + (0 if kind == 'torch' else 100)) + 0.35 * _noise(32, 32, c1, 8 + 10 * var + (0 if kind == 'torch' else 100))
    rng = np.random.default_rng(var + (0 if kind == 'torch' else 50))
    tongues = [(dx, th * (0.92 + 0.16 * rng.random()), w0, (ph + 0.37 * var) % 1) for dx, th, w0, ph in tongues]
    t = f / FRAMES
    out = np.zeros((H + 2, W, 4), np.uint8)
    for yy in range(H + 2):
        h = H + 1 - yy                                          # height above the root
        for x in range(W):
            v = -1.0
            for dx, th, w0, ph in tongues:
                th = th * (1 + K['stretch'] * np.sin(2 * np.pi * (t + ph) * K['beat']))   # it stretches and shrinks
                k = h / th
                if k >= 1: continue
                w = w0 * (1 - k) ** 0.75
                c = W / 2 - 0.5 + dx + K['sway'] * np.sin(2 * np.pi * (t + ph) + h * 0.25) * k
                v = max(v, (1 - abs(x - c) / w) * (1 - 0.55 * k))
            n = NOISE[(h + f * K['rise']) % 32, (x + 13 + 5 * var) % 32]
            I = v + K['grain'] * (n - 0.5) * (0.4 + h / H)
            lvl = sum(I > c_ for c_ in CUTS)
            if lvl and v > -0.2:
                out[yy, x, :3] = PAL[lvl]; out[yy, x, 3] = 255
    for k, (dx, ph) in enumerate(K['sparks']):                  # sparks rising from it, each on its own beat
        s = (f + ph + 3 * var) % FRAMES
        y = H + 1 - (int(H * 0.55) + s * 2); x = W // 2 + dx + (1 if s % 4 in (1, 2) else 0) * (1 if k else -1)
        if 0 <= y < H + 2 and s < 6 and out[y, x, 3] == 0:
            out[y, x, :3] = PAL[3] if s < 3 else PAL[2]; out[y, x, 3] = 255
    return out

# ---- the bases ----
def base(oid, dim=1.0):
    """a drawn base, hard-edged, its painted ground's pale specks off, cropped and lifted like the terrain (x 1.3 + 8), then dimmed by `dim`
    (the campfire's grey stones came out near white)"""
    a = np.asarray(Image.open(f'{PICKS_DIR}/{oid}.png').convert('RGBA')).copy()
    a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
    rgb = a[..., :3].astype(float); mx, mn = rgb.max(2), rgb.min(2); bot = np.nonzero(a[..., 3].any(1))[0].max()
    sp = (a[..., 3] > 0) & (rgb.mean(2) > 150) & ((mx - mn) / np.maximum(mx, 1) < 0.15); sp[:bot - 5] = False; a[sp, 3] = 0
    im = Image.fromarray(a); im = R.lighten(im.crop(im.getbbox()))
    b = np.asarray(im).copy(); b[..., :3] = (b[..., :3] * dim).astype(np.uint8)
    return b

def embers(s, y0, y1):
    """a base's hot pixels between rows y0 and y1 (embers, glowing coals): strong red, not the reddish wood of a post"""
    rgb = s[..., :3].astype(int)
    m = (s[..., 3] > 0) & (rgb[..., 0] > 90) & (rgb[..., 0] > 1.6 * rgb[..., 1]) & (rgb[..., 0] > 1.6 * rgb[..., 2])
    m[:y0] = False; m[y1:] = False
    return m

# per object: its base, frame w x h, foot above the frame's bottom, the fire's root (rows below the base's top: an int, or a share of
# its height), how the fire is drawn, the rows of the base its embers glow in, and its files / keys
FIRES = {
    'STANDING_TORCH': dict(base='TORCH_3D', kind='torch', fw=40, fh=112, pad=3, root=6, front=8, H=24, ember_rows=18,   # (sheet torch3d)
                           tongues=[(0, 24, 6.5, 0.0), (-5, 16, 4.6, 0.35), (5, 17, 4.6, 0.7), (-1, 11, 8.5, 0.15), (3, 12, 7.0, 0.55)],
                           file='objStandingTorch', key='a17StandingTorch', unlit=('objBrazierUnlit', 'a17BrazierUnlit')),
    'CAMPFIRE': dict(base='CAMPFIRE_BASE', kind='camp', dim=0.78, fw=32, fh=44, pad=5, root=0.55, H=16, ember_rows=99,
                     tongues=[(0, 16, 6.0, 0.0), (-5, 10, 4.0, 0.35), (5, 11, 4.0, 0.7), (-2, 7, 7.0, 0.15), (3, 8, 6.5, 0.55)],
                     file='objCampfire', key='a17Campfire'),
}

VARIANTS = 3                                                    # drawings of each fire (the same base, its own flame)

def frames(oid, var=0):
    F = FIRES[oid]; FW, FH = F['fw'], F['fh']
    s = base(F['base'], F.get('dim', 1.0)); sh, sw = s.shape[:2]
    rows = np.nonzero(s[..., 3].any(1))[0]; top = rows.min()
    cols = np.nonzero(s[top:top + 3, :, 3].any(0))[0]; cx = int(round((cols.min() + cols.max()) / 2))
    if oid == 'CAMPFIRE': cx = sw // 2
    hot = embers(s, top, top + F['ember_rows'])
    root_dy = F['root'] if isinstance(F['root'], int) else int(round(sh * F['root']))
    x0, y0 = (FW - sw) // 2, FH - F['pad'] - sh                 # the base's place in the frame
    out = []
    for f in range(FRAMES):
        fr = np.zeros((FH, FW, 4), np.uint8); st = s.copy()
        glow = 0.88 + 0.24 * (0.5 + 0.5 * np.sin(2 * np.pi * (f + 3 * var) / FRAMES * 2))     # the embers breathe
        st[hot, :3] = np.clip(st[hot, :3] * glow, 0, 255).astype(np.uint8)
        fr[y0:y0 + sh, x0:x0 + sw] = st
        fl = flame(f, F['tongues'], F['H'], kind=F['kind'], var=var); fh = fl.shape[0]
        root = y0 + top + root_dy                               # the fire's root
        oy, ox = root - fh + 1, x0 + cx - fl.shape[1] // 2
        for y in range(fh):
            for x in range(fl.shape[1]):
                if fl[y, x, 3] == 0: continue
                Y, X = oy + y, ox + x
                if not (0 <= Y < FH and 0 <= X < FW): continue
                if 'front' in F and Y > y0 + top + F['front'] and fr[Y, X, 3] > 0: continue   # the basket's front rim is before it
                fr[Y, X] = fl[y, x]
        out.append(fr)
    unlit = None
    if F.get('unlit'):
        unlit = np.zeros((FH, FW, 4), np.uint8); st = s.copy()
        g = st[hot, :3].astype(float) @ [0.3, 0.59, 0.11]
        st[hot, :3] = np.stack([g * 0.42 + 10, g * 0.38 + 8, g * 0.36 + 8], 1).astype(np.uint8)   # dead coals
        unlit[y0:y0 + sh, x0:x0 + sw] = st
    return out, unlit

def ready():
    return [o for o, F in FIRES.items() if os.path.exists(f"{PICKS_DIR}/{F['base']}.png")]

def preview():
    os.makedirs(f'{D}/out', exist_ok=True); strips = []
    for oid, var in ((o, v) for o in ready() for v in range(VARIANTS)):
        fr, unlit = frames(oid, var); FH, FW = fr[0].shape[:2]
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
        F = FIRES[oid]
        for var in range(VARIANTS):
            fr, unlit = frames(oid, var); sfx = f'_{var + 1}' if var else ''
            Image.fromarray(np.concatenate(fr, 1)).save(f"{DST}/{F['file']}{sfx}.png"); files[F['file'] + sfx] = F['key'] + sfx
            art.setdefault(F['file'], []).append(F['key'] + sfx)
            if unlit is not None and not var:
                Image.fromarray(unlit).save(f"{DST}/{F['unlit'][0]}.png"); files[F['unlit'][0]] = F['unlit'][1]; art[F['unlit'][0]] = F['unlit'][1]
        print('installed', oid, VARIANTS, 'x', len(fr), 'frames')
    for f, key in sorted(files.items(), reverse=True):          # each after its old sheet's line (the variants in order)
        m = re.search(rf"^    {re.sub(r'_[0-9]+$', '', f)}: [^\n]*\n", js, re.M)
        js = js[:m.end()] + f"    {key}: './assets/mapObjects/all17/{f}.png',\n" + js[m.end():]
    open(main, 'w').write(js)
    biome_art.write('ALL', art, [], merge=True)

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
    elif cmd == 'pick':                                       # pick sheet/file: that drawing becomes its object's base
        f = ARGS[1]; oid = f.split('/')[-1].rsplit('_', 1)[0] if f.split('/')[-1][-2:-1] == '_' else f.split('/')[-1]
        os.makedirs(PICKS_DIR, exist_ok=True); shutil.copy(f'{L.OUT}/{f}.png', f'{PICKS_DIR}/{oid}.png'); print('picked', f, '->', oid)
    elif cmd == 'preview': preview()
    elif cmd == 'install': install()
    else: print(__doc__)
