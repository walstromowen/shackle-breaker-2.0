# The Headhunters (story/encounters/story/headhunter.js): python3 tools/art/headhunter.py   (from the repository root). All of it PixelLab's (sources/headhunter/pixellab_prompts.py), put together
# here; his fall is made by deaths.py (sources/deaths/headhunter.png), his poses by encounterPoses.py (sources/encounter_poses/headhunter).
#   sprites/headhunter/headhunter_sprite.png     on the map: rows 0-3 standing (down, right, up, left), 4-7 and 8-11 walking
#   sprites/headhunter/headhunter_portrait.png   laid out as everyone's is: rows 0-1 facing, 4-5 from behind (the same: nobody fights him), 17 frames there and 15 back, breathing
#   mapObjects/obj*.png                          the cave's mouth, his trophy rack, the prints of the beast, and what grows in the cave
#   (the beast itself on the map: sources/headhunter/beast_prompts.py, sceneFigures.py and deaths.py)
#   icons/nightmare_head.png, icons/armor.png    the trophy he asks for; the Headhunter's armour, column 9
from PIL import Image
SRC, OUT = 'tools/art/sources/headhunter/', 'frontend/src/assets/'
load = lambda p: Image.open(p).convert('RGBA')
def hard(im):
    im.putalpha(im.getchannel('A').point(lambda a: 255 if a > 127 else 0)); return im

# ---- him on the map, his feet where the madman's are, over the same soft shadow ----
madman = load(OUT + 'sprites/madman/madman_sprite.png')
def shadow(row):
    im = madman.crop((0, row * 64, 64, row * 64 + 64)); im.putalpha(im.getchannel('A').point(lambda a: a if a < 200 else 0)); return im
foot = lambda i: i.getchannel('A').point(lambda a: 255 if a > 200 else 0).getbbox()[3]
def settled(im, row, by=None):
    out = Image.new('RGBA', (64, 64)); out.paste(im, (0, foot(madman.crop((0, row * 64, 64, row * 64 + 64))) - (by or foot(im)))); return out
stand = [hard(load(f'{SRC}stand_{r}.png')) for r in range(3)]; walk = hard(load(SRC + 'walk.png'))
still, moving = Image.new('RGBA', (512, 256)), Image.new('RGBA', (512, 256))
for row, (take, mirror) in enumerate(((0, False), (1, False), (2, False), (1, True))):
    turn = (lambda i: i.transpose(Image.FLIP_LEFT_RIGHT)) if mirror else (lambda i: i)
    him = settled(turn(stand[take]), row)
    for c, sink in enumerate((0, 0, 0, 1, 1, 1, 1, 0)):
        cell = shadow(row); cell.alpha_composite(him.crop((0, 32, 64, 64)), (0, 32)); cell.alpha_composite(him.crop((0, 0, 64, 32)), (0, sink)); still.paste(cell, (c * 64, row * 64))
    frames = [walk.crop((f * 64, take * 64, f * 64 + 64, take * 64 + 64)) for f in range(1, 9)]; low = max(map(foot, frames))
    for c, im in enumerate(frames):
        cell = shadow(row); cell.alpha_composite(settled(turn(im), row, low)); moving.paste(cell, (c * 64, row * 64))
sheet = Image.new('RGBA', (512, 768))
for i, part in enumerate((still, moving, moving)): sheet.paste(part, (0, i * 256))
import os
os.makedirs(OUT + 'sprites/headhunter', exist_ok=True); sheet.save(OUT + 'sprites/headhunter/headhunter_sprite.png', optimize=True)

