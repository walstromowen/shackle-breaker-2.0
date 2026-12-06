import json, base64, urllib.request, sys
from concurrent.futures import ThreadPoolExecutor
URL = 'https://api.pixellab.ai/v2/create-image-pixflux'
BASE = "pixel art inventory icon of a bundle of four arrows tied with a leather cord, lying diagonally from bottom left to top right, "
P = {
 'hunting':   BASE + "plain wooden shafts, simple grey iron points, brown and white goose feather fletching",
 'broadhead': BASE + "wide barbed triangular steel broadhead tips, dark wood shafts, red fletching",
 'bodkin':    BASE + "long narrow square needle-like steel bodkin points, pale ash shafts, grey fletching",
 'fire':      BASE + "heads wrapped in oily cloth burning with small orange flames, dark shafts, black fletching",
 'venom':     BASE + "iron points dripping with green poison, shafts wrapped in green twine, dark green fletching",
 'frost':     BASE + "pale blue ice crystal points coated in frost, white shafts, light blue fletching",
}
def go(a):
    (k, d), s = a
    body = {"description": d, "image_size": {"width": 64, "height": 64}, "no_background": True, "outline": "single color black outline", "shading": "medium shading", "detail": "highly detailed", "seed": s}
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'Authorization': 'Bearer x'})
    try:
        r = json.load(urllib.request.urlopen(req, timeout=180)); img = r.get('image') or {}
        b = img.get('base64') if isinstance(img, dict) else img
        if b and ',' in b[:40]: b = b.split(',', 1)[1]
        open(f'{k}_{s}.png', 'wb').write(base64.b64decode(b)); return f'ok {k} {s}'
    except Exception as e: return f'fail {k} {s} {e}'
jobs = [(kv, s) for kv in P.items() for s in (11, 12)]
with ThreadPoolExecutor(6) as ex:
    for m in ex.map(go, jobs): print(m, flush=True)
