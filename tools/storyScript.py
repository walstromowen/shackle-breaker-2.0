"""The story script as a Word document, and back (tools/storyScript.mjs gives the words).

  python3 tools/storyScript.py write script.json out.docx
  python3 tools/storyScript.py read  script.json edited.docx     lists every change made in the document, against script.json

Every screen is a heading ("encounter / screen", what the two are matched by) and a table: who stands left and right and who speaks, the text, and a row
for each choice with where it goes. Tracked changes count as made; comments and loose paragraphs are listed as notes."""
import difflib, io, json, re, subprocess, sys, zipfile
from xml.sax.saxutils import escape
from lxml import etree

W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
q = lambda t: '{%s}%s' % (W, t)
COLS = [1000, 2260, 3400, 3420]   # label | left, right | voice, goes to: the page's width between its margins
GREY, GOLD, LINE = '6B6B6B', 'F7F1E3', 'C9C2B2'
BLANK = 'encounter / new_screen'


# ---------------------------------------------------------------- write
def run(t, bold=False, color=None, size=None, italic=False):
    p = ('<w:b/>' if bold else '') + ('<w:i/>' if italic else '') + (f'<w:color w:val="{color}"/>' if color else '') + (f'<w:sz w:val="{size}"/><w:szCs w:val="{size}"/>' if size else '')
    return f'<w:r>{f"<w:rPr>{p}</w:rPr>" if p else ""}<w:t xml:space="preserve">{escape(t)}</w:t></w:r>'

def link(mark, inner): return f'<w:hyperlink w:anchor="{mark}" w:history="1">{inner}</w:hyperlink>'

def para(inner, after=0, keep=False, style=None):
    return f'<w:p><w:pPr>{f"<w:pStyle w:val=%s{style}%s/>" % (chr(34), chr(34)) if style else ""}{"<w:keepNext/>" if keep else ""}<w:spacing w:before="0" w:after="{after}"/></w:pPr>{inner}</w:p>'

def cell(paras, first, span=1, fill=None):
    w = sum(COLS[first:first + span])
    return (f'<w:tc><w:tcPr><w:tcW w:w="{w}" w:type="dxa"/>{f"<w:gridSpan w:val=%s{span}%s/>" % (chr(34), chr(34)) if span > 1 else ""}'
            f'{f"<w:shd w:val=%sclear%s w:color=%sauto%s w:fill=%s{fill}%s/>" % ((chr(34),) * 6) if fill else ""}</w:tcPr>{"".join(paras)}</w:tc>')

def row(cells): return f'<w:tr><w:trPr><w:cantSplit/></w:trPr>{"".join(cells)}</w:tr>'

def field(label, value, keep=True): return para(run(label + ': ', color=GREY, size=18) + run(value), keep=keep)

class Marks:
    def __init__(self): self.ids = {}
    def of(self, sid): return self.ids.setdefault(sid, f's{len(self.ids) + 1}')

