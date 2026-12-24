"""The Sea of Glass (biome SEA_OF_GLASS): its tile set, its ground and what stands on it, all made in code.

    python3 tools/art/glassTileset.py [--preview out.png]

Tiles    the desert's sheets recoloured: the sand to fused glass, the rock to dark glazed rock, the baked pan to cold grey sand
         -> frontend/src/assets/tilesets/sea_of_glass/*.png
Ground   seamless 512 px textures for BlobTerrainRenderer groundTex (stored before its lift, x 1.3 + 8): cold grey sand with wind ripples and glints of
         glass; fused glass, dark teal, in broad broken plates with reflections and pale cracks  -> .../material/sand.png, glass.png
Objects  glass spikes, fulgurites (the branching tubes lightning melts into sand), splinters; the plains' boulders scorched and glazed; the bone
         pile under a skin of glass; the desert's cave mouth in the dark rock  -> frontend/src/assets/mapObjects/objGlass*.png ...
"""
import colorsys, importlib.util, os, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ASSETS = f'{ROOT}/frontend/src/assets'
SRC, OUT, OBJ = f'{ASSETS}/tilesets/desert', f'{ASSETS}/tilesets/sea_of_glass', f'{ASSETS}/mapObjects'
_s = importlib.util.spec_from_file_location('plains_ground', f'{ROOT}/tools/art/sources/plains_rollout/ground.py')
_g = importlib.util.module_from_spec(_s); _s.loader.exec_module(_g)
wrap_noise, N = _g.wrap_noise, _g.N

# lightness (0..255) -> colour
SAND = [(0, (18, 19, 26)), (90, (66, 68, 78)), (165, (112, 113, 122)), (200, (136, 137, 145)), (225, (152, 153, 160)), (255, (186, 190, 196))]
ROCK = [(0, (8, 11, 18)), (22, (13, 18, 27)), (45, (24, 33, 45)), (72, (39, 55, 69)), (95, (62, 90, 103)), (115, (104, 146, 154)), (150, (176, 214, 214))]
GLASS = [(0, (10, 20, 28)), (80, (32, 62, 72)), (120, (52, 98, 107)), (165, (70, 128, 135)), (195, (112, 176, 178)), (255, (206, 240, 236))]

def ramp(L, stops):
    xs = [s[0] for s in stops]
    return np.stack([np.interp(L, xs, [s[1][i] for s in stops]) for i in range(3)], -1)

def recolour(im, cave=False):
    a = np.asarray(im.convert('RGBA')).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    L = 0.3 * r + 0.59 * g + 0.11 * b
    q = r / np.maximum(g, 1)
    warm = r / np.maximum(b, 1)
    rock, pan = q >= 1.34, (q >= 1.2) & (q < 1.34) & (warm < 1.75)
    out = np.where(rock[..., None], ramp(L, ROCK), np.where(pan[..., None], ramp(L, SAND), ramp(L, GLASS)))
    return Image.fromarray(np.concatenate([np.clip(out, 0, 255), a[..., 3:]], -1).round().astype(np.uint8))

# ---- the ground
def unlift(c): return tuple((v - 8) / 1.3 for v in c)

def sand(seed=5):
    rng = np.random.default_rng(seed)
    n = 0.7 * wrap_noise(128, rng) + 0.3 * wrap_noise(32, rng)
    k = 1 + (n - n.mean()) * 0.2
    y, x = np.mgrid[0:N, 0:N].astype(float)
    bend = (wrap_noise(64, rng) - 0.5) * 20
    band = np.sin(2 * np.pi * (y + bend) / (N / 40))
    k += 0.045 * np.where(band > 0.75, 1, np.where(band < -0.85, -1.2, 0)) * (0.3 + wrap_noise(96, rng))
    out = np.array(unlift((140, 141, 149)), float)[None, None] * k[..., None]
    r = rng.random((N, N))
    out[r < 0.012] *= 0.78                                            # dark grit
    # glints: grains fused to glass, thick in some places and gone in others
    m = rng.random((N, N)) < 0.012 * np.clip(wrap_noise(64, rng) * 2 - 0.7, 0, 1)
    out[m] = unlift((176, 214, 214))
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

