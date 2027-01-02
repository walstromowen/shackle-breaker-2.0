# The doors swinging open (mapObjects/obj*Door.png): python3 tools/art/doorSwing.py   (from the repository root).
#
# A door is a sheet of FRAMES frames side by side, each 32 x 64, standing on its doorway cell. Only the leaf moves: it is cut from the shut door (the
# house's own picture, which has the door painted on it, or the sheet's first frame) and turned inwards on its left hinges, its free edge going away
# from us, so narrower, a little shorter and darker as it goes. Its frame (posts, lintel, step) is never touched, and behind it is the dark of the room.
# The houses' sheets are empty but for the opening (the house is drawn under them) and empty altogether while shut; the iron door and the way out
# of a house are whole pictures, kept as they are round the opening.
import numpy as np
from PIL import Image

A = 'frontend/src/assets/mapObjects/'
FRAMES, W, H = 6, 32, 64
# the sheet: the picture its leaf is on, that picture's cell (left px), the opening in the cell [left, top, right, bottom) and whether the frame round it is the sheet's
DOORS = {
    'objHouseDoorWooden': ('objAbandonedHouse1', 64, (6, 27, 26, 63), False),
    'objBlacksmithDoor': ('objAbandonedSmithy', 64, (6, 27, 26, 63), False),
    'objHouseDoorWoodenSnow': ('objAbandonedHouse1Snow', 64, (6, 27, 26, 63), False),     # (the houses of Panzeria: tools/art/frozenTowns.py)
    'objBlacksmithDoorSnow': ('objAbandonedSmithySnow', 64, (6, 27, 26, 63), False),
    'objMeadHallDoor': ('objMeadHall', 128, (7, 31, 28, 63), False),
    'objCastleDoor': ('objCastleDoor', 0, (0, 16, 32, 62), True),
    'objHouseExitDoor': ('objHouseExitDoor', 0, (4, 15, 28, 56), True),
}
DARK = np.array([17, 14, 16], np.float32)
TURN = [0, 22, 42, 60, 75, 86]      # degrees


def swing(leaf, deg):
    """the opening with its leaf turned `deg` degrees"""
    h, w = leaf.shape[:2]; out = np.zeros((h, w, 4), np.float32); out[..., 3] = 255
    for y in range(h):                                            # the room: a little of the light from outside on its floor
        near = max(0, 1 - (h - 1 - y) / 9)
        out[y, :, :3] = DARK + near * np.array([20, 15, 11], np.float32)
    a = np.radians(deg); wide = max(2, round(w * np.cos(a))); deep = np.sin(a) * 0.16; light = 1 - 0.5 * np.sin(a)
    for x in range(wide):
        u = (x + 0.5) / wide; u = u * (1 - 0.18 * np.sin(a)) / (1 - 0.18 * np.sin(a) * u)      # (the far half of it looks narrower)
        size = 1 - deep * (x + 0.5) / wide; top = round(h * (1 - size) * 0.45); tall = max(1, round(h * size)); sx = min(w - 1, int(u * w))
        for y in range(tall):
            if top + y < h: out[top + y, x, :3] = leaf[min(h - 1, int((y + 0.5) / tall * h)), sx, :3] * light
    edge = wide - 1                                               # the leaf's edge, towards us as it turns
    size = 1 - deep; top = round(h * (1 - size) * 0.45); tall = round(h * size)
    out[top:top + tall, edge, :3] = np.minimum(255, out[top:top + tall, edge, :3] * 0.55)
    return out


def sheet(name):
    src, left, (x0, y0, x1, y1), whole = DOORS[name]
    im = np.asarray(Image.open(f'{A}{src}.png').convert('RGBA')).astype(np.float32)
    cell = im[im.shape[0] - H:, left:left + W]; out = np.zeros((H, W * FRAMES, 4), np.float32)
    for i, deg in enumerate(TURN):
        f = cell.copy() if whole else np.zeros((H, W, 4), np.float32)
        if i: f[y0:y1, x0:x1] = swing(cell[y0:y1, x0:x1], deg)
        out[:, i * W:(i + 1) * W] = f
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(f'{A}{name}.png')


if __name__ == '__main__':
    for name in DOORS: sheet(name)
