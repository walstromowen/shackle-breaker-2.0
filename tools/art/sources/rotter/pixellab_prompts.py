# The rotter on the map (HOUSE_LURKER_*), drawn by PixelLab from the madman, on his hands and knees as he is in battle: OUT=<folder> python3 pixellab_prompts.py stand|crawl<0-2>|fall<0-2> [seed ...]
import sys,os,json
D=os.path.dirname(os.path.abspath(__file__))+'/'; R=D+'../../../../'; sys.path.insert(0,R+'tools/art/sources/style_pilot'); import pl
from PIL import Image
A=R+'frontend/src/assets/sprites/'; OUT=os.environ.get('OUT',D)
def go(name,path,body):
    r=pl.api('POST',path,body)
    if 'background_job_id' not in r: print(name,json.dumps(r)[:500]); return []
    j=pl.wait(r['background_job_id']); ims=pl.images_of(j); print(name,j.get('status'),len(ims),flush=True)
    for i,x in enumerate(ims): x.save(f'{OUT}/{name}_{i:02d}.png')
def im(i): return {'image':pl.b64(i),'width':i.width,'height':i.height}
def anim(name,p,act,n,seed): go(name,'/animate-with-text-v3',{'first_frame':pl.b64(Image.open(D+p).convert('RGBA')),'action':act,'frame_count':n,'seed':seed,'no_background':True})
what=sys.argv[1]; seeds=list(map(int,sys.argv[2:])) or [1]
spr=Image.open(A+'madman/madman_sprite.png').convert('RGBA')
for s in seeds:
    if what=='stand': go(f'stand{s}','/edit-images-v2',{'method':'edit_with_text','edit_images':[im(spr.crop((0,r*64,64,r*64+64))) for r in range(3)],'image_size':{'width':64,'height':64},'seed':s,'no_background':True,
        'description':'Turn this man into a rotting man who crawls on his hands and knees: down on all fours, low to the ground, back arched, head hanging forward, long matted dark hair, grey-green rotten skin, torn brown rags, pale bony hands flat on the ground. Keep the same facing, the same pixel size, the same dark muted pixel art style with near-black outline, knees and hands on the ground where his feet were.'})
    if what.startswith('crawl'): anim(f'{what}_{s}',f'stand_{what[5]}.png','crawling forward in place on hands and knees, arms and knees moving by turns, head swaying',8,s)
    if what.startswith('fall'): anim(f'{what}_{s}',f'stand_{what[4]}.png','dies: his arms give way, he sinks onto his belly and lies flat, dead and still on the ground',8,s)
