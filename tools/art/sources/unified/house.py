"""One house style for every plains asset: the old hero's density.

Each asset was being drawn against a 128 px crop of concept 17 on a canvas of its own size, and PixelLab's level of detail follows the
canvas (a big canvas, big soft clusters; a small one, fine busy ones), so the oak, the flowers and the cliff came out at different
densities. Here every asset is drawn on the game's art-pixel grid (2 screen px each, the hero's grid) against the SAME style picture:
a sheet of the hero and the plains objects that already match him, copying his detail, shading and outline, in the shared palette.

    python3 house.py style                 -> out/house_style.png   (the style sheet)
    python3 house.py gen [name ...]         -> out/<name>/<n>.png
    python3 house.py down                   -> out/cliff/d<n>.png    (the 2x mock cliff brought down onto the art grid)
    python3 house.py sheet                  -> out/sheet.png         (every option beside the hero at 2x, with its density)
    python3 house.py install cliff:d1 dirt:6 boulder:9 boulder2:10   (the material textures made to tile; the boulders into the rollout's picks)
"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
sys.argv, ARGS = sys.argv[:1], sys.argv[1:]
sys.path.insert(0, f'{D}/../plains_rollout')
import rollout as R
from pl import api, wait, images_of

OUT = f'{D}/out'
P = f'{R.ROOT}/frontend/src/assets/mapObjects/plains17'
HERO = Image.open(f'{R.ROOT}/frontend/src/assets/sprites/hooded_stranger/hooded_stranger_sprite.png').convert('RGBA').crop((0, 0, 64, 64))
MOCK = f'{D}/../scale_mock/out'
NOTE = ("Exactly the pixel size, level of detail, outline and shading of the style picture: features a couple of pixels across, "
        "no smooth gradients, no tiny single-pixel noise")

# name: (canvas, seeds, transparent?, outline?, accents, text)
A = {
    'cliff': ((256, 64), (1, 2, 3, 4), False, False, ('fur',), "a wide seamless strip of pixel art texture: a cliff face seen straight on "
              "from the front, filling the whole picture edge to edge. Packed earthy brown soil with rough rocks and stones of different "
              "sizes set into it, cracks and ledges, a few thin roots near the top; warm earth browns, the top lighter, darker and more "
              "shadowed toward the bottom. No grass, no sky, no ground in front, no border"),
    'dirt': ((128, 128), (1, 2), False, False, (), "seamless top-down pixel art ground texture filling the whole picture: a packed brown "
             "earth path seen from above, small pebbles, fine cracks and a few cart ruts; even and quiet, no grass, no objects"),
    # (the road runs every way, so no ruts or stripes in it; warm brown, not grey)
    'road': ((128, 128), (1, 2, 3), False, False, ('fur',), "seamless top-down pixel art ground texture filling the whole picture: "
             "bare packed warm brown earth seen from above, evenly lit, scattered small pebbles and a few short hairline cracks, small "
             "darker and lighter patches of soil; no ruts, no tracks, no stripes, no lines running across, no grass, no objects"),
    'boulder': ((32, 32), (1,), True, True, ('moss',), "a weathered grey boulder with dark cracks and a little dry moss"),
    'boulder2': ((32, 32), (1,), True, True, ('moss',), "a rounded rust-brown weathered boulder, cracked, a little lichen"),
}

def style():
    """the hero and the objects that already sit at his density, on one 128 px sheet"""
    s = Image.new('RGBA', (128, 128))
    s.alpha_composite(HERO, (0, 0))
    for f, at in [('objCrate', (64, 0)), ('objTulipsRed', (96, 0)), ('objBarrel', (64, 32)), ('objDeadStump', (96, 32))]:
        s.alpha_composite(Image.open(f'{P}/{f}.png').convert('RGBA'), at)
    oak = Image.open(f'{P}/objOakTree1.png').convert('RGBA'); oak = oak.crop(oak.getbbox())
    s.alpha_composite(oak.crop((0, 0, 128, 64)), (0, 64))
    os.makedirs(OUT, exist_ok=True); s.save(f'{OUT}/house_style.png'); return s

def gen(name):
    size, seeds, transparent, outline, acc, text = A[name]
    st = Image.open(f'{OUT}/house_style.png') if os.path.exists(f'{OUT}/house_style.png') else style()
    os.makedirs(f'{OUT}/{name}', exist_ok=True)
    look = R.LOOK if outline else R.LOOK.replace(', a dark outline', ', no outline')
    n = 0
    for seed in seeds:
        body = {'description': f'{text}. {look} {NOTE}.', 'image_size': {'width': size[0], 'height': size[1]}, 'no_background': transparent,
                'seed': seed, 'style_image': {'image': R.img(st), 'size': {'width': 128, 'height': 128}},
                'style_options': {'color_palette': False, 'outline': outline, 'detail': True, 'shading': True},
                'target_palette': {'colors': R.PAL + [c for a in acc for c in R.ACCENT[a]], 'name': 'look17'}}
        r = api('POST', '/generate-image-v2', body)
        if 'background_job_id' not in r: return name, r
        for im in images_of(wait(r['background_job_id'])):
            n += 1; im.save(f'{OUT}/{name}/{n}.png')
    return name, n

def to_palette(a, pal):
    p = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in pal], float)
    d = ((a[..., None, :3].astype(float) - p[None, None]) ** 2).sum(-1)
    return p[d.argmin(-1)].astype(np.uint8)

def down():
    """the mock's 512 x 128 cliff halved onto the art grid: each 2 x 2 block's most central colour (the mode, ties to the darker),
    then put on the shared palette, so it keeps its rocks and cracks at the hero's pixel size"""
    os.makedirs(f'{OUT}/cliff', exist_ok=True)
    for n in (1, 2):
        a = np.asarray(Image.open(f'{MOCK}/cliff/{n}.png').convert('RGB')).astype(int)
        h, w = a.shape[0] // 2, a.shape[1] // 2
        b = a[:h * 2, :w * 2].reshape(h, 2, w, 2, 3).transpose(0, 2, 1, 3, 4).reshape(h, w, 4, 3)
        key = (b[..., 0] << 16) | (b[..., 1] << 8) | b[..., 2]
        out = np.zeros((h, w, 3), np.uint8)
        for y in range(h):
            for x in range(w):
                k = key[y, x]; u, c = np.unique(k, return_counts=True)
                best = u[c == c.max()]; lum = [((v >> 16) * 3 + ((v >> 8) & 255) * 6 + (v & 255)) for v in best]
                v = best[int(np.argmin(lum))]; out[y, x] = (v >> 16, (v >> 8) & 255, v & 255)
        out = to_palette(out, R.PAL + R.ACCENT['fur'])
        Image.fromarray(out).save(f'{OUT}/cliff/d{n}.png')
    print('down ok')

