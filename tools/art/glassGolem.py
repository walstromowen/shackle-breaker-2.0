"""The Glass Golem's battle sheet (GLASS_GOLEM, the Sea of Glass).

One figure (sources/battle/glass_golem/golem.webp, an image model's, transparent) brought to its battle size and made to stand there breathing, very
slowly: the legs do not move, the trunk rises and sinks on them, the hanging arms come after it, the light in its chest swells as it rises, and once
a loop a glint of the storm runs over the glass.

192 px frames, 16 to a row, FRAMES of them (entityDefinitions.js battlePortraitFramesFront), facing the party; it has no back view.

    python3 tools/art/glassGolem.py
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools/art/sources/battle/glass_golem/golem.webp'
OUT = ROOT / 'frontend/src/assets/sprites/glass_golem/glass_golem_portrait.png'
CELL, PER_ROW, FRAMES = 192, 16, 32
SCALE = 5.35         # pixels of the picture to one of the sheet
GROUND = 186         # the row its lowest foot stands on
RISE = 2.0           # how far its chest comes up, in pixels
# in the picture: its arms from the elbow down, the crack its light comes through, and the rows the legs give way to the trunk in
ARMS = [[(20, 400), (170, 330), (350, 440), (345, 570), (262, 640), (262, 830), (20, 830)], [(730, 500), (720, 330), (1000, 330), (1000, 930), (770, 930), (728, 860), (728, 740), (752, 700)]]
HEART, HIP, CHEST = (430, 335), 720, 480


def figure():
    im = Image.open(SRC).convert('RGBA')
    box = im.getchannel('A').point(lambda v: 255 * (v > 128)).getbbox()
    small = im.crop(box).convert('RGBa')
    small = np.array(small.resize((round(small.width / SCALE), round(small.height / SCALE)), Image.BOX).convert('RGBA'))
    solid = small[..., 3] > 120
    strip = Image.fromarray(small[..., :3][solid][None])
    pal = strip.quantize(44, method=Image.Quantize.MEDIANCUT, kmeans=2)
    rgb = np.array(Image.fromarray(small[..., :3]).quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')).astype(float)
    edge = solid & ~nd.binary_erosion(solid)
    rgb[edge] *= 0.45
    h, w = solid.shape
    x0, y0 = (CELL - w) // 2, GROUND - h + 1
    cell = np.zeros((CELL, CELL, 4))
    cell[y0:y0 + h, x0:x0 + w] = np.dstack([rgb, solid * 255]) * solid[..., None]
    to = lambda x, y: ((x - box[0]) / SCALE + x0, (y - box[1]) / SCALE + y0)
    return cell, to


def main():
    cell, to = figure()
    y, x = np.mgrid[:CELL, :CELL]
    arms = Image.new('L', (CELL, CELL))
    for poly in ARMS:
        ImageDraw.Draw(arms).polygon([to(*p) for p in poly], fill=1)
    arms = np.array(arms) > 0
    (hx, hy), hip, chest = to(*HEART), to(0, HIP)[1], to(0, CHEST)[1]
    lift = np.clip((hip - y) / (hip - chest), 0, 1)          # 0 at the legs, 1 from the chest up
    near = np.clip(1 - np.hypot(x - hx, (y - hy) * 0.8) / 34, 0, 1)
    light = cell[..., :3].mean(2)
    sheet = Image.new('RGBA', (CELL * PER_ROW, CELL * (FRAMES // PER_ROW)))
    for f in range(FRAMES):
        t = f / FRAMES * math.tau
        up, late = RISE * (0.5 - 0.5 * math.cos(t)), RISE * (0.5 - 0.5 * math.cos(t - 0.7))
        out = cell.copy()
        out[..., :3] *= (1 + near * (0.75 * (0.5 - 0.5 * math.cos(t - 0.3)) - 0.1))[..., None]
        band = f * 14 - 60                                     # the glint, from its upper left to its lower right; gone for the last third of the loop
        d = np.abs(x + y * 0.6 - band)
        out[..., :3] += (np.where(light > 95, 60, 14) * np.clip(1 - d / 9, 0, 1))[..., None] * np.array([0.85, 1, 1])
        dy = np.where(arms, round(late), np.rint(lift * up)).astype(int)
        out = out[np.clip(y + dy, 0, CELL - 1), x]
        sheet.paste(Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)), ((f % PER_ROW) * CELL, (f // PER_ROW) * CELL))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT, optimize=True)
    print(OUT.relative_to(ROOT), sheet.size)


if __name__ == '__main__':
    main()