def screen(s, marks, known):
    enc = s['id'].split(' / ')[0]; label = lambda t: para(run(t, color=GREY, size=18), keep=True)
    rows = [row([cell([field('Left', s['left'])], 0, 2, 'EEF1F4'), cell([field('Right', s['right'])], 2, 1, 'EEF1F4'), cell([field('Voice', s['voice'])], 3, 1, 'EEF1F4')]),
            row([cell([label('Text')], 0), cell([para(run(t, size=23), 60, True) for t in (s['text'] or [''])], 1, 3)])]
    n = len(s['choices'])
    for i, c in enumerate(s['choices']):
        keep = i < n - 1
        words = [para(run(c['text'], bold=True), keep=keep)] + [para(run(f'{k}: {v}', color=GREY, size=18), keep=keep) for k, v in (('Only if', c['only']), ('Roll', c['roll'])) if v]
        if c['says']: words.append(para(run('Then you read: ', color=GREY, size=18) + run(c['says'], size=20), keep=keep))
        goes = []
        for g in c['goes']:
            head = run(g['label'] + ': ', color=GREY, size=18) if g['label'] else ''
            bits = []
            if g['to']:
                sid = f"{enc} / {g['to']}"; t = run(g['to'], color='1F4E79', size=20)
                bits.append(run('Goes to ', color=GREY, size=18) + (link(marks.of(sid), t) if sid in known else t))
            bits += [run(e, size=18, color=GREY) for e in g['effects']]
            goes.append(para(head + run('; ', color=GREY, size=18).join(bits), keep=keep))
        if c['opens']: goes.append(para(run(c['opens'], color=GREY, size=18), keep=keep))
        rows.append(row([cell([para(run('Choice', color=GREY, size=18), keep=keep)], 0, 1, GOLD), cell(words, 1, 2, GOLD), cell(goes or [para('')], 3, 1, GOLD)]))
    m = marks.of(s['id']); num = int(m[1:])
    head = f'<w:p><w:pPr><w:pStyle w:val="Heading4"/></w:pPr><w:bookmarkStart w:id="{num}" w:name="{m}"/>{run(s["id"])}<w:bookmarkEnd w:id="{num}"/></w:p>'
    b = ''.join(f'<w:{k} w:val="single" w:sz="4" w:space="0" w:color="{LINE}"/>' for k in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'))
    tbl = (f'<w:tbl><w:tblPr><w:tblW w:w="{sum(COLS)}" w:type="dxa"/><w:tblBorders>{b}</w:tblBorders><w:tblLayout w:type="fixed"/>'
           f'<w:tblCellMar><w:top w:w="50" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>'
           f'<w:tblGrid>{"".join(f"<w:gridCol w:w=%s{c}%s/>" % (chr(34), chr(34)) for c in COLS)}</w:tblGrid>{"".join(rows)}</w:tbl>')
    return head + tbl

HOW = [
    ('Words', 'Type over the text and the choices. What stands in quotes is spoken; the rest is told by the narrator.'),
    ('Left', 'Who stands on the left. “Player” is the player’s own character. Write a character and a pose instead, such as “Nikoli (stand)”, and they take that place and talk to whoever is on the right. “Nobody” leaves it empty. The player comes back on the next screen that says “Player”.'),
    ('Right', 'Who, or what, stands on the right. Every character and pose there is to choose from is pictured at the end.'),
    ('Voice', 'Whose voice reads the words in quotes.'),
    ('Goes to', 'The next screen. Write another screen’s name to lead somewhere else.'),
    ('A new choice', 'Copy a Choice row in the table and paste it below. To take a choice out, delete its row.'),
    ('A new screen', 'Copy the blank screen at the very end, heading and table, paste it where it belongs, give it a name, and write that name in a “Goes to”. To take a screen out, delete its heading and table.'),
    ('Notes to me', 'Write “Note:” and anything you like between two screens, or use Word’s comments. Pictures or poses that do not exist yet can be asked for this way too.'),
    ('Leave alone', 'The heading of each screen (“nikoli / brothers_3”): it is how your changes find their way back into the game.'),
]
MARKS = [('{name}', 'the player’s name'), ('{betrayer}', 'the name of the companion who was shackled'), ('[pause]', 'a breath of silence in the voice; not shown'),
         ('[weary chuckle]', 'how the line is said, for the voice; not shown'), ('(( ))', 'the words inside are shown, but not read aloud')]

def write(data, out):
    from docx import Document
    from docx.shared import Pt, Inches, RGBColor
    from docx.oxml.ns import nsdecls
    from docx.oxml import parse_xml, OxmlElement
    from docx.oxml.ns import qn
    from PIL import Image
    doc = Document(); sec = doc.sections[0]
    sec.page_width, sec.page_height = Inches(8.5), Inches(11)
    for m in ('left_margin', 'right_margin'): setattr(sec, m, Inches(0.75))
    sec.top_margin = sec.bottom_margin = Inches(0.8)
    st = doc.styles
    def look(name, size, color, before, after, bold=True):
        s = st[name]; s.font.name = 'Calibri'; s.font.size = Pt(size); s.font.bold = bold; s.font.italic = False; s.font.color.rgb = RGBColor.from_string(color)
        fonts = s.element.get_or_add_rPr().get_or_add_rFonts()
        for a in list(fonts.attrib): del fonts.attrib[a]
        for a in ('ascii', 'hAnsi', 'cs', 'eastAsia'): fonts.set(qn('w:' + a), 'Calibri')
        s.paragraph_format.space_before, s.paragraph_format.space_after = Pt(before), Pt(after)
        if name.startswith('Heading'): s.paragraph_format.keep_with_next = True
    look('Normal', 11, '222222', 0, 6, False); look('Title', 30, '1B1B1B', 0, 4); look('Heading 1', 22, '7A1F1F', 0, 8); look('Heading 2', 16, '1B1B1B', 20, 3)
    look('Heading 3', 12, '8A6A1F', 14, 2); look('Heading 4', 10.5, '1F4E79', 11, 3)
    pb = st['Title'].element.pPr.find(qn('w:pBdr'))
    if pb is not None: st['Title'].element.pPr.remove(pb)
    body = doc.element.body
    def raw(xml):
        frag = parse_xml(f'<w:body {nsdecls("w")}>{xml}</w:body>')
        for el in list(frag): body.insert(len(body) - 1, el)
    marks = Marks(); known = {s['id'] for p in data['parts'] for c in p['chapters'] for sc in c['scenes'] for s in sc['screens']}

    doc.add_paragraph('Story Script', style='Title')
    doc.add_paragraph(f'All {len(known)} screens of the story encounters: who is shown, what is said, and what the player can choose. Change what you like, save it as a Word document, and upload it in our chat; only what you changed is carried into the game.')
    doc.add_heading('How to change it', 2)
    for k, t in HOW:
        p = doc.add_paragraph(style='List Bullet'); p.paragraph_format.space_after = Pt(3); p.add_run(k + '. ').bold = True; p.add_run(t)
    p = doc.add_paragraph('The grey words (Only if, Roll, Fight, Starts quest) say what the game does there. Change those too if you want it to work differently.'); p.paragraph_format.space_before = Pt(6)
    doc.add_heading('Marks in the text', 2)
    for k, t in MARKS:
        p = doc.add_paragraph(style='List Bullet'); p.paragraph_format.space_after = Pt(2); p.add_run(k).bold = True; p.add_run(': ' + t)
    h = doc.add_heading('What is in it', 2); h.paragraph_format.page_break_before = True
    n = 0; toc = []
    for part in data['parts']:
        toc.append(para(run(part['name'], bold=True), 20).replace('w:before="0"', 'w:before="70"'))
        for c in part['chapters']:
            n += 1; c['mark'] = f'c{n}'
            count = sum(len(s['screens']) for s in c['scenes'])
            toc.append(f'<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="225" w:lineRule="auto"/><w:ind w:left="280"/></w:pPr>{link(c["mark"], run(c["name"], color="1F4E79", size=19))}{run(f"   {count} screen" + ("s" if count > 1 else ""), color=GREY, size=16)}</w:p>')
    toc.append(f'<w:p><w:pPr><w:spacing w:before="70" w:after="0"/></w:pPr>{link("cast", run("Characters, poses and pictures", bold=True, color="1F4E79"))}</w:p>')
    raw(''.join(toc))
    k = 5000
    for part in data['parts']:
        h = doc.add_heading(part['name'], 1); h.paragraph_format.page_break_before = True
        for c in part['chapters']:
            k += 1; bits = [f'<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:bookmarkStart w:id="{k}" w:name="{c["mark"]}"/>{run(c["name"])}<w:bookmarkEnd w:id="{k}"/></w:p>']
            if c['place']: bits.append(para(run(c['place'], color=GREY, italic=True), 40, True))
            if c['journal']: bits.append(para(run('Journal: ', color=GREY, size=18) + run(c['journal']), 40, True))
            if c['note']: bits.append(para(run(c['note'], color=GREY), 40, True))
            for sc in c['scenes']:
                bits.append(f'<w:p><w:pPr><w:pStyle w:val="Heading3"/></w:pPr>{run(sc["title"])}</w:p>')
                bits += [screen(s, marks, known) for s in sc['screens']]
            raw(''.join(bits))
    # the cast, in pictures
    h = doc.add_heading('Characters, poses and pictures', 1); h.paragraph_format.page_break_before = True
    body.insert(list(body).index(h._p), parse_xml(f'<w:bookmarkStart {nsdecls("w")} w:id="4999" w:name="cast"/>')); h._p.addnext(parse_xml(f'<w:bookmarkEnd {nsdecls("w")} w:id="4999"/>'))
    doc.add_paragraph('Write these names in Left or Right. A pose that is not here can be asked for in a note. Most poses are drawn facing the player’s side; on the left they are turned around.')
    def sheet(title, pics):
        doc.add_heading(title, 2); per = 6
        t = doc.add_table(rows=0, cols=per); t.autofit = False
        for i in range(0, len(pics), per):
            cells = t.add_row().cells
            t.rows[-1]._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
            for c, p in zip(cells, pics[i:i + per]):
                n = p['size']; im = Image.open(p['file']).convert('RGBA').crop((p['col'] * n, p['row'] * n, p['col'] * n + n, p['row'] * n + n))
                bg = Image.new('RGB', im.size, (74, 80, 88)); bg.paste(im, (0, 0), im); buf = io.BytesIO(); bg.save(buf, 'PNG', optimize=True); buf.seek(0)
                c.width = Inches(7 / per); q0 = c.paragraphs[0]; q0.alignment = 1; q0.paragraph_format.space_after = Pt(2); q0.add_run().add_picture(buf, width=Inches(1.02))
                q1 = c.add_paragraph(); q1.alignment = 1; q1.paragraph_format.space_after = Pt(8); r = q1.add_run(p['name'].replace(' (picture)', '')); r.font.size = Pt(9)
    who = {}
    for p in data['pictures']: who.setdefault(p.get('who') or re.sub(r' \(.*', '', p['name']) if 'who' in p else '', []).append(p)
    pics = [p for p in data['pictures'] if p['name'].endswith('(picture)')]; people = [p for p in data['pictures'] if not p['name'].endswith('(picture)')]
    groups = {}
    for p in people: groups.setdefault(p['name'].split(' (')[0], []).append(p)
    for name, ps in groups.items(): sheet(name, ps)
    sheet('Other pictures', pics)
    h = doc.add_heading('A blank screen to copy', 1); h.paragraph_format.page_break_before = True
    raw(screen({'id': BLANK, 'left': 'Player', 'right': 'Nobody', 'voice': 'Narrator', 'text': [''], 'choices': [{'text': 'Continue.', 'only': '', 'roll': '', 'says': '', 'opens': '', 'goes': [{'label': '', 'to': 'next_screen', 'effects': []}]}]}, marks, known) + para(''))
    # page numbers, and which version of the game the words are from
    fp = sec.footer.paragraphs[0]; fp.alignment = 2
    for x in ('<w:r %s><w:fldChar w:fldCharType="begin"/></w:r>', '<w:r %s><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>', '<w:r %s><w:fldChar w:fldCharType="separate"/></w:r>', '<w:r %s><w:t>1</w:t></w:r>', '<w:r %s><w:fldChar w:fldCharType="end"/></w:r>'):
        fp._p.append(parse_xml(x % nsdecls('w')))
    v = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True).stdout.strip()
    doc.core_properties.title, doc.core_properties.author, doc.core_properties.comments, doc.core_properties.subject = 'Story Script', '', '', f'version {v}'
    zoom = doc.settings.element.find(qn('w:zoom'))
    if zoom is not None and zoom.get(qn('w:percent')) is None: zoom.set(qn('w:percent'), '100')
    doc.save(out)


