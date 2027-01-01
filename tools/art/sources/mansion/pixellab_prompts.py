# Darius's mansion at the heart of Vicus Paludis (PALUDIS_MANSION), drawn by PixelLab in the hand of the village's smithy: python3 pixellab_prompts.py <seed ...>
import sys,os,json
D=os.path.dirname(os.path.abspath(__file__))+'/'; R=D+'../../../../'; sys.path.insert(0,R+'tools/art/sources/style_pilot'); import pl
from PIL import Image
OUT=os.environ.get('OUT',D); W,H=384,352
st=Image.open(R+'frontend/src/assets/mapObjects/objCraftingHouse.png').convert('RGBA')
img=lambda i:{'image':pl.b64(i),'size':{'width':i.width,'height':i.height}}
TEXT=("a grand sinister three-storey governor's mansion seen exactly straight on from the front, symmetrical, its flat front wall square to the viewer: ground floor of heavy grey fieldstone, upper floors of dark timber framing with dirty cream plaster, "
 "a wide steep dark slate roof with three front gables and two tall stone chimneys, rows of tall narrow leaded windows, a few glowing dim amber, one large dark oak double door with iron bands exactly in the middle of the bottom edge with a stone arch over it, "
 "faded torn crimson banners hanging either side of the door, moss and dark water stains creeping up from the swamp. The bottom edge of the building is perfectly flat and level. No ground, no grass, no steps, no trees, no people. "
 "Dark fantasy pixel art, exactly the pixel size, outline, detail and shading of the style picture, light from the top left")
for s in map(int,sys.argv[1:]):
    r=pl.api('POST','/generate-image-v2',{'description':TEXT,'image_size':{'width':W,'height':H},'no_background':True,'seed':s,'style_image':img(st),'style_options':{'color_palette':False,'outline':True,'detail':True,'shading':True}})
    if 'background_job_id' not in r: print(json.dumps(r)[:600]); continue
    for i,x in enumerate(pl.images_of(pl.wait(r['background_job_id']))): x.save(f'{OUT}/mansion{s}_{i:02d}.png'); print(s,i,x.size,flush=True)
