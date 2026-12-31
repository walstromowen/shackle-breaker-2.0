# tools/art/deerSprite.py: python3 tools/art/deerSprite.py   (from the repository root)
# The wild deer's overworld sheet (mapObjectDefinitions.js DEER), laid out as every character's is: 8 frames of 64 px across, rows idle, walk, run,
# each facing down, right, up, left. Drawn by PixelLab.
#   from the side     sources/deer/deer_frames.png, 9 frames a row: row 0 its walk, row 3 its head going down to graze, facing east (west is
#                     mirrored). One deer beside the dog and the bear (generate-image-v2), animated by animate-with-text-v3. (Its other rows, the
#                     deer from the front and behind at an angle, are no longer used.)
#   from the front    sources/deer/deer_face_on.png: that deer turned square to the viewer (edit-images-v2), row 0 its head going down to graze
#   and behind        (animate-with-text-v3), row 1 from behind (one frame). Their steps, and the grazing from behind, are made here from the
#                     standing picture, so it never turns to the side: a leg lifts (its foot drawn up, the hind leg seen behind it), then the other;
#                     the head sinks out of sight behind the rump.
#   the walk's rows   eight steps (the run's are the same)
#   the idle's rows   0 head up, 1-4 the head going down, 5-7 grazing: played in the order of DEER's `character.idle`
# It stands on row 60 of its cell, antlers and all being too tall to stand on the others' 52 (DEER's `character.frame.feetPad`).
from PIL import Image, ImageDraw, ImageEnhance
C, FEET = 64, 60
src = Image.open('tools/art/sources/deer/deer_frames.png').convert('RGBA')
face = Image.open('tools/art/sources/deer/deer_face_on.png').convert('RGBA')

def hard(f):
    f.putalpha(f.getchannel('A').point(lambda a: 255 if a > 127 else 0))
    return f

def side(row, i):
    f = hard(src.crop((i * C, row * C, i * C + C, row * C + C)))
    b = f.getbbox()
    out = Image.new('RGBA', (C, C))
    out.alpha_composite(f.crop(b), (b[0], min(C - (b[3] - b[1]), max(0, FEET - (b[3] - b[1])))) if row >= 3 or b[3] >= FEET - 1 else (b[0], b[1]))
    return out

# square to the viewer: the legs begin at row LEGS, the left one in columns 24-31, the right one in 32-39, their hooves in the last 3 rows
FOOT, LEGS, HOOF = 59, 43, 3
LIFT = [0, 3, 6, 3, 0, 0, 0, 0]                          # how far a leg is off the ground through the eight steps; the other's four later
NECK, DOWN = 32, [0, 5, 10, 15, 19, 20, 19, 20]          # from behind: what is above row NECK is the neck and head, sinking so far

def step(still, i):
    out = Image.new('RGBA', (C, C))
    lifts = [LIFT[i], LIFT[(i + 4) % 8]]
    bob = 1 if max(lifts) >= 2 else 0
    for x0, lift in zip((24, 32), lifts):
        leg = still.crop((x0, LEGS, x0 + 8, FOOT))
        if lift:                                         # the hind leg behind it, in the shade of the body
            out.alpha_composite(ImageEnhance.Brightness(leg.crop((0, 2, 8, FOOT - LEGS))).enhance(0.55), (x0, LEGS))
        thigh = FOOT - LEGS - HOOF - lift
        out.alpha_composite(leg.crop((0, 0, 8, thigh)), (x0, LEGS))
        out.alpha_composite(leg.crop((0, FOOT - LEGS - HOOF, 8, FOOT - LEGS)), (x0, LEGS + thigh))
    out.alpha_composite(still.crop((0, LEGS - 1, C, LEGS)), (0, LEGS - 1))
    out.alpha_composite(still.crop((0, bob, C, LEGS)))   # (its back rises by a row at each step)
    return out

def graze_behind(still, i):
    out = Image.new('RGBA', (C, C))
    out.alpha_composite(still.crop((0, 0, C, NECK)), (0, DOWN[i]))
    out.paste((0, 0, 0, 0), (0, LEGS - 2, C, C))
    body = still.crop((0, NECK, C, C))
    if DOWN[i]: ImageDraw.Draw(body).line((27, 0, 36, 0), fill=(12, 8, 8, 255))   # the line of its back, now that no neck stands over it
    out.alpha_composite(body, (0, NECK))
    return out

def cell(f, wide):
    out = Image.new('RGBA', (C, C)); w = 17 if wide else 9
    ImageDraw.Draw(out).ellipse((32 - w, FEET - 3, 32 + w, FEET + 3), fill=(8, 6, 10, 88))
    out.alpha_composite(f, (0, 0 if wide else FEET - FOOT))
    return out

front = [hard(face.crop((i * C, 0, i * C + C, C))) for i in range(9)]
behind = hard(face.crop((0, C, C, 2 * C)))
GRAZE = [0, 2, 3, 4, 5, 6, 7, 8]
east = [side(3, i) for i in GRAZE], [side(0, i + 1) for i in range(8)]
west = [[f.transpose(Image.FLIP_LEFT_RIGHT) for f in row] for row in east]
ways = [([front[i] for i in GRAZE], [step(front[0], i) for i in range(8)]), east, ([graze_behind(behind, i) for i in range(8)], [step(behind, i) for i in range(8)]), west]

sheet = Image.new('RGBA', (8 * C, 12 * C))
for d, (idle, walk) in enumerate(ways):
    for i in range(8):
        sheet.paste(cell(idle[i], d % 2 == 1), (i * C, d * C))
        for block in (4, 8): sheet.paste(cell(walk[i], d % 2 == 1), (i * C, (block + d) * C))
sheet.save('frontend/src/assets/sprites/deer/deer_sprite.png', optimize=True)
print('ok')
