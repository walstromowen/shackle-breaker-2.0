"""
tools/art/abilityIcons.py
Every ability's icon on frontend/src/assets/icons/abilities.png (64 px cells), from PixelLab pictures: one per ability in
tools/art/sources/ability_icons/<ability id>.png, chosen from 16 generate-with-style-v2 candidates each (styled on the sheet's own fireball,
tidal wave and slash). Each goes into the cell its ability names (shared/abilities/abilityDefinitions.js `icon`), which is cleared first; cells
no ability names are left as they are.

    python3 tools/art/abilityIcons.py        (from the repository root; needs node, to read the definitions)
"""
import json
import subprocess
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SHEET = ROOT / 'frontend/src/assets/icons/abilities.png'
SRC = ROOT / 'tools/art/sources/ability_icons'
S = 64

cells = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import { AbilityDefinitions as A } from './shared/abilities/abilityDefinitions.js';"
    "console.log(JSON.stringify(Object.fromEntries(Object.values(A).map(a => [a.id, [a.icon.col, a.icon.row]]))));"], cwd=ROOT))

sheet = Image.open(SHEET).convert('RGBA')
blank = Image.new('RGBA', (S, S), (0, 0, 0, 0))
missing = []
for aid, (col, row) in cells.items():
    p = SRC / f'{aid}.png'
    if not p.exists():
        missing.append(aid)
        continue
    icon = Image.open(p).convert('RGBA')
    if icon.size != (S, S):
        icon = icon.resize((S, S), Image.NEAREST)
    # hard edges, like the rest of the game's pixel art
    a = icon.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    icon.putalpha(a)
    sheet.paste(blank, (col * S, row * S))
    sheet.alpha_composite(icon, (col * S, row * S))
sheet.save(SHEET, optimize=True)
print(f'{len(cells) - len(missing)} icons placed' + (f'; no picture for: {", ".join(missing)}' if missing else ''))