def stats(p, im=None):
    """(opaque px, colours, mean same-colour cluster size, busy-ness: the share of neighbouring pixels that differ)"""
    from scipy import ndimage
    a = np.asarray((im or Image.open(p)).convert('RGBA')).astype(int); op = a[..., 3] >= 128
    rgb = (a[..., 0] << 16) | (a[..., 1] << 8) | a[..., 2]; rgb[~op] = -1
    sizes = []
    for c in np.unique(rgb[op]):
        lab, _ = ndimage.label(rgb == c); sizes += list(np.bincount(lab.ravel())[1:])
    dx = (rgb[:, 1:] != rgb[:, :-1]) & op[:, 1:] & op[:, :-1]; dy = (rgb[1:] != rgb[:-1]) & op[1:] & op[:-1]
    busy = (dx.sum() + dy.sum()) / max(1, (op[:, 1:] & op[:, :-1]).sum() + (op[1:] & op[:-1]).sum())
    return op.sum(), len(np.unique(rgb[op])), float(np.mean(sizes)), busy

def sheet():
    items = []
    for name in A:
        if not os.path.isdir(f'{OUT}/{name}'): continue
        for f in sorted(os.listdir(f'{OUT}/{name}'), key=lambda f: (f[0].isdigit(), len(f), f)):
            items.append((name, f))
    hs = stats(None, im=HERO)
    rows = {}
    for name, f in items: rows.setdefault(name, []).append(f)
    W = 1900; out = Image.new('RGB', (W, 4000), (34, 36, 32)); d = ImageDraw.Draw(out); y = 8
    h2 = HERO.crop(HERO.getbbox()).resize((HERO.getbbox()[2] * 2 - HERO.getbbox()[0] * 2, (HERO.getbbox()[3] - HERO.getbbox()[1]) * 2), Image.NEAREST)
    d.text((10, y), f'hero (target): cluster {hs[2]:.1f}  busy {hs[3]:.2f}   — everything at 2 screen px per art px', fill=(230, 230, 210)); y += 16
    for name, fs in rows.items():
        x = 10; hmax = 0
        out.paste(h2, (x, y), h2); x += h2.width + 16
        for f in fs:
            im = Image.open(f'{OUT}/{name}/{f}').convert('RGBA')
            if im.getbbox() and A[name][2]: im = im.crop(im.getbbox())
            s = stats(f'{OUT}/{name}/{f}')
            big = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
            if x + big.width > W: x = 10 + h2.width + 16; y += hmax + 34; hmax = 0
            out.paste(big, (x, y), big); d.text((x, y + big.height + 2), f'{name} {f[:-4]}  c{s[2]:.1f} b{s[3]:.2f}', fill=(200, 220, 160))
            x += big.width + 14; hmax = max(hmax, big.height, h2.height)
        y += hmax + 34
    out.crop((0, 0, W, y)).save(f'{OUT}/sheet.png'); print('sheet ok')

