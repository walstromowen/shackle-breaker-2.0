"""The Hooded Stranger's battle sheet (HOODED_STRANGER_ALLY: he fights beside the party against the Arc Knight).

A battle sheet is 16 frames of 128 px to a row; a facing loops through 2 rows (32 frames): the front in rows 0-1, the back (the party's side) in
rows 4-5 (frontend/src/screens/battle/battleCombatantRenderer.js). He has no drawn animation: each facing is one picture (sources/battle/
hooded_stranger/front.png, sword drawn; back.png, a three-quarter rear view turned to the top right with the sword out to the right, like
the party's other battle sprites; both PixelLab generate-with-style-v2 from his old views (*_before_sword.png) and Nikoli's back row, the
other options in options/) that breathes, its upper body lowered a pixel for half the loop. Rows 2-3 repeat the front.

    python3 tools/art/strangerBattleSheet.py
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools/art/sources/battle/hooded_stranger'
OUT = ROOT / 'frontend/src/assets/sprites/hooded_stranger/hooded_stranger_battle.png'
CELL, PER_ROW, FRAMES = 128, 16, 32


def breathe(img, frame):
    """The picture as it is on this frame of the loop: the upper body (above the belt, 55% down the drawn figure) a pixel lower for half of it."""
    if not (FRAMES // 4 <= frame < 3 * FRAMES // 4):
        return img
    box = img.getbbox()
    if not box:
        return img
    cut = box[1] + int((box[3] - box[1]) * 0.55)
    out = img.copy()
    upper = img.crop((0, 0, CELL, cut))
    out.paste(Image.new('RGBA', (CELL, cut), (0, 0, 0, 0)), (0, 0))
    out.alpha_composite(upper, (0, 1))
    return out


def main():
    sheet = Image.new('RGBA', (CELL * PER_ROW, CELL * 6), (0, 0, 0, 0))
    for name, rows in (('front', (0, 2)), ('back', (4,))):
        img = Image.open(SRC / f'{name}.png').convert('RGBA').resize((CELL, CELL), Image.NEAREST)
        for base in rows:
            for f in range(FRAMES):
                sheet.alpha_composite(breathe(img, f), ((f % PER_ROW) * CELL, (base + f // PER_ROW) * CELL))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT)
    print(OUT.relative_to(ROOT), sheet.size)


if __name__ == '__main__':
    main()
