import sys,os,json
R='/home/user/shackle-breaker-2.0'; sys.path.insert(0,R+'/tools/art/sources/style_pilot'); import pl
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__))+'/'; A=R+'/frontend/src/assets/'
m=Image.open(A+'sprites/madman/madman_sprite.png').convert('RGBA')
fr=lambda c,r:m.crop((c*64,r*64,c*64+64,r*64+64))
bal=lambda:pl.api('GET','/balance')['subscription']['generations']
def go(name,path,body):
    b=bal(); r=pl.api('POST',path,body)
    if 'background_job_id' not in r: print(name,json.dumps(r)[:600]); return []
    j=pl.wait(r['background_job_id']); ims=pl.images_of(j); print(name,j.get('status'),len(ims),'cost',b-bal(),flush=True)
    for i,x in enumerate(ims): x.save(f'{D}{name}_{i:02d}.png')
    return ims
def im(i): return {'image':pl.b64(i),'width':i.width,'height':i.height}
if __name__=='__main__' and sys.argv[1]=='overworld':
    DESC=('Turn this ragged hooded madman into a village shopkeeper, keeping exactly the same small size, stooped pose, proportions, facing and dark muted pixel art style with near-black outline: '
     'a gaunt ageing man, balding on top with a fringe of lank grey hair to his collar and grey stubble, a long worn dark brown leather apron over a faded dark green tunic with rolled sleeves, a small key ring and pouch on his belt, dark trousers, worn boots. No hood, no cloak.')
    for s in map(int,sys.argv[2:]): go(f'v{s}','/edit-images-v2',{'method':'edit_with_text','edit_images':[im(fr(0,r)) for r in range(4)],'image_size':{'width':64,'height':64},'description':DESC,'seed':s,'no_background':True})

# --- the encounter pictures (edit-images-v2): the madman's battle portrait turned into him, then that man in his other three states
if sys.argv[1]=='encounter':
    por=Image.open(A+'sprites/madman/madman_portrait.png').convert('RGBA').crop((0,0,128,128))
    FIRST=('Turn this shackled madman into a village shopkeeper, keeping exactly the same size, small head, lean realistic proportions, stooped pose and feet, and the same gritty hard-contrast dark fantasy pixel shading with near-black outline and few bright highlights: '
     'a gaunt ageing man with a deeply lined, hollow-cheeked face, thinning dark grey hair to his collar and a short grey beard, a stained dark brown leather apron worn over a faded dark moss green tunic with rolled sleeves, a ring of keys and a pouch on his belt, patched dark trousers, worn leather boots. His hands clutch a small lit candle before his chest and he shrinks back, terrified. No shackles, no chain.')
    SAME='The same shopkeeper, same size, place, clothes, colours, outline and gritty pixel shading, feet in the same spot. He has no candle now: '
    THEN={'fraying':'he wrings his bony hands before his chest, his eyes too wide and unfocused, a fixed uneasy smile, hair more dishevelled.',
     'unravelling':'he holds up a small tarnished brass balance scale in one hand and stares at it with wild white eyes, muttering, his hair on end, his apron torn and filthy, dark rings round his eyes.',
     'mad':'he throws his head back a little and laughs with a wide broken grin, eyes blank white, arms spread with clawed fingers, hair wild, apron in rags, skin grey.'}
    size={'width':128,'height':128}
    base=go('terrified','/edit-images-v2',{'method':'edit_with_text','edit_images':[im(por)],'image_size':size,'description':FIRST,'seed':2,'no_background':True})[0]
    for n,t in THEN.items(): go(n,'/edit-images-v2',{'method':'edit_with_text','edit_images':[im(base)],'image_size':size,'description':SAME+t,'seed':4,'no_background':True})
