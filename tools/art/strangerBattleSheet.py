"""The Hooded Stranger's battle sheet (HOODED_STRANGER_ALLY: he fights beside the party against the Arc Knight).

A battle sheet is 16 frames of 128 px to a row; a facing loops through 2 rows (32 frames): the front in rows 0-1, the back (the party's side) in
rows 4-5 (frontend/src/screens/battle/battleCombatantRenderer.js).

    hooded_stranger/front.png       one picture, sword drawn, that breathes: its upper body lowered a pixel for half the loop (rows 2-3 repeat it)
    hooded_stranger/back_guard.png  the back, 32 drawn frames: turned to the top right like the party's others, low on bent knees, the sword up in both
                                    hands, his torn cloak blowing out behind him. The stance is PixelLab's generate-with-style-v2 (styled on back.png, his
                                    view before it, and two heroes' backs), its loop animate-with-text-v3: 16 frames out, 16 guided back to the first.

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
    front = Image.open(SRC / 'front.png').convert('RGBA').resize((CELL, CELL), Image.NEAREST)
    for base in (0, 2):
        for f in range(FRAMES):
            sheet.alpha_composite(breathe(front, f), ((f % PER_ROW) * CELL, (base + f // PER_ROW) * CELL))
    sheet.alpha_composite(Image.open(SRC / 'back_guard.png').convert('RGBA'), (0, 4 * CELL))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT)
    print(OUT.relative_to(ROOT), sheet.size)


if __name__ == '__main__':
    main()
