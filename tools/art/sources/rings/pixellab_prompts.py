import json, base64, urllib.request, sys
from concurrent.futures import ThreadPoolExecutor
URL = 'https://api.pixellab.ai/v2/create-image-pixflux'
BASE = "pixel art inventory icon of a single finger ring seen at a slight angle, centered, "
P = {
 'poison':  BASE + "tarnished dark bronze band set with a round sickly green gem, green venom drops dripping from it",
 'burning': BASE + "blackened iron band set with a glowing orange-red ember stone, small flames licking up from it",
 'frozen':  BASE + "pale silver band crusted with frost, set with a faceted icy light blue crystal, ice shards",
 'gusting': BASE + "light silver band with swirling engraved wind lines, set with a pale grey-white moonstone, little wisps of wind curling round it",
 'shocking':BASE + "dark steel band set with a bright yellow topaz crackling with small blue-white lightning sparks",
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
