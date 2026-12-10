"""Style pilot, step 1: concept snapshots of a modern look for the overworld (plains), at the game's pixel scale (a 32 px tile; 384 x 224 is
12 x 7 tiles). Three directions, two seeds each, laid out as a numbered option sheet (concepts_sheet.png). Run: python3 concepts.py"""
import os, sys, json
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pl import api, wait, images_of
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
OUT = f'{D}/concepts'; os.makedirs(OUT, exist_ok=True)

SCENE = ("top-down 3/4 view pixel art RPG game screen on a 32 pixel tile grid. A grassy plain with small wildflowers and grass tufts, a winding "
         "dirt path, a small pond with reeds and a stony shore, two leafy oak trees and a pine, grey boulders, a wooden barrel and crates, a "
         "thatched timber-framed cottage with a wooden door, a hooded traveler walking on the path. ")
CRISP = ("Crisp modern pixel art: clean hard pixels, no anti-aliasing, no blur, one consistent pixel size everywhere, soft light from the top-left "
         "with gentle shadows on the ground, selective outlines a shade darker than the fill, cohesive harmonious palette.")
LOOKS = {
    'A': "Bright and vibrant, sunny midday, lush greens, saturated but harmonious colours. ",
    'B': "Muted dark fantasy, overcast sky light, desaturated earthy greens and browns, melancholic, slightly cold. ",
    'C': "Warm late afternoon light, golden greens, long soft shadows, rich storybook colours. ",
}
SEEDS = [11, 29]

def one(look, seed):
    body = {'description': SCENE + LOOKS[look] + CRISP, 'image_size': {'width': 384, 'height': 224}, 'no_background': False, 'seed': seed}
    r = api('POST', '/generate-image-v2', body)
    job = r.get('background_job_id')
    if not job: return look, seed, None, r
    j = wait(job)
    ims = images_of(j)
    if not ims: return look, seed, None, {k: j.get(k) for k in ('status', 'error')}
    p = f'{OUT}/{look}{seed}.png'; ims[0].save(p)
    return look, seed, p, None

if __name__ == '__main__':
    jobs = [(l, s) for l in LOOKS for s in SEEDS]
    with ThreadPoolExecutor(6) as ex: res = list(ex.map(lambda a: one(*a), jobs))
    for r in res: print(r[0], r[1], r[2] or r[3])
    ok = [r for r in res if r[2]]
    S = 2; W, H = 384 * S, 224 * S
    sheet = Image.new('RGB', (W * 2 + 30, (H + 40) * 3 + 10), (24, 24, 28)); d = ImageDraw.Draw(sheet)
    n = 0
    for i, look in enumerate(LOOKS):
        for k, seed in enumerate(SEEDS):
            n += 1
            p = f'{OUT}/{look}{seed}.png'
            x, y = 10 + k * (W + 10), 10 + i * (H + 40)
            if os.path.exists(p): sheet.paste(Image.open(p).convert('RGB').resize((W, H), Image.NEAREST), (x, y + 26))
            d.text((x, y + 6), f'{n}. look {look}: {LOOKS[look].split(",")[0]}', fill=(235, 235, 235))
    sheet.save(f'{D}/concepts_sheet.png'); print('sheet', sheet.size)
