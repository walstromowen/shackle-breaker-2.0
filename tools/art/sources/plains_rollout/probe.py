import sys, os, json
sys.path.insert(0, '../style_pilot')
from pl import api, wait, images_of, b64
from PIL import Image
D = '../style_pilot'
C17 = Image.open(f'{D}/concepts/r3b_17.png').convert('RGB')
PAL = json.load(open(f'{D}/palette17.json'))
img = lambda im: {'type': 'base64', 'base64': b64(im)['base64']}
def gen(text, w, h, seed=17):
    body = {'description': text, 'image_size': {'width': w, 'height': h}, 'no_background': True, 'seed': seed,
            'style_image': {'image': img(C17.crop((64, 0, 192, 128))), 'size': {'width': 128, 'height': 128}},
            'style_options': {'color_palette': False, 'outline': True, 'detail': True, 'shading': True},
            'target_palette': {'colors': PAL, 'name': 'look17'}}
    r = api('POST', '/generate-image-v2', body)
    if 'background_job_id' not in r: return r
    return images_of(wait(r['background_job_id']))
if __name__ == '__main__':
    for w in (16, 32):
        r = gen("a tiny clump of wild healing herb with small red berries. Dystopian dark fantasy, desaturated. Crisp pixel art, straight-on top-down RPG view, transparent background, the plant only", w, w)
        if isinstance(r, dict): print(w, r); continue
        print(w, len(r), [im.getbbox() for im in r])
        for i, im in enumerate(r): im.save(f'/tmp/claude-0/-home-user-shackle-breaker-2-0/133ed5ca-8054-5c5f-b3e4-6a2b7f0f01c3/scratchpad/probe_{w}_{i}.png')
