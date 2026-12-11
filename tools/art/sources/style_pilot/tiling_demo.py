"""Tiling demo: the same small map drawn two ways in look 17.
  before: today's method - every cell picks one of 8 small 32 px tiles by a hash of the cell (each tile wraps on itself, as grassTexture.py
          makes them), and the cliff face repeats one 32 px tile
  after:  world-space materials - one seamless 512 px texture per material sampled at the cell's world position, two grass textures
          mixed by a slow noise field (macro variation), ragged dirt edges with a dark rim, the rock face sampled along x the same way
    python3 tiling_demo.py   -> pilot/tiling_before.png, pilot/tiling_after.png, pilot/tiling_compare.png
"""
import os, sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from texture import quilt
D = os.path.dirname(os.path.abspath(__file__)); P = f'{D}/pilot'
T = 32; W, H = 26, 15; PW, PH = W * T, H * T
tex = {k: np.asarray(Image.open(f'{D}/textures/{k}.png').convert('RGB')) for k in ('grass', 'grass_b', 'dirt', 'rock')}
PAL = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in json.load(open(f'{D}/palette17.json'))])
rng = np.random.default_rng(7)

def noise(h, w, cell, seed):
    """Smooth value noise in 0..1 (bicubic-upsampled random grid)."""
    r = np.random.default_rng(seed).random((h // cell + 3, w // cell + 3))
    im = Image.fromarray((r * 255).astype(np.uint8)).resize(((w // cell + 3) * cell, (h // cell + 3) * cell), Image.BICUBIC)
    return np.asarray(im, np.float32)[:h, :w] / 255.0

def world(t, h, w, ox=0, oy=0):
    th, tw = t.shape[:2]
    ys = (np.arange(h) + oy) % th; xs = (np.arange(w) + ox) % tw
    return t[np.ix_(ys, xs)]

# --- the map -----------------------------------------------------------------------------------------------------------------
yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
cliff_top = (3.0 + 1.0 * (xx > 13 * T) + 1.0 * (xx > 20 * T)) * T            # the upper level covers y < cliff_top (in whole cells)
FACE = 48                                                                    # the cliff face hangs 1.5 cells below the level's edge
# the road: a polyline in world px, dirt within ~1.3 cells of it
road = np.array([[-1, 7.2], [6, 8.0], [11, 10.5], [16, 10.0], [21, 11.8], [27, 12.6]]) * T
spur = np.array([[11, 10.5], [10.2, 14.5], [10.0, 16]]) * T
def dist(px, py, poly):
    d = np.full(px.shape, 1e9, np.float32)
    for (x0, y0), (x1, y1) in zip(poly[:-1], poly[1:]):
        vx, vy = x1 - x0, y1 - y0; t = np.clip(((px - x0) * vx + (py - y0) * vy) / (vx * vx + vy * vy), 0, 1)
        d = np.minimum(d, np.hypot(px - x0 - t * vx, py - y0 - t * vy))
    return d
rd = np.minimum(dist(xx, yy, road), dist(xx, yy, spur) + 6)
dirt_cell = None   # per-cell dirt (what the game stores): a cell is dirt when the road runs through its centre
cx, cy = (np.arange(W) + 0.5) * T, (np.arange(H) + 0.5) * T
dirt_cell = rd[(cy.astype(int))[:, None], (cx.astype(int))[None, :]] < 1.15 * T
upper_cell = (cy[:, None] < cliff_top[0, cx.astype(int)][None, :])

# --- after: world-space materials --------------------------------------------------------------------------------------------
def after():
    macro = noise(PH, PW, 160, 3); fine = rng.random((PH, PW)); clump = noise(PH, PW, 7, 11)
    pick = macro + (clump - 0.5) * 0.3 > 0.55          # the two grasses meet in clumps, not along a line or in single-pixel speckle
    g = np.where(pick[..., None], world(tex['grass_b'], PH, PW), world(tex['grass'], PH, PW))
    # the dirt edge: the per-cell dirt grid smoothed (what a blob mask sheet holds) and broken up by noise so no two edges match
    m = np.asarray(Image.fromarray((dirt_cell * 255).astype(np.uint8)).resize((PW, PH), Image.BILINEAR), np.float32) / 255
    m = m + (noise(PH, PW, 12, 5) - 0.5) * 0.55 + (fine - 0.5) * 0.12
    dmask = m > 0.5
    out = np.where(dmask[..., None], world(tex['dirt'], PH, PW), g)
    # dark rim on the dirt side of the edge
    edge = dmask & ~(np.roll(dmask, 1, 0) & np.roll(dmask, -1, 0) & np.roll(dmask, 1, 1) & np.roll(dmask, -1, 1))
    out[edge] = (out[edge] * 0.6).astype(np.uint8)
    # the upper level: same grass, sampled at its own world position (one level up shifts the texture so it does not line up with the ground)
    up = yy < cliff_top
    ug = np.where(pick[..., None], world(tex['grass_b'], PH, PW, 211, 97), world(tex['grass'], PH, PW, 211, 97))
    out = np.where(up[..., None], ug, out)
    # the face: rock sampled at world x (and at y measured down from the level's edge, so the strata line up along the cliff)
    fy = yy - cliff_top
    face = (fy >= 0) & (fy < FACE)
    rk = tex['rock'][(fy.astype(int) % 512), (xx.astype(int) % 512)]
    shade = np.clip(1.0 - 0.35 * (fy / FACE), 0.6, 1)[..., None]          # darker toward the foot
    out = np.where(face[..., None], (rk * shade).astype(np.uint8), out)
    lip = (fy >= 0) & (fy < 2); out[lip] = (out[lip] * 0.45 + np.array([150, 150, 120]) * 0.55).astype(np.uint8)
    foot = (fy >= FACE) & (fy < FACE + 10); out[foot] = (out[foot] * 0.62).astype(np.uint8)   # the cliff's flat cast shadow
    return Image.fromarray(out)

# --- before: 8 small self-wrapping tiles per material, picked per cell by a hash ----------------------------------------------
def small_tiles(k, n=8):
    src = tex[k][:256, :256]
    return [quilt(src, size=32, B=24, O=8, seed=s, tries=600) for s in range(n)]
def before():
    gt, dt = small_tiles('grass'), small_tiles('dirt')
    rk = tex['rock'][64:64 + 48, 100:132]                      # one 32 px wide face tile
    out = np.zeros((PH, PW, 3), np.uint8); dfill = out.copy()
    for r in range(H):
        for c in range(W):
            h = ((c * 73856093) ^ (r * 19349663)) % 8
            out[r * T:(r + 1) * T, c * T:(c + 1) * T] = gt[h]
            dfill[r * T:(r + 1) * T, c * T:(c + 1) * T] = dt[h]
    m = np.asarray(Image.fromarray((dirt_cell * 255).astype(np.uint8)).resize((PW, PH), Image.BILINEAR), np.float32) / 255 > 0.5   # blob-like rounded edges
    out = np.where(m[..., None], dfill, out)
    e = m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)); out[e] = (out[e] * 0.6).astype(np.uint8)
    for c in range(W):
        top = int(cliff_top[0, c * T + 16]); out[top:top + FACE, c * T:(c + 1) * T] = rk
        out[top:top + 2, c * T:(c + 1) * T] = (out[top:top + 2, c * T:(c + 1) * T] * 0.45 + np.array([150, 150, 120]) * 0.55).astype(np.uint8)
        out[top + FACE:top + FACE + 10, c * T:(c + 1) * T] = (out[top + FACE:top + FACE + 10, c * T:(c + 1) * T] * 0.62).astype(np.uint8)
    return Image.fromarray(out)

if __name__ == '__main__':
    a, b = after(), before()
    a.save(f'{P}/tiling_after.png'); b.save(f'{P}/tiling_before.png')
    s = 2; cmp = Image.new('RGB', (PW * s, PH * s * 2 + 60), (20, 20, 22)); d = ImageDraw.Draw(cmp)
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
    except OSError: f = None
    d.text((10, 4), 'BEFORE  per-tile: 8 small tiles per material, picked per cell', fill=(230, 230, 230), font=f)
    cmp.paste(b.resize((PW * s, PH * s), Image.NEAREST), (0, 30))
    d.text((10, PH * s + 34), 'AFTER  world-space: one seamless texture per material, macro variation, ragged edges', fill=(230, 230, 230), font=f)
    cmp.paste(a.resize((PW * s, PH * s), Image.NEAREST), (0, PH * s + 60))
    cmp.save(f'{P}/tiling_compare.png')
