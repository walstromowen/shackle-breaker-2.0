"""Style pilot, step 2: real plains assets in look 17 (concepts/r3b_17.png: concept 12 graded toward 9's mood).

Every asset is made the same way, which is what keeps them one style:
  - style_image: a 128 x 128 crop of concept 17 at 1:1 (pixel size, outline, shading, detail);
  - target_palette: concept 17's own colours (PALETTE, 48): every pixel of every asset is one of them;
  - reference_images: the game's current asset, for its subject, size and footprint only (not its colours or style);
  - the same words for the look (LOOK) and the view (face-on, straight top-down RPG).
Ground: a grass-to-dirt connectable tile set (create-tiles-pro, 16 corner tiles) on the same palette (a connectable set takes no style images).
Writes pilot/<name>_<n>.png (every option) and pilot/options_sheet.png. Run: python3 assets.py [name ...]"""
import os, sys, json, time
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pl import api, wait, images_of, b64
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(f'{D}/../../../..')
OBJ = f'{ROOT}/frontend/src/assets/mapObjects'
OUT = f'{D}/pilot'; os.makedirs(OUT, exist_ok=True)
C17 = Image.open(f'{D}/concepts/r3b_17.png').convert('RGB')

def palette(im, n=48):
    q = im.quantize(n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    p = q.getpalette()[:n * 3]
    return ['#%02x%02x%02x' % tuple(p[i:i + 3]) for i in range(0, len(p), 3)]
PALETTE = palette(C17)
json.dump(PALETTE, open(f'{D}/palette17.json', 'w'), indent=0)
img = lambda im: {'type': 'base64', 'base64': b64(im)['base64']}
STYLE_TOWN = C17.crop((192, 0, 320, 128))     # the cottage, its fence, barrels and crates
STYLE_WILD = C17.crop((64, 0, 192, 128))      # the dead tree, boulders, dry grass
GRASS, DIRT = C17.crop((320, 128, 352, 160)), C17.crop((224, 128, 256, 160))

LOOK = ("Dystopian dark fantasy: worn, decayed and abandoned; desaturated olive and rust browns with cold soot-dark shadows. Crisp clean pixel art, "
        "hard pixels, no anti-aliasing, one pixel size. Straight-on top-down RPG map view: the object faces the camera, its front toward the viewer, "
        "no diagonal or isometric angle. Light from the top-left. Transparent background, the object only, no ground under it.")
ASSETS = {
    'dead_tree': dict(size=(96, 96), ref='objDeadTree.png', style=STYLE_WILD,
                      text="a gnarled dead leafless tree: a thick twisted trunk with exposed roots and dark bare branches reaching out"),
    'boulder': dict(size=(32, 32), ref='objBoulder1.png', style=STYLE_WILD, text="a weathered grey boulder with dark cracks and a little dry moss"),
    'barrel': dict(size=(32, 32), ref='objBarrel.png', style=STYLE_TOWN, text="an old wooden barrel with rusted iron hoops, standing upright"),
    'crate': dict(size=(32, 32), ref='objCrate.png', style=STYLE_TOWN, text="a battered wooden crate, planks split, seen from the front"),
    'cottage': dict(size=(160, 160), ref='objAbandonedHouse1.png', style=STYLE_TOWN,
                    text="an abandoned timber cottage seen straight from the front: a sagging weathered wooden shingle roof with holes, its ridge "
                         "horizontal; boarded-up windows with planks nailed across; a crooked wooden door in the middle of the front wall; a low "
                         "stone foundation"),
    'gibbet': dict(size=(64, 96), ref=None, style=STYLE_TOWN,
                   text="a gibbet: a tall wooden post with a crossbeam, a rusted iron cage hanging from a chain at its end"),
}

def make(name):
    a = ASSETS[name]
    w, h = a['size']
    body = {'description': f"{a['text']}. {LOOK}", 'image_size': {'width': w, 'height': h}, 'no_background': True, 'seed': 17,
            'style_image': {'image': img(a['style']), 'size': {'width': 128, 'height': 128}},
            'style_options': {'color_palette': False, 'outline': True, 'detail': True, 'shading': True},
            'target_palette': {'colors': PALETTE, 'name': 'look17'}}
    if a['ref']:
        ref = Image.open(f"{OBJ}/{a['ref']}").convert('RGBA')
        body['reference_images'] = [{'image': img(ref), 'size': {'width': ref.width, 'height': ref.height},
                                     'usage_description': 'what the object is, its size and footprint only; not its colours or drawing style'}]
    r = api('POST', '/generate-image-v2', body)
    job = r.get('background_job_id')
    if not job: return name, 0, r
    j = wait(job); ims = images_of(j)
    for i, im in enumerate(ims): im.save(f'{OUT}/{name}_{i + 1}.png')
    return name, len(ims), None if ims else {k: j.get(k) for k in ('status', 'error')}

def tiles():
    sty = lambda im: {'base64': b64(im)['base64'], 'width': 32, 'height': 32}
    body = {'description': 'dead withered dark olive grass with dry tufts, desaturated and gloomy, to cracked dark rust-brown packed dirt road, crisp pixel art', 'tile_type': 'square_topdown', 'tile_size': 32,
            'tile_view': 'top-down', 'tile_feature': 'tileset', 'outline_mode': 'segmentation', 'boundary_amplitude': 0.15, 'seed': 17,
            'target_palette': {'colors': PALETTE, 'name': 'look17'}}
    r = api('POST', '/create-tiles-pro', body)
    json.dump(r, open(f'{OUT}/tiles_job.json', 'w'))
    tid = r.get('tile_id') or r.get('id') or (r.get('data') or {}).get('id')
    job = r.get('background_job_id')
    if job: wait(job)
    for _ in range(100):
        t = api('GET', f'/tiles-pro/{tid}') if tid else {}
        if t.get('status') not in ('processing', 'pending', 'queued'): break
        time.sleep(6)
    json.dump(t, open(f'{OUT}/tiles_result.json', 'w'))
    return 'tiles', tid, list(t.keys())[:20]

if __name__ == '__main__':
    names = [n for n in sys.argv[1:] if n in ASSETS] or list(ASSETS)
    with ThreadPoolExecutor(8) as ex:
        futs = [ex.submit(make, n) for n in names] + ([ex.submit(tiles)] if 'notiles' not in sys.argv else [])
        for f in futs: print(f.result())
