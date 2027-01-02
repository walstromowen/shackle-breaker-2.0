# The Poacher's Nightmare on the map, as big as it ought to be (160 px frames), drawn by PixelLab after its battle picture: OUT=<folder> python3 beast_prompts.py <sheet|standN|turnN|back|walkN|fallN> [seed ...]   (N: 0 front, 1 side, 2 back)
import sys, os, json
D = os.path.dirname(os.path.abspath(__file__)) + '/'; R = D + '../../../../'; sys.path.insert(0, R + 'tools/art/sources/style_pilot'); import pl
from PIL import Image
OUT = os.environ.get('OUT', D); N = 160
def go(name, path, body):
    r = pl.api('POST', path, body)
    if 'background_job_id' not in r: return print(name, json.dumps(r)[:500])
    j = pl.wait(r['background_job_id']); ims = pl.images_of(j); print(name, j.get('status'), len(ims), flush=True)
    for i, x in enumerate(ims): x.save(f'{OUT}/{name}_{i:02d}.png')
LOOK = ('a huge gaunt nightmare beast: shaggy black-blue fur standing up along a high hunched back, very long thin clawed forelegs, a bare pale stag skull for a head with small red glowing eyes and great wide branching antlers')
def old(row):   # the small one it replaces, twice as large, its feet and its middle where the new one's are to be
    im = Image.open(D + 'nightmare_small.png').convert('RGBA').crop((row * 96, 0, row * 96 + 96, 96)); b = im.getchannel('A').point(lambda a: 255 if a > 200 else 0).getbbox(); im = im.crop(b)
    k = 2 if max(im.size) * 2 <= N - 8 else (N - 8) / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), 0); out = Image.new('RGBA', (N, N)); out.paste(im, ((N - im.width) // 2, N - 8 - im.height)); return out
what = sys.argv[1]
if what == 'sheet':   # the takes that were chosen (<OUT>/beast_walk_N.png, beast_fall_N.png: 9 frames in a row), into the sheets sceneFigures.py and deaths.py start from
    for kind, to in (('walk', 'scene_figures'), ('fall', 'deaths')):
        sheet = Image.new('RGBA', (9 * N, 3 * N))
        for n in range(3): sheet.paste(Image.open(f'{D}beast_{kind}_{n}.png').convert('RGBA'), (0, n * N))
        sheet.save(f'{D}../{to}/poachers_nightmare.png', optimize=True)
    sys.exit()
for s in list(map(int, sys.argv[2:])) or [1]:
    if what[:5] == 'stand': go(f'{what}_{s}', '/edit-images-v2', {'method': 'edit_with_text', 'edit_images': [{'image': pl.b64(old(int(what[5]))), 'width': N, 'height': N}], 'image_size': {'width': N, 'height': N}, 'seed': s, 'no_background': True,
        'description': f'Redraw this creature as {LOOK}. Lean and long-limbed, not a bear. Same facing, same height, feet in the same spot, whole body and antlers in the picture. Crisp single-pixel dark fantasy pixel art with near-black outline, dark muted colours'})
    if what[:4] == 'turn':   # the front and the back, after the side that was chosen (beast_1.png)
        how = {'0': 'seen exactly from the front: it faces the viewer head on, the skull low in the middle before its high furry hunched back, both long forelegs planted in front with the claws on the ground', '2': 'seen exactly from behind: its back and its rump towards the viewer, hunched furry back, only the antlers rising behind the shoulders, no face, no skull visible, both hind legs planted'}[what[4]]
        go(f'{what}_{s}', '/edit-images-v2', {'method': 'edit_with_text', 'edit_images': [{'image': pl.b64(Image.open(D + 'beast_1.png').convert('RGBA')), 'width': N, 'height': N}], 'image_size': {'width': N, 'height': N}, 'seed': s, 'no_background': True,
            'description': f'Turn this same creature round so that it is {how}. It stands on all fours. The same beast, size, lean long limbs, colours, fine single-pixel detail and near-black outline, feet on the same line, whole body and antlers in the picture'})
    if what == 'back': go(f'{what}_{s}', '/edit-images-v2', {'method': 'edit_with_text', 'edit_images': [{'image': pl.b64(Image.open(D + 'beast_0.png').convert('RGBA')), 'width': N, 'height': N}], 'image_size': {'width': N, 'height': N}, 'seed': s, 'no_background': True,   # (the back, after the front)
        'description': 'The same creature seen from straight behind, in exactly the same pose and place: where its skull face was there is now its furry rump with a short tail, its spiky hunched back rising above it, and the same two antlers showing behind the shoulders, symmetrical. No face, no skull, no eyes. Same lean long limbs, colours, fine single-pixel detail and near-black outline'})
    act = {'walk': 'prowling forward in place, a full slow walk cycle on all fours, long thin forelegs stepping one after the other, the clawed hands coming down flat on the ground each time, never lifted high, head low', 'fall': 'dies: its legs give way, it collapses all the way down and lies sprawled flat on its belly, dead, limbs stretched out limp on the ground, chin of the skull on the ground, much lower than it stood'}
    if what[:4] in act: go(f'{what}_{s}', '/animate-with-text-v3', {'first_frame': pl.b64(Image.open(f'{D}beast_{what[4]}.png').convert('RGBA')), 'action': act[what[:4]], 'frame_count': 8, 'seed': s, 'no_background': True})
