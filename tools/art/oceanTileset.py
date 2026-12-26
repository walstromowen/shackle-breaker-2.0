# The ocean's own pictures (biome OCEAN: shared/world/ocean.js, frontend/src/screens/overworld/seaRenderer.js), made from what is here already:
#   python3 tools/art/oceanTileset.py                    sand.png (the desert's sand, pale and cool) and the two wave sheets
#   python3 tools/art/oceanTileset.py <beach.png>        and the battle backgrounds: day from the painting, dusk and night graded from it
# A wave sheet is FRAMES squares of SIZE px side by side, seamless in space and time, see-through: what moves on the water, not its colour.
import sys, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'frontend', 'src', 'assets')
OUT = os.path.join(ROOT, 'tilesets', 'ocean')
SIZE, FRAMES = 256, 12
rng = np.random.default_rng(41)

def field(wx, wy, seed):
    """smooth noise that repeats every SIZE px, features about wx by wy px, mean 0, deviation 1"""
    r = np.random.default_rng(seed)
    fy, fx = np.meshgrid(np.fft.fftfreq(SIZE), np.fft.fftfreq(SIZE), indexing='ij')
    k = np.hypot(fx * wx, fy * wy)
    a = np.fft.ifft2(np.fft.fft2(r.standard_normal((SIZE, SIZE))) * np.exp(-((k - 0.8) / 0.35) ** 2)).real
    return (a - a.mean()) / a.std()

def sand():
    a = np.array(Image.open(os.path.join(ROOT, 'tilesets', 'desert', 'material', 'sand.png')).convert('RGB')).astype(float)
    a = np.roll(a[:, ::-1], 173, axis=0)
    a = (a - a.mean((0, 1))) * [1.0, 1.05, 1.2] + [150, 137, 107]
    # damp hollows, very faint
    n = np.tile(field(150, 60, 3), (2, 2))
    a *= (1 - 0.035 * np.clip(n, 0, 2))[..., None]
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'sand.png'), optimize=True)

def dashes(count, colour, alpha, long, life, seed):
    """short level glints that come, grow, shrink and go"""
    r = np.random.default_rng(seed)
    out = np.zeros((FRAMES, SIZE, SIZE, 4))
    for _ in range(count):
        x, y, w, t = r.integers(SIZE), r.integers(SIZE), r.integers(*long), r.integers(FRAMES)
        for k in range(life):
            n = max(1, round(w * np.sin((k + 0.7) / (life + 0.4) * np.pi)))
            f, x0 = (t + k) % FRAMES, x + (w - n) // 2 + k // 3
            out[f, y, np.arange(x0, x0 + n) % SIZE] = [*colour, alpha]
    return out

def over(a, b):
    k = b[..., 3:] > 0
    return np.where(k, b, a)

def save(frames, name):
    sheet = np.concatenate(list(frames), axis=1)
    Image.fromarray(np.clip(sheet, 0, 255).astype(np.uint8), 'RGBA').quantize(48, method=Image.Quantize.FASTOCTREE).save(os.path.join(OUT, name), optimize=True)

def waves():
    ph = np.arange(FRAMES) / FRAMES * 2 * np.pi
    # the shallows: a net of light on the sand, slowly shifting
    a, b, c = field(34, 26, 11), field(34, 26, 12), field(80, 60, 13)
    net = np.zeros((FRAMES, SIZE, SIZE, 4))
    for f, p in enumerate(ph):
        v = np.abs(a * np.cos(p * 1) + b * np.sin(p * 1) + 0.35 * c)
        net[f][v < 0.16] = [206, 240, 226, 34]
        net[f][v < 0.075] = [222, 248, 234, 62]
    save(over(net, dashes(150, (232, 250, 242), 120, (3, 7), 5, 21)), 'shallow_waves.png')
    # the deep: a long swell, with glints on its backs and dark between
    s1, s2 = field(120, 34, 31), field(120, 34, 32)
    swell = np.zeros((FRAMES, SIZE, SIZE, 4))
    for f, p in enumerate(ph):
        v = s1 * np.cos(p) + s2 * np.sin(p)
        swell[f][v > 0.95] = [86, 146, 182, 26]
        swell[f][v < -0.95] = [8, 30, 62, 34]
    d = over(swell, dashes(230, (18, 58, 98), 170, (4, 9), 6, 22))
    save(over(d, dashes(260, (112, 172, 204), 190, (3, 8), 5, 23)), 'deep_waves.png')

def grade(im, mul, add, sat, skylit):
    """another hour of the same place: colour multiplied and lifted, less or more of it, and the sky's light"""
    a = np.array(im.convert('RGB')).astype(float) / 255
    l = (a * [0.3, 0.59, 0.11]).sum(-1, keepdims=True)
    a = l + (a - l) * sat
    a = a * mul + np.array(add)
    h, w = a.shape[:2]
    y = np.linspace(0, 1, h)[:, None, None]
    glow = np.exp(-((y - 0.2) / 0.075) ** 2) * np.clip(l * 1.7, 0, 1)   # along the horizon
    a = a + glow * np.array(skylit)
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    sand(); waves()
    if len(sys.argv) > 1:
        from paintedBackgrounds import fit
        im = Image.open(sys.argv[1]).convert('RGB')
        for hour, g in {'day': None, 'dusk': ([0.70, 0.54, 0.53], [0.03, 0.0, 0.015], 0.95, [0.42, 0.10, 0.02]), 'night': ([0.30, 0.38, 0.52], [0.0, 0.01, 0.025], 0.6, [0.07, 0.11, 0.16])}.items():
            p = os.path.join(OUT, hour + '.tmp.png')
            (im if g is None else grade(im, *g)).save(p)
            fit(p).save(os.path.join(ROOT, 'backgrounds', f'ocean_battle_{hour}_bg.png'), optimize=True)
            os.remove(p)
