"""The plains' cliff face, drawn by PixelLab in the plains' look (style 17) rather than made of procedural stones: a strip of brown earth and
rock seen straight on, made to tile left to right (the two ends overlapped and joined along the seam where they differ least), which
materialTerrain.js hangs under every south edge.

    python3 cliff.py gen              -> out/CLIFF/<n>.png       (options)
    python3 cliff.py sheet            -> out/sheet_cliff.png     (each option tiled twice, so a seam shows)
    python3 cliff.py install <n>      -> frontend/src/assets/tilesets/plains/material/cliff.png
    python3 cliff.py simplify         -> the installed cliff.png simplified (see simplify: run once, on what is installed)
"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
sys.argv, ARGS = sys.argv[:1], sys.argv[1:]
sys.path.insert(0, D)
import rollout as R
from pl import api, wait, images_of

OUT = f'{R.OUT}/CLIFF'
MAT = f'{R.ROOT}/frontend/src/assets/tilesets/plains/material'
W, H = 256, 64                      # (the face is 60 px; the strip a little taller, sampled down its height)
OVER = 32                           # how much of the two ends overlap where they are joined
CONTRAST, BRIGHT = 1.35, 1.12
TEXT = ("a wide seamless strip of pixel art texture: a cliff face seen straight on from the front, filling the whole picture edge to edge. "
        "Packed earthy brown soil with rough rocks and stones of different sizes set into it, cracks and ledges, a few thin roots near the "
        "top, rich detail; warm earth browns, the top edge lighter, getting darker and more shadowed toward the bottom. No grass, no sky, "
        "no ground in front, no border")

def gen(seed):
    body = {'description': f"{TEXT}. {R.LOOK}", 'image_size': {'width': W, 'height': H}, 'no_background': False, 'seed': seed,
            'style_image': {'image': R.img(R.WILD), 'size': {'width': 128, 'height': 128}},
            'style_options': {'color_palette': False, 'outline': False, 'detail': True, 'shading': True},
            'target_palette': {'colors': R.PAL + R.ACCENT['fur'], 'name': 'look17'}}
    r = api('POST', '/generate-image-v2', body)
    if 'background_job_id' not in r: return seed, r
    ims = images_of(wait(r['background_job_id']))
    for k, im in enumerate(ims): im.convert('RGB').save(f'{OUT}/{seed}{"abcdefgh"[k] if k else ""}.png')
    return seed, len(ims)

def tile(im):
    """the strip made to tile across: its last OVER columns laid over its first, joined along the cheapest seam down the overlap
    (each row's cut where the two differ least, moving at most a pixel a row), then the overlap's right part dropped"""
    a = np.asarray(im.convert('RGB')).astype(float); h, w = a.shape[:2]
    L, Rr = a[:, :OVER], a[:, w - OVER:]                  # the start, and the end that will run on into it
    cost = ((L - Rr) ** 2).sum(2)
    acc = cost.copy(); back = np.zeros((h, OVER), int)
    for y in range(1, h):
        for x in range(OVER):
            lo, hi = max(0, x - 1), min(OVER, x + 2)
            j = lo + int(np.argmin(acc[y - 1, lo:hi])); back[y, x] = j; acc[y, x] += acc[y - 1, j]
    x = int(np.argmin(acc[-1])); seam = [0] * h
    for y in range(h - 1, -1, -1): seam[y] = x; x = back[y, x]
    out = a[:, :w - OVER].copy()
    for y in range(h):                                     # left of the seam the end's pixels, right of it the start's own
        out[y, :seam[y]] = Rr[y, :seam[y]]
    return Image.fromarray(out.astype(np.uint8))

def merge(a, k):
    """the palette cut to k colours (k-means on the colours present, weighted by use), each pixel to its nearest"""
    px = a.reshape(-1, 3).astype(float); cols, inv, cnt = np.unique(px, axis=0, return_inverse=True, return_counts=True)
    order = np.argsort(-cnt); C = cols[order[:k]].copy()
    for _ in range(30):
        lab = np.argmin(((cols[:, None] - C[None]) ** 2).sum(2), 1)
        for j in range(k):
            m = lab == j
            if m.any(): C[j] = (cols[m] * cnt[m, None]).sum(0) / cnt[m].sum()
    lab = np.argmin(((cols[:, None] - C[None]) ** 2).sum(2), 1)
    return np.round(C[lab][inv.ravel()]).reshape(a.shape).astype(np.uint8)
def despeckle(a, need=2, passes=1):
    """each pixel whose colour is shared by fewer than `need` of its 8 neighbours (wrapping across, so it still tiles) takes the colour most
    of them share, if at least 4 do"""
    h, w = a.shape[:2]
    for _ in range(passes):
        key = (a[..., 0].astype(np.int64) << 16) | (a[..., 1].astype(np.int64) << 8) | a[..., 2]
        pad = np.pad(key, ((1, 1), (0, 0)), mode='edge')
        nb = [np.roll(pad, dx, 1)[1 + dy:h + 1 + dy] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]
        nb = np.stack(nb, -1)
        same = (nb == key[..., None]).sum(-1)
        out = key.copy()
        for y, x in zip(*np.nonzero(same < need)):
            v, c = np.unique(nb[y, x], return_counts=True)
            if c.max() >= 4: out[y, x] = v[np.argmax(c)]
        a = np.stack([(out >> 16) & 255, (out >> 8) & 255, out & 255], -1).astype(np.uint8)
    return a

def simplify(im, colours=16, need=2, passes=2):
    """the face a touch flatter, nearer the characters' clean shading: its palette cut to `colours` and its lone speckles taken into the
    colour round them (the face read as grainy beside the hero)"""
    return Image.fromarray(despeckle(merge(np.asarray(im.convert('RGB')), colours), need, passes))

def sheet():
    from PIL import ImageFont
    fs = sorted(f for f in os.listdir(OUT) if f.endswith('.png'))
    rows = []
    for f in fs:
        t = R.lighten(tile(Image.open(f'{OUT}/{f}')).convert('RGBA'))
        strip = Image.new('RGBA', (t.width * 2, t.height)); strip.paste(t, (0, 0)); strip.paste(t, (t.width, 0))
        rows.append((f[:-4], strip))
    cw = max(s.width for _, s in rows)
    out = Image.new('RGBA', (cw + 40, len(rows) * (H + 6) + 4), (24, 24, 26, 255)); d = ImageDraw.Draw(out)
    for i, (n, s) in enumerate(rows):
        out.alpha_composite(s, (40, 4 + i * (H + 6))); d.text((4, 4 + i * (H + 6) + 26), n, fill=(240, 230, 200))
    out.save(f'{R.OUT}/sheet_cliff.png'); print(out.size)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    cmd = ARGS[0] if ARGS else 'sheet'
    if cmd == 'gen':
        with ThreadPoolExecutor(6) as ex:
            for r in ex.map(gen, [int(s) for s in ARGS[1:]] or range(71, 77)): print(r, flush=True)
    elif cmd == 'sheet': sheet()
    elif cmd == 'simplify':
        simplify(Image.open(f'{MAT}/cliff.png')).save(f'{MAT}/cliff.png'); print('simplified')
    elif cmd == 'install':
        a = np.asarray(tile(Image.open(f'{OUT}/{ARGS[1]}.png'))).astype(float)
        a = (a.mean() + (a - a.mean()) * CONTRAST) * BRIGHT                # (it sits in the gloom of the game's light: a little more punch)
        simplify(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))).save(f'{MAT}/cliff.png'); print('installed', ARGS[1])
