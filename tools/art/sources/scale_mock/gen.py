"""A mock-up of the plains at twice the scale: a 64 px tile, the player a full 64 x 64 sprite, and every asset drawn afresh at that size
(PixelLab, in the plains' look 17), not enlarged. gen.py draws the assets; compose.py lays out the scene.

    python3 gen.py [name ...]      -> out/<name>/<n>.png
"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
RD = f'{D}/../plains_rollout'
sys.argv, ARGS = sys.argv[:1], sys.argv[1:]
sys.path.insert(0, RD)
import rollout as R
from pl import api, wait, images_of

OUT = f'{D}/out'
HERO = Image.open(f'{R.ROOT}/frontend/src/assets/sprites/hooded_stranger/hooded_stranger_sprite.png').convert('RGBA').crop((0, 0, 64, 64))
# name: (canvas w, h), seeds, style, outline, transparent?, accents, text, reference
A = {
    'grass':  ((256, 256), (1, 2), R.WILD, False, False, (), "seamless top-down pixel art ground texture filling the whole picture: short "
               "dull olive-green grass seen from above, fine small blades in soft clumps, a few tiny darker patches and pale specks; even, "
               "quiet and low in contrast, no objects, no flowers, no stones, no paths"),
    'dirt':   ((256, 256), (1,), R.WILD, False, False, (), "seamless top-down pixel art ground texture filling the whole picture: a packed "
               "brown earth path seen from above, small pebbles, fine cracks and a few cart ruts; even and quiet, no grass, no objects"),
    'cliff':  ((512, 128), (1, 2), R.WILD, False, False, ('fur',), "a wide seamless strip of pixel art texture: a cliff face seen straight on "
               "from the front, filling the whole picture edge to edge. Packed earthy brown soil with rough rocks and stones of different "
               "sizes set into it, cracks and ledges, a few thin roots near the top, rich crisp detail; warm earth browns, the top lighter, "
               "darker and more shadowed toward the bottom. No grass, no sky, no ground in front, no border"),
    'oak':    ((288, 320), (1, 2), R.WILD, True, True, ('leaf',), "a large old oak tree in full leaf seen from a top-down game view: a thick "
               "gnarled brown trunk with roots, a broad dense rounded crown of dark dull olive-green leaf clumps covering every branch; the "
               "whole tree fits inside the picture with a margin on every side"),
    'pine':   ((160, 288), (1, 2), R.WILD, True, True, ('pine',), "a tall dark pine tree: a conical crown of drooping dark blue-green needle "
               "layers, a short brown trunk at the bottom; the whole tree fits inside the picture"),
    'dead':   ((192, 224), (1,), R.WILD, True, True, (), "a dead leafless tree: a twisted grey-brown trunk and bare crooked branches, roots at "
               "its foot; the whole tree fits inside the picture"),
    'tulips_red':   ((48, 48), (1,), R.WILD, True, True, ('blood', 'sick'), "a small clump of three wilted dark red tulips with green leaves"),
    'tulips_white': ((48, 48), (1,), R.WILD, True, True, ('bone', 'sick'), "a small clump of three wilted off-white tulips with green leaves"),
    'rocks':  ((48, 48), (1,), R.WILD, True, True, (), "a few grey stones lying on the ground"),
    'stick':  ((64, 64), (1,), R.WILD, True, True, (), "a single dry brown stick, a small fallen branch with a twig or two, lying flat on the ground"),
    'tuft':   ((48, 48), (1,), R.WILD, False, True, (), "a tuft of long thin pale dry yellow-olive grass blades standing up, light colours only"),
    'crate':  ((64, 64), (1,), R.TOWN, True, True, (), "a battered wooden crate seen face-on from the front and a little above as in a classic "
               "top-down RPG: its flat front face square to the viewer, its plank lid showing as a strip along the top; no corner or side showing"),
    'barrel': ((64, 64), (1,), R.TOWN, True, True, (), "an old wooden barrel with iron hoops, standing upright, seen face-on from the front and a "
               "little above, its round lid showing at the top"),
    # (the player's sprite twice today's: a 128 px frame with the figure in it twice today's 44 px, so drawn on a 96 px canvas, which
    # it fills, and stood in the frame)
    'player': ((96, 96), (1, 2), R.WILD, True, True, (), "the same hooded wanderer character standing facing the viewer, drawn bigger and in "
               "much more detail, the figure filling the picture from head to foot: dark hooded cloak with folds and worn edges, shadowed "
               "face, a belt with pouches, leather boots"),
}

def gen(name):
    size, seeds, style, outline, transparent, acc, text = A[name]
    os.makedirs(f'{OUT}/{name}', exist_ok=True)
    look = R.LOOK if outline else R.LOOK.replace(', a dark outline', ', no outline')
    n = 0
    for seed in seeds:
        body = {'description': f'{text}. {look}', 'image_size': {'width': size[0], 'height': size[1]}, 'no_background': transparent, 'seed': seed,
                'style_image': {'image': R.img(style), 'size': {'width': 128, 'height': 128}},
                'style_options': {'color_palette': False, 'outline': outline, 'detail': True, 'shading': True},
                'target_palette': {'colors': R.PAL + [c for a in acc for c in R.ACCENT[a]], 'name': 'look17'}}
        if name == 'player':
            body['reference_images'] = [{'image': R.img(HERO), 'size': {'width': 64, 'height': 64},
                                         'usage_description': 'the character to draw again, bigger: the same clothes, colours and look'}]
        r = api('POST', '/generate-image-v2', body)
        if 'background_job_id' not in r: return name, r
        for im in images_of(wait(r['background_job_id'])):
            n += 1; im.save(f'{OUT}/{name}/{n}.png')
    return name, n

if __name__ == '__main__':
    with ThreadPoolExecutor(8) as ex:
        for r in ex.map(gen, ARGS or list(A)): print(r, flush=True)
