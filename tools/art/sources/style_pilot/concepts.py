"""Style pilot, step 1 (round 2: dystopian, every object face-on): concept snapshots of a modern look for the overworld (plains), at the game's pixel scale (a 32 px tile; 384 x 224 is
12 x 7 tiles). Three directions, two seeds each, laid out as a numbered option sheet (concepts_sheet.png). Run: python3 concepts.py"""
import os, sys, json
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pl import api, wait, images_of
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
OUT = f'{D}/concepts'; os.makedirs(OUT, exist_ok=True)

SCENE = ("pixel art RPG game screen in a straight-on top-down view on a 32 pixel tile grid, like classic 16-bit JRPGs: the ground seen from "
         "above, and every building, tree, rock and object drawn facing the camera, front wall toward the viewer, rooflines perfectly "
         "horizontal, no diagonal or isometric angles. A dying plain outside a fallen kingdom: patchy withered grass and bare dirt, a cracked "
         "rutted road, a stagnant pond with dead reeds, gnarled half-dead trees, grey boulders, a broken wooden fence, a rusted iron gibbet cage "
         "hanging from a post, a boarded-up timber cottage with a sagging roof, scattered barrels, a hooded figure in shackles walking the road. ")
CRISP = ("Crisp modern pixel art: clean hard pixels, no anti-aliasing, no blur, one consistent pixel size everywhere, soft light from the top-left "
         "with gentle shadows on the ground, selective outlines a shade darker than the fill, cohesive harmonious palette.")
LOOKS = {
    'D': "Blighted wasteland, dystopian: sickly yellow-green dead grass, ash drifting, oppressive grey-green overcast light, hopeless and decayed. ",
    'E': "Smog-choked iron dystopia: cold grey-blue soot-stained palette, dim amber lantern glow, oppressive and grim. ",
    'F': "Faded decay, dystopian: desaturated olive and rust browns, everything worn, abandoned and overgrown, a dead world under a pale sun. ",
}
SEEDS = [11, 29]
ROUND = 'r2'

def one(look, seed):
    body = {'description': SCENE + LOOKS[look] + CRISP, 'image_size': {'width': 384, 'height': 224}, 'no_background': False, 'seed': seed}
    r = api('POST', '/generate-image-v2', body)
    job = r.get('background_job_id')
    if not job: return look, seed, None, r
    j = wait(job)
    ims = images_of(j)
    if not ims: return look, seed, None, {k: j.get(k) for k in ('status', 'error')}
    p = f'{OUT}/{ROUND}_{look}{seed}.png'; ims[0].save(p)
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
            p = f'{OUT}/{ROUND}_{look}{seed}.png'
            x, y = 10 + k * (W + 10), 10 + i * (H + 40)
            if os.path.exists(p): sheet.paste(Image.open(p).convert('RGB').resize((W, H), Image.NEAREST), (x, y + 26))
            d.text((x, y + 6), f'{n + 6}. look {look}: {LOOKS[look].split(",")[0]}', fill=(235, 235, 235))
    sheet.save(f'{D}/concepts_sheet_{ROUND}.png'); print('sheet', sheet.size)
