import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pl import api, b64, wait, images_of
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); A = '/home/user/shackle-breaker-2.0/frontend/src/assets/'
E = A + 'icons/encounters/'
cell = lambda n, c=0, r=0: Image.open(E + n + '.png').convert('RGBA').crop((c * 128, r * 128, c * 128 + 128, r * 128 + 128))
STYLE = [cell('suspicious_merchant'), cell('mysterious_altar'), cell('treasure_chest')]
fr = lambda p, c=0, r=0, s=64: Image.open(A + p).convert('RGBA').crop((c * s, r * s, c * s + s, r * s + s))
OW = [fr('sprites/shady_merchant/shady_merchant_spritesheet.png'), fr('sprites/amputator_garrick/garrick_sprite.png'), fr('sprites/madman/madman_sprite.png')]
BEAR = Image.open(A + 'sprites/bear/bear_sprite.png').convert('RGBA')
MAN = 'a gaunt balding village shopkeeper in his fifties, a stained brown leather apron over a grey linen shirt, rolled sleeves, thin grey stubble'
SCENES = {
 # (description, refs, size, encounter style?)
 'terrified': (f'{MAN}, cowering behind a small wooden shop counter in a dim cottage, clutching a candle in both shaking hands, eyes wide with terror, a few jars and wares on the counter', STYLE, 128, True),
 'fraying':   (f'{MAN}, hair dishevelled, dark rings under bulging eyes, crouched behind a wooden shop counter strewn with wares, staring past the viewer at something unseen, a candle guttering, scratch marks on the wall behind', STYLE, 128, True),
 'mad':       (f'{MAN}, hair wild, grinning a wide manic grin with tears running down his face, leaning over a wooden shop counter piled with strange wares, eyes painted in charcoal all over the wall behind him', STYLE, 128, True),
 'keeper_ow': (f'{MAN}, standing hunched and frightened with his hands clasped at his chest, full body, front view facing the viewer, small RPG overworld character sprite like the references', OW, 64, False),
 'deer':      ('a wild brown red deer doe standing on all four legs, seen from the side facing left, head raised alert, white tail, slender legs, full body, small top-down RPG overworld creature sprite', OW[:2], 64, False),
}
name = sys.argv[1]; seed = int(sys.argv[2]) if len(sys.argv) > 2 else 5100
desc, refs, size, enc = SCENES[name]
if enc:
    d = f'a dark gothic RPG encounter illustration: {desc}. Centred, filling most of the frame, seen straight on, no text, no frame'
    sd = 'dark gothic pixel art encounter illustrations like the references: gritty, muted earthy colours, strong dark outline, detailed shading, a single subject on a transparent background'
else:
    d = desc + ', on a transparent background, no text'
    sd = 'pixel art RPG overworld sprites like the references: small, strong dark outline, muted earthy colours, simple shading'
r = api('POST', '/generate-with-style-v2', {'style_images': [{'image': b64(i), 'width': i.width, 'height': i.height} for i in refs],
    'description': d, 'style_description': sd, 'no_background': True, 'seed': seed + sum(map(ord, name))})
if 'background_job_id' not in r: print(name, 'FAILED', json.dumps(r)[:300]); sys.exit(1)
j = wait(r['background_job_id']); out = images_of(j)
for k, im in enumerate(out): im.save(f'{D}/gen/{name}_{seed}_{k}.png')
print(name, seed, len(out), j.get('status'), [im.size for im in out][:2], flush=True)
