# tools/art/encounterPoses.py: python3 tools/art/encounterPoses.py [set ...]   (from the repository root; needs node, to read the sets)
# The encounters' pose sheets (shared/story/encounterPoses.js: each set's poses, in order): a character at the angle and in the pose of what is
# being said on each stage, a scene as it unfolds. Each pose is a PixelLab picture (generate-with-style-v2, 128 px, transparent: styled on the
# game's encounter poses, the character's own portrait as the reference so he stays himself), kept in tools/art/sources/encounter_poses/<set>/
# <pose>.png (with, for Nikoli and Jaeger, the pictures their poses were edited from: _helm.png, _nikoli_face.png, _face.png); a set's sheet is one row of 128 px cells in its order, frontend/src/assets/icons/encounters/poses/<set>.png (`poses_<set>`).
import json, os, subprocess, sys
from PIL import Image

SRC = 'tools/art/sources/encounter_poses/'
OUT = 'frontend/src/assets/icons/encounters/poses/'
C = 128
sets = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    "import { POSE_SETS } from './shared/story/encounterPoses.js'; console.log(JSON.stringify(POSE_SETS));"]))
os.makedirs(OUT, exist_ok=True)
for name in sys.argv[1:] or sets:
    poses = sets[name]
    sheet = Image.new('RGBA', (C * len(poses), C), (0, 0, 0, 0))
    for i, pose in enumerate(poses):
        im = Image.open(f'{SRC}{name}/{pose}.png').convert('RGBA')
        if im.size != (C, C): im = im.resize((C, C), Image.NEAREST)
        im.putalpha(im.getchannel('A').point(lambda v: 255 if v >= 128 else 0))   # hard-edged, as the game's pixel art
        sheet.alpha_composite(im, (i * C, 0))
    sheet.save(f'{OUT}{name}.png', optimize=True)
    print(name, len(poses))
