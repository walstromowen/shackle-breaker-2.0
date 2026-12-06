# tools/art/catacombEncounterArt.py: python3 tools/art/catacombEncounterArt.py   (from the repository root)
# The catacombs' encounter pictures, drawn by PixelLab (generate-with-style-v2, the game's own encounter art for its style: the mysterious altar, the
# old gravestone, the treasure chest; the Infernus Sentinel's portrait for the statue) and kept as options in tools/art/sources/catacomb/
# (<scene>_opt<n>.png, 128 px, transparent). PICK says which option goes into each cell; tools/art/sources/catacomb_options.png shows them all.
#   icons/encounters/catacomb_traps.png  (story/encounters/catacombTraps.js)   (2,1) the blades drop  (3,1) dashed through  (0,2) the blade strikes
#   icons/encounters/catacomb_depths.png (story/encounters/catacombDepths.js)  (0,0) the locked vault door  (1,0) the vault open  (2,0) the Sentinel in
#                                                                            the dark  (3,0) the Sentinel broken  (0,1) the vault's two guards rise
from PIL import Image, ImageDraw
SRC = 'tools/art/sources/catacomb/'
ENC = 'frontend/src/assets/icons/encounters/'
PICK = {'axes_drop': 3, 'axes_dash': 1, 'axes_strike': 1, 'door_locked': 4, 'door_open': 1, 'guards': 3, 'sent_dark': 4, 'sent_broken': 1}
CELLS = {
    'catacomb_traps.png': {'axes_drop': (2, 1), 'axes_dash': (3, 1), 'axes_strike': (0, 2)},
    'catacomb_depths.png': {'door_locked': (0, 0), 'door_open': (1, 0), 'sent_dark': (2, 0), 'sent_broken': (3, 0), 'guards': (0, 1)},
}
for sheet, cells in CELLS.items():
    im = Image.open(ENC + sheet).convert('RGBA')
    for scene, (c, r) in cells.items():
        art = Image.open(f'{SRC}{scene}_opt{PICK[scene]}.png').convert('RGBA').resize((128, 128), Image.NEAREST)
        im.paste((0, 0, 0, 0), (c * 128, r * 128, c * 128 + 128, r * 128 + 128))
        im.paste(art, (c * 128, r * 128), art)
    im.save(ENC + sheet, optimize=True)
# the option sheet: a row per scene, the one in use marked
names = list(PICK)
out = Image.new('RGBA', (4 * 136 + 120, len(names) * 150), (52, 52, 56, 255))
d = ImageDraw.Draw(out)
for y, n in enumerate(names):
    d.text((6, y * 150 + 60), n, fill=(230, 230, 230))
    for k in range(1, 5):
        a = Image.open(f'{SRC}{n}_opt{k}.png').convert('RGBA')
        x = 120 + (k - 1) * 136
        out.paste(a, (x, y * 150 + 14), a)
        d.text((x + 2, y * 150 + 1), f'{k}' + ('  IN USE' if PICK[n] == k else ''), fill=(255, 210, 90) if PICK[n] == k else (200, 200, 200))
out.save('tools/art/sources/catacomb_options.png')
print('ok')
