# The plain sets of armour, redrawn: iron and tattered as what their wearers have on (the legionary, the magic addict), cloth faded blue, leather as hard boiled leather, riveted, buckled and sewn
# up again; and the three herbs, their tonics, the tulips, the cotton and the wheat, gloomier. Drawn by PixelLab: OUT=<folder> python3 pixellab_prompts.py [seed] <name ...>   (names: see WHAT; no name: all of them)
import sys, os, json
from concurrent.futures import ThreadPoolExecutor
D = os.path.dirname(os.path.abspath(__file__)) + '/'; R = D + '../../../../'; sys.path.insert(0, R + 'tools/art/sources/style_pilot'); import pl
from PIL import Image
A = R + 'frontend/src/assets/'; OUT = os.environ.get('OUT', D); load = lambda p: Image.open(p).convert('RGBA')
cell = lambda sheet, c, r, n=64: load(A + sheet).crop((c * n, r * n, c * n + n, r * n + n))
WHO = {'iron': lambda: cell('sprites/legionary/legionary_portrait.png', 0, 0, 128), 'leather': lambda: None, 'cloth': lambda: None, 'tattered': lambda: cell('sprites/magic_addict/magic_addict_portrait.png', 0, 1, 128)}
OF = {'iron': 'tarnished dark grey steel plate with brown rust stains and scratches, worn by the soldier in the reference picture',
      'leather': 'hard boiled medieval leather, dark oxblood brown, cracked and scorched, overlapping plates sewn together with crude thick stitches, rusty iron rivets and buckled straps, the gear of a scavenger in a grim medieval wasteland',
      'tattered': 'coarse ragged olive-green and dull brown cloth, frayed and torn at the edges, worn by the ragged man in the reference picture',
      'cloth': 'faded, washed-out dusty slate-blue woven cloth, stained with soot at the edges, mended by hand, in a grim dying medieval land'}
PART = {
    'iron_helmet': 'a closed steel sallet helmet with a rounded skull, a brow plate and a visor of rusty perforated iron over the face, empty',
    'iron_armor': 'a breastplate with layered round shoulder plates, a brown belt and a torn dark grey cloth skirt hanging below it, empty, no head, no arms',
    'iron_gauntlets': 'a pair of plate gauntlets with long forearm plates and jointed fingers, side by side, fingers pointing down',
    'iron_greaves': 'a pair of plate leg armour pieces side by side, thigh plates, round knee cops and shin plates',
    'iron_boots': 'a pair of plate sabatons side by side, with short ankle plates and overlapping foot plates',
    'leather_helmet': 'a closed leather helmet that hides the whole face: a riveted leather skull cap, a stitched leather face mask with two narrow black eye slits and a row of breathing holes, buckled straps, a leather neck guard, empty',
    'leather_armor': 'a leather cuirass of overlapping hard leather bands, a big spiked layered guard on one shoulder and a plain strapped one on the other, two straps crossing over an iron ring at the chest, a wide belt and a split skirt of leather strips, empty, no head, no arms',
    'leather_bracers': 'a pair of empty leather gauntlets with long hard riveted forearm guards with buckled straps and a few short iron spikes, every finger covered in dark leather, side by side, no skin, no hands inside',
    'leather_leggings': 'a pair of leather leg guards: dark trousers with hard overlapping leather plates strapped over the thighs, studded round leather knee cops, one leg patched with crude stitches, empty',
    'leather_boots': 'a pair of tall heavy leather boots with hard riveted shin plates, three buckled straps each and iron toe caps, side by side',
    'tattered_hood': 'an empty ragged olive hood with a dull brown shawl wrapped round the shoulders, black inside, no face',
    'tattered_robe': 'a ragged olive-green tunic with short loose sleeves, a dull brown rope belt with a hanging end and a torn jagged hem, empty, no head, no hands',
    'tattered_gloves': 'a pair of empty ragged cloth gloves, every finger covered in coarse olive-green cloth, dull brown cloth strips wound round the wrists, torn cuffs, side by side, no skin, no hands inside',
    'tattered_pants': 'a pair of baggy dull brown patched cloth trousers, tied with cloth strips below the knee, torn, empty',
    'tattered_shoes': 'a pair of soft dull brown cloth shoes, the ankles wrapped with cloth strips, side by side',
    'cloth_hood': 'an empty faded slate-blue cloth hood with a deep cowl over the shoulders, a dark grey lining, one crude grey patch, black inside, no face',
    'cloth_robe': 'a long-sleeved shirt of faded slate-blue cloth, both sleeves long down to the wrists and hanging at the sides, laced at the collar, a knotted dark leather cord for a belt, one patch on the elbow, a worn hem, empty, no head, no hands',
    'cloth_gloves': 'a pair of empty faded slate-blue cloth gloves with long cuffs, every finger covered in cloth, dark grey strips wound round the wrists, side by side, no skin, no hands inside',
    'cloth_pants': 'a pair of loose dusky grey-blue cloth trousers with a cord at the waist, darker patches on the knees, tied above the ankles, empty',
    'cloth_shoes': 'a pair of soft ankle-high shoes of faded slate-blue cloth with dark leather soles, wrapped with grey cloth strips, side by side'}
