import base64, io, json, os, subprocess, time
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
def api(method, path, body=None):
    args = ['curl', '-sS', '-m', '180', '-X', method, f'https://api.pixellab.ai/v2{path}', '-H', 'Authorization: Bearer proxy-injected']
    if body is not None:
        import uuid; f = f'{D}/_body_{uuid.uuid4().hex}.json'; json.dump(body, open(f, 'w'))
        args += ['-H', 'Content-Type: application/json', '--data', f'@{f}']
    out = subprocess.run(args, capture_output=True, text=True).stdout
    if body is not None: os.remove(f)
    try: return json.loads(out)
    except Exception: return {'error': out[:300]}
def b64(im):
    b = io.BytesIO(); im.save(b, 'PNG'); return {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode(), 'format': 'png'}
def wait(job):
    for _ in range(200):
        j = api('GET', f'/background-jobs/{job}')
        if j.get('status') != 'processing': return j
        time.sleep(6)
    return j
def images_of(j):
    lr = j.get('last_response') or {}
    found = lr.get('images') or ([lr['image']] if lr.get('image') else [])
    return [Image.open(io.BytesIO(base64.b64decode(im['base64'] if isinstance(im, dict) else im))).convert('RGBA') for im in found]
