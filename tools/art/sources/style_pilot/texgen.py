"""Ground patches in look 17 for the seamless textures (texture.py): 256 x 256, filling the frame edge to edge, on the look's palette.
Run: python3 texgen.py   -> textures/src/<material>_<seed>.png"""
import os, sys, json
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pl import api, wait, images_of, b64
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); OUT = f'{D}/textures/src'; os.makedirs(OUT, exist_ok=True)
C17 = Image.open(f'{D}/concepts/r3b_17.png').convert('RGB')
PALETTE = json.load(open(f'{D}/palette17.json'))
img = lambda im: {'type': 'base64', 'base64': b64(im)['base64']}
STYLE = C17.crop((256, 96, 384, 224))   # dry grass, the road and its edge, tufts
FLAT = ("Seen straight from above, flat ground only, filling the whole image edge to edge with an even spread of detail: no objects, no "
        "focal point, no border, no vignette, no light falloff. Crisp clean pixel art, hard pixels, no anti-aliasing, the pixel size of the style image.")
MATERIALS = {
    'grass': "a ground texture of dead, withered, dark olive grass: short dry blades in small clumps, a few bare patches of dark earth showing through",
    'dirt': "a ground texture of packed dark rust-brown dirt road: fine cracks, a few small pebbles, faint ruts, dry and dusty",
    'rock': "the face of a cliff seen straight on: dark grey-brown rock in rough horizontal strata, chipped blocks, deep cracks, small ledges catching light from above",
    'rockfine': "the face of a low cliff seen straight on: dark grey-brown rock broken into many small fist-sized stones and thin uneven strata, "
                "each stone only a few pixels tall, fine cracks, tiny ledges catching light from above, a little dry moss in the cracks",
}
FACE = ("Seen straight from the front, a flat wall of rock filling the whole image edge to edge with an even spread of detail: no sky, no ground, no top edge, "
        "no focal point, no border, no vignette. Crisp clean pixel art, hard pixels, no anti-aliasing, the pixel size of the style image.")
SIZE = {'rockfine': 128}   # a smaller canvas gives smaller stones (and 4 pictures a call)
def one(a):
    m, seed = a
    r = api('POST', '/generate-image-v2', {'description': f'{MATERIALS[m]}. {FACE if m.startswith("rock") else FLAT}', 'image_size': {'width': SIZE.get(m, 256), 'height': SIZE.get(m, 256)}, 'no_background': False,
            'seed': seed, 'style_image': {'image': img(STYLE), 'size': {'width': 128, 'height': 128}},
            'style_options': {'color_palette': False, 'outline': False, 'detail': True, 'shading': True},
            'target_palette': {'colors': PALETTE, 'name': 'look17'}})
    job = r.get('background_job_id')
    if not job: return a, r
    j = wait(job); ims = images_of(j)
    for i, im in enumerate(ims): im.save(f'{OUT}/{m}_{seed}.png' if i == 0 else f'{OUT}/{m}_{seed}_{i}.png')
    return a, (j.get('last_response') or {}).get('billing_usage') or (j.get('last_response') or {}).get('usage') or len(ims)
if __name__ == '__main__':
    want = sys.argv[1:] or list(MATERIALS)
    jobs = [(m, s) for m in want for s in (3, 5)]
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(one, jobs): print(r)