def glass(seed=9):
    """fused glass, the ground of nearly all of it: broad plates of a few flat tones, jagged where they broke, a pale light along the upper left of some
    breaks and a dark line under the rest; slanting reflections of the sky across some of them; short cracks that branch"""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:N, 0:N].astype(float)
    x += (wrap_noise(32, rng) - 0.5) * 22 + (wrap_noise(16, rng) - 0.5) * 5; y += (wrap_noise(32, rng) - 0.5) * 22 + (wrap_noise(16, rng) - 0.5) * 5
    P = []                                                            # the plates' middles, no two too near (all of it wraps round)
    while len(P) < 34:
        p = rng.random(2) * N; gap = rng.uniform(46, 96)
        if all(np.hypot(*[min(abs(p[k] - q[k]), N - abs(p[k] - q[k])) for k in (0, 1)]) > gap * 0.8 for q in P): P.append(p)
        elif rng.random() < 0.002: break
    d = np.stack([np.hypot((x - p[0] + N / 2) % N - N / 2, ((y - p[1] + N / 2) % N - N / 2) * 1.25) for p in P])
    plate = d.argmin(0); two = np.sort(d, 0)[:2]
    flow = wrap_noise(128, rng); flow = (flow - flow.min()) / (flow.max() - flow.min())
    steps = np.array([unlift(c) for c in [(50, 88, 98), (56, 97, 107), (62, 107, 116), (69, 117, 125), (77, 128, 135)]])
    tone = rng.random(len(P)) * 2.6
    lvl = np.clip((tone[plate] + flow * 2.9).astype(int), 0, 4)
    out = steps[lvl].copy()
    r = rng.random((N, N)); out[r < 0.003] *= 0.82; out[r > 0.9985] *= 1.25                           # bubbles and grit caught in it
    # reflections: slanting bands, on some plates, ending with them
    yy, xx = np.mgrid[0:N, 0:N]
    lit = rng.random(len(P)) < 0.45; off = rng.integers(0, 64, len(P))
    band = (xx + 2 * yy + off[plate] * 2) % 128                                                       # (runs on across the texture's edges)
    m = lit[plate] & (((band < 15)) | ((band > 21) & (band < 26))) & (wrap_noise(64, rng) > 0.42)
    out[m] = out[m] * 1.13 + 5
    # the breaks between the plates
    seam = plate != np.roll(plate, 1, 1); seam |= plate != np.roll(plate, 1, 0)
    keep = wrap_noise(48 if N % 48 == 0 else 64, rng)
    dark, pale = seam & (keep > 0.3), seam & (keep > 0.52)
    out[dark] = out[dark] * 0.66
    out[np.roll(np.roll(pale, 1, 0), 1, 1) & ~seam] = unlift((142, 194, 195))
    def crack(cy, cx, a, n, w):
        for i in range(n):
            a += rng.normal(0, 0.12) + (rng.random() < 0.12) * rng.normal(0, 0.9)
            cy += np.sin(a); cx += np.cos(a)
            out[int(cy) % N, int(cx) % N] = unlift((178, 220, 218) if w else (128, 178, 181))
            out[(int(cy) + 1) % N, int(cx) % N] = out[(int(cy) + 1) % N, int(cx) % N] * 0.82
            if w and rng.random() < 0.06: crack(cy, cx, a + rng.choice([-1, 1]) * rng.uniform(0.5, 1.1), int(rng.integers(6, 20)), 0)
    for _ in range(13): crack(rng.random() * N, rng.random() * N, rng.random() * 6.28, int(rng.integers(20, 54)), 1)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

# ---- the objects
EDGE = (12, 20, 28, 255)
LIT, MID, DARK, GLEAM = (150, 205, 206, 255), (84, 145, 152, 255), (44, 84, 98, 255), (232, 252, 248, 255)
def shard(im, bx, by, w, h, lean, dull=0):
    """one spike of glass: foot centre (bx, by), foot w px wide, h tall, its tip leaning `lean` px: a lit face on the left, a dark one on the right"""
    d = ImageDraw.Draw(im)
    tip, ridge = (bx + lean, by - h), (bx + lean * 0.25 + w * 0.08, by + 1)
    l, r = (bx - w / 2, by - 1), (bx + w / 2, by - 1)
    sl, sr = (bx - w / 2 + lean * 0.55, by - h * 0.62), (bx + w / 2 + lean * 0.55, by - h * 0.55)
    def t(c): return tuple(int(v * (1 - dull * 0.35)) for v in c[:3]) + (255,)
    d.polygon([tip, sl, l, ridge], fill=t(LIT if w < 6 else MID))
    d.polygon([tip, sr, r, ridge], fill=t(DARK))
    d.line([tip, ridge], fill=t(LIT))
    if h > 9: d.line([(tip[0] - 0.3, tip[1] + 2), (sl[0] + 1.6, sl[1] + h * 0.22)], fill=t(GLEAM))