ICON = '. Single inventory icon, seen square from the front, centred, filling the picture. Dark fantasy pixel art, muted dark colours, near-black outline, transparent background'
MAP = '. Pixel art RPG map object, seen from the front, muted dark colours, near-black outline, transparent background, no ground'
PLANT = {'healing_herb': ('a withered herb with long narrow pointed drooping leaves of dark dried-blood crimson, black at the tips and veins, some leaves torn and curling', 0),
         'invigorating_herb': ('a wilting herb with jagged thistle-like leaves of dull dark moss green, blackened spiny edges, a few leaves dead and grey', 1),
         'illuminating_herb': ('a drooping nightshade-like herb with broad pointed leaves of very dark dusky violet, nearly black, with faint pale violet veins', 2)}
BREW = {'healing_tonic': ('a conical old flask of thick smoked grimy glass, a rotting cork tied down with twine, filled with dark blood-red liquid with sediment at the bottom', 0),
        'invigorating_tonic': ('a squat old jar of cloudy grimy glass, a stained cork sealed with dripping black wax, filled with murky dark moss-green liquid and a dead jagged leaf', 1),
        'illuminating_tonic': ('a round-bellied old flask of smoked grimy glass with a long neck, a cork tied with twine, filled with very dark violet liquid with a faint dim glow in its middle', 2)}
TULIP = {'tulips_red': ('dark dried-blood red', 'objTulipsRed'), 'tulips_white': ('ashen bone grey', 'objTulipsWhite'), 'tulips_orange': ('dull burnt rust orange', 'objTulipsOrange')}
CARD = {p: i for i, p in enumerate(('helmet|hood', 'armor|robe', 'gauntlets|bracers|gloves', 'greaves|leggings|pants', 'boots|shoes')) for p in p.split('|')}
WHAT = {}
for k, t in PART.items():
    who, part = k.split('_'); WHAT[k] = (f'{t}, made of {OF[who]}{ICON}', 64, cell('icons/armor.png', {'tattered': 0, 'cloth': 1, 'leather': 2, 'iron': 3}[who], CARD[part]), WHO[who]())
for k, (t, c) in PLANT.items(): WHAT[k] = (t + ICON, 64, cell('icons/consumables.png', c, 0), None)
for k, (t, c) in BREW.items(): WHAT[k] = (t + ICON, 64, cell('icons/consumables.png', c, 1), None)
for k, (t, o) in TULIP.items(): WHAT[k] = (f'a small clump of wilting tulips, three drooping half-closed flowers of {t}, petals ragged and darkening, bent stems and limp blackish-green leaves, growing from one spot{MAP}', 32, load(f'{A}mapObjects/{o}.png'), None)
CROP = {'cotton': ('a withered cotton stem with three ragged half-open bolls of dirty ash-grey cotton, a few small tufts still clean bright white, dry blackened brown husks and thorny dark twigs', (4, 0), 'objCottonPlant'),
        'wheat': ('blighted wheat, drooping blackened grey-brown ears and dry bent stalks, a few single grains still bright gold', (3, 2), 'objWheatPlant')}
for k, (t, at, o) in CROP.items():
    WHAT[k] = (('a single picked sprig: ' if k == 'cotton' else 'a sheaf tied with dark twine: ') + t + ICON, 64, cell('icons/materials.png', *at), None); WHAT['map_' + k] = (f'a small clump of {t}, growing from one spot{MAP}', 32, load(f'{A}mapObjects/{o}.png'), None)
for k, (t, c) in PLANT.items():   # the same plants on the map, after the icon that was chosen (this folder)
    if os.path.exists(f'{D}{k}.png'): WHAT['map_' + k] = (f'a small clump of {t}, the plant of the reference picture, growing from one spot{MAP}', 32, load(f'{A}mapObjects/obj{"".join(w.title() for w in k.split("_"))}.png'), load(f'{D}{k}.png'))

def go(k, seed):
    text, n, style, ref = WHAT[k]; size = lambda im: {'width': im.width, 'height': im.height}
    body = {'description': text, 'image_size': {'width': n, 'height': n}, 'no_background': True, 'seed': seed, 'style_image': {'image': pl.b64(style), 'size': size(style)}, 'style_options': {'color_palette': False, 'outline': True, 'detail': True, 'shading': True}}
    if ref: body['reference_images'] = [{'image': pl.b64(ref), 'size': size(ref), 'usage_description': 'match the material, colours and design'}]
    r = pl.api('POST', '/generate-image-v2', body)
    if 'background_job_id' not in r: return print(k, json.dumps(r)[:300], flush=True)
    j = pl.wait(r['background_job_id']); ims = pl.images_of(j); print(k, j.get('status'), len(ims), flush=True)
    for i, x in enumerate(ims): x.save(f'{OUT}/{k}_{seed}_{i:02d}.png')
a = sys.argv[1:]; seed = int(a.pop(0)) if a and a[0].isdigit() else 1
with ThreadPoolExecutor(5) as ex: list(ex.map(lambda k: go(k, seed), a or list(WHAT)))
