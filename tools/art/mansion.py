# Darius's mansion in the middle of Vicus Paludis (PALUDIS_MANSION, 12 x 11 tiles) and its door, whose leaves swing in (PALUDIS_MANSION_DOOR: 4 frames of 2 x 3 tiles, cut out of the
# mansion's own picture). Drawn by PixelLab (sources/mansion/pixellab_prompts.py).   python3 tools/art/mansion.py   (from the repository root)
from PIL import Image
OUT = 'frontend/src/assets/mapObjects/'
art = Image.open('tools/art/sources/mansion/mansion.png').convert('RGBA')
art.putalpha(art.getchannel('A').point(lambda a: 255 if a > 127 else 0))
W, H = 384, 352
house = Image.new('RGBA', (W, H)); house.paste(art, (0, H - art.getbbox()[3]))   # (its foot on the last row)
house.save(OUT + 'objPaludisMansion.png', optimize=True)
X0, Y0 = W // 2 - 32, H - 96
shut = house.crop((X0, Y0, X0 + 64, Y0 + 96))
# the opening between the jambs: 48 wide, its top an arch
LEFT, RIGHT, FOOT, SPRING = 8, 56, 96 - 7, 96 - 73 + 24
span = {}
for y in range(SPRING - 24, FOOT):
    half = 24 if y >= SPRING else int((24 ** 2 - (SPRING - y) ** 2) ** 0.5)
    if half > 1: span[y] = (32 - half, 32 + half)
sheet = Image.new('RGBA', (256, 96))
for n, f in enumerate((0, 0.38, 0.7, 0.92)):
    im = shut.copy(); px, src = im.load(), shut.load()
    if f:
        for y, (l, r) in span.items():
            for x in range(l, r):
                side = x < 32; hinge, w = (LEFT, 24 * (1 - f)) if side else (RIGHT, 24 * (1 - f))
                d = (x + 0.5 - LEFT) if side else (RIGHT - x - 0.5)
                if d < w:
                    sx = int(LEFT + d / w * 24) if side else int(RIGHT - d / w * 24 - 0.001)
                    c = src[min(max(sx, l), r - 1), y]; k = (1 - 0.45 * f) * (0.55 if w - d < 1 else 1); px[x, y] = (*(int(v * k) for v in c[:3]), 255)
                else: px[x, y] = (13, 10, 12, 255) if y < FOOT - 6 else (20, 15, 16, 255)
    sheet.paste(im, (n * 64, 0))
sheet.save(OUT + 'objPaludisMansionDoor.png', optimize=True)
print('ok')
