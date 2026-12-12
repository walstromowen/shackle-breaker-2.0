"""The double-scale mock-up scene, built from gen.py's drawings the way the game builds a view: the ground's textures tiled, a dirt path,
a raised level with its drawn face hanging under the south edge (and its east side showing at a step), then every object sorted by
its foot with the standard cast shadow, the player in the middle.

    python3 compose.py [pick=name:n ...]
        -> out/mock_B.png   the same 1600 x 900 screen at one screen pixel per art pixel: as much of the world as now, finer pixels
        -> out/mock_A.png   the middle 800 x 450 art pixels at two screen pixels each, as the game draws now: a quarter of the world, bigger
"""
import math, os, random, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f'{D}/../plains_rollout'); sys.path.insert(0, f'{D}/../style_pilot')
from objfx import strip_ground, strip_painted_shadow
OUT = f'{D}/out'
W, H = 1600, 900
FH = 112                                   # the face (60 px now, doubled less a little)
PICK = {'grass': 1, 'dirt': 1, 'cliff': 1, 'oak': 1, 'pine': 1, 'dead': 1, 'tulips_red': 1, 'tulips_white': 2, 'rocks': 1, 'stick': 3,
        'tuft': 4, 'crate': 11, 'barrel': 2, 'player': 21}
for a in sys.argv[1:]:
    k, v = a.split(':'); PICK[k] = [int(x) for x in v.split(',')] if ',' in v else int(v)

def lighten(a): return np.minimum(255, a * 1.3 + 8)

def seam_x(a, over):
    """a texture made to tile across: its last `over` columns laid on its first, joined along the cheapest seam"""
    h, w = a.shape[:2]
    L, Rr = a[:, :over], a[:, w - over:]
    acc = ((L - Rr) ** 2).sum(2); back = np.zeros((h, over), int)
    for y in range(1, h):
        for x in range(over):
            lo, hi = max(0, x - 1), min(over, x + 2)
            j = lo + int(np.argmin(acc[y - 1, lo:hi])); back[y, x] = j; acc[y, x] += acc[y - 1, j]
    x = int(np.argmin(acc[-1])); out = a[:, :w - over].copy()
    for y in range(h - 1, -1, -1):
        out[y, :x] = Rr[y, :x]; x = back[y, x]
    return out

def texture(name, both=True):
    a = np.asarray(Image.open(f'{OUT}/{name}/{PICK[name]}.png').convert('RGB')).astype(float)
    a = seam_x(a, 24)
    if both: a = seam_x(a.transpose(1, 0, 2), 24).transpose(1, 0, 2)
    return a

def tiled(t, w, h, ox=0, oy=0):
    ys = (np.arange(h)[:, None] + oy) % t.shape[0]; xs = (np.arange(w)[None, :] + ox) % t.shape[1]
    return t[ys, xs]

def sprite(name, n=None):
    im = Image.open(f'{OUT}/{name}/{n or PICK[name]}.png').convert('RGBA')
    a = np.asarray(im).copy(); a[..., 3] = np.where(a[..., 3] >= 128, 255, 0); im = Image.fromarray(a)
    if name not in ('tuft', 'stick', 'rocks'): im, _ = strip_ground(im)
    im, _ = strip_painted_shadow(im)
    im = im.crop(im.getbbox())
    a = np.asarray(im).astype(float); a[..., :3] = lighten(a[..., :3])
    return Image.fromarray(a.astype(np.uint8))

def noise1(x, s, seed):
    r = random.Random(seed); pts = [r.random() for _ in range(64)]
    u = x / s; i = int(math.floor(u)); f = u - i; f = f * f * (3 - 2 * f)
    return pts[i % 64] * (1 - f) + pts[(i + 1) % 64] * f

