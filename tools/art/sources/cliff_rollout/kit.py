"""The cliff kit: every piece of a plains cliff drawn on ONE 512 px scene, beside the heroes, the stone house, the cave entrance, a boulder
and the pine (the lineup's approved drawings), so the cliffs come out by the same hand as the objects that stand on them.

Why: the cliff face in the game today (plains_rollout/cliff.py) was asked for as a "seamless texture" on its own, with nothing beside it,
so it came out brown and busy, unoutlined, a different hand from the houses; the stairs were a separate sheet again. Here every piece is
inpainted into the same scene, one after the other, each drawn looking at the references and at the pieces finished before it:

    1 FACE      the south face of the plateau: 60 px tall (materialTerrain FACE_H), upright, as the houses' front walls are; at each end the
                side edge carries on down beside it as an end column, its foot cut at 45 degrees so the side edge bends into the face
    2 SIDES     an even edge of stone, SIDE_T px wide, along the west, north and east sides (walls seen edge-on, or facing away, in this
                three-quarter view show only their edge), running on into the face's end columns

The usual three-quarter-view cliff (the projection the houses are drawn in): the full height shows only on the south face; the other sides
show an even edge; the corners end upright with a short bevel.
    3 STAIR_S   steps down the south face, cut between face stones already drawn, so they share its stones
    4 STAIR_N   steps down the north wall, going away from the viewer
    5 STAIR_E   steps down the east wall, climbing from right to left
    6 STAIR_W   steps down the west wall, climbing from left to right

The geometry is the game's (one cell 32 px; terrainGenerator._stairShapesAt): the plateau is cells 2..13 x 2..7 of the 16 x 16-cell
scene, its walls outside those cells (as the south face already hangs outside them), the stairs on their real walk and carve cells
(S 5 x 3 cells with the face under it, N 5 x 2, E and W 3 x 4), their treads carried on across the wall, so every piece is cut out at the
size the renderer lays it down. The ground is the game's own plains grass, before the lift (the objects are drawn dark and the terrain
lifted x1.3+8, materialTerrain LIGHTEN), so the sheet is in the same light as the drawings beside it.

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

SIDE_T = 16                                         # the width of the edge along the west, north and east sides, and of the bevel
# the plateau, in px: cells 2..13 x 2..7 (its south edge on y 256, the face below it to 316)
PX0, PX1, PY0, PY1 = 2 * C, 14 * C, 2 * C, 8 * C
FACE_Y1 = PY1 + FACE_H
H, T = FACE_H, SIDE_T
# the cliff's parts as polygons: the even edges outside the plateau's west, north and east sides; the south face under its south edge;
# at each end of the face the side edge carried on down as its end column, the column's foot cut at 45 degrees into the face's foot
POLY = {'N': [(PX0 - T, PY0 - T), (PX1 + T, PY0 - T), (PX1 + T, PY0), (PX0 - T, PY0)],
        'W': [(PX0 - T, PY0), (PX0, PY0), (PX0, PY1), (PX0 - T, PY1)],
        'E': [(PX1, PY0), (PX1 + T, PY0), (PX1 + T, PY1), (PX1, PY1)],
        'WC': [(PX0 - T, PY1), (PX0, PY1), (PX0, FACE_Y1), (PX0 - T, FACE_Y1 - T)],
        'EC': [(PX1, PY1), (PX1 + T, PY1), (PX1 + T, FACE_Y1 - T), (PX1, FACE_Y1)],
        'S': [(PX0, PY1), (PX1, PY1), (PX1, FACE_Y1), (PX0, FACE_Y1)]}
OUTLINE = [(PX0 - T, PY0 - T), (PX1 + T, PY0 - T), (PX1 + T, FACE_Y1 - T), (PX1, FACE_Y1), (PX0, FACE_Y1), (PX0 - T, FACE_Y1 - T)]
# the stairs, in cells as the generator finds them (anchor cell c, r -> piece ox, oy, w, h; walk [c, r, w, h])
STAIRS = {'S': dict(c=6, r=7, ox=5, oy=6, w=5, h=3, walk=(6, 6, 3, 3)),
          'N': dict(c=7, r=2, ox=6, oy=2, w=5, h=2, walk=(7, 2, 3, 2)),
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
# (step, its mask: polygons and rectangles (x0, y0, x1, y1) in px, grown by GROW px, its words)
GROW = 6
def _st(k, pad=(0, 0, 0, 0)):
    s = STAIRS[k]; l, t, r, b = pad
    return (s['ox'] * C - l, s['oy'] * C - t, (s['ox'] + s['w']) * C + r, (s['oy'] + s['h']) * C + b)
STEPS = [
    ('FACE', [POLY['S'], POLY['WC'], POLY['EC']],
     f"the front face of a grassy rise in the ground, a low cliff 60 pixels tall seen straight on: a wall of {STONE}; along its top a lip "
     "of turf with grass overhanging the edge a few pixels; at its foot a few fallen stones and grass. It stands upright like the houses' front "
     "walls. At each end a narrow column of the same stones where the wall turns the corner, the left one a little lit, the right one in "
     "shade, carrying on the stone edge of the side above it, its foot cut off at 45 degrees into the foot of the wall"),
    ('SIDES', [POLY['W'], POLY['N'], POLY['E']],
     f"the stone edge along the left, back and right sides of the grassy rise, an even band 16 pixels wide all the way round: {STONE}, "
     "seen from above, a lip of turf along its inner edge where the grass on top ends in a clean line, the low ground beyond it; the left "
     "edge a little lit, the right edge in shade; it runs on down into the end columns of the front face, the same stones, no seam"),
    ('STAIR_S', [_st('S', (0, 0, 0, FACE_H - C + 8))],
     f"a flight of six broad stone steps going straight down the front face of the rise toward the viewer, from the grass on top to the "
     f"ground at the foot, cut into the face: each step a slab of the same {STONE}, its tread lit, its front in shade; on both sides a "
     "narrow column of the face's stones, the ends of the face, their feet cut at 45 degrees, so the steps sit in a notch in the face; the turf lip stops at the walls, nothing crosses the steps"),
    ('STAIR_N', [_st('N', (0, T + 8, 0, 0))],
     "a flight of stone steps going down through the back edge of the grassy rise, away from the viewer, from the grass on top to the low ground "
     f"behind it: the steps seen from above, each tread a slab of {STONE}, getting lower as they go back; on both sides a short wall of "
     "the same stones; the turf lip stops at the walls, nothing crosses the steps"),
    ('STAIR_E', [_st('E', (0, 0, T + 8, 0))],
     "a flight of stone steps going down through the right edge of the grassy rise to the low ground on the right, seen from the front: the steps "
     f"climb from right to left, each step a slab of {STONE}, its tread lit, its front in shade; behind them the wall they are cut into, of the face's stones, "
     "getting taller step by step as they go down, its top edged with turf, in front of them only the 16 pixel stone edge of the grass beside them; the turf lip stops at the walls, nothing crosses the steps"),
    ('STAIR_W', [_st('W', (T + 8, 0, 0, 0))],
     "a flight of stone steps going down through the left edge of the grassy rise to the low ground on the left, seen from the front: the steps "
     f"climb from left to right, each step a slab of {STONE}, its tread lit, its front in shade; behind them the wall they are cut into, of the face's stones, "
     "getting taller step by step as they go down, its top edged with turf, in front of them only the 16 pixel stone edge of the grass beside them; the turf lip stops at the walls, nothing crosses the steps"),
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

def mask_of(shapes, grow=GROW):
    from PIL import ImageFilter
    m = Image.new('L', (W, W), 0); d = ImageDraw.Draw(m)
    for s in shapes:
        if isinstance(s, tuple): d.rectangle((s[0], s[1], s[2] - 1, s[3] - 1), fill=255)
        else: d.polygon(s, fill=255)
    if grow: m = m.filter(ImageFilter.MaxFilter(2 * grow + 1))
    return m.convert('RGB')

# the blocking's tone for each part: light from the top-left, so the west wall and corner lit, the east ones in shade
TONE = {'S': 1.0, 'W': 1.15, 'WC': 1.08, 'E': 0.7, 'EC': 0.78, 'N': 0.85}

# The stairs follow the cliff's rules: a wall facing the viewer (south) shows its full height, every other wall only a SIDE_T edge, and the
# foot of an end column is cut at 45 degrees. A flight is RISERS steps of FACE_H / RISERS each.
RISERS = 6
def stair_parts(k):
    """the parts of stair k as (role, polygon): 'grass' plateau top put back, 'tread' (lit) and 'riser' (shaded) the steps, 'face' a
    south-facing wall, 'edgeL' / 'edgeR' / 'edgeN' an edge (lit west, shaded east, the back), 'lip' the turf line where grass meets stone"""
    s = STAIRS[k]; c, r, w, h = s['walk']; out = []
    X0, X1, Y0, Y1 = c * C, (c + w) * C, r * C, (r + h) * C
    rect = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    if k == 'S':
        # cut one cell into the plateau (the edge row r+1 of the walk) and down through the face: RISERS steps from the top of that row to
        # the foot of the face, each a lit tread and a shaded riser; a cheek either side, an end column of the face beside it
        top, foot = PY1 - C, FACE_Y1; step = (foot - top) / RISERS
        for i in range(RISERS):
            y = top + i * step; t = round(step * 0.35)
            out += [('tread', rect(X0, round(y), X1, round(y) + t)), ('riser', rect(X0, round(y) + t, X1, round(y + step)))]
        out += [('edgeR', [(X0 - T, top), (X0, top), (X0, foot - T), (X0 - T, foot)]),        # the west cheek: the face's end, in shade
                ('edgeL', [(X1, top), (X1 + T, top), (X1 + T, foot), (X1, foot - T)]),        # the east cheek, lit
                ('face', rect(X0 - T, top, X0, top)), ('lip', rect(X0 - T - 1, top - 1, X0, top + 1)), ('lip', rect(X1, top - 1, X1 + T + 1, top + 1)),
                ('lip', rect(X0 - T - 1, top, X0 - T + 1, PY1)), ('lip', rect(X1 + T - 1, top, X1 + T + 1, PY1))]
    elif k == 'N':
        # down through the back edge, away from the viewer: treads only (each drop faces away), darker the further back, a dark line where
        # each drops; an edge either side
        top, foot = Y1, PY0 - T; step = (top - foot) / (RISERS - 1)
        for i in range(RISERS - 1):
            y1 = top - i * step; y0 = top - (i + 1) * step
            out += [(f'tread{i}', rect(X0, round(y0), X1, round(y1))), ('drop', rect(X0, round(y0), X1, round(y0) + 2))]
        out += [('edgeL', rect(X0 - T, foot, X0, top)), ('edgeR', rect(X1, foot, X1 + T, top)),
                ('lip', rect(X0 - T - 1, foot, X0 - T + 1, top)), ('lip', rect(X1 + T - 1, foot, X1 + T + 1, top)),
                ('lip', rect(X0 - T - 1, top - 1, X0, top + 1)), ('lip', rect(X1, top - 1, X1 + T + 1, top + 1))]
    else:
        # down through a side edge, one cell wide: the steps run along the walk row, each a riser lower than the one before; behind them
        # (north) the wall they are cut into faces the viewer, so it shows how deep each step is, a stepped wall growing to the full face at
        # the bottom, its top the grass lip; in front of them (south) the plateau shows only its edge
        east = k == 'E'
        xa, xb = (X0, PX1 + T) if east else (PX0 - T, X1)       # the flight, top to bottom: west to east for E, east to west for W
        n = RISERS // 2 + 1; span = (xb - xa) / n
        for i in range(n):
            j = i if east else n - 1 - i                          # i counts down from the top
            x0, x1 = round(xa + j * span), round(xa + (j + 1) * span)
            dep = round(FACE_H * (i + 1) / n)
            out += [('tread', rect(x0, Y0, x1, Y1)), ('face', rect(x0, Y0 - dep, x1, Y0)), ('lip', rect(x0, Y0 - dep - 1, x1, Y0 - dep + 1)),
                    ('drop', rect(x1 - 2, Y0, x1, Y1) if east else rect(x0, Y0, x0 + 2, Y1))]
            if i: out.append(('lip', rect(x0 - 1, Y0 - dep, x0 + 1, Y0 - prev) if east else rect(x1 - 1, Y0 - dep, x1 + 1, Y0 - prev)))
            prev = dep
        out += [('edgeN', rect(min(xa, xb), Y1, max(xa, xb), Y1 + T)), ('lip', rect(min(xa, xb), Y1 + T - 1, max(xa, xb), Y1 + T + 1))]
    return out

PAINT = {'tread': 1.4, 'riser': 0.75, 'face': 1.0, 'edgeL': 1.15, 'edgeR': 0.7, 'edgeN': 0.85}
def paint(im, role, poly, stones):
    d = ImageDraw.Draw(im); dark, turf = (28, 26, 24), (70, 78, 40)
    if role == 'lip': d.polygon(poly, fill=turf); return
    if role == 'drop': d.polygon(poly, fill=dark); return
    if role.startswith('tread') and role != 'tread':                  # the north stair's treads, darker the further back
        g = 1.4 - 0.12 * int(role[5:]); d.polygon(poly, fill=tuple(int(v * g) for v in (92, 90, 84)), outline=dark); return
    if role in ('tread', 'riser'): d.polygon(poly, fill=tuple(int(v * PAINT[role]) for v in (92, 90, 84)), outline=dark); return
    m = Image.new('L', (W, W), 0); ImageDraw.Draw(m).polygon(poly, fill=255)
    part = Image.new('RGBA', (W, W), (58, 52, 44, 255)); part.alpha_composite(stones)
    a = np.asarray(part).astype(float); a[..., :3] *= PAINT[role]; im.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, 0), m)
    d.polygon(poly, outline=dark)

def blocking(im):
    """the geometry in flat shapes, for the layout only: what each step is to draw, where"""
    rng = np.random.default_rng(3); dark, turf = (28, 26, 24), (70, 78, 40)
    stones = Image.new('RGBA', (W, W)); ds = ImageDraw.Draw(stones)
    for _ in range(900):
        x = rng.integers(0, W); y = rng.integers(0, W); w = rng.integers(8, 16); h = rng.integers(6, 10)
        ds.ellipse((x, y, x + w, y + h), fill=(92, 90, 84, 255), outline=dark + (255,)); ds.arc((x + 1, y + 1, x + w - 2, y + h - 2), 180, 270, fill=(128, 124, 112, 255))
    for k, poly in POLY.items():
        m = Image.new('L', (W, W), 0); ImageDraw.Draw(m).polygon(poly, fill=255)
        part = Image.new('RGBA', (W, W), (58, 52, 44, 255)); part.alpha_composite(stones)
        a = np.asarray(part).astype(float); a[..., :3] *= TONE[k]; part = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        im.paste(part, (0, 0), m)
    d = ImageDraw.Draw(im)
    for k in ('WC', 'EC'): d.line(POLY[k][1:3] if k == 'WC' else [POLY[k][0], POLY[k][3]], fill=dark)   # the folds: end columns | face
    d.line([(PX0 - T, PY1), (PX0, PY1)], fill=dark); d.line([(PX1, PY1), (PX1 + T, PY1)], fill=dark)
    d.polygon(OUTLINE, outline=dark)
    d.rectangle((PX0 - 1, PY0 - 1, PX1, PY1), outline=turf, width=3); d.rectangle((PX0 - 2, PY0 - 2, PX1 + 1, PY1 + 1), outline=dark)
    for k in STAIRS:
        for role, poly in stair_parts(k): paint(im, role, poly, stones)
        s = STAIRS[k]; d.rectangle((s['ox'] * C, s['oy'] * C, (s['ox'] + s['w']) * C - 1, (s['oy'] + s['h']) * C - 1), outline=(200, 60, 60))
    return im

def layout():
    im = blocking(scene()); geo = im.copy()
    for n, (name, shapes, _) in enumerate(STEPS, 1):              # each mask's outline, numbered
        e = np.asarray(mask_of(shapes))[..., 0] > 0
        edge = e & ~(np.roll(e, 1, 0) & np.roll(e, -1, 0) & np.roll(e, 1, 1) & np.roll(e, -1, 1))
        a = np.asarray(im).copy(); a[edge] = (255, 220, 0, 255); im = Image.fromarray(a)
        ys, xs = np.nonzero(e); x0, y0 = xs.min(), ys.min(); d = ImageDraw.Draw(im)
        d.rectangle((x0, y0, x0 + 7, y0 + 9), fill=(0, 0, 0)); d.text((x0 + 1, y0 - 1), str(n), fill=(255, 220, 0))
    os.makedirs(OUT, exist_ok=True); im.save(f'{OUT}/kit_layout.png'); geo.save(f'{OUT}/kit_geometry.png')
    im.resize((W * 2, W * 2), Image.NEAREST).save(f'{OUT}/kit_layout_x2.png')
    geo.resize((W * 2, W * 2), Image.NEAREST).save(f'{OUT}/kit_geometry_x2.png'); print(f'{OUT}/kit_layout.png')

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
