"""The heroes' standing, walking and running rows, men and women.

Every step is one of the clean strides of these sheets, redrawn as the hero (PixelLab /transfer-outfit-v2: the eight frames of a stride and the hero's
still picture of the same facing): two full strides to a loop, the head steady, the cloak behind, and the last frame leads into the first. The strides
came from the Warlord (running toward the viewer), the Legionary (running side on and away) and each man's own walk. The drawings are in
sources/hero_steps: <hero>_<walk|run>_<facing>.png, 8 frames; <hero>_stand.png, the still of each facing. A row with no drawing keeps what the sheet has.
  colours   each one goes to the nearest of the hero's own, so nobody changes colour as they set off; armour that had taken the brown of the
            Legionary's goes grey first
  pixels    a lone near-white pixel on a boot, or one that touches nothing, goes
  standing  the still, breathing: the chest sinks a pixel, the head follows, the hem of the cloak swings out after them; the feet never move
  shadow    the same oval under every frame, and the feet of a standing figure on its middle row
  python3 tools/art/heroSteps.py [out folder, instead of the sheets]"""
import os, sys
import numpy as np
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC, SPR = R + '/tools/art/sources/', R + '/frontend/src/assets/sprites/'
STEPS = SRC + 'hero_steps/'
C, DIRS = 64, 'SENW'
BLOCKS = {'walk': 4, 'run': 8}

def lab(rgb):
    c = np.asarray(rgb, float) / 255; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    x = c @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / np.array([.9505, 1, 1.089])
    f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

def solid(im):
    a = np.array(im.convert('RGBA')); a[a[..., 3] < 255] = 0; return a

def neighbours(m):
    p = np.pad(m, 1).astype(int); return sum(np.roll(p, (dy, dx), (0, 1)) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx)[1:-1, 1:-1]

def clean(a):
    m = a[..., 3] > 0
    a[m & (neighbours(m) == 0)] = 0; m = a[..., 3] > 0
    L = lab(a[..., :3])[..., 0]
    ys, xs = np.where(m & (L > 70)); feet = np.where(m.any(1))[0].max() - 7
    for y, x in zip(ys, xs):
        if y < feet: continue
        near = [(yy, xx) for yy in range(max(0, y - 1), min(C, y + 2)) for xx in range(max(0, x - 1), min(C, x + 2)) if (yy, xx) != (y, x) and m[yy, xx] and L[yy, xx] < 55]
        if near: a[y, x, :3] = max((a[p][:3] for p in near), key=lambda c: lab(c)[0])
    return a

CLOAK = np.array([(69, 19, 25), (100, 42, 40), (113, 38, 39)]); SKIN = (233, 160, 137)     # the Legionary's, off her still pictures

def recolour(a, hero, pal, palLab):
    m = a[..., 3] > 0; px = a[m][:, :3].astype(float); l = lab(px); new = np.zeros(l.shape, np.uint8); done = np.zeros(len(l), bool)
    chroma = np.hypot(l[:, 1], l[:, 2]); hue = np.degrees(np.arctan2(l[:, 2], l[:, 1]))
    if hero in ('warlord', 'warlord_female', 'nightblade', 'nightblade_female'):
        l[(chroma < 16) & (hue > 25) & (l[:, 0] < 60), 1:] *= .25                       # the Legionary's brown on steel or black leather
    if hero == 'warlord_female':
        l[(chroma < 12) & (l[:, 0] > 86), 0] -= 9                                        # the cape runs a shade whiter than it stands
    if hero == 'legionary_female':
        # the man's brown on her armour: a dull warm colour, neither the red of the cloak nor skin
        l[(chroma < 16) & (hue > 25) & (l[:, 0] < 72), 1:] *= .25
        # the cloak and plume came a little darker than hers, in a dozen near reds: a shade, the red itself, a light
        red = (chroma > 14) & (l[:, 1] > l[:, 2]) & (l[:, 0] > 12.5) & (l[:, 0] < 33)
        new[red] = CLOAK[np.digitize(l[red, 0], [16, 23.5])]; done |= red
        # her face, almost white in some rows (the white of an eye stays)
        ys = np.where(m)[0]; face = (ys < np.where(m.any(1))[0].min() + 24) & (((l[:, 0] > 82) & ~((l[:, 0] > 98) & (chroma < 2))) | ((l[:, 0] > 66) & (chroma > 8)))
        new[face] = SKIN; done |= face
    d = ((l[:, None] - palLab[None]) ** 2 * np.array([1, 1.4, 1.4])).sum(-1); near = pal[d.argmin(1)]
    a[m, :3] = np.where(done[:, None], new, near)
    return a

