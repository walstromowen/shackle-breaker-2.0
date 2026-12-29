"""Writes the story guide's page from what tools/storyGuide.mjs prints: one HTML file with every picture in it, in the game's own look.

    node tools/storyGuide.mjs | python3 tools/storyGuide.py <out.html>"""
import base64, html, io, json, os, re, sys
from PIL import Image

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/frontend/src/'
MAIN = open(R + 'main.js', encoding='utf8').read()
esc = lambda t: html.escape(t, quote=True)
asset = lambda key: R + re.search(r"\b%s: '\./([^']+)'" % re.escape(key), MAIN).group(1)
uri = lambda b, kind: f'data:image/{kind};base64,' + base64.b64encode(b).decode()

PICS, BGS = {}, {}
def picture(im):
    """the cell the game shows, cut to its drawing: the key of its class"""
    n, key = im['size'], f"{im['sheet']}-{im['col']}-{im['row']}"
    if key in PICS: return key if PICS[key] else None
    x, y = im['col'] * n, im['row'] * n
    cell = Image.open(asset(im['sheet'])).convert('RGBA'); cell = cell.crop((x, y, min(cell.width, x + n), min(cell.height, y + n)))
    box = cell.getbbox()
    if not box: PICS[key] = None; return None
    cell = cell.crop(box); b = io.BytesIO(); cell.save(b, 'PNG', optimize=True); PICS[key] = (uri(b.getvalue(), 'png'), *cell.size); return key
def ground(key):
    if key not in BGS:
        im = Image.open(asset(key)).convert('RGB').resize((1280, 720), Image.LANCZOS); b = io.BytesIO(); im.save(b, 'JPEG', quality=74, optimize=True, progressive=True); BGS[key] = uri(b.getvalue(), 'jpeg')
    return key

def words(t):
    """what is said stands out from what is told"""
    return ''.join(f'<q>{esc(p)}</q>' if p.startswith('"') else esc(p) for p in re.split(r'("[^"]*"?)', t) if p)

def choice(c, many):
    if not many and not c['when'] and not c['fight'] and not c['says'] and (c['next'] and c['text'] == 'Continue.' or not c['to'] and re.match(r'(Leave|Continue|Go on)\b', c['text'])): return ''
    out = f'<i>If {esc(c["when"])}:</i> ' if c['when'] else ''
    if c['text'] != 'Continue.' or many or c['fight']: out += '' if c['text'] == 'Continue.' else f'<b>{esc(c["text"])}</b> '
    if c['says']: out += f'<span>{words(c["says"])}</span> '
    if c['fight']: out += f'<em>Fight: {esc(", ".join(c["fight"]))}</em>'
    elif c['to'] and (many or not c['next']): out += f'<a href="#s{c["to"].replace(".", "-")}">go to {c["to"]}</a>'
    return f'<li>{out}</li>' if out else ''

def screens(scene):
    """screens that show the same picture stand beside it together"""
    out, last = [], object()
    for s in scene['screens']:
        key = picture(s['image']) if s['image'] else None
        if key != last or not out: out.append((key, s['who'], [])); last = key
        seen, cs = set(), []
        for c in s['choices']:
            k = (c['text'], c['when'], c['to'], str(c['fight']))
            if k not in seen: seen.add(k); cs.append(c)
        many = len(cs) > 1; lis = ''.join(choice(c, many) for c in cs)
        out[-1][2].append(f'<div class="screen" id="s{s["no"].replace(".", "-")}"><small>{s["no"]}</small><h4>{esc(s["who"])}</h4><p>{words(s["text"])}</p>{f"<ul>{lis}</ul>" if lis else ""}</div>')
    pics = ''
    for key, who, lines in out:
        w = f'<i class="p {key}" role="img" aria-label="{esc(who)}"></i>' if key else ''
        pics += f'<div class="shot"><figure>{w}</figure><div>{"".join(lines)}</div></div>'
    return pics