def quilt(t, size=512, B=64, O=16, seed=5):
    """a small tiling texture laid out again as a big one that does not repeat: blocks cut from it at random offsets (it wraps), each
    joined to its left and upper neighbours along the cheapest cut through their overlap (image quilting)"""
    import random
    r = random.Random(seed); th, tw = t.shape[:2]; step = B - O; n = (size - O) // step + 1
    out = np.zeros((n * step + O, n * step + O, 3))
    def cut(err):                                            # a top-to-bottom path through err (h x O) where it is least
        h, w = err.shape; acc = err.copy(); back = np.zeros((h, w), int)
        for y in range(1, h):
            for x in range(w):
                lo, hi = max(0, x - 1), min(w, x + 2); j = lo + int(np.argmin(acc[y - 1, lo:hi])); back[y, x] = j; acc[y, x] += acc[y - 1, j]
        x = int(np.argmin(acc[-1])); m = np.zeros((h, w), bool)
        for y in range(h - 1, -1, -1): m[y, x:] = True; x = back[y, x]
        return m                                             # True: the new block's pixels
    for by in range(n):
        for bx in range(n):
            oy, ox = r.randrange(th), r.randrange(tw)
            blk = t[(np.arange(B)[:, None] + oy) % th, (np.arange(B)[None, :] + ox) % tw]
            y0, x0 = by * step, bx * step; old = out[y0:y0 + B, x0:x0 + B]; keep = np.ones((B, B), bool)
            if bx: keep[:, :O] &= cut(((old[:, :O] - blk[:, :O]) ** 2).sum(2))
            if by: keep[:O, :] &= cut(((old[:O, :] - blk[:O, :]) ** 2).sum(2).T).T
            out[y0:y0 + B, x0:x0 + B] = np.where(keep[..., None], blk, old)
    return out[:size, :size]