def outline(im):
    a = np.asarray(im).copy(); solid = a[..., 3] > 0; e = np.zeros_like(solid)
    e[1:] |= solid[:-1]; e[:-1] |= solid[1:]; e[:, 1:] |= solid[:, :-1]; e[:, :-1] |= solid[:, 1:]
    a[e & ~solid] = EDGE
    return Image.fromarray(a)

def spikes(which):
    im = Image.new('RGBA', (32, 64))
    lay = [[(9, 56, 6, 17, -5), (24, 57, 7, 22, 5), (15, 59, 9, 41, -2), (21, 61, 6, 15, 3), (8, 61, 5, 9, -3)],
           [(22, 56, 6, 20, 4), (10, 58, 9, 32, -4), (19, 60, 8, 24, 2), (27, 61, 4, 9, 3)]][which]
    for i, (x, y, w, h, l) in enumerate(lay): 
        one = Image.new('RGBA', im.size); shard(one, x, y, w, h, l, dull=0.6 if i < 1 else 0); im.alpha_composite(outline(one))
    return im

def fulgurite(seed):
    """a tube of sand melted by lightning, standing out of the ground where the wind has bared it: a crooked trunk that branches like the bolt did"""
    rng = np.random.default_rng(seed); im = Image.new('RGBA', (32, 64)); px = {}
    def limb(x, y, a, n, w):
        for i in range(n):
            if rng.random() < 0.28: a += rng.normal(0, 0.55)
            a = a * 0.9 + (-np.pi / 2) * 0.1
            x += np.cos(a); y += np.sin(a)
            if not (2 <= x <= 29 and y > 3): return
            ww = max(1, round(w * (1 - 0.6 * i / n)))
            for k in range(ww):
                c = (178, 176, 178, 255) if k == 0 else (120, 119, 128, 255) if k < ww - 1 else (74, 78, 90, 255)
                if k == 0 and rng.random() < 0.3: c = LIT
                px[(int(x - ww / 2 + k), int(y))] = c
            if w > 1 and i > n * 0.25 and rng.random() < 0.13: limb(x, y, a + rng.choice([-1, 1]) * rng.uniform(0.6, 1.1), int(n * rng.uniform(0.3, 0.5)), max(1, w - 1.4))
    limb(16, 61, -np.pi / 2, 42, 4.4); limb(15, 60, -np.pi / 2 - 0.7, 20, 2.6); limb(18, 60, -np.pi / 2 + 0.7, 17, 2.6)
    for (x, y), c in px.items():
        if 0 <= x < 32 and 0 <= y < 64: im.putpixel((x, y), c)
    d = ImageDraw.Draw(im); d.ellipse([11, 59, 21, 62], fill=(92, 94, 104, 255)); d.line([(13, 59), (18, 59)], fill=(150, 150, 156, 255))
    return outline(im)

