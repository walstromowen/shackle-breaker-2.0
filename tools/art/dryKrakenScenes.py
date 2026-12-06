"""The pictures of the Dry Kraken's approach (story/encounters/story/codey.js), from the PixelLab picks in tools/art/sources/dry_kraken/ (edits of the game's own art: the miragewright, the quicksand).

  python3 tools/art/dryKrakenScenes.py

Writes frontend/src/assets/icons/encounters/story/dry_kraken.png: 3 cells of 128 in a row:
  0  the miragewright's sand bursting into a vortex (mirage_vortex: vortex)
  1  the desert gone still (dry_kraken_ambush: stillness)
  2  the dune breathing in (dry_kraken_ambush: breath)
"""
import os
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'tools', 'art', 'sources', 'dry_kraken')
OUT = os.path.join(ROOT, 'frontend', 'src', 'assets', 'icons', 'encounters', 'story', 'dry_kraken.png')

sheet = Image.new('RGBA', (3 * 128, 128), (0, 0, 0, 0))
for i, name in enumerate(['vortex', 'stillness', 'breath']):
    sheet.paste(Image.open(os.path.join(SRC, f'{name}.png')).convert('RGBA').resize((128, 128), Image.NEAREST), (i * 128, 0))
sheet.save(OUT)
