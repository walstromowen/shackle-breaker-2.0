# What hangs and grows on the natural cliffs (tools/art/cliffDress.py), drawn by PixelLab: OUT=<folder> python3 pixellab_prompts.py <land>_<n|w|g> [seed ...]
#   n: a narrow piece (32 x 64), hung from the cliff's edge    w: a wide one (64 x 64)    g: a small thing on the rock itself (32 x 32)
import sys,os,json
D=os.path.dirname(os.path.abspath(__file__))+'/'; R=D+'../../../../'; sys.path.insert(0,R+'tools/art/sources/style_pilot'); import pl
from PIL import Image
A=R+'frontend/src/assets/'; OUT=os.environ.get('OUT',D)
HANG=', dense at the top edge and ragged at the bottom, seen square from the front, hanging straight down, nothing behind it, no wall, no rock face'
GROW=', small, seen square from the front, nothing behind it, no wall, no ground'
LANDS={   # what hangs, what grows, the drawing its manner is taken from
 'plains':('long meadow grass and green trailing ivy spilling over a cliff edge, a few thin brown roots and tiny white flowers','a small leafy green shrub growing sideways out of a crack, with a few exposed roots','objCaveVinesW1'),
 'swamp':('long wet dark moss and trailing swamp vines with a few dripping strands spilling over a cliff edge','a cluster of small dark ferns and brown bracket fungus','objCaveVinesW1'),
 'march':('dead leafless grey-brown thorny brambles and dry withered roots spilling over a cliff edge','a cluster of pale sickly shelf fungus with a few bare dead twigs','objCaveRoots3'),
 'desert':('dry straw-coloured grass and thin sun-bleached roots spilling over a cliff edge','a small dry desert scrub plant with thorny olive-grey twigs','objCaveRoots3'),
 'snow':('a row of sharp pale blue icicles of uneven length hanging from a thick rim of white snow','a small drift of white snow lying on a narrow ledge, two short icicles under it','objPineTreeSnow'),
 'glass':('long jagged drips of dark teal molten glass frozen solid, glossy with pale cyan highlights, hanging from a rim','a cluster of sharp teal glass shards pointing outwards, glossy pale cyan edges',None),
 'crater':('thin streams of glowing yellow-green acid slime dripping down, thick at the top, with drops at the ends','a cluster of crusty yellow sulphur crystals round a small dark glowing vent','objCaveRoots3'),
 'wastes':('tattered strips of pale grey-violet withered roots and old cobweb hanging down','an old broken rib cage and a skull half buried, pale bone, dusty violet shade','objCaveRoots3'),
 'cave':('grey-violet limestone dripstone: thin stalactites of uneven length hanging in a row from a rim','a small cluster of dull amethyst crystals','objBoulder1'),
 'ice':('a dense row of long bright blue icicles, glassy, white highlights, of very uneven length','a cluster of sharp bright blue ice crystals with white highlights','objPineTreeSnow'),
 'sandcave':('ochre sandstone dripstone: short blunt stalactites in a row from a rim, with thin dry roots between them','a small cluster of pale orange gypsum crystal blades, a desert rose','objCaveRoots3'),
}
if __name__=='__main__':
    land,kind=sys.argv[1].split('_'); hang,grow,like=LANDS[land]; w,h={'n':(32,64),'w':(64,64),'g':(32,32)}[kind]
    text=(hang+HANG) if kind!='g' else (grow+GROW)
    st=None
    if like:
        st=Image.open(A+f'mapObjects/{like}.png').convert('RGBA'); st=st.crop((0,0,min(128,st.width),min(128,st.height)))
    for s in map(int,sys.argv[2:] or ['1']):
        body={'description':text+'. Dark fantasy RPG map decoration, pixel art, near-black outline, transparent background','image_size':{'width':w,'height':h},'no_background':True,'seed':s}
        if st: body['style_image']={'image':pl.b64(st),'size':{'width':st.width,'height':st.height}}
        r=pl.api('POST','/generate-image-v2',body)
        if 'background_job_id' not in r: print(sys.argv[1],json.dumps(r)[:400]); continue
        j=pl.wait(r['background_job_id']); ims=pl.images_of(j); print(sys.argv[1],j.get('status'),len(ims),flush=True)
        for i,x in enumerate(ims): x.save(f'{OUT}/{sys.argv[1]}{s}_{i:02d}.png')
