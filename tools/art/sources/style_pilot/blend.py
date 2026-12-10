"""Style pilot, round 3: a blend of concept 9 (r2_E11: the mood, dark and oppressive, soot, a lantern's amber glow) and concept 12 (r2_F29: the
olive and rust palette, readable ground). Two ways: generate-with-style-v2 from both as style references, and generate-image-v2 with 12 as the
style image and 9's mood in words. Option sheet: concepts_sheet_r3.png. Run: python3 blend.py"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pl import api, wait, images_of, b64
def img(im): return {'type': 'base64', 'base64': b64(im)['base64']}
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
OUT = f'{D}/concepts'
from concepts import SCENE, CRISP
MOOD = ("Dystopian and moody: a dim, oppressive overcast dusk, soot-darkened shadows pooling under everything, cold dark corners, one warm amber "
        "lantern glowing in the cottage window; the ground in desaturated olive greens and rust browns, worn, abandoned and overgrown. ")
E, F = Image.open(f'{OUT}/r2_E11.png').convert('RGBA'), Image.open(f'{OUT}/r2_F29.png').convert('RGBA')

def styled(seed):
    r = api('POST', '/generate-with-style-v2', {'style_images': [{'image': img(E), 'width': E.width, 'height': E.height}, {'image': img(F), 'width': F.width, 'height': F.height}], 'description': SCENE + MOOD,
            'style_description': 'moody dark lighting of the first image, olive and rust palette of the second, crisp clean pixels, face-on objects',
            'no_background': False, 'seed': seed})
    return r
def v2(seed):
    return api('POST', '/generate-image-v2', {'description': SCENE + MOOD + CRISP, 'image_size': {'width': 384, 'height': 224}, 'no_background': False,
            'seed': seed, 'style_image': {'image': img(F), 'size': {'width': F.width, 'height': F.height}}, 'style_options': {'color_palette': True, 'outline': True, 'detail': True, 'shading': False}})
def run(a):
    kind, seed = a
    r = (styled if kind == 'S' else v2)(seed)
    job = r.get('background_job_id')
    if not job: return a, None, r
    j = wait(job); ims = images_of(j)
    if not ims: return a, None, {k: j.get(k) for k in ('status', 'error')}
    p = f'{OUT}/r3_{kind}{seed}.png'; ims[0].save(p); return a, p, None

if __name__ == '__main__':
    jobs = [('S', 7), ('S', 41), ('V', 7), ('V', 41)]
    with ThreadPoolExecutor(4) as ex: res = list(ex.map(run, jobs))
    for r in res: print(r)
    S = 2; cell_w = 384 * S
    sheet = Image.new('RGB', (cell_w * 2 + 30, 2 * (384 * S + 40) + 10), (24, 24, 28)); d = ImageDraw.Draw(sheet)
    for n, ((kind, seed), p, _) in enumerate(res):
        x, y = 10 + (n % 2) * (cell_w + 10), 10 + (n // 2) * (384 * S + 40)
        d.text((x, y + 6), f'{13 + n}. blend of 9 and 12 ({"both as style references" if kind == "S" else "12 as style, 9 in words"})', fill=(235, 235, 235))
        if p:
            im = Image.open(p).convert('RGB'); im = im.resize((im.width * S, im.height * S), Image.NEAREST); sheet.paste(im, (x, y + 26))
    sheet.save(f'{D}/concepts_sheet_r3.png'); print(sheet.size)