def scene():
    grass, cliff = texture('grass'), texture('cliff', both=False)
    dirt = np.asarray(Image.open(f'{OUT}/dirt/{PICK["dirt"]}.png').convert('RGB')).astype(float)     # a drawn road: it runs down the picture
    dirt = seam_x(dirt.transpose(1, 0, 2), 24).transpose(1, 0, 2)                                   # (made to tile down it only)
    img = tiled(grass, W, H)
    Y, X = np.mgrid[0:H, 0:W]
    # the dirt path, winding up from the bottom to the foot of the cliff
    cx = 860 + 120 * np.sin(Y / 210.0) + 40 * np.sin(Y / 57.0 + 1)
    # the road follows the path's curve: each pixel the road picture's own column at its distance from the middle, so its ruts bend with it
    path = (np.abs(X - cx) < 66) & (Y > 330)
    u = np.clip(np.round(X - cx + dirt.shape[1] / 2).astype(int), 0, dirt.shape[1] - 1)
    road = dirt[Y % dirt.shape[0], u]
    img[path] = road[path]
    # the raised level: the top of the view, its south edge wavering, a step up at x = STEP (the east part's edge further north)
    STEP = 1020
    edge = np.array([(300 if x < STEP else 230) + (noise1(x, 90, 3) - 0.5) * 18 + (noise1(x, 23, 4) - 0.5) * 5 for x in range(W)])
    up = Y < edge[None, :]
    floor = tiled(grass, W, H, 97, 61) * 1.12
    img[up] = floor[up]
    lip = (Y >= edge[None, :] - 4) & (Y < edge[None, :]) ; img[lip] = np.minimum(255, img[lip] * 1.35)
    # the face under the edge, from the drawn strip; a dark line under the grass, darker at the foot, its shadow on the ground below
    for x in range(W):
        e = int(round(edge[x])); fh = FH + int((noise1(x, 40, 9) - 0.5) * 6)
        col = cliff[:, x % cliff.shape[1]]
        for d in range(fh):
            y = e + d
            if y >= H: break
            t = d / fh; c = col[min(cliff.shape[0] - 1, int(t * cliff.shape[0]))]
            m = 0.5 if d < 2 else 0.75 if d > fh - 3 else 1.0
            img[y, x] = c * m * 1.1
        sh = 22 + int(noise1(x, 50, 12) * 10)
        img[e + fh:min(H, e + fh + sh), x] *= 0.55
    # the west part's east side, seen at the step: a strip of the same earth, in shade, down to the foot of its face
    eS = int(edge[STEP - 1])
    SW = 28
    for x in range(STEP, STEP + SW):
        for y in range(int(edge[STEP]), eS + FH):
            if y < 0 or y >= H: continue
            c = cliff[(y - int(edge[STEP])) * cliff.shape[0] // (eS + FH - int(edge[STEP])), (x * 3 + 40) % cliff.shape[1]]
            img[y, x] = c * (0.35 if x >= STEP + SW - 2 else 0.78)
        img[eS + FH:min(H, eS + FH + 24), x] *= 0.55
    img = lighten(img)
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert('RGBA'), edge, STEP

def shadow(im):
    """the standard cast shadow: the object's own silhouette thrown down and to the right, squashed flat"""
    a = np.asarray(im)[..., 3] > 0
    h, w = a.shape; sh_h = max(2, int(h * 0.32))
    s = Image.fromarray((a * 255).astype(np.uint8)).resize((w, sh_h), Image.NEAREST)
    out = Image.new('RGBA', (w + sh_h, sh_h))
    sa = np.asarray(s) > 0
    for y in range(sh_h):                                   # sheared to the right
        k = int((sh_h - y) * 0.9)
        row = np.zeros(w + sh_h, bool); row[k:k + w] = sa[sh_h - 1 - y]
        o = np.asarray(out).copy(); o[sh_h - 1 - y, row] = (10, 12, 14, 92); out = Image.fromarray(o)
    return out

def main():
    base, edge, STEP = scene()
    r = random.Random(7)
    S = {n: sprite(n) for n in ['oak', 'pine', 'dead', 'tulips_red', 'tulips_white', 'rocks', 'stick', 'tuft', 'crate', 'barrel', 'player']}
    if os.path.exists(f'{OUT}/pine/2.png'): S['pine2'] = sprite('pine', 2)
    if os.path.exists(f'{OUT}/oak/2.png'): S['oak2'] = sprite('oak', 2)
    place = [  # (name, foot x, foot y)
        ('oak', 560, 255), ('pine', 1180, 190), ('pine2', 1330, 205), ('dead', 300, 250),
        ('oak2', 1240, 640), ('pine', 380, 610), ('pine2', 210, 760), ('dead', 1420, 880), ('pine', 1500, 470),
        ('crate', 960, 470), ('barrel', 1010, 486), ('player', 800, 540),
        ('tulips_red', 640, 470), ('tulips_white', 700, 610), ('tulips_red', 1110, 760), ('tulips_white', 520, 820), ('tulips_red', 160, 420),
        ('rocks', 1060, 600), ('stick', 620, 700), ('rocks', 300, 470), ('stick', 1300, 800), ('rocks', 900, 150),
    ]
    for _ in range(46):                                     # long grass, here and there
        x, y = r.randint(20, W - 20), r.randint(20, H - 10)
        up = y < edge[x]; face = edge[x] <= y < edge[x] + FH + 30
        if face or abs(x - (860 + 120 * math.sin(y / 210.0))) < 60: continue
        place.append(('tuft', x, y))
    place = [p for p in place if p[0] in S]
    for n, x, y in sorted(place, key=lambda p: p[2]):          # shadows first, under everything
        if n in ('tuft', 'stick', 'rocks'): continue
        im = S[n]; sh = shadow(im); base.alpha_composite(sh, (x - im.width // 2, y - sh.height + 4))
    for n, x, y in sorted(place, key=lambda p: p[2]):
        im = S[n]; base.alpha_composite(im, (x - im.width // 2, y - im.height))
    base.save(f'{OUT}/mock_B.png')
    cx, cy = 800, 470
    base.crop((cx - 400, cy - 225, cx + 400, cy + 225)).resize((1600, 900), Image.NEAREST).save(f'{OUT}/mock_A.png')
    print('ok')

if __name__ == '__main__':
    main()
