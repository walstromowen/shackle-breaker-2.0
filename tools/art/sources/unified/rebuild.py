"""Every plains map object drawn again at the characters' density (the oak test, big.py: generate-with-style-v2 matched best).

For each object:
  - it is drawn at its own size in art pixels (its rollout canvas), so it is never resized after (resizing pixel art changes its density);
  - the style pictures are the heroes (the hooded stranger and the warlord, cut to fit the canvas) and the object's own approved drawing
    (picks/<oid>.png), so it keeps its design; the heroes are darkened by the map lift first (objects are drawn dark and lifted x1.3+8,
    characters are not), so after the lift they agree;
  - the options are scored: the rollout's own score (loose bits, cut off at the edge, filling its canvas), how far its cluster size and
    busyness are from the heroes', and whether it fits its frame and chart height without being resized.

    python3 rebuild.py gen [oid ...]      -> ../plains_rollout/out/<oid>_H/<n>.png
    python3 rebuild.py pick               -> ../plains_rollout/picks_house.json (the best options, or MANUAL's; trees get their best few),
                                             the picked ones cut to their canvas in out/<oid>_HF; then  python3 rollout.py install
    python3 rebuild.py sheet [group ...]  -> out/rebuild_<group>.png (today's pick first, then the new options best first, the chosen framed)
"""
import json, math, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
sys.argv, ARGS = sys.argv[:1], sys.argv[1:]
sys.path.insert(0, D)
import house as H
R = H.R
from pl import api, wait, images_of

SPR = f'{R.ROOT}/frontend/src/assets/sprites'
HEROES = [Image.open(f'{SPR}/{p}').convert('RGBA').crop((0, 0, 64, 64)) for p in
          ('hooded_stranger/hooded_stranger_sprite.png', 'warlord_hero/warlord_hero_sprite.png')]
PICKS_FILE = f'{R.D}/picks_house.json'
# the characters' density (every hero's front frame measures cluster 1.5-3.4, busy 0.55-0.81)
TARGET_C, TARGET_B = 2.2, 0.68
SKIP = {'GRASS_COVERAGE_1', 'GRASS_COVERAGE_2', 'GRASS_COVERAGE_3'}      # drawn in code (tufts.py)
# canvases other than the rollout's: the torch at its own height (on its 32 x 64 canvas it came out too tall and had to be shrunk)
GEN = {'STANDING_TORCH': (32, 40)}
# drawn twice their size and halved (big.py's B) instead: buildings that must fill their footprint, which style-v2 drew too small
HALVE = {'CRAFTING_HOUSE', 'STABLE'}
# kept as they are: the halved redraws followed them closely but came out coarser (speckled roofs, cluster 7 against today's 4.6)
KEEP = {'CRAFTING_HOUSE', 'STABLE'}
gen_of = lambda oid: GEN.get(oid, R.SPECS[oid]['gen'])
# looked at, and the score overruled: the closest to today's design, or the score's pick was wrong (cotton a dead bush, the carriage
# without wheels, the red tulips smeared, the smithy without its forge glow)
MANUAL = {'OAK_TREE_1': [12, 3, 6], 'PINE_TREE': [7, 24, 20], 'DEAD_TREE': [13, 11, 22], 'RUINED_CARRIAGE': [7], 'COTTON_PLANT': [30],
          'TULIPS_RED': [2], 'ABANDONED_HOUSE_1_LEFT': [3], 'ABANDONED_SMITHY': [8], 'TOMBSTONE': [21], 'CRAFTING_HOUSE_LEFT': [2]}
STYLE = ("crisp dark-fantasy pixel art drawn exactly like these characters: the same pixel size, a one-pixel dark outline, features a "
         "couple of pixels across, flat shading in a few tones, light from the top-left, a straight-on top-down RPG map view")

def unlift(im):
    a = np.asarray(im).astype(float).copy(); a[..., :3] = np.clip((a[..., :3] - 8) / 1.3, 0, 255)
    return Image.fromarray(a.astype(np.uint8))

