# tools/art/deerSprite.py: python3 tools/art/deerSprite.py   (from the repository root)
# The wild deer's overworld sheet (mapObjectDefinitions.js DEER), laid out as every character's is: 8 frames of 64 px across, rows idle, walk, run,
# each facing down, right, up, left. Drawn by PixelLab: one deer beside the dog and the bear (generate-image-v2), turned to its other sides
# (generate-8-rotations-v3), then walking and lowering its head to graze (animate-with-text-v3). sources/deer/deer_frames.png holds those, 9 frames
# a row: walk E, S, N, graze E, S, N; it faces left as it faces right, mirrored.
#   the walk's rows   its eight steps (the run's are the same)
#   the idle's rows   0 head up, 1-4 the head going down, 5-7 grazing: played in the order of DEER's `character.idle`
# It stands on row 60 of its cell, antlers and all being too tall to stand on the others' 52 (DEER's `character.frame.feetPad`).
from PIL import Image, ImageDraw
C, FEET = 64, 60
src = Image.open('tools/art/sources/deer/deer_frames.png').convert('RGBA')
WALK, GRAZE = {'E': 0, 'S': 1, 'N': 2}, {'E': 3, 'S': 4, 'N': 5}

def frame(row, i):
    f = src.crop((i * C, row * C, i * C + C, row * C + C))
    f.putalpha(f.getchannel('A').point(lambda a: 255 if a > 127 else 0))
    b = f.getbbox()
    out = Image.new('RGBA', (C, C))
    out.alpha_composite(f.crop(b), (b[0], min(C - (b[3] - b[1]), max(0, FEET - (b[3] - b[1])))) if row >= 3 or b[3] >= FEET - 1 else (b[0], b[1]))
    return out

def cell(row, i, side, flip):
    f = frame(row, i)
    if flip: f = f.transpose(Image.FLIP_LEFT_RIGHT)
    out = Image.new('RGBA', (C, C)); w = 17 if side else 9
    ImageDraw.Draw(out).ellipse((32 - w, FEET - 3, 32 + w, FEET + 3), fill=(8, 6, 10, 88))
    out.alpha_composite(f)
    return out

sheet = Image.new('RGBA', (8 * C, 12 * C))
for d, (way, flip) in enumerate([('S', False), ('E', False), ('N', False), ('E', True)]):
    for i in range(8):
        sheet.paste(cell(GRAZE[way], [0, 2, 3, 4, 5, 6, 7, 8][i], way == 'E', flip), (i * C, d * C))
        for block in (4, 8): sheet.paste(cell(WALK[way], i + 1, way == 'E', flip), (i * C, (block + d) * C))
sheet.save('frontend/src/assets/sprites/deer/deer_sprite.png', optimize=True)
print('ok')