# ---------------------------------------------------------------- read
def text(el):
    """the words of a paragraph as they stand with every tracked change accepted"""
    out = []
    for t in el.iter(q('t'), q('tab'), q('br')):
        if any(a.tag in (q('moveFrom'), q('del')) for a in t.iterancestors()): continue
        out.append((t.text or '') if t.tag == q('t') else ' ')
    return ''.join(out)

def norm(t):
    t = t.replace('‘', "'").replace('’', "'").replace('“', '"').replace('”', '"').replace('…', '...').replace('\u00a0', ' ')
    return re.sub(r'\s+', ' ', t).strip()

def paras(el): return [x for x in (norm(text(p)) for p in el.iter(q('p'))) if x]

def as_read(s):
    """a screen of script.json, as `read` finds it in an untouched document"""
    def goes(c):
        out = [(g['label'] + ': ' if g['label'] else '') + '; '.join((['Goes to ' + g['to']] if g['to'] else []) + g['effects']) for g in c['goes']]
        return ' | '.join(norm(x) for x in out + ([c['opens']] if c['opens'] else []) if norm(x))
    return {'left': norm(s['left']), 'right': norm(s['right']), 'voice': norm(s['voice']), 'text': [norm(t) for t in s['text']],
            'choices': [{'text': norm(c['text']), 'more': [norm(f'{k}: {v}') for k, v in (('Only if', c['only']), ('Roll', c['roll']), ('Then you read', c['says'])) if v], 'goes': goes(c)} for c in s['choices']]}