def calm(a, r=10, keep=0.4, cut=7):
    """a busy ground texture quietened (the plains dirt read as too busy under the objects): each pixel's difference from its neighbourhood's
    mean (wrapping, so it still tiles; the mean taken with the dark holes and pebbles clipped first, so they do not darken their
    surroundings) is kept only in part, and strong ones (holes, pebbles, crack lines) are cut down to `cut`, so the fine grain stays
    and the features go"""
    def blur(m):
        for ax in (0, 1):                                   # a wrapping box blur, 2r+1 wide, twice (near gaussian)
            for _ in range(2): m = sum(np.roll(m, k, ax) for k in range(-r, r + 1)) / (2 * r + 1)
        return m
    m = blur(a)
    for _ in range(2): m = blur(m + np.clip(a - m, -8, 8))
    d = a - m; L = d.mean(2, keepdims=True)
    s = np.where(np.abs(L) > 1e-6, np.clip(L * keep, -cut, cut) / np.where(np.abs(L) > 1e-6, L, 1), keep)
    return np.clip(m + d * s, 0, 255)

def settle(a, low_keep=0.5, fine_keep=0.9, lo=-4, hi=5, r=10):
    """the installed dirt quietened again (it still read as busy): its slow blotches pulled half way to the texture's mean colour, and each
    pixel's difference from its neighbourhood (the mean taken with the dark holes clipped, wrapping so it still tiles) cut to lo..hi, darks
    harder than lights, so the dark holes, pebbles and crack lines fade to a trace and the fine grain stays"""
    def blur(m):
        for ax in (0, 1):
            for _ in range(2): m = sum(np.roll(m, k, ax) for k in range(-r, r + 1)) / (2 * r + 1)
        return m
    G = a.mean((0, 1)); m = blur(a)
    for _ in range(2): m = blur(m + np.clip(a - m, -4, 4))
    d = a - m; L = d.mean(2, keepdims=True)
    s = np.where(np.abs(L) > 1e-6, np.clip(L * fine_keep, lo, hi) / np.where(np.abs(L) > 1e-6, L, 1), fine_keep)
    return np.clip(G + (m - G) * low_keep + d * s, 0, 255)

def install(picks):
    import cliff as C
    sys.path.insert(0, f'{D}/../scale_mock'); from compose import seam_x
    MAT = f'{R.ROOT}/frontend/src/assets/tilesets/plains/material'
    for k, n in (p.split(':') for p in picks):
        src = f'{OUT}/{k}/{n}.png'
        if k == 'cliff': C.simplify(C.tile(Image.open(src))).save(f'{MAT}/cliff.png')
        elif k in ('dirt', 'road'):                                 # made to tile both ways
            a = np.asarray(Image.open(src).convert('RGB')).astype(float)
            a = seam_x(seam_x(a, 24).transpose(1, 0, 2), 24).transpose(1, 0, 2)
            a = seam_x(seam_x(quilt(a, 536), 24).transpose(1, 0, 2), 24).transpose(1, 0, 2)   # 512, not repeating, tiling again
            if k == 'dirt': a = calm(a)
            Image.fromarray(a.astype(np.uint8)).save(f'{MAT}/dirt.png')
        else:                                               # into the rollout's pool for that object, as option 200 + n
            oid = {'boulder': 'BOULDER_1', 'boulder2': 'BOULDER_2'}[k]
            Image.open(src).save(f'{R.OUT}/{oid}/{200 + int(n)}.png'); print(oid, 'pick', 200 + int(n))
        print('installed', k, n)

if __name__ == '__main__':
    cmd = ARGS[0] if ARGS else 'sheet'
    if cmd == 'install': install(ARGS[1:])
    if cmd == 'settle':                                     # python3 house.py settle: the installed plains dirt quietened (once)
        f = f'{R.ROOT}/frontend/src/assets/tilesets/plains/material/dirt.png'
        Image.fromarray(settle(np.asarray(Image.open(f).convert('RGB')).astype(float)).astype(np.uint8)).save(f); print('settled', f)
    if cmd == 'style': style()
    elif cmd == 'down': down()
    elif cmd == 'sheet': sheet()
    elif cmd == 'gen':
        style()
        with ThreadPoolExecutor(6) as ex:
            for r in ex.map(gen, ARGS[1:] or list(A)): print(r, flush=True)
