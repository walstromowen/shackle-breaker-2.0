# The watchman on the map (WATCHMAN_PATROL), drawn by PixelLab from the legionary on patrol: python3 pixellab_prompts.py <stand|walk0|walk1|walk2|fall0|fall1|fall2> [seed ...]
import sys,os,json
D=os.path.dirname(os.path.abspath(__file__))+'/'; R=D+'../../../../'; sys.path.insert(0,R+'tools/art/sources/style_pilot'); import pl
from PIL import Image
A=R+'frontend/src/assets/'; OUT=os.environ.get('OUT',D)
def go(name,path,body):
    r=pl.api('POST',path,body)
    if 'background_job_id' not in r: print(name,json.dumps(r)[:500]); return []
    j=pl.wait(r['background_job_id']); ims=pl.images_of(j); print(name,j.get('status'),len(ims),flush=True)
    for i,x in enumerate(ims): x.save(f'{OUT}/{name}_{i:02d}.png')
    return ims
def im(i): return {'image':pl.b64(i),'width':i.width,'height':i.height}
def edit(name,ims,text,n,seed): return go(name,'/edit-images-v2',{'method':'edit_with_text','edit_images':[im(i) for i in ims],'image_size':{'width':n,'height':n},'description':text,'seed':seed,'no_background':True})
def anim(name,p,act,n,seed): return go(name,'/animate-with-text-v3',{'first_frame':pl.b64(Image.open(D+p).convert('RGBA')),'action':act,'frame_count':n,'seed':seed,'no_background':True})
spr=Image.open(A+'sprites/legionary/legionary_patrol_sprite.png').convert('RGBA')
what=sys.argv[1]; seeds=list(map(int,sys.argv[2:])) or [1]
for s in seeds:
    if what=='stand': edit(f'stand{s}',[spr.crop((0,r*64,64,r*64+64)) for r in range(4)],'Turn this armoured legionary into a lean medieval night watchman: a wide-brimmed round rusty iron kettle hat, a dark chainmail coif hiding the face in shadow, a ragged dark brown knee-length tunic over chainmail, leather strap across the chest, iron greaves, carrying a wooden crossbow held low in both hands. No sword. Keeping exactly the same small size, height, proportions, facing and dark muted pixel art style with near-black outline, feet in the same spot.',64,s)
    if what.startswith('walk'): anim(f'{what}_{s}',f'stand_{what[4]}.png','walking forward in place, a full slow march walk cycle, legs stepping, crossbow held steady low in both hands',8,s)
    if what.startswith('fall'): anim(f'{what}_{s}',f'stand_{what[4]}.png','collapses dead: knees give way, falls to the ground and lies flat and still on the ground',8,s)
