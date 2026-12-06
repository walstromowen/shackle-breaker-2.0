# tools/art/vaultDoor.py: python3 tools/art/vaultDoor.py [pick]   (from the repository root)
# The catacombs' loot door on the map (mapObjects/objVaultDoor.png, objVaultDoorOpen.png, 96 x 64). The doors in sources/vault_door/opt1..4.png
# are PixelLab (pixflux) takes; the wall under the old door's opening is rebuilt from its 32 px tile, the pick stood in it bottom-centred, and
# the open door is the same with the arch's inside (the door's outline taken in by its frame's width) cleared to the floor beyond, the leaf
# swung back against the left of the frame.
import sys
from PIL import Image
import numpy as np
M = 'frontend/src/assets/mapObjects/'
SRC = 'tools/art/sources/vault_door/'
pick = int(sys.argv[1]) if len(sys.argv) > 1 else 1
base = np.asarray(Image.open(SRC + 'old_closed.png').convert('RGBA')).copy()
H, W = base.shape[:2]
X0, X1, Y0 = 14, 82, 14                      # the old door's opening
known = np.ones((H, W), bool); known[Y0:, X0:X1] = False
tile = np.zeros((32, 32, 4), np.uint8); have = np.zeros((32, 32), bool)
for y in range(H):
    for x in range(W):
        if known[y, x] and base[y, x, 3] and not have[y % 32, x % 32]:
            tile[y % 32, x % 32] = base[y, x]; have[y % 32, x % 32] = True
for ty in range(32):
    for tx in range(32):
        if not have[ty, tx]: tile[ty, tx] = tile[ty, (tx - 16) % 32]
wall = base.copy()
for y in range(Y0, H):
    for x in range(X0, X1): wall[y, x] = tile[y % 32, x % 32]
door = np.asarray(Image.open(SRC + f'opt{pick}.png').convert('RGBA'))
ys, xs = np.nonzero(door[..., 3])
oy = H - 1 - ys.max(); ox = (W - door.shape[1]) // 2
def put(dst, src, ox, oy):
    im = Image.fromarray(dst); s = Image.fromarray(src); im.alpha_composite(s, (ox, oy)); return np.asarray(im).copy()
closed = put(wall, door, ox, oy)
Image.fromarray(closed).save(M + 'objVaultDoor.png', optimize=True)
# open: the arch's inside (the door's own shape, its frame's width in from the outline; the lamps beside it left out) taken out, the
# doorway clear; the leaf swung back along the left of the frame, foreshortened and in shade
from collections import deque
FRAME = 5
alpha = door[..., 3] > 0
lab = np.zeros(alpha.shape, int); best, bestn, n = 0, 0, 0
for y0, x0 in zip(*np.nonzero(alpha)):
    if lab[y0, x0]: continue
    n += 1; q = deque([(y0, x0)]); lab[y0, x0] = n; cnt = 0
    while q:
        y, x = q.popleft(); cnt += 1
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < alpha.shape[0] and 0 <= nx < alpha.shape[1] and alpha[ny, nx] and not lab[ny, nx]: lab[ny, nx] = n; q.append((ny, nx))
    if cnt > bestn: best, bestn = n, cnt
body = lab == best
hole = body.copy()
for _ in range(FRAME):
    e = hole.copy()
    e[1:, :] &= hole[:-1, :]; e[:-1, :] &= hole[1:, :]; e[:, 1:] &= hole[:, :-1]; e[:, :-1] &= hole[:, 1:]
    hole = e
# the doorway runs down to the floor: below its lowest row, down to the bottom of the door
ys_h = np.nonzero(hole.any(1))[0]; last = ys_h.max(); bottom = np.nonzero(body.any(1))[0].max()
for y in range(last + 1, bottom + 1): hole[y] = hole[last]
leaf_src = door.copy(); leaf_src[~hole] = 0
yy, xx = np.nonzero(hole)
leaf = Image.fromarray(leaf_src).crop((xx.min(), yy.min(), xx.max() + 1, yy.max() + 1))
lw = max(6, leaf.size[0] // 5)
leaf = leaf.resize((lw, leaf.size[1]), Image.NEAREST)
lf = np.asarray(leaf).copy(); lf[..., :3] = (lf[..., :3] * 0.7).astype(np.uint8)   # in the shade of the frame
opened = door.copy(); opened[hole] = 0
img = put(wall, opened, ox, oy)
# clear the doorway in the wall too (the floor beyond shows through, as in the old open door)
img = img.copy()
for y in range(door.shape[0]):
    for x in range(door.shape[1]):
        if hole[y, x]: img[oy + y, ox + x] = 0
img = put(img, lf, ox + xx.min(), oy + yy.min())
Image.fromarray(img).save(M + 'objVaultDoorOpen.png', optimize=True)
print('ok', pick, 'door at', ox, oy)
