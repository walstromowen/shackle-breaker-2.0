# Darius on his feet: the second phase of his fight, drawn by PixelLab from the first frame of his own battle sheet, on a 256 px canvas, the kneeling
# man and the standing one with their feet on the same row (tools/art/dariusRage.py puts them on the spot of the field where he kneels).
#   stand <seed>   the kneeling man edited into the standing one
#   rise <seed>    the frames between the two (animate-with-text-v3, first and last frame given)
#   idle <seed>    standing there, furious
# Output in the folder $S/dr; the ones chosen are kept here: stand.png, rise.png, idle.png (frames side by side).
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'style_pilot'))
import pl
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'; OUT = os.environ['S'] + '/dr/'
STAND = ('The same gaunt undead nobleman, same size of head and body, same pixel art style and palette, now risen to his full height and standing upright on both feet, facing the viewer turned slightly to '
         'the left, full body from head to boots: furious, hunched shoulders squared, long white hair blown wild around his skull face, mouth wide open in a scream of rage, hollow dark eye sockets with a small cold '
         'red glint, one gloved hand clawing toward the viewer, the other gripping the same golden chained scepter like a flail with its chain swinging. The same torn maroon coat with gold trim, flaring open, the same dented steel '
         'armor and boots. No crown, no blood.')
RISE = 'the kneeling man pushes himself up off the ground, slowly at first, then surges up to his full height in rage, throws back his head and screams'
IDLE = ('he stands in place breathing hard with rage, shoulders heaving, his long white hair and torn coat blowing in a wind, the clawed hand trembling, the chain of the scepter swinging, feet planted and never moving')
def kneel():
    a = Image.open(HERE + '../../../../frontend/src/assets/sprites/darius_the_groveler/darius_the_groveler_portrait.png').convert('RGBA').crop((0, 0, 192, 192)); b = a.getbbox()
    o = Image.new('RGBA', (256, 256)); o.paste(a, (32, 243 - b[3])); return o
def run(path, body, name):
    r = pl.api('POST', path, body); j = pl.wait(r['background_job_id']) if 'background_job_id' in r else r
    for i, x in enumerate(pl.images_of(j)): x.save(f'{OUT}{name}_{i:02d}.png')
    print(name, j.get('status'), str(j)[:200] if j.get('status') != 'completed' else '')
what, seed = sys.argv[1], int(sys.argv[2])
if what == 'stand':
    run('/edit-images-v2', {'method': 'edit_with_text', 'edit_images': [{'image': pl.b64(kneel()), 'width': 256, 'height': 256}], 'image_size': {'width': 256, 'height': 256}, 'description': STAND, 'seed': seed, 'no_background': True}, f'stand_{seed}')
if what == 'rise':
    run('/animate-with-text-v3', {'first_frame': pl.b64(kneel()), 'last_frame': pl.b64(Image.open(HERE + 'stand.png')), 'action': RISE, 'frame_count': 8, 'seed': seed, 'no_background': True}, f'rise_{seed}')
if what == 'idle':
    run('/animate-with-text-v3', {'first_frame': pl.b64(Image.open(HERE + 'stand.png')), 'last_frame': pl.b64(Image.open(HERE + 'stand.png')), 'action': IDLE, 'frame_count': 8, 'seed': seed, 'no_background': True}, f'idle_{seed}')