g = json.load(sys.stdin)
STANDING = {1: 'encounter_prologue-1-0', 5: 'poses_stranger-12-0', 9: 'encounter_darius_kneeling-0-0', 14: 'dryKrakenPortrait-0-0', 17: 'encounter_hooded_stranger-0-0', 20: 'objMaulwurf-0-0', 21: 'jaegerShackledBattle-0-0'}   # who stands in a stage's banner, when it is not the first one met in it
body, index, act = [], [], ''
for q in g:
    if q['act'] != act: act = q['act']; index.append(f'<h3>{act}</h3>')
    index.append(f'<a href="#stage-{q["n"]}"><b>{q["n"]}</b> {esc(q["name"])}</a>')
    parts = [(s, screens(s)) for s in q['scenes']]
    keys = [k for s, _ in parts for k in re.findall(r'class="p ([\w-]+)"', _)]
    key = STANDING.get(q['n'], next((k for k in keys if 'objHalls' not in k and 'found' not in k and 'gravestone' not in k), None))
    head = f'<header><div><span>{q["n"]}</span><div><small>{q["act"]}, {esc(q["place"][0].lower() + q["place"][1:] if q["place"].startswith(("The ", "A ", "Three ", "Under ")) else q["place"])}</small><h2>{esc(q["name"])}</h2></div></div>{f"""<i class="p {key}"></i>""" if key else ""}</header>'
    journal = f'<div class="journal"><p>{words(q["journal"])}</p><ul>{"".join(f"<li>{esc(x)}</li>" for x in q["goals"])}</ul></div>' if q['journal'] else ''
    note = f'<p class="note">{esc(q["note"])}</p>' if q['note'] else ''
    scenes = ''.join(f'<h3>{esc(s["title"])}</h3>{h}' for s, h in parts)
    after = f'<p class="note">{esc(q["after"])}</p>' if q['after'] else ''
    body.append(f'<section id="stage-{q["n"]}" class="{ground(q["bg"])}">{head}<div class="in">{journal}{note}{scenes}{after}</div></section>')

