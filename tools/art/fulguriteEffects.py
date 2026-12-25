"""The Fulgurite Construct's own battle effects: fulgurite_bolt (a bolt that forks another way every frame) and glass_splinter (a spinning sliver of
fused glass). Eight 64 px frames in a row each, in frontend/src/assets/abilityAnimations/, the frames kept in sources/spell_fx/<sheet>/.

    python3 tools/art/fulguriteEffects.py
"""
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SHEETS = ROOT / 'frontend/src/assets/abilityAnimations'
FRAMES = ROOT / 'tools/art/sources/spell_fx'
HOT, PALE, MID, DEEP = (240, 252, 255, 255), (159, 228, 244, 255), (84, 156, 186, 255), (38, 84, 104, 255)
GLASS, GLASS_LIT, GLASS_DARK = (100, 164, 168, 255), (206, 240, 240, 255), (26, 62, 70, 255)


def fork(rng, x, y, ang, steps, stride):
    pts = [(x, y)]
    for _ in range(steps):
        a = ang + rng.choice((-1, 1)) * rng.uniform(0.3, 1.05)
        x, y = x + math.cos(a) * stride * rng.uniform(0.6, 1.3), y + math.sin(a) * stride * rng.uniform(0.6, 1.3)
        pts.append((x, y))
    return pts


def bolt(i):
    """Out of the air at the top down to the middle, then away in every direction; the last frames are what is left of it."""
    rng = random.Random(70 + i)
    im = Image.new('RGBA', (64, 64))
    d = ImageDraw.Draw(im)
    life = [0.6, 1, 1, 0.95, 0.85, 0.6, 0.4, 0.2][i]
    trunk = fork(rng, rng.randint(22, 42), 1, math.pi / 2, 5, 7)
    trunk += [(32 + rng.randint(-2, 2), 36)]
    arms = [fork(rng, 32, 36, rng.uniform(0, math.tau), max(1, round(5 * life)), 6) for _ in range(round(7 * life) + 1)]
    lines = ([trunk] if i < 5 else []) + arms
    for width, colour in ((5, DEEP), (3, MID)) if life > 0.5 else ((3, DEEP),):
        for pts in lines:
            d.line(pts, fill=colour, width=width if pts is trunk else max(1, width - 2))
    for pts in lines:
        d.line(pts, fill=HOT if life > 0.7 else PALE, width=1)
    r = round(5 * life)
    if r > 1:
        d.ellipse((32 - r, 36 - r, 32 + r, 36 + r), fill=PALE)
        d.ellipse((33 - r, 37 - r, 31 + r, 35 + r), fill=HOT)
    return im


def splinter(i):
    """One long sliver, end over end: an eighth of a half turn a frame, its lit face turning with it."""
    im = Image.new('RGBA', (64, 64))
    d = ImageDraw.Draw(im)
    a = math.pi * i / 8
    u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    at = lambda s, t: (32 + u[0] * s + v[0] * t, 32 + u[1] * s + v[1] * t)
    tip, tail, wide, narrow = at(27, -2), at(-22, 3), at(-7, 7), at(-3, -6)
    d.polygon([tip, wide, tail, narrow], fill=GLASS)
    d.polygon([tip, wide, tail], fill=GLASS_DARK if i < 4 else GLASS_LIT)
    d.line([tip, tail], fill=GLASS_LIT, width=1)
    d.line([tip, wide, tail, narrow, tip], fill=(12, 26, 32, 255), width=1)
    gx, gy = at(8, 0)
    if i % 3 == 0:
        d.line((gx - 4, gy, gx + 4, gy), fill=HOT)
        d.line((gx, gy - 4, gx, gy + 4), fill=HOT)
    return im


if __name__ == '__main__':
    for name, draw in (('fulgurite_bolt', bolt), ('glass_splinter', splinter)):
        (FRAMES / name).mkdir(parents=True, exist_ok=True)
        sheet = Image.new('RGBA', (512, 64))
        for i in range(8):
            f = draw(i)
            f.save(FRAMES / name / f'{i}.png', optimize=True)
            sheet.paste(f, (i * 64, 0))
        sheet.save(SHEETS / f'{name}.png', optimize=True)
