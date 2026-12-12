"""SpriteCook, beside PixelLab (pl.py): its MCP server spoken to over plain HTTP (JSON-RPC, streamable HTTP transport).

The key is never here: requests to api.spritecook.ai carry `Authorization: Bearer proxy-injected`, and the environment's network secret
for that host puts the real key in its place. (No secret saved for api.spritecook.ai: the proxy refuses the host.)

    from sc import tools, call, generate
    tools()                                   -> the server's tools and their input schemas
    call('get_credit_balance')                -> a tool's result (its JSON, when it returns JSON)
    generate('a battered wooden crate', 32, 32, model='pixel-engine-image-v1')   -> [PIL images]

    python3 sc.py tools | balance | models
    python3 sc.py gen "<prompt>" <w> <h> [model] -> out_sc/<n>.png
"""
import io, json, os, subprocess, sys, time, uuid
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
URL = 'https://api.spritecook.ai/mcp/'
_session = None

def _post(msg, session=None):
    t = f'{D}/_sc_{uuid.uuid4().hex}'; json.dump(msg, open(t + '.json', 'w'))
    args = ['curl', '-sS', '-m', '200', '-D', t + '.h', '-o', t + '.b', '-X', 'POST', URL, '-H', 'Authorization: Bearer proxy-injected',
            '-H', 'Content-Type: application/json', '-H', 'Accept: application/json, text/event-stream', '--data', f'@{t}.json']
    if session: args += ['-H', f'Mcp-Session-Id: {session}']
    try:
        subprocess.run(args, capture_output=True, text=True)
        heads = open(t + '.h').read().replace('\r\n', '\n') if os.path.exists(t + '.h') else ''
        body = open(t + '.b').read() if os.path.exists(t + '.b') else ''
    finally:
        for x in ('.json', '.h', '.b'):
            if os.path.exists(t + x): os.remove(t + x)
    # (the proxy's "Connection Established" and any 100 Continue come first: the server's own headers are the last block)
    head = [b for b in heads.split('\n\n') if b.strip()][-1] if heads.strip() else ''
    sid = next((l.split(':', 1)[1].strip() for l in head.split('\n') if l.lower().startswith('mcp-session-id:')), None)
    # the reply is JSON, or an event stream whose `data:` lines carry it
    if body.lstrip().startswith('{'): return json.loads(body), sid, head
    for line in body.split('\n'):
        if line.startswith('data:'):
            d = line[5:].strip()
            if d.startswith('{') and ('"result"' in d or '"error"' in d): return json.loads(d), sid, head
    return {'error': {'message': (head.split('\n')[0] + ' ' + body[:300]).strip()}}, sid, head

def _rpc(method, params=None):
    global _session
    if _session is None:
        r, sid, head = _post({'jsonrpc': '2.0', 'id': 0, 'method': 'initialize', 'params': {
            'protocolVersion': '2025-06-18', 'capabilities': {}, 'clientInfo': {'name': 'art-tools', 'version': '1'}}})
        if 'error' in r: raise RuntimeError(f"SpriteCook initialize failed: {r['error']}")
        _session = sid or ''
        _post({'jsonrpc': '2.0', 'method': 'notifications/initialized'}, _session)
    r, _, _ = _post({'jsonrpc': '2.0', 'id': uuid.uuid4().hex[:8], 'method': method, 'params': params or {}}, _session)
    if 'error' in r: raise RuntimeError(f"SpriteCook {method}: {r['error']}")
    return r['result']

def tools():
    return _rpc('tools/list')['tools']

def call(name, **args):
    """a tool's result: the parsed JSON of its text content when it is JSON, else the text"""
    res = _rpc('tools/call', {'name': name, 'arguments': args})
    if res.get('structuredContent') is not None: return res['structuredContent']
    texts = [c.get('text', '') for c in res.get('content', []) if c.get('type') == 'text']
    t = '\n'.join(texts)
    try: return json.loads(t)
    except Exception: return t

def _download(url):
    out = subprocess.run(['curl', '-sS', '-L', '-m', '120', url], capture_output=True).stdout
    return Image.open(io.BytesIO(out)).convert('RGBA')

def assets_of(res):
    """the asset dicts in a job's result, wherever they sit"""
    if isinstance(res, dict):
        for k in ('assets', 'results', 'images'):
            if isinstance(res.get(k), list): return res[k]
        for k in ('result', 'job', 'data'):
            if isinstance(res.get(k), dict):
                a = assets_of(res[k])
                if a: return a
        if res.get('sprite_url'): return [res]
    return []

def wait(res, every=8, tries=60):
    """poll check_job_status until the job leaves the queue; returns its last status"""
    job = res.get('job_id') or (res.get('job') or {}).get('job_id') if isinstance(res, dict) else None
    if not job or assets_of(res): return res
    for _ in range(tries):
        st = call('check_job_status', job_id=job)
        s = str(st.get('status', '')).lower() if isinstance(st, dict) else ''
        if s in ('completed', 'complete', 'succeeded', 'success', 'done', 'failed', 'error', 'cancelled'): return st
        time.sleep(every)
    return st

def generate(prompt, width, height, model=None, pixel=True, variations=1, bg_mode='transparent', **extra):
    """generate_game_art, waited on and downloaded: [PIL images] (their asset ids in .info['asset_id'])"""
    args = dict(prompt=prompt, width=width, height=height, pixel=pixel, variations=variations, bg_mode=bg_mode, wait_seconds=60, **extra)
    if model: args['model'] = model
    st = wait(call('generate_game_art', **args))
    ims = []
    for a in assets_of(st):
        url = a.get('sprite_url') or a.get('url') or a.get('pixel_url')
        if not url: continue
        im = _download(url); im.info['asset_id'] = a.get('asset_id'); ims.append(im)
    if not ims: raise RuntimeError(f'SpriteCook returned no images: {str(st)[:400]}')
    return ims

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'tools'
    if cmd == 'tools':
        for t in tools(): print(t['name'], '-', (t.get('description') or '').split('\n')[0][:110])
    elif cmd == 'schema': print(json.dumps(next(t for t in tools() if t['name'] == sys.argv[2])['inputSchema'], indent=1))
    elif cmd == 'balance': print(json.dumps(call('get_credit_balance'), indent=1)[:1500])
    elif cmd == 'models': print(json.dumps(call('list_generation_models'), indent=1)[:4000])
    elif cmd == 'gen':
        p, w, h = sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); m = sys.argv[5] if len(sys.argv) > 5 else None
        os.makedirs(f'{D}/out_sc', exist_ok=True)
        for i, im in enumerate(generate(p, w, h, model=m)): im.save(f'{D}/out_sc/{i + 1}.png'); print('saved', f'out_sc/{i + 1}.png', im.size, im.info.get('asset_id'))
