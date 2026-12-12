"""shared/world/biomeArt.js, written one biome at a time.

Each biome's redrawn art is its own block in the file (between `// <BIOME>` and `// </BIOME>`): a map of old sheet keys to its own keys, and a
list of its flat keys. An install rewrites only its own block, so the plains install (plains_rollout/rollout.py) and the desert install
(desert_rollout/desert.py) never overwrite each other.

The ALL block is art redrawn for every biome and interior (torch/torch.py: the standing torch). Its objects are left out of the biome blocks
(writing ALL takes them out of every other block; writing a biome leaves them out of its own), so they are drawn the one way everywhere.
"""
import json, os, re
ROOT = os.path.abspath(f'{os.path.dirname(os.path.abspath(__file__))}/../../..')
FILE = f'{ROOT}/shared/world/biomeArt.js'
HEAD = ("/* Art redrawn for one biome (tools/art/sources/biome_art.py; the plains: plains_rollout/rollout.py, the desert: desert_rollout/desert.py):\n"
        "   a map object's sheet key, as its definition resolves it, swapped for the biome's own drawing. Everywhere else the object keeps its\n"
        "   old sheet. A list: several drawings, one chosen per cell. The flat ones (grass, pebbles, a stick) lie on the ground and throw no cast shadow.\n"
        "   ALL: art redrawn for every biome and interior (left out of the biome blocks); it throws the sun's cast shadow only in a biome with a\n"
        "   block of its own, where everything else does too. */\n")

def _blocks(text):
    return dict(re.findall(r'// <(\w+)>\n(.*?)// </\1>\n', text, re.S))

def write(biome, art, flat):
    """art: {old sheet key: key or [keys]}, flat: [keys]"""
    text = open(FILE).read() if os.path.exists(FILE) else ''
    blocks = _blocks(text)
    if biome == 'ALL':
        for b in blocks: blocks[b] = '\n'.join(l for l in blocks[b].split('\n') if not any(l.startswith(f'    {f}:') for f in art)) if b != 'ALL' else blocks[b]
    else:
        shared = re.findall(r'^    (\w+):', blocks.get('ALL', '').split('};')[0], re.M)
        art = {f: k for f, k in art.items() if f not in shared}
    body = ',\n'.join(f"    {f}: " + (json.dumps(k).replace('"', "'") if isinstance(k, list) else f"'{k}'") for f, k in sorted(art.items()))
    blocks[biome] = (f"const {biome} = {{\n{body}\n}};\n"
                     f"const {biome}_FLAT = [{', '.join(repr(k) for k in sorted(set(flat)))}];\n")
    order = ['PLAINS', 'DESERT'] + sorted(b for b in blocks if b not in ('PLAINS', 'DESERT', 'ALL')) + ['ALL']
    names = [b for b in order if b in blocks]
    out = HEAD + ''.join(f'// <{b}>\n{blocks[b]}// </{b}>\n' for b in names)
    out += f"export const BIOME_ART = {{ {', '.join(b for b in names if b != 'ALL')} }};\n"
    out += f"export const ALL_ART = {'ALL' if 'ALL' in blocks else '{}'};\n"
    out += f"export const FLAT_ART = new Set([{', '.join('...' + b + '_FLAT' for b in names)}]);\n"
    open(FILE, 'w').write(out)
