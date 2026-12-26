"""cliff_blob47_ext_step.png for the natural biomes: the rock of a cliff's south face running straight on down over a one-row step (two-tall walls:
shared/world/bridgeSites.js; the packs' cliffExtStep). Made from the sheets the biome has: the top of its hanging face (ext) carried on into the lower
part of its wall, joined along the seam where the two differ least, so that it goes on into the next face below as the wall always does.
    python3 tools/art/cliffExtStep.py"""
import numpy as np
from PIL import Image
ROOT = 'frontend/src/assets/tilesets/'
A, B, T = 9, 24, 32            # the seam lies between these rows

def tile(ext, wall):
    out = wall.copy()
    diff = np.abs(ext[..., :3].astype(int) - wall[..., :3].astype(int)).sum(2) + np.where((ext[..., 3] > 200) & (wall[..., 3] > 200), 0, 4000)
    cost = np.full((B - A, T), 10 ** 9); back = np.zeros((B - A, T), int)
    mid = (B - A) // 2
    cost[mid, 0] = 0               # the same row at both sides of every tile, so the seam runs on from one to the next
    for x in range(1, T):
        for y in range(B - A):
            for d in (-1, 0, 1):
                if 0 <= y + d < B - A and cost[y + d, x - 1] + diff[A + y, x] < cost[y, x]:
                    cost[y, x] = cost[y + d, x - 1] + diff[A + y, x]; back[y, x] = d
    y = mid
    for x in range(T - 1, -1, -1):
        out[:A + y, x] = ext[:A + y, x]
        y += back[y, x]
    return out

for biome in ('plains', 'desert', 'snowy_mountains', 'capital_blight', 'cave_interior', 'ice_cave_interior', 'desert_cave_interior'):
    ext, wall = (np.array(Image.open(f'{ROOT}{biome}/cliff_blob47_{k}.png').convert('RGBA')) for k in ('ext', 'wall'))
    out = np.zeros_like(ext)
    for cy in range(0, ext.shape[0], T):
        for cx in range(0, ext.shape[1], T):
            e, w = ext[cy:cy + T, cx:cx + T], wall[cy:cy + T, cx:cx + T]
            if e[..., 3].any(): out[cy:cy + T, cx:cx + T] = tile(e, w)
    Image.fromarray(out).save(f'{ROOT}{biome}/cliff_blob47_ext_step.png')
    print(biome, out.shape)