cast = ''.join(f'<i class="p {k}"></i>' for k in ('encounter_darius_kneeling-0-0', 'poses_stranger-12-0', 'poses_codey-5-0', 'poses_nikoli-16-0', 'poses_arc_knight-0-0') if k in PICS)
count = sum(len(s['screens']) for q in g for s in q['scenes'])
css = ''.join(f'.{k}{{--w:{v[1]};--h:{v[2]};background-image:url({v[0]})}}' for k, v in PICS.items() if v) + ''.join(f'.{k}{{--bg:url({v})}}' for k, v in BGS.items())
page = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Main quest story guide</title>
<meta name="claude:search" content="A visual, numbered guide to the main quest of a dark fantasy pixel art game: {len(g)} stages, each with its journal entry, and all {count} screens of dialogue in order with the picture each is shown with, the choices and where they lead. Read top to bottom or jump by stage. Dark, with painted backgrounds. A story bible, script or walkthrough.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:ital,wght@0,400;0,600;1,400&family=Cormorant+Garamond:wght@600;700&display=swap">
<style>
*{{box-sizing:border-box;min-width:0}}html{{scroll-behavior:smooth;scroll-padding-top:60px}}
body{{margin:0;color-scheme:dark;background:#0d0c0f;color:#c9c2b6;font:17px/1.55 Barlow,system-ui,sans-serif;overflow-x:clip}}
h1,h2,h3{{font-family:"Cormorant Garamond",Georgia,serif;color:#f1e9da;line-height:1.05;margin:0;text-wrap:balance}}
a{{color:#e0b65a}}a:focus-visible{{outline:2px solid #e0b65a;outline-offset:3px}}
.p{{display:block;width:calc(var(--w)*var(--z,1)*1px);aspect-ratio:var(--w)/var(--h);max-width:100%;background-size:100% 100%;image-rendering:pixelated}}
nav{{position:sticky;top:0;z-index:2;background:#0d0c0f;border-bottom:1px solid #3a332b;overflow-x:auto;display:flex;align-items:center;gap:2px;padding:0 max(16px,calc(50vw - 560px));scrollbar-width:thin}}
nav h3{{flex:none;font-size:19px;padding:0 8px 0 14px;color:#a79c8a}}nav a{{flex:none;padding:12px 10px;font-size:15px;color:#c9c2b6;text-decoration:none}}nav a b{{color:#e0b65a}}nav a:hover{{color:#fff}}
#top{{position:relative;min-height:min(620px,86vh);display:grid;align-content:end;background:linear-gradient(#0d0c0f00 35%,#0d0c0f),var(--bg) center 70%/cover}}
#top>div{{width:min(1120px,100% - 32px);margin:auto auto 0;padding:48px 0 32px;max-width:1120px}}#cast{{display:flex;align-items:end;gap:clamp(4px,2vw,28px);margin-bottom:26px}}#top h1{{font-size:clamp(40px,7vw,64px)}}#top p{{max-width:62ch;margin:14px 0 0;color:#e6dfd2;text-shadow:0 1px 6px #000}}
#top .p{{--z:2;flex:0 1 auto;filter:drop-shadow(0 6px 5px #000a)}}
section>header{{position:relative;height:clamp(240px,34vw,380px);background:linear-gradient(#0d0c0f30 30%,#0d0c0fee),var(--bg) center 45%/cover;border-top:1px solid #3a332b;overflow:hidden}}
section>header>div{{position:absolute;inset:auto 0 22px;margin:auto;width:min(1120px,100% - 32px);display:flex;align-items:end;gap:20px;z-index:1}}
section>header span{{font:700 clamp(72px,12vw,128px)/.75 "Cormorant Garamond",serif;font-variant-numeric:lining-nums;color:#e0b65a;text-shadow:0 2px 12px #000}}
section>header small{{font-size:16px;color:#e6dfd2;text-shadow:0 1px 6px #000}}h2{{font-size:clamp(34px,5vw,52px);text-shadow:0 2px 12px #000}}
section>header>.p{{--z:2;position:absolute;right:max(16px,calc(50vw - 540px));bottom:20px;max-width:42%;filter:drop-shadow(0 6px 5px #000a)}}
.in{{width:min(1120px,100% - 32px);margin:auto;padding:26px 0 64px}}
.journal{{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:32px;background:#d9ccb2;color:#2a2218;padding:22px 26px}}.journal p{{margin:0;max-width:66ch}}.journal ul{{margin:0;padding:0 0 0 20px;font-weight:600}}.journal q{{color:inherit}}
.note{{margin:20px 0 0;max-width:70ch;color:#e0b65a}}
.in>h3{{font-size:29px;margin:44px 0 14px;padding-top:16px;border-top:1px solid #3a332b}}
.shot{{display:grid;grid-template-columns:200px minmax(0,1fr);gap:28px;padding:10px 0}}figure{{margin:0;height:200px;position:sticky;top:64px;display:grid;place-content:end center;padding-bottom:12px;background:linear-gradient(#0d0c0f40,#0d0c0f40),var(--bg) center 60%/auto 170%;overflow:hidden}}figure .p{{--z:1.35;max-height:180px;filter:drop-shadow(0 3px 2px #000a)}}figure:empty{{display:none}}
.screen{{position:relative;padding:10px 0 10px 64px;max-width:760px}}.screen>small{{position:absolute;left:0;top:11px;font-size:16px;font-weight:600;color:#e0b65a;font-variant-numeric:tabular-nums}}
h4{{margin:0;font-size:15px;font-weight:600;color:#8f8677}}.screen p{{margin:1px 0 0}}q{{quotes:none;color:#f6f0e4}}
.screen ul{{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px}}.screen li{{background:#1b181c;padding:7px 12px}}.screen li b{{color:#f1e9da;font-weight:600}}.screen li i{{color:#a79c8a}}.screen li em{{font-style:normal;font-weight:600;color:#ef8068}}
.screen li a{{white-space:nowrap}}.screen:target{{background:#241f1c}}
@media(max-width:700px){{.journal{{grid-template-columns:minmax(0,1fr);gap:14px;padding:18px}}.shot{{grid-template-columns:minmax(0,1fr);gap:4px}}figure{{position:static;height:150px}}figure .p{{--z:1}}.screen{{padding-left:52px}}section>header>.p{{--z:1.3;bottom:96px}}}}
@media(prefers-reduced-motion:reduce){{html{{scroll-behavior:auto}}}}
{css}
#top{{--bg:url({BGS[g[0]["bg"]]})}}
</style></head><body>
<div id="top"><div><div id="cast">{cast}</div><h1>The main quest, stage by stage</h1><p>{len(g)} stages from the king’s chain line to the fall through the rift. Each has the journal entry the player reads, then every screen of its dialogue in order: screen 4.2 is the second of stage 4. Where a choice skips ahead, it names the screen it goes to.</p></div></div>
<nav aria-label="Stages">{"".join(index)}</nav>
{"".join(body)}
</body></html>'''
open(sys.argv[1], 'w', encoding='utf8').write(page)
print(sys.argv[1], len(page) // 1024, 'KB;', len(g), 'stages,', count, 'screens,', sum(1 for v in PICS.values() if v), 'pictures')
