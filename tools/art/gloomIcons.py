"""The plain sets of armour as their wearers have them on (iron: the legionary, leather: the hooded stranger, cloth: the magic addict), and the three herbs, their tonics
and the tulips, gloomier: from tools/art/sources/gloom (PixelLab: pixellab_prompts.py there) into icons/armor.png, icons/consumables.png and the map objects.
Run tools/art/recipeIcons.py after it: the recipes show these icons.
    python3 tools/art/gloomIcons.py"""
import colorsys
from PIL import Image
A, SRC = 'frontend/src/assets/', 'tools/art/sources/gloom/'
load = lambda p: Image.open(p).convert('RGBA')

def tone(im, sat=1, gain=1, lift=0):
    """hard edges; colours duller (sat), lighter or darker (gain), and everything but the outline raised a little (lift: the near-black leather on the dark bag)"""
    im = im.copy(); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 128: px[x, y] = (0, 0, 0, 0); continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if v > 0.09: v = min(1, v * gain + lift)
            px[x, y] = tuple(round(c * 255) for c in colorsys.hsv_to_rgb(h, min(1, s * sat), v)) + (255,)
    return im

def put(sheet, im, c, r): sheet.paste(im, (c * 64, r * 64))

def main():
    armor = load(A + 'icons/armor.png')
    SETS = (('cloth', 1, ('hood', 'robe', 'gloves', 'pants', 'shoes'), {}), ('leather', 2, ('helmet', 'armor', 'bracers', 'leggings', 'boots'), {'gain': 1.2, 'lift': 0.05}), ('iron', 3, ('helmet', 'armor', 'gauntlets', 'greaves', 'boots'), {}))
    for name, col, parts, t in SETS:
        for row, part in enumerate(parts): put(armor, tone(load(f'{SRC}{name}_{part}.png'), **t), col, row)
    armor.save(A + 'icons/armor.png', optimize=True)

    things = load(A + 'icons/consumables.png')
    HERBS = (('healing', {'sat': 0.85, 'gain': 0.82}), ('invigorating', {'sat': 0.85, 'gain': 0.9}), ('illuminating', {'gain': 1.25, 'lift': 0.04}))
    for col, (name, t) in enumerate(HERBS):
        put(things, tone(load(f'{SRC}{name}_herb.png'), **t), col, 0); put(things, tone(load(f'{SRC}{name}_tonic.png')), col, 1)
    things.save(A + 'icons/consumables.png', optimize=True)

    def plant(name, obj, **t):   # a 32 px map object, standing where the old ones stood
        p = tone(load(f'{SRC}{name}.png'), **t); b = p.getbbox(); out = Image.new('RGBA', (32, 32))
        out.paste(p.crop(b), ((32 - (b[2] - b[0])) // 2, 30 - (b[3] - b[1]))); out.save(f'{A}mapObjects/obj{obj}.png', optimize=True)
    for name, t in (('healing', {}), ('invigorating', {'gain': 1.1}), ('illuminating', {'sat': 1.3, 'gain': 1.5, 'lift': 0.06})): plant(f'map_{name}_herb', f'{name.title()}Herb', **t)
    plant('tulips_red', 'TulipsRed'); plant('tulips_white', 'TulipsWhite', gain=0.9); plant('tulips_orange', 'TulipsOrange', sat=0.75, gain=0.82)

if __name__ == '__main__': main()