front = hard(load(SRC + 'front.png')); sheet = Image.new('RGBA', (2048, 1024))
for top in (0, 4):
    for i, f in enumerate([*range(17), *range(15, 0, -1)]):
        sink = round(2 * f / 16); cell = Image.new('RGBA', (128, 128)); cell.paste(front.crop((0, 64, 128, 128)), (0, 64)); cell.alpha_composite(front.crop((0, 0, 128, 64)), (0, sink))
        sheet.paste(cell, (i % 16 * 128, (top + i // 16) * 128))
sheet.save(OUT + 'sprites/headhunter/headhunter_portrait.png', optimize=True)

# ---- what stands on the map: each down to the foot of its cells ----
def drop(name, out, size=None):
    im = hard(load(f'{SRC}{name}.png')); b = im.getbbox(); w, h = size or im.size; part = im.crop(b)
    cell = Image.new('RGBA', (w, h)); cell.paste(part, ((w - part.width) // 2, h - part.height)); cell.save(f'{OUT}mapObjects/{out}.png', optimize=True)
for name, out in (('rack', 'objTrophyRack'), *((f'roots_{i}', f'objCaveRoots{i}') for i in (1, 2, 3)), *((f'fern_{i}', f'objCaveFern{i}') for i in (1, 2, 3))): drop(name, out)
drop('nest', 'objNightmareNest', (128, 64))

# ---- what grows in the cave (shared/world/generators/overgrownCaveGenerator.js) ----
def stems(name):   # (the smallest came with a strip of ground across the picture: only the mushrooms, and the line round them)
    im = hard(load(f'{SRC}{name}.png')); px = im.load(); lit = {(x, y) for y in range(32) for x in range(32) if px[x, y][3] and px[x, y][1] > 88 and px[x, y][2] > 70}
    out = Image.new('RGBA', im.size); q = out.load()
    for x, y in lit:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (0, 0)):
            a, b = x + dx, y + dy
            if 0 <= a < 32 and 0 <= b < 32 and px[a, b][3] and ((a, b) in lit or sum(px[a, b][:3]) < 150): q[a, b] = px[a, b]
    b = out.getbbox(); cell = Image.new('RGBA', (32, 32)); cell.paste(out.crop(b), ((32 - b[2] + b[0]) // 2, 30 - b[3] + b[1])); return cell
for n in (1, 2, 3):
    stems(f'glowshroom_s_{n}').save(f'{OUT}mapObjects/objGlowshroomS{n}.png', optimize=True)
    drop(f'glowshroom_m_{n}', f'objGlowshroomM{n}')
    drop(f'blooms_{n}', f'objCaveBlooms{n}')
for n in (1, 2, 3, 4):
    for name, out in (('vines', 'objCaveVines'), ('vines_w', 'objCaveVinesW')):
        im = hard(load(f'{SRC}{name}_{n}.png')); im = Image.merge('RGBA', [b.point(lambda v: min(255, round(v * 1.45)) if v > 24 else v) for b in im.split()[:3]] + [im.getchannel('A')])   # (light enough to stand out from the rock)
        im.save(f'{OUT}mapObjects/{out}{n}.png', optimize=True)   # (hung from the top of their cells)
    hard(load(f'{SRC}ivy_{n}.png')).save(f'{OUT}mapObjects/objIvyPatch{n}.png', optimize=True); hard(load(f'{SRC}lily_{n}.png')).save(f'{OUT}mapObjects/objLilyPads{n}.png', optimize=True); drop(f'plant_{n}', f'objCavePlant{n}')
for n in (1, 2): drop(f'log_{n}', f'objMossyLog{n}')
# the spring's fall, 7 cells of it: the picture's own streaks running down for ever, its four feet by turns, and the top of it lost in the dark of the roof
FH, LOOP = 224, 72; falls = [hard(load(f'{SRC}fall_{n}.png')) for n in (1, 2, 3, 4)]; body = falls[0].crop((0, 8, 64, 8 + LOOP)); tail = falls[0].crop((0, 0, 64, 8)); b = body.load()
BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
sheet = Image.new('RGBA', (64 * 8, FH))
for f in range(8):
    cell = Image.new('RGBA', (64, FH)); q = cell.load()
    for y in range(FH):
        for x in range(64):
            k = (y - f * LOOP // 8) % LOOP; p = b[x, k if (BAYER[(y % 4) * 4 + x % 4] / 16 * 20 < k or k > 20) else LOOP - 1 - k]
            fade = min(1, y / 84)
            if p[3] and BAYER[(y % 4) * 4 + x % 4] / 16 < fade * 1.6: q[x, y] = tuple(int(v * (0.35 + 0.65 * fade)) for v in p[:3]) + (235,)
    cell.alpha_composite(falls[f // 2 % 4].crop((0, 80, 64, 96)), (0, FH - 16)); sheet.paste(cell, (f * 64, 0))
sheet.save(OUT + 'mapObjects/objCaveWaterfall.png', optimize=True)

# the print: a stag's, cloven, two long toes that meet at the tip and the two dew claws behind them, pressed deep into mud, and far bigger than any stag's: two of them, one foot
# before the other, as it walks; the way it goes, turned. Drawn by hand, a letter a pixel: # the hollow, : its shallower edge, - the lip of mud pushed up behind it, which catches the light
HOOF = ["....#....#....",
        "....##..##....",
        "...:##..##:...",
        "...###..###...",
        "..:###..###:..",
        "..####..####..",
        "..####..####..",
        "..####..####..",
        "..####..####..",
        "..:###..###:..",
        "...-##..##-...",
        "....-....-....",
        "..............",
        ".##........##.",
        ".##........##.",
        ".:-........-:."]
INK = {'#': (24, 17, 12, 240), ':': (44, 33, 24, 215), '-': (122, 98, 72, 190)}
hoof = Image.new('RGBA', (14, 16))
for y, line in enumerate(HOOF):
    for x, k in enumerate(line):
        if k in INK: hoof.putpixel((x, y), INK[k])
pair = Image.new('RGBA', (32, 32)); pair.alpha_composite(hoof, (17, 0)); pair.alpha_composite(hoof, (1, 16))
sheet = Image.new('RGBA', (128, 32))
for i, angle in enumerate((0, 270, 180, 90)): sheet.alpha_composite(pair.rotate(angle), (i * 32, 0))   # up, right, down, left
sheet.save(OUT + 'mapObjects/objNightmareTracks.png', optimize=True)

# ---- icons ----
hard(load(SRC + 'head.png')).save(OUT + 'icons/nightmare_head.png', optimize=True)
sheet = load(OUT + 'icons/armor.png')
for row, part in enumerate(('mask', 'coat', 'gloves', 'breeches', 'boots')):
    sheet.paste((0, 0, 0, 0), (9 * 64, row * 64, 10 * 64, row * 64 + 64)); sheet.alpha_composite(hard(load(f'{SRC}{part}.png')), (9 * 64, row * 64))
sheet.save(OUT + 'icons/armor.png', optimize=True)
print('ok')
