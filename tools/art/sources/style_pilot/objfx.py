"""Map object clean-up and the one standard shadow.

strip_ground(im): takes off pieces of ground painted under an object (a grass tuft, a patch of snow or sand) - pixels near the foot whose colour
    is not used anywhere in the object above them, in patches that reach the outside of the silhouette. Returns (image, removed mask).
strip_painted_shadow(im): takes off a painted, see-through shadow near the foot (pixels there that are dark and partly transparent).
cast_shadow(im): the standard shadow for an object, the same for every object in the game - light from the upper left, so each object throws its
    own silhouette down and to the right onto the ground, squashed flat, in one flat see-through shade (the same shade as the cliffs' shadow),
    plus a darker contact band right under the foot. Returns (shadow RGBA, (dx, dy)) - where its top-left corner goes relative to the image's.
"""
import numpy as np
from PIL import Image

SHADE = (10, 12, 18)          # one colour for every shadow
CAST_ALPHA, CONTACT_ALPHA = 110, 150
SQUASH, SHEAR = 0.32, 0.55    # cast length = SQUASH x height above the foot; it leans SHEAR x that length to the right per pixel down

def _foot(a):
    ys = np.nonzero(a.any(1))[0]
    return ys[-1] if len(ys) else None

def strip_ground(im, band_frac=0.22, min_band=6, tol=34):
    a = np.asarray(im.convert('RGBA')).copy(); A = a[..., 3] > 24
    foot = _foot(A)
    if foot is None: return im, np.zeros(A.shape, bool)
    top = np.nonzero(A.any(1))[0][0]; band = max(min_band, int((foot - top) * band_frac))
    y0 = foot - band
    above = a[top:y0][A[top:y0]][:, :3].astype(int)
    if len(above) == 0: return im, np.zeros(A.shape, bool)
    # a colour is ground-like at the foot when it is not used above at all, or when nearly all of its use is down at the foot
    # (art on one shared palette uses the ground's colours in the object too, a little - a grass patch puts most of them at the foot)
    key = lambda p: (p[..., 0].astype(int) << 16) | (p[..., 1].astype(int) << 8) | p[..., 2]
    ka, ca = np.unique(key(above), return_counts=True); above_n = dict(zip(ka.tolist(), ca.tolist()))
    above_u = np.unique(above, axis=0)
    cand = np.zeros(A.shape, bool)
    ys, xs = np.nonzero(A[y0:foot + 1]); ys = ys + y0
    px = a[ys, xs, :3].astype(int)
    d = np.min(((px[:, None] - above_u[None]) ** 2).sum(-1), 1) ** 0.5
    kb, cb = np.unique(key(px), return_counts=True); band_n = dict(zip(kb.tolist(), cb.tolist()))
    kp = key(px)
    conc = np.array([above_n.get(k, 0) < 0.2 * band_n[k] and band_n[k] >= 4 for k in kp.tolist()])
    sel = (d > tol) | conc
    cand[ys[sel], xs[sel]] = True
    # keep the candidate patches that touch the outside (transparent pixels) - the ground spreads out from under the object
    from scipy import ndimage
    lab, n = ndimage.label(cand)
    outside = ndimage.binary_dilation(~A) & cand
    keep = np.isin(lab, np.unique(lab[outside])) & (lab > 0)
    a[keep, 3] = 0
    return Image.fromarray(a), keep

def strip_painted_shadow(im, band_frac=0.25):
    a = np.asarray(im.convert('RGBA')).copy(); A = a[..., 3] > 24
    foot = _foot(A)
    if foot is None: return im, np.zeros(A.shape, bool)
    top = np.nonzero(A.any(1))[0][0]; y0 = foot - max(6, int((foot - top) * band_frac))
    lum = a[..., :3].astype(int).mean(-1)
    m = np.zeros(A.shape, bool); m[y0:] = (a[y0:, :, 3] > 0) & (a[y0:, :, 3] < 215) & (lum[y0:] < 70)
    a[m, 3] = 0
    return Image.fromarray(a), m

def cast_shadow(im):
    a = np.asarray(im.convert('RGBA')); A = a[..., 3] > 24
    h, w = A.shape; foot = _foot(A)
    if foot is None: return Image.new('RGBA', (1, 1)), (0, 0)
    tall = foot - np.nonzero(A.any(1))[0][0] + 1
    # low to the ground (under 24 px drawn): a shorter, fainter shadow on a thinner band (as mapRenderer.js _castOf)
    f = min(1.0, max(0.0, (tall - 10) / 14)); sq = SQUASH * f
    cast_a, cont_a = round(CAST_ALPHA * (0.25 + 0.75 * f)), round(CONTACT_ALPHA * (0.4 + 0.6 * f))
    L = int(np.ceil(tall * sq)) + (1 if f < 1 else 2); R = int(np.ceil(L * SHEAR)) + 2
    out = np.zeros((foot + 1 + L, w + R, 4), np.uint8)
    # inverse map: a ground pixel (x, y) below the foot line is in shadow when the silhouette pixel it comes from is solid
    sy, sx = np.mgrid[foot:foot + L + 1, 0:w + R]
    hgt = (sy - foot) / sq if f > 0 else np.full(sy.shape, 1e9)   # height above the foot of the point that casts onto this pixel
    oy = np.round(foot - hgt).astype(int); ox = np.round(sx - (sy - foot) * SHEAR).astype(int)
    ok = (oy >= 0) & (ox >= 0) & (ox < w)
    hit = np.zeros(sy.shape, bool); hit[ok] = A[oy[ok], ox[ok]]
    # the part of the object at the foot also shades the ground just behind its foot line (so a wide base sits in its shadow)
    cast = np.zeros(out.shape[:2], bool); cast[foot:foot + L + 1] = hit
    # contact: the columns standing on the ground, darkened 2 px under the foot and 1 px into it
    stand = A[max(0, foot - 3):foot + 1].any(0)
    cont = np.zeros(out.shape[:2], bool)
    for dy in ((-1, 0, 1, 2) if f >= 0.75 else (0, 1) if f >= 0.35 else (1,)): cont[foot + dy, :w] |= stand
    cont[foot + 1, :w] |= np.convolve(stand, [1, 1, 1], 'same') > 0     # a pixel wider on the ground
    out[cast] = (*SHADE, cast_a); out[cont] = (*SHADE, cont_a)
    return Image.fromarray(out), (0, 0)

def place(dst, im, x, y, shadow=True):
    """Paste an object with its standard shadow onto a scene (shadow first, then the object)."""
    if shadow:
        s, (dx, dy) = cast_shadow(im); dst.alpha_composite(s, (x + dx, y + dy))
    dst.alpha_composite(im.convert('RGBA'), (x, y))
