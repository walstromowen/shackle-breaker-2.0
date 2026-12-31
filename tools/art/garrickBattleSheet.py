"""Surgeon Garrick's battle sheet (AMPUTATOR_GARRICK), carrying the amputator's saw he is equipped with (items: amputators_saw).

One facing, the front, a loop of 32 frames of 128 px over rows 0-1 (frontend/src/screens/battle/battleCombatantRenderer.js); the other rows are empty.
    garrick/loop.png    PixelLab: his old picture with the spear edited to the saw (edit-images-v2), then animate-with-text-v3, 16 frames out and 16 back
                        to the first

    python3 tools/art/garrickBattleSheet.py
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools/art/sources/battle/garrick/loop.png'
OUT = ROOT / 'frontend/src/assets/sprites/amputator_garrick/garrick_portrait.png'

if __name__ == '__main__':
    sheet = Image.new('RGBA', (128 * 16, 128 * 8), (0, 0, 0, 0))
    sheet.alpha_composite(Image.open(SRC).convert('RGBA'), (0, 0))
    sheet.save(OUT, optimize=True)
    print(OUT.relative_to(ROOT), sheet.size)
