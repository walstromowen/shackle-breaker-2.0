"""The picked oaks and pines, the same trees seen from higher up (the game's ~45 degree top-down view): more of the top of the crown.
Two ways, to compare: PixelLab's rotate (camera from low to high top-down) and edit-images-v2 (a text edit of the same drawing).

    python3 tilt.py [rotate|edit] [pick ...]     -> out/TILT/<pick>_<way><n>.png
"""
import base64, io, os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f'{D}/../style_pilot')
from pl import api, wait, images_of, b64

OUT = f'{D}/out/TILT'
PICKS = ['OAK_TREE_1', 'OAK_TREE_1_2', 'OAK_TREE_1_3', 'PINE_TREE', 'PINE_TREE_2', 'PINE_TREE_3']
EDIT = ("the same tree, seen from a higher camera, about 45 degrees from above, a top-down game view: much more of the top of the crown "
        "shows, its leaves seen from above, the trunk a little shorter and partly hidden under the crown; keep the same tree, colours, "
        "outline and pixel art style")
EDIT_PINE = ("the same pine tree, seen from a higher camera, about 45 degrees from above, a top-down game view: the tops of its needle "
             "layers show from above, the crown looks a little rounder and fuller at the top, the trunk a little shorter; keep the same "
             "tree, colours, outline and pixel art style")

def unb64(s): return Image.open(io.BytesIO(base64.b64decode(s.split(',')[-1]))).convert('RGBA')

def rotate(name, src, seeds=(1, 2)):
    out = []
    for seed in seeds:
        r = api('POST', '/rotate', {'image_size': {'width': src.width, 'height': src.height}, 'from_image': b64(src),
                                    'from_view': 'low top-down', 'to_view': 'high top-down', 'from_direction': 'south', 'to_direction': 'south',
                                    'image_guidance_scale': 6.0, 'seed': seed})
        if 'image' not in r: return name, r
        unb64(r['image']['base64']).save(f'{OUT}/{name}_rotate{seed}.png'); out.append(seed)
    return name, out

def edit(name, src, seeds=(1, 2)):
    out = []
    for seed in seeds:
        r = api('POST', '/edit-images-v2', {'method': 'edit_with_text', 'edit_images': [{'image': b64(src), 'width': src.width, 'height': src.height}],
                                           'image_size': {'width': src.width, 'height': src.height}, 'no_background': True, 'seed': seed,
                                           'description': EDIT_PINE if name.startswith('PINE') else EDIT})
        if 'background_job_id' not in r: return name, r
        for k, im in enumerate(images_of(wait(r['background_job_id']))):
            im.save(f'{OUT}/{name}_edit{seed}{"abcd"[k] if k else ""}.png'); out.append(seed)
    return name, out

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    way = {'rotate': rotate, 'edit': edit}[sys.argv[1]]
    names = sys.argv[2:] or PICKS
    with ThreadPoolExecutor(6) as ex:
        for r in ex.map(lambda n: way(n, Image.open(f'{D}/picks/{n}.png').convert('RGBA')), names): print(r, flush=True)
