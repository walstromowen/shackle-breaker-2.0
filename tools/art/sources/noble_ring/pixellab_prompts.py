import json, base64, urllib.request, sys
from concurrent.futures import ThreadPoolExecutor
URL = 'https://api.pixellab.ai/v2/create-image-pixflux'
BASE = "pixel art inventory icon of a single finger ring seen at a slight angle, centered, "
P = {
 'noble': "pixel art inventory icon of a single gold signet ring seen at a slight angle, centered, polished yellow gold band with fine engraving, a flat oval face set with a deep blue sapphire, noble jewelry",
 'noble2': "pixel art inventory icon of a heavy gold signet ring, centered, thick yellow gold band, round bezel holding a cut royal blue gemstone, small worn crest engraved on the shoulder of the band",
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
