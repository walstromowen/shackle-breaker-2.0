"""THE FROZEN TOWNS of Panzeria (shared/world/frozenTowns.js), and the villages of the snowy mountains: python3 tools/art/frozenTowns.py, then python3 tools/art/deaths.py and doorSwing.py
   sources/frozen_towns/, all drawn by PixelLab:
     pz_<building>     Panzeria's own houses, one for each of the plains', as old as the land: log halls under wooden shakes, carved beasts crossing on the gables; or fieldstone under a timbered floor, with
                       a shield and a banner; on the same outline: the door is in the same
                       place, and each is a sheet of the same object, used in the snow (mapObjectDefinitions.js `snowy`). bu_<house>: those, burnt down
     man_, woman_      the two who still move (FROZEN_TOWNSMAN, FROZEN_TOWNSWOMAN): standing, walking (down, right, up) and, in battle, laughing (from the front, from behind); their falls are in sources/deaths
     hall, hearth, mead_table, mead_bench_1, _2, high_seat      the mead hall every village of theirs has, and what stands in it (shared/world/generators/meadHallGenerator.js)
     the rest          the townsfolk frozen at their work (48 px, one drawing each, as tall as the madman), what stands in the towns, the encounters' pictures are a pose set: encounterPoses.py frozen"""
from PIL import Image
import numpy as np, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); SRC = os.path.join(ROOT, 'tools/art/sources/frozen_towns/'); A = os.path.join(ROOT, 'frontend/src/assets/')
src = lambda n: Image.open(SRC + n + '.png').convert('RGBA')
def solid(im):
    a = np.array(im); a[a[..., 3] < 128] = 0; a[a[..., 3] >= 128, 3] = 255; return Image.fromarray(a)
