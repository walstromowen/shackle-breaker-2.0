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

# --- the encounter pictures (generate-image-v2, the madman's as the style)
E=Image.open(A+'icons/encounters/a_disturbing_sight.png').convert('RGBA'); E2=Image.open(A+'icons/encounters/suspicious_merchant.png').convert('RGBA')
cell=lambda s,c,r:s.crop((c*128,r*128,c*128+128,r*128+128))
mad=cell(E,0,0); mer=cell(E2,0,0); v=Image.open(D+'overworld_0.png').convert('RGBA').crop((8,2,56,50)).resize((192,192),0)
ref=lambda i,u:{'image':pl.b64(i),'size':{'width':i.width,'height':i.height},'usage_description':u}
MAN='one same man in every picture: a gaunt ageing village shopkeeper, balding on top with a fringe of lank grey hair to his collar and grey stubble, a long worn dark brown leather apron over a faded dark green tunic with rolled sleeves, a key ring and a pouch on his belt, dark trousers, worn boots'
DESC=('Dark fantasy RPG character illustrations, '+MAN+'. Full figure from head to boots, standing, seen from the front turned slightly to the left, no counter, no furniture, no background, no text. The same gritty dark muted pixel art, near-black outline and size as the ragged man in the reference. Four pictures in this order: '
 '1. terrified: hunched, clutching a lit candle stub in both hands at his chest, eyes wide; '
 '2. fraying: hollow-eyed, wringing his hands, head tilted, staring at something behind the viewer; '
 '3. unravelling: hair dishevelled, one hand clawing at his own scalp, the other holding a knife limply at his side; '
 '4. mad: grinning a wide manic grin with tears on his cheeks, arms spread in welcome, charcoal eyes drawn all over his apron.')
import sys
if sys.argv[1]=='encounter':
  for s in map(int,sys.argv[2:]): go(f'e{s}','/generate-image-v2',{'description':DESC,'image_size':{'width':128,'height':128},'no_background':True,'seed':s,'reference_images':[ref(v,'the shopkeeper: his face, hair and clothes'),ref(mad,'the drawing style, body proportions and scale to match')],'style_image':{'image':pl.b64(mad),'size':{'width':128,'height':128}}})