def heroes_for(S):
    """the heroes cut to fit an S x S style picture"""
    figs = [h.crop(h.getbbox()) for h in HEROES]                         # 34 x 44 or so
    if S >= 72: n, fw = 2, figs[0].width
    elif S >= 48: n, fw = 1, figs[0].width
    else: n, fw = 1, S
    w = min(S, n * fw); out = Image.new('RGBA', (w, min(S, figs[0].height)))
    for i in range(n):
        f = figs[i]
        if f.width > fw: f = f.crop(((f.width - fw) // 2, 0, (f.width - fw) // 2 + fw, f.height))
        if f.height > S: f = f.crop((0, 0, f.width, S))                  # small canvases: the head and shoulders
        out.alpha_composite(f, (i * fw, 0))
    return unlift(out)

def own(oid, S):
    p = f'{R.D}/picks/{oid}.png'
    if not os.path.exists(p): return None
    im = Image.open(p).convert('RGBA'); a = np.asarray(im).copy(); a[a[..., 3] < 128, 3] = 0; im = Image.fromarray(a)
    bb = im.getbbox()
    if not bb: return None
    im = im.crop(bb)
    if im.width > S or im.height > S: im.thumbnail((S, S), Image.NEAREST)
    return im

def todo():
    return [o for o, v in R.PICKS.items() if o not in SKIP and o in R.SPECS]

def gen(oid):
    if oid in HALVE: return gen_halved(oid)
    s = dict(R.SPECS[oid], gen=gen_of(oid)); S = max(s['gen']); out = f'{R.OUT}/{oid}_H'; os.makedirs(out, exist_ok=True)
    nvar = len(R.PICKS[oid]) if isinstance(R.PICKS[oid], list) else 1
    seeds = range(1, (4 if S > 170 else 2 * nvar if S > 85 else 1) + 1)
    refs = [heroes_for(S)] + [x for x in [own(oid, S)] if x is not None]
    pal = R.PAL + [c for a in s['acc'] for c in R.ACCENT[a]]
    shape = f" The picture is {s['gen'][0]} pixels wide and {s['gen'][1]} tall; the object fills that much of it, standing at the bottom." \
        if s['gen'][0] != s['gen'][1] else ''
    n = len([f for f in os.listdir(out) if f.endswith('.png')])
    for seed in seeds:
        body = {'description': s['text'] + '.' + shape, 'style_description': STYLE, 'seed': seed, 'no_background': True,
                'target_palette': {'colors': pal, 'name': 'look17'},
                'style_images': [{'image': R.img(i), 'width': i.width, 'height': i.height} for i in refs]}
        # (the output is square, the size of the biggest style picture: pad one out to S)
        if max(max(i.size) for i in refs) < S:
            pad = Image.new('RGBA', (S, S)); r0 = refs[-1]; pad.alpha_composite(r0, ((S - r0.width) // 2, S - r0.height))
            body['style_images'][-1] = {'image': R.img(pad), 'width': S, 'height': S}
        r = api('POST', '/generate-with-style-v2', body)
        if 'background_job_id' not in r: return oid, n, str(r)[:200]
        for im in images_of(wait(r['background_job_id'])):
            n += 1; im.save(f'{out}/{n}.png')
    return oid, n, None

def gen_halved(oid):
    import big
    s = R.SPECS[oid]; W0, H0 = s['gen']; out = f'{R.OUT}/{oid}_H'; os.makedirs(out, exist_ok=True)
    st = Image.open(f'{H.OUT}/house_style.png'); ref = own(oid, 512)
    pal = R.PAL + [c for a in s['acc'] for c in R.ACCENT[a]]
    n = len([f for f in os.listdir(out) if f.endswith('.png')])
    for seed in (1, 2, 3):
        body = {'description': f"{s['text']}. The building fills the whole picture from side to side. {R.LOOK} {H.NOTE}.",
                'image_size': {'width': W0 * 2, 'height': H0 * 2}, 'no_background': True, 'seed': seed,
                'style_image': {'image': R.img(st), 'size': {'width': 128, 'height': 128}},
                'style_options': {'color_palette': False, 'outline': True, 'detail': True, 'shading': True},
                'target_palette': {'colors': pal, 'name': 'look17'},
                'reference_images': [{'image': R.img(ref), 'size': {'width': ref.width, 'height': ref.height},
                                      'usage_description': 'the building to draw again: the same layout, roof, doors and walls'}]}
        r = api('POST', '/generate-image-v2', body)
        if 'background_job_id' not in r: return oid, n, str(r)[:200]
        big.PAL = pal
        for im in images_of(wait(r['background_job_id'])):
            n += 1; big.halve(im).save(f'{out}/{n}.png')
    return oid, n, None

def fit(oid, raw):
    """the raw option as the rollout would place it on the canvas the object is drawn on: its drawn box, after the clean-up"""
    W0, H0 = gen_of(oid); S = raw.width
    if raw.size == (W0, H0): return raw
    # the square output holds the object's canvas at its bottom middle
    return raw.crop(((S - W0) // 2, S - H0, (S - W0) // 2 + W0, S)) if (W0, H0) != (S, S) else raw

def rate(oid, raw):
    im = fit(oid, raw)
    base = R.score(oid, im)
    if base <= -9: return -99, None
    full = np.asarray(raw.convert('RGBA'))[..., 3] > 128; inside = np.asarray(im.convert('RGBA'))[..., 3] > 128
    spill = 1 - inside.sum() / max(1, full.sum())                       # drawn outside its canvas: it would be cut or resized
    fr, info = R.prep(oid, im)
    if fr is None: return -99, None
    _, _, c, b = H.stats(None, im=fr)
    dens = abs(math.log(max(c, 0.5) / TARGET_C)) * 2 + abs(b - TARGET_B) * 4
    k = info.get('k', 1.0)
    # (a row or two shaved off to fit the frame is nearly harmless; a real shrink changes the density)
    return base - dens - spill * 4 - (0 if k >= 0.95 else 1.5 + abs(1 - k) * 3) - abs(1 - k) * 2, (c, b, k)

def options(oid):
    d = f'{R.OUT}/{oid}_H'
    if not os.path.isdir(d): return []
    rs = []
    for f in os.listdir(d):
        if not f.endswith('.png'): continue
        n = int(f[:-4]); raw = Image.open(f'{d}/{f}'); sc, m = rate(oid, raw)
        if m: rs.append((sc, n, m))
    return sorted(rs, reverse=True)

def pick():
    out = {}
    for oid in todo():
        if oid in KEEP: continue
        rs = options(oid)
        if not rs: continue
        nvar = len(R.PICKS[oid]) if isinstance(R.PICKS[oid], list) else 1
        ns = MANUAL[oid] if oid in MANUAL else [n for _, n, _ in rs[:nvar]]
        os.makedirs(f'{R.OUT}/{oid}_HF', exist_ok=True)              # the picked ones cut to their canvas, for the rollout to install
        for n in ns: fit(oid, Image.open(f'{R.OUT}/{oid}_H/{n}.png')).save(f'{R.OUT}/{oid}_HF/{n}.png')
        out[oid] = [[f'{oid}_HF', n] for n in ns]
        print(oid, [(n, round(sc, 2), tuple(round(x, 2) for x in m)) for sc, n, m in rs[:nvar]])
    json.dump(out, open(PICKS_FILE, 'w'), indent=1); print('->', PICKS_FILE)

def sheet(groups):
    chosen = json.load(open(PICKS_FILE)) if os.path.exists(PICKS_FILE) else {}
    hero = R.HERO
    for g in groups or list(R.GROUPS):
        rows = []
        for oid in R.GROUPS[g]:
            if oid not in todo(): continue
            rs = options(oid)
            if not rs: continue
            cur = Image.open(f'{R.OBJ}/plains17/{(R.FILE_OF.get(oid) or R.SPECS[oid]["file"]).split("/")[-1]}.png').convert('RGBA')
            cs = H.stats(None, im=cur)
            mine = {n for p, n in chosen.get(oid, [])}
            cells = [('now', cur, f'c{cs[2]:.1f} b{cs[3]:.2f}', False)]
            for sc, n, (c, b, k) in rs[:10]:
                fr, _ = R.prep(oid, fit(oid, Image.open(f'{R.OUT}/{oid}_H/{n}.png')))
                cells.append((str(n), fr, f'c{c:.1f} b{b:.2f}' + ('' if k == 1 else f' k{k}'), n in mine))
            rows.append((oid, cells))
        if not rows: continue
        cw = max(im.width for _, cs in rows for _, im, _, _ in cs) + 6
        Wd = 40 + 11 * cw; hs = [max(im.height for _, im, _, _ in cs) + 30 for _, cs in rows]
        out = Image.new('RGBA', (Wd, sum(hs) + 4), (24, 24, 26, 255)); dr = ImageDraw.Draw(out); y = 4
        for (oid, cells), h in zip(rows, hs):
            dr.text((4, y), oid, fill=(230, 220, 190)); bh = h - 22
            out.alpha_composite(R.grass(Wd, bh), (0, y + 12)); out.alpha_composite(hero, (4, y + 12 + bh - 64 + 4))
            for i, (lab, im, m, on) in enumerate(cells):
                x = 40 + i * cw; out.alpha_composite(im, (x, y + 12 + bh - im.height))
                if on: dr.rectangle((x - 2, y + 12, x + im.width + 1, y + 11 + bh), outline=(255, 210, 80))
                dr.text((x, y + 13), lab, fill=(255, 255, 255)); dr.text((x, y + 12 + bh), m, fill=(200, 220, 160))
            y += h
        out = out.resize((out.width * 2, out.height * 2), Image.NEAREST); out.save(f'{H.OUT}/rebuild_{g}.png'); print('sheet', g, out.size)

if __name__ == '__main__':
    cmd = ARGS[0] if ARGS else 'sheet'
    if cmd == 'gen':
        with ThreadPoolExecutor(8) as ex:
            for r in ex.map(gen, ARGS[1:] or todo()): print(r, flush=True)
    elif cmd == 'pick': pick()
    elif cmd == 'sheet': sheet(ARGS[1:])
