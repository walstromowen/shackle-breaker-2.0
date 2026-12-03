"""
tools/art/abilityEffectSheets.py
Every battle effect sheet in frontend/src/assets/abilityAnimations/ that an animation uses (shared/battle/animation/battleAnimationDefinition.js),
from PixelLab animations.

Each was made in two steps: a first frame from generate-with-style-v2 (styled on the old hand-made fireball, waterfall and overload sheets, which
are kept in tools/art/sources/spell_fx/_style/), then animated from it with animate-with-text-v3 (8 frames; the looping ones, such as a flame,
a whirlpool or a banner in the wind, also given that first frame as their last so they cycle). Projectiles point right, as travel() expects.
The frames are kept in tools/art/sources/spell_fx/<sheet>/00.png ... 07.png; this script lays each sheet's out in one row of 64 px frames,
hard-edged, into frontend/src/assets/abilityAnimations/<sheet>.png. The animations name `frames: 8` for every sheet made here.

    python3 tools/art/abilityEffectSheets.py [sheet ...]
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'tools/art/sources/spell_fx'
OUT = ROOT / 'frontend/src/assets/abilityAnimations'
S = 64
FRAMES = 8


def frame(p):
    im = Image.open(p).convert('RGBA')
    if im.size != (S, S):
        im = im.resize((S, S), Image.NEAREST)
    im.putalpha(im.getchannel('A').point(lambda v: 255 if v >= 128 else 0))   # hard edges, like the rest of the game's pixel art
    return im


def sheets():
    return sorted(p.name for p in SRC.iterdir() if p.is_dir() and not p.name.startswith('_'))


if __name__ == '__main__':
    for name in sys.argv[1:] or sheets():
        files = sorted((SRC / name).glob('*.png'))[:FRAMES]
        if len(files) < FRAMES:
            raise SystemExit(f'{name}: {len(files)} frames in {SRC / name}, {FRAMES} wanted')
        out = Image.new('RGBA', (S * FRAMES, S), (0, 0, 0, 0))
        for i, p in enumerate(files):
            out.alpha_composite(frame(p), (i * S, 0))
        out.save(OUT / f'{name}.png', optimize=True)
        print('wrote', name)