def tidy(a):
    """nothing loose: whatever is not joined to the figure and smaller than a dozen pixels goes"""
    m = a[..., 3] > 0; seen = np.zeros_like(m); parts = []
    for y, x in zip(*np.where(m)):
        if seen[y, x]: continue
        seen[y, x] = True; stack, part = [(y, x)], []
        while stack:
            v, u = stack.pop(); part.append((v, u))
            for yy in range(max(0, v - 1), min(C, v + 2)):
                for xx in range(max(0, u - 1), min(C, u + 2)):
                    if m[yy, xx] and not seen[yy, xx]: seen[yy, xx] = True; stack.append((yy, xx))
        parts.append(part)
    for part in sorted(parts, key=len)[:-1]:
        if len(part) < 12:
            for y, x in part: a[y, x] = 0
    return a

# the frames of a breath: chest down, head down (a beat later), hem out (a beat after that)
CHEST, HEAD, HEM = (0, 0, 1, 1, 1, 1, 0, 0), (0, 0, 0, 1, 1, 1, 1, 0), (0, 0, 0, 0, 1, 1, 1, 1)
NECK, WAIST = 25, 36
# where the cloak hangs clear of the legs: the rows its hem swings in, and the sides it hangs on
CLOAK_ROWS, CLOAK_SIDES = (39, 49), {'S': 'LR', 'E': 'L', 'N': 'LR', 'W': 'R'}

def breathe(still, d, f):
    a = still.copy()
    if HEM[f]:
        m = still[..., 3] > 0
        for y in range(*CLOAK_ROWS):
            xs = np.where(m[y])[0]
            if len(xs) < 20: continue                                   # (only the legs left in this row)
            for side in CLOAK_SIDES[d]:
                if side == 'L': x = xs[0]; a[y, x - 1:x + 3] = still[y, x:x + 4]          # the outer pixels a step out, the one behind them drawn twice
                else: x = xs[-1]; a[y, x - 2:x + 2] = still[y, x - 3:x + 1]
    out = a.copy()
    if CHEST[f]: out[NECK + 1:WAIST + 1] = a[NECK:WAIST]
    if HEAD[f] and CHEST[f]: out[1:NECK + 1] = a[:NECK]
    elif HEAD[f]: out[1:NECK] = a[:NECK - 1]                             # (the chest is up again, the head still settling)
    return out

SOLE = 51     # the row every figure's feet stand on

def grounded(a):
    return np.roll(a, SOLE - np.where((a[..., 3] > 0).any(1))[0].max(), 0)

def palette(cells):
    a = np.concatenate([c[c[..., 3] > 0][:, :3] for c in cells]); pal, n = np.unique(a, axis=0, return_counts=True); return pal[n >= 3]

def main(out=None):
    shadow = np.array(Image.open(STEPS + 'shadow.png').convert('RGBA'))
    cells = lambda f: [solid(Image.open(f).convert('RGBA').crop((c * C, 0, c * C + C, C))) for c in range(Image.open(f).width // C)]
    for hero in ('legionary', 'warlord', 'nightblade'):
        for sex in ('', '_female'):
            path = f'{SPR}{hero}_hero/{hero}_hero{sex}_sprite.png'; sheet = np.array(Image.open(path).convert('RGBA'))
            stills = [grounded(a) for a in cells(f'{STEPS}{hero}{sex}_stand.png')]
            own = cells(f'{SRC}{hero}_hero_female_rotations.png') if sex else stills + cells(f'{STEPS}{hero}_walk_S.png') + cells(f'{STEPS}{hero}_walk_N.png')
            pal = palette(own); palLab = lab(pal)
            def put(row, c, a):
                cell = shadow.copy(); m = a[..., 3] > 0; cell[m] = a[m]
                # (the armour's own dark grey is the one of the old painted shadow: a shade off it down where that lay, backend/test/charactersheets.test.js)
                feet = cell[SOLE:]; feet[(feet == (62, 59, 56, 255)).all(-1), :3] -= 2
                sheet[row * C:row * C + C, c * C:c * C + C] = cell
            for i, d in enumerate(DIRS):
                for f in range(8): put(i, f, breathe(stills[i], d, f))
                for block, r0 in BLOCKS.items():
                    name = f'{STEPS}{hero}{sex}_{block}_{d}.png'; mirrored = not os.path.exists(name)          # (a hero alike on both sides is drawn from one)
                    if mirrored: name = name.replace(f'_{d}.png', f"_{dict(E='W', W='E')[d]}.png")
                    for c, a in enumerate(cells(name)):
                        put(r0 + i, c, recolour(clean(tidy(a[:, ::-1].copy() if mirrored else a)), hero + sex, pal, palLab))
            to = f'{out}/{hero}{sex}.png' if out else path
            Image.fromarray(sheet).save(to, optimize=True); print(to)

if __name__ == '__main__': main(*sys.argv[1:2])
