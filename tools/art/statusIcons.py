# tools/art/statusIcons.py: python3 tools/art/statusIcons.py   (from the repository root)
# The sheet of status icons, frontend/src/assets/icons/status_effects.png: cells of 32 px, the size a status is shown at (frontend/src/ui/statusIcon.js), one for
# each status, in the order below, 8 to a row. Each is a PixelLab picture made at that size (generate-image-v2, 32 px), sources/status_icons/<status>.png.
# Prints the cells for statusEffectDefinitions.js.
from PIL import Image, ImageDraw
D, SHEET, N = 'tools/art/sources/status_icons/', 'frontend/src/assets/icons/status_effects.png', 32
ORDER = '''poison bleed frozen burn thorns trap_set living_bomb wet
fogbound sandblasted snowbound eye_of_the_storm slowed knocked_down recharging bound
paralyzed blessed fortified vulnerable enraged weakened attuned suppressed
enlightened dimmed evasive exposed second_wind drawing_insight bear_form severed
flying incorporeal'''.split()
LIFT = dict(dimmed=1.55, weakened=1.35, evasive=1.4, severed=1.35, trap_set=1.2)   # (the darkest, lifted off the dark plate they are shown on; their outlines stay)


def art(name):
    if name == 'suppressed':   # Attuned's three elements, gone grey, struck through
        im = art('attuned')
        px = im.load()
        for y in range(N):
            for x in range(N):
                r, g, b, a = px[x, y]
                v = (r * 3 + g * 5 + b * 2) / 10 * 0.62
                px[x, y] = (round(v * 0.86), round(v * 0.86), round(v * 1.12), a)
        d = ImageDraw.Draw(im)
        d.line((5, 27, 27, 5), fill=(20, 8, 12, 255), width=5)
        d.line((6, 26, 26, 6), fill=(196, 44, 48, 255), width=2)
        return im
    im = Image.open(f'{D}{name}.png').convert('RGBA')
    assert im.size == (N, N), name
    im.putalpha(im.getchannel('A').point(lambda a: 255 if a > 127 else 0))
    if name in LIFT:
        px, k = im.load(), LIFT[name]
        for y in range(N):
            for x in range(N):
                r, g, b, a = px[x, y]
                if a and max(r, g, b) > 40:
                    px[x, y] = (min(255, round(r * k)), min(255, round(g * k)), min(255, round(b * k)), a)
    return im


sheet = Image.new('RGBA', (8 * N, (len(ORDER) + 7) // 8 * N))
for i, name in enumerate(ORDER):
    sheet.paste(art(name), (i % 8 * N, i // 8 * N))
    print(name, i % 8, i // 8)
sheet.save(SHEET, optimize=True)