def splinters(seed):
    rng = np.random.default_rng(seed); im = Image.new('RGBA', (32, 32)); d = ImageDraw.Draw(im); at = []
    for _ in range(40):
        x, y = rng.integers(6, 26), rng.integers(12, 27)
        if any(abs(x - a) < 7 and abs(y - b) < 5 for a, b in at): continue
        at.append((x, y)); w, h, l = rng.integers(3, 6), rng.integers(2, 5), rng.integers(-2, 3)
        d.polygon([(x - w // 2, y), (x + l, y - h), (x + w // 2 + 1, y)], fill=MID); d.line([(x + l, y - h), (x - w // 2, y)], fill=LIT); d.point((x + l, y - h), fill=GLEAM); d.line([(x - w // 2, y + 1), (x + w // 2 + 1, y + 1)], fill=EDGE)
        if len(at) == 4: break
    return im

def scorch(im, seed):
    """a boulder burnt dark, glass run over its top"""
    a = np.asarray(im.convert('RGBA')).astype(float); L = a[..., :3] @ [0.3, 0.59, 0.11]
    out = ramp(L * 0.72, [(0, (8, 9, 14)), (60, (38, 42, 52)), (110, (70, 77, 88)), (160, (110, 122, 130)), (220, (170, 190, 192))])
    solid = a[..., 3] > 128; top = np.where(solid.any(0), solid.argmax(0), 99); rng = np.random.default_rng(seed)
    run = 3
    for x in range(a.shape[1]):
        if top[x] == 99: continue
        run = int(np.clip(run + rng.integers(-2, 3), 1, 8))
        for y in range(top[x] + 1, min(a.shape[0], top[x] + 1 + run)):
            if solid[y, x]: out[y, x] = ramp(np.array(min(235, L[y, x] * 1.15 + 14)), GLASS)
    return Image.fromarray(np.concatenate([np.clip(out, 0, 255), a[..., 3:]], -1).round().astype(np.uint8))

def in_glass(im):
    """bones under a skin of glass: a flat pool of it round them, the bones seen through"""
    pool = Image.new('RGBA', im.size); d = ImageDraw.Draw(pool)
    d.ellipse([2, 13, 30, 30], fill=EDGE); d.ellipse([3, 13, 29, 28], fill=(48, 92, 102, 255)); d.arc([4, 14, 28, 27], 190, 290, fill=LIT); d.ellipse([7, 16, 25, 25], fill=(58, 108, 117, 255))
    a = np.asarray(im.convert('RGBA')).astype(float); a[..., :3] = a[..., :3] * 0.66 + np.array([70, 128, 136]) * 0.34
    pool.alpha_composite(Image.fromarray(a.astype(np.uint8))); d = ImageDraw.Draw(pool); d.line([(8, 20), (13, 15)], fill=GLEAM); d.line([(20, 25), (24, 21)], fill=LIT)
    return pool

def main():
    os.makedirs(f'{OUT}/material', exist_ok=True)
    for f in ['primary_floor_blob47', 'secondary_floor_blob47', 'secondary_floor_on_level', 'cliff_blob47_floor', 'cliff_blob47_wall', 'cliff_blob47_ext', 'cliff_stairs']:
        recolour(Image.open(f'{SRC}/{f}.png')).save(f'{OUT}/{f}.png', optimize=True)
    sand().save(f'{OUT}/material/sand.png', optimize=True); glass().save(f'{OUT}/material/glass.png', optimize=True)
    o = {'objGlassSpikes1': spikes(0), 'objGlassSpikes2': spikes(1), 'objFulgurite1': fulgurite(4), 'objFulgurite2': fulgurite(11),
         **{f'objGlassShards{i}': splinters(i * 7) for i in (1, 2, 3)},
         **{f'objScorchedBoulder{i}': scorch(Image.open(f'{OBJ}/objBoulder{i}.png'), i) for i in (1, 2)},
         'objBonesInGlass': in_glass(Image.open(f'{OBJ}/objBonePile.png')), 'objCaveEntranceGlass': recolour(Image.open(f'{OBJ}/objCaveEntranceDesert.png'))}
    for k, im in o.items(): im.save(f'{OBJ}/{k}.png', optimize=True)
    if '--preview' in sys.argv:
        W = Image.new('RGBA', (1500, 1100), (140, 141, 149, 255)); lift = lambda im: im.point(lambda v: min(255, int(v * 1.3 + 8)))
        W.paste(lift(Image.open(f'{OUT}/material/sand.png')).crop((0, 0, 250, 250)).resize((750, 750), 0), (0, 0)); W.paste(lift(Image.open(f'{OUT}/material/glass.png')).crop((0, 0, 250, 250)).resize((750, 750), 0), (750, 0))
        x = 10
        for k, im in o.items(): b = im.resize((im.width * 3, im.height * 3), 0); W.alpha_composite(b, (x, 1040 - b.height)); x += b.width + 12
        for i, f in enumerate(('cliff_blob47_wall', 'cliff_stairs')): b = Image.open(f'{OUT}/{f}.png').convert('RGBA').crop((0, 0, 360, 224)).resize((720, 448), 0); W.alpha_composite(b, (20 + i * 740, 20))
        W.save(sys.argv[sys.argv.index('--preview') + 1])

if __name__ == '__main__': main()
