# Choking Nettle (its icon and the plant on the map) and the parchment of a crafting recipe, drawn by PixelLab: OUT=<folder> python3 pixellab_prompts.py <icon|plant|scroll> [seed ...]
import sys, os, json
D = os.path.dirname(os.path.abspath(__file__)) + '/'; R = D + '../../../../'; sys.path.insert(0, R + 'tools/art/sources/style_pilot'); import pl
from PIL import Image
A = R + 'frontend/src/assets/'; OUT = os.environ.get('OUT', D)
herb = Image.open(A + 'icons/consumables.png').convert('RGBA').crop((64, 0, 128, 64)); paper = Image.open(A + 'icons/consumables.png').convert('RGBA').crop((192, 0, 256, 64))
bush = Image.open(A + 'mapObjects/objInvigoratingHerb.png').convert('RGBA').crop((0, 0, 32, 32))
NETTLE = ('a stinging nettle plant: one upright square stem with opposite pairs of heart-shaped, pointed, coarsely saw-toothed dark green leaves growing smaller toward the top, fine pale stinging hairs on stem and leaf edges, '
          'small drooping strings of pale yellow-green flowers hanging where the leaves meet the stem')
WHAT = {
    'icon': ('inventory icon: ' + NETTLE + '. Whole sprig, centred. Dark fantasy pixel art, near-black outline, transparent background', 64, herb),
    'plant': ('a small clump of three ' + NETTLE.replace('a stinging nettle plant: one upright', 'stinging nettle stalks side by side, each an upright') + ', seen square from the front, growing from one spot. Pixel art RPG map object, near-black outline, transparent background, no ground', 32, bush),
    'scroll': ('inventory icon: an old yellowed parchment sheet lying open and flat, seen straight from the front, upright rectangle with curled top and bottom edges and torn corners, its middle left empty, a small red wax seal at the bottom right corner. Dark fantasy pixel art, near-black outline, transparent background', 64, paper),
}
text, n, style = WHAT[sys.argv[1]]
for s in list(map(int, sys.argv[2:])) or [1]:
    r = pl.api('POST', '/generate-image-v2', {'description': text, 'image_size': {'width': n, 'height': n}, 'no_background': True, 'seed': s, 'style_image': {'image': pl.b64(style), 'size': {'width': n, 'height': n}}})
    if 'background_job_id' not in r: print(json.dumps(r)[:400]); continue
    j = pl.wait(r['background_job_id']); ims = pl.images_of(j); print(sys.argv[1], s, j.get('status'), len(ims), flush=True)
    for i, x in enumerate(ims): x.save(f'{OUT}/{sys.argv[1]}{s}_{i:02d}.png')
