"""Art for the "Tracks in the Sand" quest (shared/story/encounters/codeyCape.js).

  python3 tools/art/codeyCape.py

Reads the PixelLab picks in tools/art/sources/codey_cape/ (icon.png 64 px, scene.png 128 px) and writes:
  frontend/src/assets/icons/codey_cape.png                  the Torn Black Cloth item icon (64)
  frontend/src/assets/mapObjects/objCodeyCapeScrap.png      the cloth lying in the cave (32)
  frontend/src/assets/icons/encounters/story/codey_cape.png the encounter picture (128)
  frontend/src/assets/mapObjects/objSandTracks.png          boot prints in the sand, 4 cells of 32:
                                                            walking up, right, down, left (SAND_TRACKS_* objects)
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'tools', 'art', 'sources', 'codey_cape')
ASSETS = os.path.join(ROOT, 'frontend', 'src', 'assets')


def cut_background(im):
    """The pick sits on a flat tan square: make every pixel close to the corner's colour transparent."""
    im = im.convert('RGBA')
    bg = im.getpixel((0, 0))[:3]
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2]) < 40:
                px[x, y] = (0, 0, 0, 0)
    return im


def boot_print(d, cx, cy, left):
    """One boot print, toe up, centred on (cx, cy): a dark pressed sole with a lit rim on its lower edge."""
    dark = (96, 70, 40, 120)
    deep = (80, 56, 30, 150)
    rim = (245, 222, 170, 110)
    # toe (wider) and heel (narrower), a gap between them
    d.ellipse([cx - 2, cy - 4, cx + 2, cy], fill=dark)
    d.rectangle([cx - 1, cy - 3, cx + 1, cy - 1], fill=deep)
    d.ellipse([cx - 1.5, cy + 1, cx + 1.5, cy + 4], fill=dark)
    d.point([(cx - 1, cy + 5), (cx, cy + 5), (cx + 1, cy + 5), (cx + 2, cy + 1), (cx - 2, cy + 1)], fill=rim)


def tracks_cell():
    """Two pairs of prints walking up the cell, left and right foot staggered."""
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    boot_print(d, 12, 22, True)
    boot_print(d, 20, 14, False)
    boot_print(d, 12, 6, True)
    boot_print(d, 20, 30, False)
    return im


def main():
    icon = cut_background(Image.open(os.path.join(SRC, 'icon.png')))
    icon.save(os.path.join(ASSETS, 'icons', 'codey_cape.png'))
    small = icon.resize((32, 32), Image.NEAREST)
    small.save(os.path.join(ASSETS, 'mapObjects', 'objCodeyCapeScrap.png'))

    Image.open(os.path.join(SRC, 'scene.png')).convert('RGBA').save(
        os.path.join(ASSETS, 'icons', 'encounters', 'story', 'codey_cape.png'))

    up = tracks_cell()
    sheet = Image.new('RGBA', (128, 32), (0, 0, 0, 0))
    # up, right, down, left: rotate the walking-up cell clockwise a quarter turn at a time
    for i, cell in enumerate([up, up.rotate(-90), up.rotate(180), up.rotate(90)]):
        sheet.paste(cell, (i * 32, 0))
    sheet.save(os.path.join(ASSETS, 'mapObjects', 'objSandTracks.png'))


if __name__ == '__main__':
    main()
