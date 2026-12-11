"""Scale audit: every map object's drawn height against the scale chart, beside the player.

The chart: the player is 40 px tall (1.8 m), so 22 px a metre for everything a person could stand next to (up to 3 m); above that the
height is compressed by half (66 px + 11 px a metre over 3 m), as top-down games do, so houses and trees still fit on screen.
A tile is 32 px (about 1.45 m). Flat things (rugs, tracks, traps, bodies) are not measured.
    python3 scale_audit.py <defs.json>   -> pilot/scale_audit.png, pilot/scale_audit.txt
"""
import sys, os, re, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from objfx import strip_painted_shadow, strip_ground
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(f'{D}/../../../..'); A = f'{ROOT}/frontend/src/assets'
PX_M = 22.0
def chart_px(m): return m * PX_M if m <= 3 else 3 * PX_M + (m - 3) * PX_M / 2
# real heights in metres, first match wins (None = flat, not measured)
SIZES = [
    (r'RUG|DOORMAT|TRACKS|TRAP_|FALLEN_SOLDIER|SKELETON|AFTERMATH|SAND_PLATE$|STRANGER_MARK|GRASS_COVERAGE|BLIGHT_GRASS|BONE_PILE|STICK|SAND_DUNE|_DOOR|HATCH|EXIT|STAIRS|GATEWAY|CAPE_SCRAP|SMALL_ROCKS|FLINT', None),
    (r'PINE_TREE', 9), (r'OAK_TREE', 8), (r'DEAD_TREE', 6), (r'STUMP', 0.5),
    (r'CASTLE_HOUSE|CASTLE_TOWNHOUSE|CASTLE_ARMORY|CASTLE_KEEP', 10), (r'OUTPOST_TOWER|FORT_TOWER', 8), (r'TREBUCHET', 7), (r'OUTPOST_GATE', 5),
    (r'HOUSE|SMITHY|STABLE|WORKSHOP', 6), (r'OBELISK', 3.5), (r'SAND_PILLAR', 3), (r'PALISADE', 3),
    (r'LANTERN', 1.2), (r'COMMAND_TENT|CRAFT_TENT', 4), (r'SAND_CASTLE', 15), (r'FORT_GATE', 5), (r'MYSTERIOUS_ALTAR', 2.2),
    (r'MARKET_STALL', 2.6), (r'WAYPOINT', 2.5), (r'OUTPOST_TENT|FORT_TENT', 3), (r'TENT', 2.6), (r'SAND_STATUE|SAND_KING', 2.5), (r'MARKET_WELL', 2.0), (r'BALLISTA', 2.0),
    (r'CARRIAGE', 2.2), (r'BOOKSHELF|WARDROBE', 2.0), (r'SCARECROW', 2.0), (r'MEDIUM_CACTUS', 2.0), (r'STANDING_TORCH', 1.8), (r'DEER', 1.6),
    (r'FORGE', 1.6), (r'FIREPLACE|CANDELABRA', 1.5), (r'SAND_THRONE', 1.6), (r'BARRICADE', 1.4), (r'MAULWURF', 4), (r'HALLS_BOILER|HALLS_TIGER', 2.6),
    (r'HALLS_GEARS', 2.2), (r'HALLS_(VALVE|GAUGE)', 1.5), (r'HALLS_BRAZIER|OUTPOST_BRAZIER|BRAZIER', 1.2), (r'FENCE', 1.2), (r'ALTAR', 1.2),
    (r'STONE_BANKER', 1.3), (r'WEAPON_RACK', 1.6), (r'BANNER', 2.5), (r'LANTERN', 1.6), (r'SAND_BLOCK|SAND_PLATE_BLOCK', 1.4),
    (r'ENCHANTERS|COUNTER|BENCH|CHAIR|LEVER|RESET', 1.0), (r'TOMBSTONE|GRAVESTONE|GRAVE', 1.0), (r'BARREL', 1.0), (r'WHEAT', 1.0),
    (r'BOULDER|DEPOSIT|SLAG', 1.0), (r'CRATE_SACK', 0.9), (r'COTTON', 0.9), (r'CRATE|CHEST|ANVIL|TABLE', 0.8), (r'SMALL_CACTUS', 0.8),
    (r'WHEELBARROW', 0.8), (r'POTTED', 0.8), (r'SACKS', 0.7), (r'CAMPFIRE', 0.6), (r'STOOL', 0.5), (r'HERB|ALOE|PLANT', 0.5), (r'TULIPS', 0.4),
    (r'SKULL', 0.3), (r'BED', None),
]
def real_m(oid):
    for pat, m in SIZES:
        if re.search(pat, oid): return m, True
    return None, False

