"""The snowy mountains' cliff face: the plains' cliff (plains_rollout/cliff.py) drawn again as grey mountain granite with snow on its ledges,
made to tile the same way.

    python3 cliff.py gen [seed ...]   -> ../plains_rollout/out/CLIFF_SNOW/<n>.png
    python3 cliff.py sheet            -> ../plains_rollout/out/sheet_cliff.png
    python3 cliff.py install <n>      -> frontend/src/assets/tilesets/snowy_mountains/material/cliff.png (its pale top rows cut off)
"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
D = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[1:]; sys.argv = sys.argv[:1]
import importlib.util
_s = importlib.util.spec_from_file_location('plains_cliff', f'{D}/../plains_rollout/cliff.py'); C = importlib.util.module_from_spec(_s); _s.loader.exec_module(C)
R = C.R
C.OUT = f'{R.OUT}/CLIFF_SNOW'
C.MAT = f'{R.ROOT}/frontend/src/assets/tilesets/snowy_mountains/material'
C.TEXT = ("a wide seamless strip of pixel art texture: a high mountain's cliff face seen straight on from the front, filling the whole picture "
          "edge to edge. Cold grey granite cracked into big angular blocks and slabs, deep dark cracks between them, small ledges with a little "
          "snow lying on them, thin streaks of ice and frost in the cracks, rich detail; cool blue-grey and slate colours, the top edge lighter, "
          "getting darker and more shadowed toward the bottom. No plants, no sky, no ground in front, no border")
if __name__ == '__main__':
    os.makedirs(C.OUT, exist_ok=True)
    cmd = ARGS[0] if ARGS else 'sheet'
    if cmd == 'gen':
        with ThreadPoolExecutor(6) as ex:
            for r in ex.map(C.gen, [int(s) for s in ARGS[1:]] or range(91, 97)): print(r, flush=True)
    elif cmd == 'sheet': C.sheet()
    elif cmd == 'install':
        import numpy as np
        from PIL import Image
        os.makedirs(C.MAT, exist_ok=True)
        a = np.asarray(C.tile(Image.open(f'{C.OUT}/{ARGS[1]}.png'))).astype(float)
        # its top rows a pale band of snow on the cliff's brow: cut off (the level's own snow hangs over the lip)
        rows = a.mean((1, 2)); top = 0
        while top < 16 and rows[top] > 1.6 * np.median(rows): top += 1
        a = a[top:]; print('cut', top, 'pale rows off the top')
        a = (a.mean() + (a - a.mean()) * C.CONTRAST) * C.BRIGHT
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{C.MAT}/cliff.png'); print('installed', ARGS[1])
