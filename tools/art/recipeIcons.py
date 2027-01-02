"""The Choking Nettle (its icon, and the plant on the map) and the recipes' parchments: icons/recipes.png, one 64 px cell for each recipe that has to be found
(shared/items/recipes.js LOCKED_RECIPES, in their order, 10 to a row), the sheet with what it makes drawn on it at half size. Run it again when a recipe is added.
The art is PixelLab's: tools/art/sources/nettle (pixellab_prompts.py).
    python3 tools/art/recipeIcons.py"""
import json, os, subprocess, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gloomIcons import tone
A, SRC = 'frontend/src/assets/', 'tools/art/sources/nettle/'
load = lambda p: Image.open(p).convert('RGBA')
def hard(im):
    im = im.copy(); im.putalpha(im.getchannel('A').point(lambda a: 255 if a > 127 else 0)); return im

mats = load(A + 'icons/materials.png'); mats.paste(tone(load(SRC + 'icon.png'), sat=0.8, gain=0.85), (64, 192)); mats.save(A + 'icons/materials.png', optimize=True)
p = tone(load(SRC + 'plant.png'), sat=0.7, gain=0.68);   # (as gloomy as the other herbs: gloomIcons.py)
b = p.getbbox(); bush = Image.new('RGBA', (32, 32)); bush.paste(p.crop(b), ((32 - (b[2] - b[0])) // 2, 32 - (b[3] - b[1]))); bush.save(A + 'mapObjects/objChokingNettle.png', optimize=True)
paper = hard(load(SRC + 'scroll.png'))
skills = load(A + 'icons/abilities.png'); skills.paste(paper, (640, 0)); skills.save(A + 'icons/abilities.png', optimize=True)   # (the ability that reads one: read_recipe)

JS = """Promise.all([import('./shared/items/recipes.js'), import('./shared/items/itemDefinitions.js')]).then(([{ LOCKED_RECIPES: L }, { ItemDefinitions: I }]) =>
  console.log(JSON.stringify(L.map((r) => { const d = I[r.outputItemId]; return [r.id, d.type, (d.icon.sheet || d.iconSheet || ''), d.icon.col, d.icon.row]; }))))"""
rows = json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True).stdout.strip().split('\n')[-1])
SHEET = {'weapon': 'weapons', 'shield': 'weapons', 'ammo': 'weapons', 'armor': 'armor', 'consumable': 'consumables', 'material': 'materials'}
sheets, out = {}, Image.new('RGBA', (640, 64 * ((len(rows) + 9) // 10)))
for i, (rid, kind, named, c, r) in enumerate(rows):
    key = named or SHEET[kind]
    if key not in sheets: sheets[key] = load(f'{A}icons/{key}.png')
    it = hard(sheets[key].crop((c * 64, r * 64, c * 64 + 64, r * 64 + 64))); assert it.getbbox(), rid
    b = it.getbbox(); it = it.crop(b); k = min(1, 34 / max(it.size)); small = hard(it.resize((max(1, round(it.width * k)), max(1, round(it.height * k))), Image.BOX))
    cell = paper.copy(); cell.alpha_composite(small, (32 - small.width // 2, 33 - small.height // 2))
    out.paste(cell, (i % 10 * 64, i // 10 * 64))
out.save(A + 'icons/recipes.png', optimize=True); print(len(rows), 'recipes')
