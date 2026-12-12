"""The cliff kit: every piece of a plains cliff drawn on ONE 512 px scene, beside the heroes, the stone house, the cave entrance, a boulder
and the pine (the lineup's approved drawings), so the cliffs come out by the same hand as the objects that stand on them.

Why: the cliff face in the game today (plains_rollout/cliff.py) was asked for as a "seamless texture" on its own, with nothing beside it,
so it came out brown and busy, unoutlined, a different hand from the houses; the stairs were a separate sheet again. Here every piece is
inpainted into the same scene, one after the other, each drawn looking at the references and at the pieces finished before it:

    1 FACE      the south face of a plateau: 60 px tall (materialTerrain FACE_H), its two ends rounded off where it turns the corner
    2 RIMS      the turf rim along the plateau's west, north and east edges (in this front-on view those sides show only an edge)
    3 STAIR_S   steps down the south face, cut between face stones already drawn, so they share its stones
    4 STAIR_N   steps down the north edge, going away from the viewer
    5 STAIR_E   steps down the east edge, climbing from right to left
    6 STAIR_W   steps down the west edge, climbing from left to right

The geometry is the game's (one cell 32 px; terrainGenerator._stairShapesAt): the plateau is cells 2..13 x 1..7 of the 16 x 16-cell
scene, the stairs stand on their real walk and carve cells (S 5 x 3 cells with the face under it, N 5 x 2, E and W 3 x 4), so every piece is
cut out at the size the renderer lays it down. The ground is the game's own plains grass, before the lift (the objects are drawn dark and
the terrain lifted x1.3+8, materialTerrain LIGHTEN), so the sheet is in the same light as the drawings beside it.

    python3 kit.py layout          -> out/kit_layout.png   (the scene, the masks numbered, each with its blocking)
    python3 kit.py gen [seed]      -> out/kit_<seed>.png, out/kit_<seed>/<STEP>.png (the scene after each step)
    python3 kit.py redo <seed> <STEP>...   (draw those steps again, and every step after them, with seed+1)
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[1:]; sys.argv = sys.argv[:1]
sys.path.insert(0, f'{D}/../unified'); sys.path.insert(0, f'{D}/..')
import lineup as L
B, R = L.B, L.R
OUT = f'{D}/out'
W, C = 512, 32                                      # the sheet, one cell
FACE_H = 60
MAT = f'{R.ROOT}/frontend/src/assets/tilesets/plains/material'

# the plateau, in px: cells 2..13 x 1..7 (its south edge on y 256, the face below it to 316)
PX0, PX1, PY0, PY1 = 2 * C, 14 * C, 1 * C, 8 * C
FACE_Y1 = PY1 + FACE_H
# the stairs, in cells as the generator finds them (anchor cell c, r -> piece ox, oy, w, h; walk [c, r, w, h])
STAIRS = {'S': dict(c=5, r=7, ox=4, oy=6, w=5, h=3, walk=(5, 6, 3, 3)),
          'N': dict(c=7, r=1, ox=6, oy=1, w=5, h=2, walk=(7, 1, 3, 2)),
          'E': dict(c=13, r=5, ox=11, oy=3, w=3, h=4, walk=(11, 5, 3, 1)),
          'W': dict(c=2, r=5, ox=2, oy=3, w=3, h=4, walk=(2, 5, 3, 1))}
# references standing on the lower ground: (drawing, foot x centre, foot y)
# ('obj:<file>': an installed drawing, lifted, so it is unlifted first; the stone-walled house is the one whose footing the cliff copies)
REFS = [('obj:plains17/objAbandonedStoneHouseLeft.png', 120, 500), ('1/CAVE_ENTRANCE', 268, 500), ('size/BOULDER_1', 336, 498), ('1/PINE_TREE', 400, 500)]
HEROS = [(0, 40, 360), (1, 456, 360), (0, 216, 352)]             # (which hero, x centre, foot y): one at the foot of each part of the face

STYLE = ("Drawn exactly like the characters, the stone house, the cave entrance and the boulder already on this picture, by the same artist: "
         "the same pixel size, a one-pixel dark outline round every stone, flat shading in a few tones, stones a few pixels to a dozen pixels "
         "across, the same dark muted colours, light from the top-left. Seen the way the houses are seen: straight on from the front and a "
         "little above, so a wall facing the viewer shows its whole front and a side facing away shows only its top edge. ")
STONE = ("rounded grey field stones like the stone house's footing and the cave entrance, stacked and set in dark earth, each with its own "
         "dark outline, a lit top-left and a shaded underside, a little moss and a few roots in the joints")
# (step, its mask as rectangles (x0, y0, x1, y1) in px, its words)
def _st(k, pad=(0, 0, 0, 0)):
    s = STAIRS[k]; l, t, r, b = pad
    return (s['ox'] * C - l, s['oy'] * C - t, (s['ox'] + s['w']) * C + r, (s['oy'] + s['h']) * C + b)
STEPS = [
    ('FACE', [(PX0 - 8, PY1 - 8, PX1 + 8, FACE_Y1 + 8)],
     f"the front face of a grassy rise in the ground, a low cliff 60 pixels tall seen straight on: a wall of {STONE}; along its top a lip "
     "of turf with grass overhanging the edge a few pixels; at its foot a few fallen stones and grass. Its left and right ends turn the corner, "
     "the stones rounding off back into the rise, like the corners of the stone house"),
    ('RIMS', [(PX0 - 6, PY0 - 6, PX0 + 6, PY1 - 8), (PX0 - 6, PY0 - 6, PX1 + 6, PY0 + 6), (PX1 - 6, PY0 - 6, PX1 + 6, PY1 - 8)],
     "the edge of the grassy rise along its left, back and right sides, seen from above: a rim of turf with a dark outline, the grass on top "
     "ending in a clean line, a sliver of the same grey stones as the front face showing just under it, the low ground beyond it. "
     "It joins the front face's corners"),
    ('STAIR_S', [_st('S', (0, 0, 0, FACE_H - C + 8))],
     f"a flight of six broad stone steps going straight down the front face of the rise toward the viewer, from the grass on top to the "
     f"ground at the foot, cut into the face: each step a slab of the same {STONE}, its tread lit, its front in shade; on both sides a "
     "short wall of the face's stones, so the steps sit in a notch in the face; the turf lip stops at the walls, nothing crosses the steps"),
    ('STAIR_N', [_st('N', (0, C - 8, 0, 0))],
     "a flight of stone steps going down the back edge of the grassy rise, away from the viewer, from the grass on top to the low ground "
     f"behind it: the steps seen from above, each tread a slab of {STONE}, getting lower as they go back; on both sides a short wall of "
     "the same stones; the turf rim stops at the walls, nothing crosses the steps"),
    ('STAIR_E', [_st('E', (0, 0, C - 8, 8))],
     "a flight of stone steps going down the right edge of the grassy rise to the low ground on the right, seen from the front: the steps "
     f"climb from right to left, each step a slab of {STONE}, its tread lit, its front in shade; behind them a wall of the face's stones "
     "stepping down with them, in front of them a low wall; the turf rim stops at the walls, nothing crosses the steps"),
    ('STAIR_W', [_st('W', (C - 8, 0, 0, 8))],
     "a flight of stone steps going down the left edge of the grassy rise to the low ground on the left, seen from the front: the steps "
     f"climb from left to right, each step a slab of {STONE}, its tread lit, its front in shade; behind them a wall of the face's stones "
     "stepping down with them, in front of them a low wall; the turf rim stops at the walls, nothing crosses the steps"),
]

def scene():
    """the scene the steps are drawn into: the plains grass below and on the plateau (darker below, as the renderer's depth shade), the
    references and heroes on the low ground"""
    g = np.asarray(Image.open(f'{MAT}/grass.png').convert('RGB')).astype(float)
    low = Image.fromarray(np.clip(g * 0.82, 0, 255).astype(np.uint8)).crop((0, 0, W, W))
    top = Image.fromarray(g.astype(np.uint8)).crop((0, 0, PX1 - PX0, PY1 - PY0))
    im = low.convert('RGBA'); im.paste(top, (PX0, PY0))
    for name, x, y in REFS:
        r = B.unlift(Image.open(f'{R.OBJ}/{name[4:]}').convert('RGBA')) if name.startswith('obj:') else L.reference(name, 999, 999)
        r = r.crop(r.getbbox()); im.alpha_composite(r, (x - r.width // 2, y - r.height))
    for k, x, y in HEROS:
        f = B.unlift(B.HEROES[k].crop(B.HEROES[k].getbbox())); im.alpha_composite(f, (x - f.width // 2, y - f.height))
    return im

def mask_of(rects):
    m = Image.new('RGB', (W, W), (0, 0, 0)); d = ImageDraw.Draw(m)
    for x0, y0, x1, y1 in rects: d.rectangle((x0, y0, x1 - 1, y1 - 1), fill=(255, 255, 255))
    return m

def blocking(im):
    """the geometry in flat shapes, for the layout only: what each step is to draw, where"""
    d = ImageDraw.Draw(im); rng = np.random.default_rng(3)
    stone, dark, lit, turf = (92, 90, 84), (28, 26, 24), (128, 124, 112), (70, 78, 40)
    d.rectangle((PX0, PY1, PX1 - 1, FACE_Y1 - 1), fill=(58, 52, 44))
    for _ in range(170):                                             # face stones
        x = rng.integers(PX0 + 2, PX1 - 8); y = rng.integers(PY1 + 6, FACE_Y1 - 4); w = rng.integers(8, 18); h = rng.integers(6, 11)
        d.ellipse((x, y, x + w, y + h), fill=stone, outline=dark); d.arc((x + 1, y + 1, x + w - 2, y + h - 2), 180, 270, fill=lit)
    d.rectangle((PX0, PY1 - 3, PX1 - 1, PY1 + 3), fill=turf, outline=dark)
    for x0, x1, y0, y1 in ((PX0 - 2, PX0 + 3, PY0, PY1), (PX1 - 3, PX1 + 2, PY0, PY1), (PX0, PX1, PY0 - 2, PY0 + 3)):
        d.rectangle((x0, y0, x1 - 1, y1 - 1), fill=stone, outline=dark)
    for k, s in STAIRS.items():                                      # the walk cells as treads
        c, r, w, h = s['walk']; x0, y0, x1, y1 = c * C, r * C, (c + w) * C, (r + h) * C
        if k == 'S': y1 = FACE_Y1
        n = 6 if k in 'SN' else 4
        for i in range(n):
            if k in 'SN':
                a, b = y0 + (y1 - y0) * i // n, y0 + (y1 - y0) * (i + 1) // n
                d.rectangle((x0, a, x1 - 1, b - 1), fill=lit if i % 2 == 0 else stone, outline=dark)
            else:
                a, b = x0 + (x1 - x0) * i // n, x0 + (x1 - x0) * (i + 1) // n
                d.rectangle((a, y0, b - 1, y1 - 1), fill=lit if i % 2 == 0 else stone, outline=dark)
        d.rectangle((s['ox'] * C, s['oy'] * C, (s['ox'] + s['w']) * C - 1, (s['oy'] + s['h']) * C - 1), outline=(200, 60, 60))
    return im

def layout():
    im = blocking(scene()); d = ImageDraw.Draw(im)
    for n, (name, rects, _) in enumerate(STEPS, 1):
        for x0, y0, x1, y1 in rects: d.rectangle((x0, y0, x1 - 1, y1 - 1), outline=(255, 220, 0))
        x0, y0 = rects[0][:2]; d.rectangle((x0, y0, x0 + 7, y0 + 9), fill=(0, 0, 0)); d.text((x0 + 1, y0 - 1), str(n), fill=(255, 220, 0))
    os.makedirs(OUT, exist_ok=True); im.save(f'{OUT}/kit_layout.png')
    im.resize((W * 2, W * 2), Image.NEAREST).save(f'{OUT}/kit_layout_x2.png'); print(f'{OUT}/kit_layout.png')

def gen(seed=1, redo=()):
    os.makedirs(f'{OUT}/kit_{seed}', exist_ok=True)
    im, again = scene(), False
    for name, rects, text in STEPS:
        fn = f'{OUT}/kit_{seed}/{name}.png'
        again = again or name in redo
        if os.path.exists(fn) and not again: im = Image.open(fn).convert('RGBA'); continue
        if os.path.exists(fn): os.rename(fn, fn[:-4] + f'_was{seed}.png')
        desc = (f"{text}. Part of a scene for a top-down RPG, beside the heroes and the houses at their real size. {STYLE}Only this in the "
                "masked part, joining what is around it; no sky, no border, no text")
        body = {'description': desc[:2000], 'seed': seed + (1 if again else 0), 'no_background': False, 'crop_to_mask': False,
                'inpainting_image': {'image': R.img(im.convert('RGB')), 'size': {'width': W, 'height': W}},
                'mask_image': {'image': R.img(mask_of(rects)), 'size': {'width': W, 'height': W}}}
        r = L.api('POST', '/inpaint-v3', body)
        if 'background_job_id' not in r: print(name, str(r)[:300], flush=True); return
        ims = L.images_of(L.wait(r['background_job_id']))
        if not ims: print(name, 'no image', flush=True); return
        got = ims[0].convert('RGBA')
        if got.size != (W, W): got = got.resize((W, W), Image.NEAREST)
        m = np.asarray(mask_of(rects))[..., 0] > 0                    # only the masked part is taken: the rest stays exactly as it was
        a = np.asarray(im).copy(); a[m] = np.asarray(got)[m]; im = Image.fromarray(a)
        im.save(fn); print(name, 'ok', flush=True)
    im.save(f'{OUT}/kit_{seed}.png'); im.resize((W * 2, W * 2), Image.NEAREST).save(f'{OUT}/kit_{seed}_x2.png'); print(f'{OUT}/kit_{seed}.png')

if __name__ == '__main__':
    cmd = ARGS[0] if ARGS else 'layout'
    if cmd == 'layout': layout()
    elif cmd == 'gen': gen(int(ARGS[1]) if len(ARGS) > 1 else 1)
    elif cmd == 'redo': gen(int(ARGS[1]), set(ARGS[2:]))
