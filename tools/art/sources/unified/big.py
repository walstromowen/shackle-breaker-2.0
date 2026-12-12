"""How to draw a BIG asset at the house density: one subject (an oak half again today's size, 192 x 224 art px) three ways,
measured beside the hero.

    A  drawn straight at its size, against the house style sheet
    B  drawn at twice its size, then brought down onto the art grid (each 2 x 2 block's commonest colour) and the palette
    C  generate-with-style-v2, the style taken from today's oak and the hero themselves (it draws at the style pictures' size)

    python3 big.py gen  -> out/big/<A|B|C><n>.png
    python3 big.py sheet -> out/big_sheet.png
"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
sys.argv, ARGS = sys.argv[:1], sys.argv[1:]
sys.path.insert(0, D)
import house as H
R = H.R
from pl import api, wait, images_of

OUT = f'{H.OUT}/big'
W, HT = 192, 224
TEXT = ("a large old oak tree in full leaf seen from a top-down game view: a thick gnarled brown trunk with roots, a broad dense rounded "
        "crown of dark dull olive-green leaf clumps covering every branch, the crown much wider than the trunk; the whole tree fits inside "
        "the picture with a margin on every side")
PAL = R.PAL + R.ACCENT['leaf']

def halve(im):
    """2 x 2 blocks to one pixel: the commonest opaque colour (ties to the darker); a pixel is opaque if most of its block is"""
    a = np.asarray(im.convert('RGBA')).astype(int); h, w = a.shape[0] // 2, a.shape[1] // 2
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        for x in range(w):
            b = a[2 * y:2 * y + 2, 2 * x:2 * x + 2].reshape(4, 4); op = b[b[:, 3] >= 128]
            if len(op) < 2: continue
            k = [tuple(p[:3]) for p in op]; best = max(set(k), key=lambda c: (k.count(c), -(c[0] * 3 + c[1] * 6 + c[2])))
            out[y, x] = (*best, 255)
    rgb = H.to_palette(out[..., :3], PAL); out[..., :3] = np.where(out[..., 3:] > 0, rgb, 0)
    return Image.fromarray(out)

def job(arg):
    how, seed = arg
    st = Image.open(f'{H.OUT}/house_style.png')
    if how in 'AB':
        k = 1 if how == 'A' else 2
        body = {'description': f'{TEXT}. {R.LOOK} {H.NOTE}.', 'image_size': {'width': W * k, 'height': HT * k}, 'no_background': True,
                'seed': seed, 'style_image': {'image': R.img(st), 'size': {'width': 128, 'height': 128}},
                'style_options': {'color_palette': False, 'outline': True, 'detail': True, 'shading': True},
                'target_palette': {'colors': PAL, 'name': 'look17'}}
        r = api('POST', '/generate-image-v2', body)
    else:
        oak = Image.open(f'{H.P}/objOakTree1.png').convert('RGBA'); can = Image.new('RGBA', (HT, HT))
        can.alpha_composite(oak, ((HT - oak.width) // 2, HT - oak.height))       # the output is drawn at the style pictures' size
        refs = [can, H.HERO, Image.open(f'{H.P}/objPineTree.png').convert('RGBA')]
        body = {'description': TEXT, 'seed': seed, 'no_background': True, 'target_palette': {'colors': PAL, 'name': 'look17'},
                'style_description': 'crisp dark-fantasy pixel art, a dark outline, features a couple of pixels across, light from the top-left',
                'style_images': [{'image': R.img(i), 'width': i.width, 'height': i.height} for i in refs]}
        r = api('POST', '/generate-with-style-v2', body)
    if 'background_job_id' not in r: return how, seed, r
    ims = images_of(wait(r['background_job_id']))
    for j, im in enumerate(ims):
        if how == 'B': im.save(f'{OUT}/B{seed}_2x{j}.png'); im = halve(im)
        im.save(f'{OUT}/{how}{seed}{"abcd"[j] if j else ""}.png')
    return how, seed, len(ims)

def sheet():
    fs = sorted(f for f in os.listdir(OUT) if '_2x' not in f and f.endswith('.png'))
    hero = H.HERO.crop(H.HERO.getbbox()); hero = hero.resize((hero.width * 2, hero.height * 2), Image.NEAREST)
    cur = Image.open(f'{H.P}/objOakTree1.png').convert('RGBA'); cs = H.stats(None, im=cur)
    hs = H.stats(None, im=H.HERO)
    cells = [('hero', hero, hs), ("today's oak", cur.resize((cur.width * 2, cur.height * 2), Image.NEAREST), cs)]
    for f in fs:
        im = Image.open(f'{OUT}/{f}').convert('RGBA'); s = H.stats(f'{OUT}/{f}')
        if im.getbbox(): im = im.crop(im.getbbox())
        cells.append((f[:-4], im.resize((im.width * 2, im.height * 2), Image.NEAREST), s))
    Wd = 1900; out = Image.new('RGB', (Wd, 3000), (34, 36, 32)); d = ImageDraw.Draw(out); x = y = 10; hmax = 0
    for lab, im, s in cells:
        if x + im.width > Wd: x = 10; y += hmax + 40; hmax = 0
        out.paste(im, (x, y), im); d.text((x, y + im.height + 3), f'{lab}  cluster {s[2]:.1f}  busy {s[3]:.2f}', fill=(220, 225, 180))
        x += im.width + 16; hmax = max(hmax, im.height)
    out.crop((0, 0, Wd, y + hmax + 40)).save(f'{H.OUT}/big_sheet.png'); print('sheet ok')

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if ARGS and ARGS[0] == 'gen':
        with ThreadPoolExecutor(9) as ex:
            for r in ex.map(job, [(h, s) for h in 'ABC' for s in (1, 2, 3)]): print(str(r)[:300], flush=True)
    sheet()