def measure(d):
    im = Image.open(f"{A}/{d['file'].split('/', 1)[1] if d['file'].startswith('mapObjects') else d['file']}".replace('mapObjects', 'mapObjects', 1)) if False else Image.open(f"{A}/{d['file']}")
    fw, fh = d['w'] * 32, d['h'] * 32
    fr = im.convert('RGBA').crop((d['sx'] * 32, 0, d['sx'] * 32 + fw, fh))
    fr = strip_ground(strip_painted_shadow(fr)[0])[0]
    a = np.asarray(fr)[..., 3] > 24
    ys = np.nonzero(a.any(1))[0]
    if not len(ys): return fr, 0
    return fr, int(ys[-1] - ys[0] + 1)

if __name__ == '__main__':
    defs = json.load(open(sys.argv[1]))
    rows, seen, unknown = [], set(), []
    for oid, d in defs.items():
        if d['character'] or d['file'] in seen: continue
        m, known = real_m(oid)
        if not known: unknown.append(oid); continue
        if m is None: continue
        seen.add(d['file'])
        fr, hpx = measure(d)
        if not hpx: continue
        rows.append((hpx / chart_px(m), oid, hpx, round(chart_px(m)), m, fr))
    rows.sort(key=lambda r: r[0])
    with open(f'{D}/pilot/scale_audit.txt', 'w') as f:
        f.write('ratio  object  drawn_px  chart_px  metres\n')
        for r, oid, h, c, m, _ in rows: f.write(f'{r:5.2f}  {oid:32s} {h:4d} {c:4d}  {m}\n')
        f.write('\nnot in the chart: ' + ', '.join(unknown) + '\n')
    # the lineup: the player beside each flagged object, bottoms on one line, at 2x
    hero = Image.open(f'{A}/sprites/hooded_stranger/hooded_stranger_sprite.png').convert('RGBA').crop((0, 0, 64, 64)).crop((10, 8, 54, 56))
    flag = [r for r in rows if r[0] < 0.75 or r[0] > 1.33]
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10)
    cells = []
    for r, oid, h, c, m, fr in flag:
        bb = fr.getbbox(); o = fr.crop(bb)
        # the chart height drawn as a bracket, so you see how tall it should be
        W = hero.width + o.width + 20; H = max(o.height, c, hero.height) + 26
        cell = Image.new('RGBA', (max(W, 110), H), (58, 60, 64, 255)); dd = ImageDraw.Draw(cell)
        base = H - 24
        cell.alpha_composite(hero, (2, base - hero.height + 3))
        cell.alpha_composite(o, (hero.width + 6, base - o.height))
        bx = hero.width + 8 + o.width; dd.line([(bx, base), (bx, base - c)], fill=(90, 220, 120), width=2); dd.line([(bx - 3, base - c), (bx + 3, base - c)], fill=(90, 220, 120), width=2)
        col = (255, 120, 110) if r > 1 else (120, 170, 255)
        dd.text((2, base + 2), f'{oid[:18]}', fill=(230, 230, 230), font=font); dd.text((2, base + 12), f'x{r:.2f}  ({m} m)', fill=col, font=font)
        cells.append(cell)
    Wmax = 1500; x = y = rh = 0; sheet = Image.new('RGBA', (Wmax, 6000), (28, 28, 30, 255))
    for c in cells:
        if x + c.width > Wmax: x = 0; y += rh + 6; rh = 0
        sheet.alpha_composite(c, (x, y)); x += c.width + 6; rh = max(rh, c.height)
    sheet = sheet.crop((0, 0, Wmax, y + rh))
    sheet.resize((sheet.width * 2 // 2, sheet.height * 2 // 2)).save(f'{D}/pilot/scale_audit.png')
    print(len(rows), 'measured;', len(flag), 'off by more than a third;', len(unknown), 'not in the chart')
