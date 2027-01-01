# What hangs and grows on the natural cliffs, a sheet for each land: frontend/src/assets/tilesets/cliff_dress/<land>.png, from the drawings in sources/cliff_dress
# (PixelLab: pixellab_prompts.py there). Laid out as BlobTerrainRenderer._dressOf reads it, in cells of 32 px, 16 across:
#   row 0 (64 tall): 4 narrow pieces for a face one level tall, 4 for one of two     row 2 (64 tall): the same, 64 wide     row 4 (32 tall): 4 small things on the rock
# Run from the repository root: python3 tools/art/cliffDress.py [land ...]
import os,sys
import numpy as np
from PIL import Image
D=os.path.dirname(os.path.abspath(__file__))+'/'; SRC=D+'sources/cliff_dress/'; OUT=D+'../../frontend/src/assets/tilesets/cliff_dress/'
SHORT=45                                   # how far a piece may hang down a face one level tall
TONE={'sandcave':(1.06,.92,.9),'crater':(.9,.9,.9)}   # land: its pieces toned to the rock behind them
LANDS=['plains','march','desert','snow','glass','crater','wastes','cave','ice','sandcave','swamp']

def clean(im):
    a=np.array(im.convert('RGBA')); a[a[...,3]<128]=0; a[a[...,3]>=128,3]=255
    ys=np.where(a[...,3].any(1))[0]
    return a[ys[0]:ys[-1]+1] if len(ys) else a[:1]
def shorten(a,h):                          # rows taken out of its middle, where the two ends meet best, so its rim and its ragged end both stay
    cut=len(a)-h
    if cut<=0: return a
    b=a.astype(int); cost=[(np.abs(b[y]-b[y+cut]).sum(),y) for y in range(10,h-8)]
    y=min(cost)[1]
    return np.concatenate([a[:y],a[y+cut:]])
def sheet(land):
    W=Image.new('RGBA',(512,160)); t=TONE.get(land)
    def put(name,x,y,h,foot=False):
        a=clean(Image.open(SRC+name+'.png'))
        if h: a=shorten(a,h)
        if t: a=a.copy(); a[...,:3]=np.clip(a[...,:3]*t,0,255)
        im=Image.fromarray(a.astype('uint8'))
        if foot:                           # a small thing: in the middle of its cell
            im=im.crop(im.getbbox()); x+=(32-im.width)//2; y+=(32-im.height)//2
        W.alpha_composite(im,(x,y))
    for i in range(4):
        put(f'{land}_n_{i+1}',i*32,0,SHORT); put(f'{land}_n_{i+5}',128+i*32,0,64)
        put(f'{land}_w_{i+1}',i*64,64,SHORT); put(f'{land}_w_{i+5}',256+i*64,64,64)
        put(f'{land}_g_{i+1}',i*32,128,0,True)
    os.makedirs(OUT,exist_ok=True); W.save(OUT+land+'.png',optimize=True)
if __name__=='__main__':
    for l in sys.argv[1:] or LANDS: sheet(l); print(l)