def parse(path):
    z = zipfile.ZipFile(path); root = etree.fromstring(z.read('word/document.xml')); body = root.find(q('body'))
    screens, notes, cur, chapter, quests, over = {}, [], None, '', {}, False
    def blocks(el):
        for x in el:
            if x.tag in (q('p'), q('tbl')): yield x
            elif x.tag in (q('sdt'), q('sdtContent'), q('ins')): yield from blocks(x)
    for el in blocks(body):
        if el.tag == q('p'):
            t = norm(text(el)); st = el.find(f'{q("pPr")}/{q("pStyle")}'); st = (st.get(q('val')) if st is not None else '').lower().replace(' ', '')
            m = re.match(r'^([a-z][a-z0-9_]*) / ([A-Za-z0-9_]+)\b', t)
            if m and (st in ('heading4', '4') or len(t) < 90): cur = f'{m[1]} / {m[2]}'; cur = cur if cur not in screens else cur + ' (again)'; screens[cur] = {'left': '', 'right': '', 'voice': '', 'text': [], 'choices': []}; continue
            if re.match(r'^(heading)?[12]$', st) and t: chapter = t; over = over or t.startswith('Characters, poses'); cur = None if over else cur
            if t.startswith('Journal: '): quests[chapter] = t[9:]
            elif t and re.match(r'(?i)note\b', t): notes.append((cur or chapter, t))
            elif t: notes.append((cur or chapter, t, st))
        elif cur:
            s = screens[cur]
            for tr in el.iter(q('tr')):
                if tr.find(f'{q("trPr")}/{q("del")}') is not None: continue
                cells = tr.findall(q('tc')); first = ' '.join(paras(cells[0])) if cells else ''
                if re.match(r'(?i)left\s*:', first):
                    for c in cells:
                        m = re.match(r'(?i)(left|right|voice)\s*:\s*(.*)', ' '.join(paras(c)))
                        if m: s[m[1].lower()] = m[2]
                elif first.lower().startswith('choice') and len(cells) > 1:
                    ps = paras(cells[1]); more = [p for p in ps if re.match(r'(?i)(only if|roll|then you read)\s*:', p)]
                    s['choices'].append({'text': ' '.join(p for p in ps if p not in more), 'more': more, 'goes': ' | '.join(paras(cells[2])) if len(cells) > 2 else ''})
                elif first.lower().startswith('text') and len(cells) > 1: s['text'] += paras(cells[1])
                else: notes.append((cur, ' / '.join(' '.join(paras(c)) for c in cells)))
    comments = []
    if 'word/comments.xml' in z.namelist():
        at, now = {}, None
        for el in body.iter():
            if el.tag == q('p'):
                m = re.match(r'^([a-z][a-z0-9_]* / [A-Za-z0-9_]+)', norm(text(el)))
                if m: now = m[1]
            if el.tag == q('commentReference'): at[el.get(q('id'))] = now
        for c in etree.fromstring(z.read('word/comments.xml')).iter(q('comment')): comments.append((at.get(c.get(q('id'))), ' '.join(paras(c))))
    subject = ''
    if 'docProps/core.xml' in z.namelist():
        m = re.search(rb'<dc:subject>([^<]*)', z.read('docProps/core.xml')); subject = m[1].decode() if m else ''
    return screens, notes, comments, quests, subject

