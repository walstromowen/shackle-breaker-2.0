# The madwoman (story/encounters/weepingWoman.js), drawn by PixelLab from the madman: python3 pixellab_prompts.py <front|poses|back|stand|kneel> [seed ...]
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
WHO=('a gaunt starved peasant woman of about forty, long matted dark hair hanging loose, sunken cheeks, a torn grey woollen shawl over a ragged ankle-length dress of faded dull brown and grey, bare dirty feet, '
     'heavy iron shackles on both wrists with a few links of broken chain')
KEEP='keeping exactly the same size, small head, lean realistic proportions and the same gritty hard-contrast dark fantasy pixel shading with near-black outline and few bright highlights: '
por=Image.open(A+'sprites/madman/madman_portrait.png').convert('RGBA'); spr=Image.open(A+'sprites/madman/madman_sprite.png').convert('RGBA')
what=sys.argv[1]; seeds=list(map(int,sys.argv[2:])) or [1]
for s in seeds:
    if what=='front': edit(f'front{s}',[por.crop((0,0,128,128))],'Turn this shackled madman into '+WHO+'. She lunges in the same crouched pose, a long rusty kitchen knife in her front hand, teeth bared in a wide smile, eyes blank white. '+KEEP+'feet in the same spot.',128,s)
    if what=='back': edit(f'back{s}',[por.crop((0,512,128,640))],'Turn this madman, seen from behind, into '+WHO+', seen from behind, a long rusty kitchen knife in one hand. '+KEEP+'same pose, feet in the same spot.',128,s)
    if what=='stand': edit(f'stand{s}',[spr.crop((0,r*64,64,r*64+64)) for r in range(4)],'Turn this ragged hooded madman into '+WHO+', keeping exactly the same small size, stooped pose, proportions, facing and dark muted pixel art style with near-black outline. No hood.',64,s)
    if what=='poses':
        base=Image.open(D+'front.png').convert('RGBA')
        S='The same woman, same clothes, hair, colours, outline, scale and gritty pixel shading, '
        for n,t in {'weeping':'now kneeling on the ground, body bent over a small bundle wrapped in a dirty pale blanket that she holds tight in both arms, her wrists and shackles hidden under it, her face hidden behind her hanging hair, weeping. No knife.',
                    'pleading':'now kneeling on the ground, holding a small bundle wrapped in a dirty pale blanket against her chest with one arm, the other hand reaching out begging, her thin face lifted, tear-streaked, desperate and sad. No knife.',
                    'smiling':'now kneeling on the ground, a tightly wound roll of dirty pale cloth in one arm, knotted shut, only folds of cloth and nothing else to be seen in it, head tilted, staring straight at the viewer with a very wide calm unnatural smile and blank white eyes. No knife.',
                    }.items():
            if n in os.environ.get('ONLY',n): edit(f'{n}{s}',[base],S+t,128,s)

    # on the map: on her knees over the bundle, her irons hidden
    if what=='kneel': edit(f'kneel{s}',[Image.open(f'{D}stand_{r}.png').convert('RGBA') for r in range(4)],'The same woman, same small scale, facing, colours and dark pixel art style with near-black outline, but now kneeling on the ground, sitting on her heels, back bent, head bowed over a small bundle wrapped in a pale dirty blanket that she cradles in her arms. No shackles visible, no feet standing. Her knees rest where her feet were.',64,s)
    # the battle loop, and dropping dead on the map (south, east, north)
    def anim(name,p,act,n): go(name,'/animate-with-text-v3',{'first_frame':pl.b64(Image.open(D+p).convert('RGBA')),'action':act,'frame_count':n,'seed':s,'no_background':True})
    if what=='loop': anim(f'loop{s}','front.png','breathing heavily in place with twitching head and trembling knife hand, hair swaying slightly, feet planted',16)
    if what.startswith('fall'): anim(f'{what}_{s}',f'stand_{what[4]}.png','collapses dead: knees give way, falls to the ground and lies flat and still on the ground',8)
    if what=='backloop': anim(f'backloop{s}','back.png','breathing heavily in place with twitching head and trembling knife hand, hair swaying slightly, feet planted',16)
    if what.startswith('run'): anim(f'{what}_{s}',f'stand_{what[3]}.png','running forward in place, a full run cycle, legs striding, dress and hair swinging, arms reaching ahead',8)
    if what=='dead': edit(f'dead{s}',[Image.open(D+'front.png').convert('RGBA')],'The same woman, same clothes, hair, colours, outline, scale and gritty pixel shading, now lying dead on her side on the ground, eyes closed, one arm stretched out in its broken shackle. No knife, no blood.',128,s)
    if what=='teeth': edit(f'teeth{s}',[Image.open(D+'weeping.png').convert('RGBA')],'Only the bundle now, no woman: a dirty pale blanket lying open flat on the ground, and in its folds a small heap of loose human teeth and a few rings. Same colours, near-black outline and gritty pixel shading. Nothing else.',128,s)
