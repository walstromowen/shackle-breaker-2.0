"""The desert's cliff face: the plains' cliff (plains_rollout/cliff.py) drawn again as layered sandstone, made to tile the same way.

    python3 cliff.py gen [seed ...]   -> ../plains_rollout/out/CLIFF_DESERT/<n>.png
    python3 cliff.py sheet            -> ../plains_rollout/out/sheet_cliff.png
    python3 cliff.py install <n>      -> frontend/src/assets/tilesets/desert/material/cliff.png (its pale top rows cut off)
"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
D = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[1:]; sys.argv = sys.argv[:1]
import importlib.util
_s = importlib.util.spec_from_file_location('plains_cliff', f'{D}/../plains_rollout/cliff.py'); C = importlib.util.module_from_spec(_s); _s.loader.exec_module(C)
R = C.R
C.OUT = f'{R.OUT}/CLIFF_DESERT'
C.MAT = f'{R.ROOT}/frontend/src/assets/tilesets/desert/material'
C.TEXT = ("a wide seamless strip of pixel art texture: a desert mesa's cliff face seen straight on from the front, filling the whole picture edge "
          "to edge. Weathered layered sandstone: horizontal strata of tan, ochre and dusty rust-red rock, cracked into blocks, wind-worn ledges, "
          "loose sand caught on the ledges, rich detail; the top edge lighter, getting darker and more shadowed toward the bottom. No plants, no "
          "sky, no ground in front, no border")
if __name__ == '__main__':
    os.makedirs(C.OUT, exist_ok=True)
    cmd = ARGS[0] if ARGS else 'sheet'
    if cmd == 'gen':
        with ThreadPoolExecutor(6) as ex:
            for r in ex.map(C.gen, [int(s) for s in ARGS[1:]] or range(81, 87)): print(r, flush=True)
    elif cmd == 'sheet': C.sheet()
    elif cmd == 'install':
        import numpy as np
        from PIL import Image
        a = np.asarray(C.tile(Image.open(f'{C.OUT}/{ARGS[1]}.png'))).astype(float)
        # its top rows a pale band of sand on the cliff's brow (on screen a white rim along every lip, like snow): cut off
        rows = a.mean((1, 2)); top = 0
        while top < 16 and rows[top] > 2.0 * np.median(rows): top += 1
        a = a[top:]; print('cut', top, 'pale rows off the top')
        a = (a.mean() + (a - a.mean()) * C.CONTRAST) * C.BRIGHT
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{C.MAT}/cliff.png'); print('installed', ARGS[1])