def read(data, path):
    screens, notes, comments, quests, version = parse(path)
    was = {s['id']: (as_read(s), c['name']) for p in data['parts'] for c in p['chapters'] for sc in c['scenes'] for s in sc['screens']}
    fixed = {norm(x) for p in data['parts'] for c in p['chapters'] for x in [c['place'], c['note']] + [sc['title'] for sc in c['scenes']]}
    out, n = [], 0
    def changed(where, what, a, b):
        nonlocal n; n += 1; out.append(f'\n[{where}] {what}\n  - {a}\n  + {b}')
    for sid, s in screens.items():
        if sid == BLANK and s == {'left': 'Player', 'right': 'Nobody', 'voice': 'Narrator', 'text': [], 'choices': [{'text': 'Continue.', 'more': [], 'goes': 'Goes to next_screen'}]}: continue
        if sid not in was: n += 1; out.append(f'\n[{sid}] NEW SCREEN\n  {json.dumps(s, ensure_ascii=False)}'); continue
        old = was[sid][0]
        for k in ('left', 'right', 'voice'):
            if old[k] != s[k]: changed(sid, k, old[k], s[k])
        if ' '.join(old['text']) != ' '.join(s['text']): changed(sid, 'text', '\n    '.join(old['text']), '\n    '.join(s['text']))
        if old['choices'] != s['choices']:
            show = lambda c: ' · '.join([c['text']] + c['more'] + [c['goes']])
            if len(old['choices']) == len(s['choices']):
                for i, (a, b) in enumerate(zip(old['choices'], s['choices'])):
                    if a != b: changed(sid, f'choice {i + 1}', show(a), show(b))
            else:
                a, b = [show(c) for c in old['choices']], [show(c) for c in s['choices']]
                changed(sid, 'choices', '\n    '.join(x for x in a if x not in b) or '(none taken out)', '\n    '.join(x for x in b if x not in a) or '(none added)')
    for sid in was:
        if sid not in screens: n += 1; out.append(f'\n[{sid}] SCREEN TAKEN OUT ({was[sid][1]})')
    for p in data['parts']:
        for c in p['chapters']:
            if c['journal'] and quests.get(norm(c['name'])) != norm(c['journal']): changed(c['name'], 'journal', norm(c['journal']), quests.get(norm(c['name']), '(gone)'))
    started = False
    for x in notes:
        if x[0] in was or any(norm(x[0]) == norm(c['name']) for p in data['parts'] for c in p['chapters']): started = True
        if started and x[1] not in fixed and not (len(x) > 2 and re.match(r'^(heading)?[12]$', x[2])) and not x[0].startswith('Characters, poses') and x[0] != 'Other pictures' and not x[0].startswith(BLANK):
            if x[0] in was or x[0] in quests or len(x) == 2 or x[0]: n += 1; out.append(f'\n[after {x[0]}] note: {x[1]}')
    for sid, t in comments: n += 1; out.append(f'\n[{sid}] comment: {t}')
    print(f'{n} change{"" if n == 1 else "s"} ({len(screens) - 1} screens read; document written from {version or "an unknown version"})' + ''.join(out))


if __name__ == '__main__':
    mode, js, path = sys.argv[1:4]; data = json.load(open(js, encoding='utf8'))
    write(data, path) if mode == 'write' else read(data, path)