def stand(im, w, h):
    """on the bottom of a w x h picture, in its middle"""
    im = solid(im); im = im.crop(im.getbbox()); out = Image.new('RGBA', (w, h)); out.alpha_composite(im, ((w - im.width) // 2, h - im.height - 1)); return out
def save(im, path): os.makedirs(os.path.dirname(A + path), exist_ok=True); im.save(A + path, optimize=True)

def scorched(im):
    """burnt: what PixelLab left of the bare wood's colour goes nearly to coal, the snow on it stays"""
    a = np.array(im.convert('RGBA')).astype(float); rgb = a[..., :3]; lum = rgb @ [0.3, 0.59, 0.11]; snow = (lum > 130) & (rgb[..., 2] >= rgb[..., 0] - 6)
    rgb[~snow] = (rgb * 0.5 + lum[..., None] * 0.14)[~snow]; a[..., :3] = np.clip(rgb, 0, 255); return Image.fromarray(a.astype('uint8'))
def unlit(im):
    """a smithy whose forge went out: no glow behind its window"""
    a = np.array(im.convert('RGBA')); r, g, b = (a[..., i].astype(int) for i in range(3)); glow = (r > 150) & (r - b > 90); a[glow] = (26, 22, 24, 255); return Image.fromarray(a)
def burning(hearth):
    """the hearth with a fire on its logs: the campfire's own flames (32 frames), three of them side by side, each at another moment; the snow on it gone"""
    fire = Image.open(A + 'mapObjects/objCampfire.png').convert('RGBA'); a = np.array(hearth); snow = (a[..., :3].min(2) > 120) & (a[..., 3] > 0); snow[44:] = False; a[snow] = (70, 52, 40, 255); base = Image.fromarray(a)
    out = Image.new('RGBA', (96 * 32, 64))
    for f in range(32):
        cell = base.copy()
        for x, y, at in ((38, 14, 0), (64, 14, 19), (51, 19, 10)):
            c = np.array(fire.crop(((f + at) % 32 * 32, 0, (f + at) % 32 * 32 + 32, 32))); r, g, b = (c[..., i].astype(int) for i in range(3)); c[(r - b < 60) | (r < 130)] = 0   # (its flames, without its stones and wood)
            cell.alpha_composite(Image.fromarray(c), (x - 8, y))
        out.paste(cell, (f * 96, 0))
    return out

def grounded(im):
    """a building stands on the bottom of its picture, in the middle (the front views already do, and their doors have to stay where they are)"""
    im = solid(im); x0, _, x1, y1 = im.getbbox(); out = Image.new('RGBA', im.size); out.alpha_composite(im.crop((x0, 0, x1, y1)), ((im.width - x1 + x0) // 2, im.height - y1)); return out

def walker(who):
    """their sheet on the map, laid out as the madman's: rows 0-3 standing (down, right, up, left), 4-7 and 8-11 walking; and in battle: rows 0-1 facing, 4-5 from behind"""
    madman = Image.open(A + 'sprites/madman/madman_sprite.png').convert('RGBA'); stand_, walk = src(who + '_stand'), src(who + '_walk')
    def shadow(row):
        im = madman.crop((0, row * 64, 64, row * 64 + 64)); im.putalpha(im.getchannel('A').point(lambda a: a if a < 200 else 0)); return im
    foot = lambda i: i.getchannel('A').point(lambda a: 255 if a > 200 else 0).getbbox()[3]
    sheet = Image.new('RGBA', (512, 768))
    for row, (take, mirror) in enumerate(((0, False), (1, False), (2, False), (1, True))):
        floor = foot(madman.crop((0, row * 64, 64, row * 64 + 64))); turn = lambda im: im.transpose(Image.FLIP_LEFT_RIGHT) if mirror else im
        still = turn(solid(stand_.crop((take * 64, 0, take * 64 + 64, 64)))); d = floor - foot(still)
        for c, sink in enumerate([0, 0, 0, 1, 1, 1, 1, 0]):
            cell = shadow(row); cell.alpha_composite(still.crop((0, 40, 64, 64 - max(0, d))), (0, 40 + d)); cell.alpha_composite(still.crop((0, 0, 64, 40)), (0, sink + d)); sheet.paste(cell, (c * 64, row * 64))
            cell = shadow(row); cell.alpha_composite(turn(solid(walk.crop((c * 64 + 64, take * 64, c * 64 + 128, take * 64 + 64)))), (0, max(0, d)))
            for top in (4, 8): sheet.paste(cell, (c * 64, (top + row) * 64))
    save(sheet, f'sprites/frozen_towns{who}/frozen_towns{who}_sprite.png')
    loops = src(who + '_loops'); sheet = Image.new('RGBA', (2048, 1024))
    for view, top in enumerate((0, 4)):
        for i, f in enumerate([*range(17), *range(15, 0, -1)]): sheet.paste(solid(loops.crop((f * 128, view * 128, f * 128 + 128, view * 128 + 128))), (i % 16 * 128, (top + i // 16) * 128))
    save(sheet, f'sprites/frozen_towns{who}/frozen_towns{who}_portrait.png')

if __name__ == '__main__':
    for n in sorted(os.listdir(SRC)):
        k = n[:-4]; name = ''.join(p.capitalize() for p in k.split('_'))
        if k.startswith(('man_', 'woman_')): continue
        if k == 'pz_AbandonedSmithy': save(unlit(solid(src(k))), 'mapObjects/objAbandonedSmithySnow.png')
        elif k.startswith('pz_'): save(solid(src(k)) if not k.endswith(('Left', 'Right')) else grounded(src(k)), f'mapObjects/obj{k[3:]}Snow.png')
        elif k == 'hall': save(solid(src(k)), 'mapObjects/objMeadHall.png')
        elif k == 'hearth': save(stand(src(k), 96, 64), 'mapObjects/objMeadHearth.png'); save(burning(stand(src(k), 96, 64)), 'mapObjects/objMeadHearthLit.png')
        elif k == 'mead_table': save(stand(src(k), 96, 64), 'mapObjects/objMeadTable.png')
        elif k.startswith('mead_bench'): save(stand(src(k), 96, 32), f'mapObjects/objMeadBench{k[-1]}.png')
        elif k == 'high_seat': save(stand(src(k), 96, 64), 'mapObjects/objHighSeat.png')
        elif k.startswith('bu_'): save(scorched(solid(src(k)) if not k.endswith(('Left', 'Right')) else grounded(src(k))), f'mapObjects/objBurnt{k[3:]}.png')
        elif k == 'wood': save(stand(src(k), 64, 64), 'mapObjects/objFirewoodStack.png')
        elif k == 'feast': save(stand(src(k), 96, 64), 'mapObjects/objFrozenFeast.png')
        elif k == 'board': save(stand(src(k), 64, 64), 'mapObjects/objNoticeBoardSnow.png')
        elif k == 'pole': save(stand(src(k), 64, 128), 'mapObjects/objFestivalPole.png')
        elif k == 'block': save(stand(src(k), 32, 32), 'mapObjects/objCarvedBlock.png')
        else: save(stand(src(k), 64, 64), f'mapObjects/objFrozen{name}.png')
    # both houses open with the same door (doorSwing.py objHouseDoorWoodenSnow): the log house's leaf hangs in the stone one too
    stone = Image.open(A + 'mapObjects/objAbandonedStoneHouseSnow.png').convert('RGBA'); stone.paste(Image.open(A + 'mapObjects/objAbandonedHouse1Snow.png').convert('RGBA').crop((70, 123, 90, 159)), (70, 123))
    save(stone, 'mapObjects/objAbandonedStoneHouseSnow.png')
    for who in ('man', 'woman'): walker(who)
