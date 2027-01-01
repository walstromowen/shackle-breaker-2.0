# Ignacio Cuervo of the Headhunters, his camp, his quarry's trail and the forest cave, drawn by PixelLab: OUT=<folder> python3 pixellab_prompts.py <what> [seed ...]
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
def make(name,text,w,h,style,seed,ref=None):
    body={'description':text,'image_size':{'width':w,'height':h},'no_background':True,'seed':seed,'style_image':{'image':pl.b64(style),'size':{'width':style.width,'height':style.height}}}
    if ref: body['reference_images']=[{'image':pl.b64(ref),'size':{'width':ref.width,'height':ref.height}}]
    return go(name,'/generate-image-v2',body)
def obj(key,box=None):
    i=Image.open(A+'mapObjects/'+key+'.png').convert('RGBA'); return i.crop(box) if box else i
WHO=('a handsome, dangerous bounty hunter of about forty-five: long black swept-back hair with one grey streak, a short black goatee, tanned skin, a knowing half smile, a long dark crimson leather duster coat with a high collar open over a black leather jerkin, '
     'a bandolier of beast fangs and small animal skulls across the chest, black gloves, tall black boots, a broad curved falchion at the hip and a black crossbow slung on the back')
what=sys.argv[1]; seeds=list(map(int,sys.argv[2:])) or [1]
spr=Image.open(A+'sprites/hooded_stranger/hooded_stranger_sprite.png').convert('RGBA'); poses=lambda s,i: Image.open(A+f'icons/encounters/poses/{s}.png').convert('RGBA').crop((i*128,0,i*128+128,128))
for s in seeds:
    if what=='front': edit(f'front{s}',[poses('stranger',12)],'Turn this hooded man into '+WHO+'. No hood. He stands at his ease, one hand resting on the hilt of his falchion, the other open at his side, looking at the viewer. Keeping exactly the same size, small head, lean realistic proportions and the same gritty hard-contrast dark fantasy pixel shading with near-black outline, feet in the same spot.',128,s)
    if what=='stand': edit(f'stand{s}',[spr.crop((0,r*64,64,r*64+64)) for r in range(4)],'Turn this hooded man into '+WHO+'. No hood, his black hair bare. Keeping exactly the same small size, height, proportions, facing and dark muted pixel art style with near-black outline, feet in the same spot.',64,s)
    if what.startswith('walk'): anim(f'{what}_{s}',f'stand_{what[4]}.png','walking forward in place, a full confident walk cycle, legs stepping, long coat swaying',8,s)
    if what.startswith('fall'): anim(f'{what}_{s}',f'stand_{what[4]}.png','collapses dead: knees give way, falls to the ground and lies flat and still on the ground',8,s)
    if what=='cave': make(f'cave{s}','the mouth of an overgrown forest cave seen square from the front: a low mound of dark mossy boulders, thick twisted tree roots gripping over the top and hanging down the sides, ferns and hanging ivy, a wide pitch-black opening in the middle at ground level reaching the bottom edge. Dark fantasy RPG map object, pixel art, near-black outline, no ground, no grass base',160,128,obj('swamp17/objOakTree1').crop((0,0,128,128)) if os.path.exists(A+'mapObjects/swamp17/objOakTree1.png') else None,s)
    if what=='rack': make(f'rack{s}','a hunter\'s trophy rack seen square from the front: a rough wooden frame of two posts and a crossbeam lashed with rope, hung with a great horned beast skull in the middle and smaller wolf and bear skulls on hooks, one hook empty. Dark fantasy RPG map object, pixel art, near-black outline, transparent background, no ground',64,64,obj('objFortRack') if os.path.exists(A+'mapObjects/objFortRack.png') else obj('objWheelbarrow1'),s)
    if what=='snare': make(f'snare{s}','a sprung poacher\'s snare seen square from the front: a bent sapling pole and a frayed rope, a big rusty iron leg-hold trap with its jaws shut on a torn leather boot, splinters and dark blood on the iron. Dark fantasy RPG map object, pixel art, near-black outline, transparent background, no ground',64,64,obj('objWheelbarrow1'),s)
    if what=='print': make(f'print{s}','one huge beast footprint pressed into mud, seen from straight above: a broad pad and four long claw marks pointing up, dark wet hollow with a thin lighter rim. Pixel art, transparent background',64,64,obj('objAnimalTracks'),s)
    if what=='mush': make(f'mush{s}','a cluster of pale blue-green glowing cave mushrooms of different heights on a mossy stone, seen square from the front. Dark fantasy RPG map object, pixel art, near-black outline, transparent background',64,64,obj('objBoulder1'),s)
    if what=='fern': make(f'fern{s}','a dense dark green forest fern seen square from the front, arching fronds. Dark fantasy RPG map object, pixel art, near-black outline, transparent background',64,64,obj('objBoulder1'),s)
    if what=='root': make(f'root{s}','a tangle of thick twisted mossy tree roots breaking out of the ground, seen square from the front, wide and low. Dark fantasy RPG map object, pixel art, near-black outline, transparent background',64,64,obj('objBoulder1'),s)
    if what=='head': make(f'head{s}','inventory icon: the severed head of a monstrous beast: a pale stag skull with great branching antlers, dark blue-black fur at the neck, dull red eyes, tied with a cord. Dark fantasy pixel art icon, near-black outline, transparent background',64,64,Image.open(D+'style.png').convert('RGBA') if os.path.exists(D+'style.png') else obj('objBoulder1'),s)
    if what=='nest': make(f'nest{s}','a heap of gnawed bones, antlers, torn hunters\' clothes, broken bows and snares piled up as the nest of a huge beast, seen square from the front, wide and low. Dark fantasy RPG map object, pixel art, near-black outline, transparent background',128,64,obj('objBoulder1'),s)
    KEEP=' Keep the same man, face, hair, clothes, colours, size, proportions, pixel size and dark pixel art shading. Whole body in the picture.'
    POSE={'hand':'He spreads one gloved hand wide in a warm theatrical welcome, head tilted, smiling','fang':'He holds a single big curved fang up between two fingers before his eyes and studies it, the other thumb hooked in his belt',
          'cold':'He no longer smiles: head lowered, eyes shadowed and cold under his brow, the falchion drawn and hanging low in his hand','bow':'He bows from the waist with one hand on his heart and the other arm swept out to the side','lean':'He rests the loaded black crossbow on his shoulder with one hand, the other on his hip, half turned, smiling sideways'}
    if what in POSE: edit(f'{what}{s}',[Image.open(D+'front.png').convert('RGBA')],POSE[what]+'.'+KEEP,128,s)
    ARM={'i_mask':'a half mask carved from a beast\'s skull with two short curved horns and dark leather straps','i_coat':'a long dark crimson leather duster coat with a high collar, a bandolier of pale fangs across the chest, spread open and empty',
         'i_gloves':'a pair of long black leather gauntlets with pale claws sewn over the knuckles','i_breeches':'a pair of black leather breeches with a broad belt hung with small fangs','i_boots':'a pair of tall black leather riding boots with crimson cuffs and dark iron buckles'}
    if what in ARM: make(f'{what}{s}','inventory icon of a piece of clothing with nobody in it: '+ARM[what]+'. Dark fantasy pixel art icon, near-black outline, transparent background',64,64,Image.open(D+'style.png').convert('RGBA'),s)
    if what=='beast': anim(f'beast_{s}','nightmare.png','dies: the huge shaggy beast with the stag skull head sags, its legs give way, it collapses heavily onto its belly and lies dead and still on the ground',8,s)
    BOY='a frightened poacher of about thirty: a pale stubbled face, thin short brown hair, a torn dark green coat with brass buttons, brown breeches and worn brown boots, both arms wrapped tight round his bleeding middle, bent over and holding himself up'
    if what=='poacher': edit(f'poacher{s}',[poses('stranger',12)],'Turn this hooded man into '+BOY+'. No hood, no sword. Keeping exactly the same size, small head, lean realistic proportions and the same gritty hard-contrast dark fantasy pixel shading with near-black outline, feet in the same spot.',128,s)
