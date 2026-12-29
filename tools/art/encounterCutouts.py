# tools/art/encounterCutouts.py: python3 tools/art/encounterCutouts.py   (from the repository root)
# The encounters show a character or a thing, never a piece of ground, a path or a room: the place is painted behind the whole screen (`placeBackground`).
# These pictures replace the ones that had some: PixelLab edits of the old pictures with the ground taken away, or new things in the place of a
# landscape (a heap of boulders for the cave, the line of prisoners for the road). Kept in tools/art/sources/encounter_cutouts/<sheet key>@<col>,<row>.png and
# pasted into their sheet's cell (the poses' are in sources/encounter_poses: tools/art/encounterPoses.py).
import glob, os, re
from PIL import Image

main = open('frontend/src/main.js', encoding='utf-8').read()
sheets = {}
for f in sorted(glob.glob('tools/art/sources/encounter_cutouts/*.png')):
    key, cell = os.path.basename(f)[:-4].split('@')
    sheets.setdefault(key, []).append((f, *map(int, cell.split(','))))
for key, cells in sheets.items():
    path = 'frontend/src/' + re.search(r"\b" + key + r": '\./([^']+)'", main).group(1)
    sheet = Image.open(path).convert('RGBA')
    for f, col, row in cells:
        im = Image.open(f).convert('RGBA')
        sheet.paste(im, (col * im.width, row * im.height))
    sheet.save(path, optimize=True)
    print(path, len(cells))
