"""The plain sets of armour (iron: as the legionary has it on, tattered: as the magic addict has, cloth: faded blue, leather: hard, riveted and sewn up again), and the three
herbs, their tonics, the tulips, the cotton and the wheat, gloomy, with a few specks left of the colour they once had: from tools/art/sources/gloom (PixelLab:
pixellab_prompts.py there) into icons/armor.png, icons/consumables.png, icons/materials.png and the map objects.
Run tools/art/recipeIcons.py after it: the recipes show these icons.
    python3 tools/art/gloomIcons.py"""
import colorsys
from PIL import Image
A, SRC = 'frontend/src/assets/', 'tools/art/sources/gloom/'
load = lambda p: Image.open(p).convert('RGBA')

def tone(im, sat=1, gain=1, lift=0, hue=None, hold=1):
    """hard edges; colours duller (sat), lighter or darker (gain), and everything but the outline raised a little (lift: the near-black leather on the dark bag);
    hue, 0..1: what has a colour near it has just that one (the parts of a set, drawn apart, in one cloth); hold: no colour stronger than this"""
    im = im.copy(); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 128: px[x, y] = (0, 0, 0, 0); continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if hue is not None and s > 0.06 and abs(h - hue) < 0.17: h = hue
            if v > 0.09: v = min(1, v * gain + lift)
            px[x, y] = tuple(round(c * 255) for c in colorsys.hsv_to_rgb(h, min(hold, s * sat), v)) + (255,)
    return im

def specks(im, colour, n, near=0.09, size=1):
    """`n` specks of `colour`, its old bright one, scattered over what still has something of it (pixels of nearly its hue; for white, the pale ones), well apart"""
    im = im.copy(); px = im.load(); h0, s0, _ = colorsys.rgb_to_hsv(*(c / 255 for c in colour)); spots = []
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a: continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if (v > 0.5 if s0 < 0.2 else v > 0.16 and s > 0.15 and min(abs(h - h0), 1 - abs(h - h0)) < near): spots.append((-v + ((x * 7919 + y * 104729) % 97) / 97 * 0.5, x, y))
    spots.sort(); took = []; apart = im.width / (2.2 * n ** 0.5)
    for _, x, y in spots:
        if len(took) == n: break
        if any((x - a) ** 2 + (y - b) ** 2 < apart ** 2 for a, b in took): continue
        took.append((x, y)); px[x, y] = colour + (255,)
        if size > 1:   # (the bigger drawing: with a softer one beside it)
            for dx, dy in ((1, 0), (0, 1), (-1, 0)):
                if 0 <= x + dx < im.width and 0 <= y + dy < im.height and px[x + dx, y + dy][3] and sum(px[x + dx, y + dy][:3]) > 90: px[x + dx, y + dy] = tuple((c * 3 + o) // 4 for c, o in zip(colour, px[x + dx, y + dy][:3])) + (255,); break
    return im

def put(sheet, im, c, r): sheet.paste(im, (c * 64, r * 64))
RED, GREEN, VIOLET, WHITE, ORANGE, GOLD = (232, 32, 52), (96, 214, 62), (134, 82, 255), (255, 252, 244), (255, 132, 32), (255, 208, 74)

def main():
    armor = load(A + 'icons/armor.png')
    LEATHER = {'armor': {'sat': 0.72, 'gain': 1.12, 'lift': 0.03}, 'helmet': {'sat': 0.62, 'gain': 0.95}, 'bracers': {'gain': 1.1, 'lift': 0.03, 'hue': 0.03}, 'leggings': {'sat': 0.85, 'gain': 1.15, 'lift': 0.03, 'hue': 0.03}, 'boots': {'sat': 1.25, 'gain': 1.15, 'lift': 0.03, 'hue': 0.035}}
    BLUE = {'hue': 0.595, 'hold': 0.42}   # (the leather and the cords of it stay as they are)
    CLOTH = {'hood': {'gain': 0.84, 'sat': 0.95}, 'robe': {'gain': 0.88, 'sat': 1}, 'gloves': {'gain': 0.84, 'sat': 0.95}, 'pants': {'gain': 0.95, 'sat': 1.1}, 'shoes': {'gain': 0.95, 'sat': 1.1}}
    SETS = (('tattered', 0, ('hood', 'robe', 'gloves', 'pants', 'shoes'), {}), ('cloth', 1, ('hood', 'robe', 'gloves', 'pants', 'shoes'), {k: {**BLUE, **t} for k, t in CLOTH.items()}),
            ('leather', 2, ('helmet', 'armor', 'bracers', 'leggings', 'boots'), LEATHER), ('iron', 3, ('helmet', 'armor', 'gauntlets', 'greaves', 'boots'), {}))
    for name, col, parts, t in SETS:
        for row, part in enumerate(parts): put(armor, tone(load(f'{SRC}{name}_{part}.png'), **t.get(part, {})), col, row)
    armor.save(A + 'icons/armor.png', optimize=True)

    things = load(A + 'icons/consumables.png')
    HERBS = (('healing', {'sat': 0.85, 'gain': 0.82}, RED), ('invigorating', {'sat': 0.85, 'gain': 0.9}, GREEN), ('illuminating', {'gain': 1.25, 'lift': 0.04}, VIOLET))
    for col, (name, t, old) in enumerate(HERBS):
        put(things, specks(tone(load(f'{SRC}{name}_herb.png'), **t), old, 9, 0.14, 2), col, 0); put(things, specks(tone(load(f'{SRC}{name}_tonic.png')), old, 5, 0.1), col, 1)
    things.save(A + 'icons/consumables.png', optimize=True)

    stuff = load(A + 'icons/materials.png')
    put(stuff, specks(tone(load(SRC + 'cotton.png'), gain=0.88), WHITE, 5, size=2), 4, 0); put(stuff, specks(tone(load(SRC + 'wheat.png'), sat=0.8, gain=0.9), GOLD, 10, 0.1, 2), 3, 2)
    stuff.save(A + 'icons/materials.png', optimize=True)

    def plant(name, obj, old, n=5, near=0.14, low=30, **t):   # a 32 px map object, standing where the old ones stood
        p = specks(tone(load(f'{SRC}{name}.png'), **t), old, n, near); b = p.getbbox(); out = Image.new('RGBA', (32, 32))
        out.paste(p.crop(b), ((32 - (b[2] - b[0])) // 2, low - (b[3] - b[1]))); out.save(f'{A}mapObjects/obj{obj}.png', optimize=True)
    for name, old, t in (('healing', RED, {}), ('invigorating', GREEN, {'gain': 1.1}), ('illuminating', VIOLET, {'sat': 1.3, 'gain': 1.5, 'lift': 0.06})): plant(f'map_{name}_herb', f'{name.title()}Herb', old, **t)
    plant('tulips_red', 'TulipsRed', RED, 3, 0.06); plant('tulips_white', 'TulipsWhite', WHITE, 3, gain=0.9); plant('tulips_orange', 'TulipsOrange', ORANGE, 3, 0.05, sat=0.75, gain=0.82)
    plant('map_cotton', 'CottonPlant', WHITE, 4, low=32, gain=0.9); plant('map_wheat', 'WheatPlant', GOLD, 6, 0.1, low=32, sat=0.95, gain=1.1)

if __name__ == '__main__': main()
