"""Nikoli's and Jaeger's battle sheets (NIKOLI, JAEGER, JAEGER_BOSS: the twins).

Laid out like every battle sheet: 16 frames of 128 px to a row, a facing looping through 2 rows (32 frames); the front in rows 0-1 (rows 2-3 repeat
it), the back (the party's side) in rows 4-5 (frontend/src/screens/battle/battleCombatantRenderer.js). The frames are PixelLab's, in
tools/art/sources/battle/:

    nikoli/still.png         Nikoli in a fighting stance (generate-with-style-v2, styled on his encounter "stand" pose and the warlord's battle frame)
    jaeger/still.png         the same picture, his expression made serious (edit-image) and frost specks laid on his skin
    brothers/still_back.png  Nikoli turned to the north-east (generate-8-rotations-v3): the twins from behind, the same for both
    */front/00..31.png, brothers/back/00..31.png
                             each still animated as a seamless idle (animate-with-text-v3: 16 frames out, 16 guided back to it); Jaeger's frost
                             laid again on every frame, moved with his head, as the animation smooths it away

The animation leaves lone light dots over the armour and the blade, flickering from frame to frame; each is painted over with the colour around it
(not near his skin: his eyes and teeth stay). Its edge is tidied as well: lone pixels sticking out of the outline go, and light pixels on the
outline (the fur's tips, the blade's edge, shimmering from frame to frame) are darkened to an outline's shade, as the other heroes' sheets are
outlined. The back loop is set with its feet on the same row as the front loop's (as backViews.py does).

    python3 tools/art/brothersBattleSheets.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools/art/sources/battle'
SHEETS = {'nikoli': 'frontend/src/assets/sprites/nikoli/nikoli_battle.png', 'jaeger': 'frontend/src/assets/sprites/jaeger/jaeger_battle.png'}
CELL, PER_ROW, FRAMES = 128, 16, 32


def near(mask, r):
    """Every pixel within r of one in mask."""
    pad = np.pad(mask, r)
    return np.any([pad[r + dy:r + dy + mask.shape[0], r + dx:r + dx + mask.shape[1]] for dy in range(-r, r + 1) for dx in range(-r, r + 1)], axis=0)


def unspeck(a):
    """The lone light dots of a frame painted over: a light pixel with no light pixel beside it, much brighter than its neighbours, takes their
    median colour; none within 2 pixels of skin (his eyes, his teeth)."""
    rgb = a[..., :3].astype(int)
    lum = 0.3 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2]
    op = a[..., 3] > 0
    light = op & (lum > 150)
    skin = op & (rgb[..., 0] > rgb[..., 2] + 20) & (rgb[..., 0] > 90)
    lone = light & ~near(skin, 2)
    out = a.copy()
    h, w = op.shape
    for y, x in np.argwhere(lone):
        nb = [(y + dy, x + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy or dx) and 0 <= y + dy < h and 0 <= x + dx < w]
        if any(light[q] for q in nb):
            continue                                   # part of a highlight line or patch, not a lone dot
        cols = [rgb[q] for q in nb if op[q]]
        if len(cols) < 5:
            continue
        med = np.median(cols, axis=0)
        if lum[y, x] - (0.3 * med[0] + 0.59 * med[1] + 0.11 * med[2]) < 50:
            continue
        out[y, x, :3] = med.astype(np.uint8)
    return out


def outline(a):
    """The figure's edge tidied: pixels sticking out alone (at most 2 neighbours) removed, light pixels on the outline darkened to its shade."""
    out = a.copy()
    for _ in range(2):
        op = out[..., 3] > 0
        pad = np.pad(op, 1); h, w = op.shape
        n8 = sum(pad[1 + dy:h + 1 + dy, 1 + dx:w + 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx)
        out[op & (n8 <= 2)] = 0
    op = out[..., 3] > 0
    pad = np.pad(op, 1); h, w = op.shape
    rim = op & ~(pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:])      # beside the transparent outside (4-neighbours)
    rgb = out[..., :3].astype(int)
    lum = 0.3 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2]
    light = rim & (lum > 95)
    out[light, :3] = (rgb[light] * 0.35).astype(np.uint8)
    return out


def loop(folder):
    """The 32 frames of a loop, their edges made hard (no half-transparent pixels), the lone light dots painted over, the outline tidied."""
    out = []
    for i in range(FRAMES):
        a = np.array(Image.open(folder / f'{i:02d}.png').convert('RGBA'))
        a[..., 3] = np.where(a[..., 3] >= 128, 255, 0)
        out.append(Image.fromarray(outline(unspeck(a))))
    return out


def feet(img):
    return int(np.nonzero(np.array(img)[..., 3].any(1))[0].max())


def main():
    back = loop(SRC / 'brothers/back')
    for who, out in SHEETS.items():
        front = loop(SRC / f'{who}/front')
        dy = feet(front[0]) - feet(back[0])
        sheet = Image.new('RGBA', (CELL * PER_ROW, CELL * 6), (0, 0, 0, 0))
        for frames, rows, shift in ((front, (0, 2), 0), (back, (4,), dy)):
            for base in rows:
                for f, img in enumerate(frames):
                    sheet.alpha_composite(img, ((f % PER_ROW) * CELL, (base + f // PER_ROW) * CELL + shift))
        path = ROOT / out
        path.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(path, optimize=True)
        print(path.relative_to(ROOT), sheet.size, 'back moved', dy)


if __name__ == '__main__':
    main()
