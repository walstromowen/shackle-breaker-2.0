/* An encounter acted out on the map, where it happens (drawn by screens/encounter/mapScene.js). The hero stands where they stood; whoever or whatever was met stands
   there too, and they walk, turn, start, fall and leave as the encounter goes on. This file is what happens; it draws nothing.

   An encounter's `cast` says who is there:
     cast: { bear: { met: true },                                  the character or thing on the map that began it (its own sprite, where it stood); with an `at` and a
                                                                   `sprite` it is there too when nothing on the map began it
             wolf: { sprite: 'germanSheepherdSprite', at: [3, -1] },     someone else, from the start
             gang: { sprite: 'madmanSprite', at: [6, 1], out: true },    ... or who only comes when a cue calls them ('come')
             body: { sprite: 'legionaryPatrolSprite', at: [2, 1], dead: true, facing: 'DOWN' },
             fire: { prop: 'CAMPFIRE', at: [2, 0] },                     a thing: an object of the map (mapObjectDefinitions.js)
             lord: { find: ['ARC_KNIGHT_NPC'] },                         someone or something of the map, near by, that did not begin it (after a fight: the one beaten)
             codey: { find: ['CODEY_NPC'], sprite: '...', at: [2, 1], out: true },   ... or, when the map has no such one near by, one of the scene's own (a `prop` likewise)
             storm: { picture: { sheet: 'encounter_cyclone', col: 0, row: 0, size: 128 }, at: [6, 0], out: true },   a drawing that is no object of the map (`frames`, `fps`: it moves; `flat`: it lies on the ground, under everyone)
             g2: { find: GUARDS, nth: 1 },                               the next nearest of them (0: the nearest), where several of a kind stand about
             wall: { here: true, at: [0, -3] },                          only a place: where an arrow comes from (`at` a tile of the map, { col, row }: just there, however far)
             friend: { betrayer: true } }                                the member of the party it is about
   `grazes: true` (the deer): standing, its head is down at the grass and stays there; it comes up, once, when something is up (it is marked '!' or '?', shakes,
   or looks at someone), and goes down again when it looks away.
   `dead: true` lies there, `lies: objectId`: dead when it is over, that object lies on the map where they fell; `out: true` is not there yet, `group: { id, not }` is only there where that choice was made for the place (EncounterController offerGroup).
   Places are [ahead, side] in tiles from where the hero stood when it began: `ahead` towards what was met, `side` to the right of that. Whatever stands in the way there, the
   nearest place that can be walked to is taken instead. [name, ahead, side] is counted from where that one stands. 'from' is the tile the hero came from when the encounter
   caught them (stepping within sight or reach of something), or else the one they stood on: who backs away goes back there.
   { before: name, by, side } is in front of something that has a front (an altar, a gate: they all face down the map), in the middle of it, `by` tiles off, whichever
   way the hero came to it; `side` to the right of that.
   { of: name, to: name, by } is `by` tiles from the one straight towards the other, as the two stand when the cue comes (below 0: straight away from them).

   A stage's `play` says what they do, in seconds from the stage's opening (or '+0.5': from when its words are said): play: [[0.4, 'bear', 'look', 'hero'], [0.8, 'bear', 'run', 'hero'], ...]
     walk / run / back  to          someone (stops beside them), a place [ahead, side], 'from', 'post' (the tile they themselves stood on when it began; walked back to, they stand there as they did), 'off' (away, out of the picture), or, in a house, 'door' (out of it, by its front door).
                                    'next' is just inside the next room: where somebody can come from. `back` goes there facing the way they came
     come   from, to                a cast member who was `out`: from that place, walking to `to`
     look   to                      turn to someone, or 'UP' 'DOWN' 'LEFT' 'RIGHT', or 'away' from the hero
     hop / shake seconds / mark '!' | '?' | '...' | 'heart' | 'anger' | 'note'
     fall / rise                    dies where it stands (its sheet's death: `<sprite>Death`), or is on its feet again (`rise` waits for the fall to be over).
                                    A FALL IS SHOWN WHOLE, or not at all: never stopped or turned back half-way. Whoever is hurt, tired or bent over
                                    something stays on their feet (shake, look DOWN)
                                    NOBODY SPEAKS IN THE MIDDLE OF IT: whoever is beaten, hurt or dying says it on their feet, and the fall comes after the
                                    words, whole (its own stage). (backend/test/speakstanding.test.js)
     sink   px, seconds             goes down into the ground (sand, water, a pit) by so many pixels of the art; 0 comes out again
     drop   to                      falls out of the sky there, someone who was `out`
     gone / show                    fades out, fades in
     become  objectId               a thing changes (a chest opens); someone: another sheet (up from their knees)
     throw  target / shoot target   a stone, or an arrow, goes to someone or to a place
     glow   'r, g, b', seconds      a light about it
     sfx    id, volume              (the who is only a name: 'hero')
   and of the whole picture: ['camera', 'on', name | 'all'], ['camera', 'jolt'], ['screen', 'dark' | 'light', seconds, how dark 0..1].
   Whoever comes at the hero (walks or runs to them) is faced by the hero, and by the party behind them, all the way, as soon as they stand still themselves.
   Whoever was walked up to and spoken to turns to face the hero as it opens, unless that first stage has them do something else (look, walk, run, back, come, fall).
   What a stage shows stays so in the next one. A stage left before its cues are done has them all done at once. */
export const DIRS = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
const SPEED = { walk: 2.6, run: 5.4, back: 1.7 };             // tiles a second
const GRAZE = { down: 5, rate: 7, chew: [5, 5, 6, 6, 7, 7, 6, 6], chewing: 4 };   // a grazer's standing pictures: 0 its head up .. `down` at the grass, then it chews; pictures a second
const STRIDE = { walk: 1.6, run: 2.4, back: 1.6 };            // tiles to one round of the walk
export const DEATH = { frames: 9, rate: 7.5, down: 6 };   // the death sheets (tools/art/deaths.py); `down`: from this frame on, on the ground
const REACH = 14, OUT = 11;                                   // how far a path is looked for; how far off is out of the picture
export const VERBS = ['walk', 'run', 'back', 'come', 'look', 'hop', 'shake', 'mark', 'fall', 'drop', 'sink', 'rise', 'gone', 'show', 'become', 'throw', 'shoot', 'glow', 'sfx', 'on', 'jolt', 'dark', 'light'];
const TURNS = ['look', 'walk', 'run', 'back', 'come', 'fall'];   // (what says which way someone faces)
export const MARKS = ['!', '?', '...', 'heart', 'anger', 'note'];

export const dirTo = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'RIGHT' : 'LEFT') : (dy > 0 ? 'DOWN' : 'UP'));
const key = (c, r) => `${c},${r}`;
const step = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

// where the others of a shared encounter stand, [ahead, side] of the one it is about: three players of three characters each fit
const BESIDE = [[-1, 1], [-1, -1], [-1, 0], [-2, 0], [-2, 1], [-2, -1], [-1, 2], [-1, -2]];

export class Staging {
    /** `world`: { canMove(c, r, nc, nr, dir) }; `hero`: { col, row, dir }; `trail`: where the party behind the hero stands, [{ col, row, dir }];
     *  `met`: the thing on the map that began it, or null: { col, row, w, sprite, frame, facing } (sprite: a character); `emit(event, data)` for its sounds */
    constructor({ cast = null, world, hero, from = null, trail = [], met = null, heading = null, find = () => null, emit = () => {} }) {
        const faced = hero.dir || 'DOWN';
        if (heading) hero = { ...hero, dir: heading };   // (an encounter with a way of its own: it is ahead, whichever way the hero came)
        this.world = world; this.emit = emit; this.met = met; this.cast = cast;
        const dx = met ? met.col + ((met.w || 1) - 1) / 2 - hero.col : DIRS[hero.dir || 'DOWN'][0], dy = met ? met.row - hero.row : DIRS[hero.dir || 'DOWN'][1];
        this.origin = { col: hero.col, row: hero.row }; this.from = from || this.origin;
        this.faced = faced;
        this.ahead = dx || dy ? dirTo(dx, dy) : hero.dir || 'DOWN';
        this.actors = new Map(); this.flying = []; this.cues = []; this.later = []; this.t = 0; this.stage = null;
        this.focus = null; this.jolt = 0; this.dark = 0; this.darkTo = 0; this.darkRate = 1;
        this.add('hero', { col: hero.col, row: hero.row, dir: met && (dx || dy) ? this.ahead : hero.dir || 'DOWN', hero: true });
        trail.forEach((p, i) => this.add(`party${i + 1}`, { col: p.col, row: p.row, dir: p.dir || this.ahead, party: i + 1 }));
        this.reach = this.reachable(hero.col, hero.row);
        for (const [name, c] of Object.entries(cast || {})) {
            if (c.met && (met || !c.at)) {
                if (!met) continue;
                this.add(name, { col: met.col, row: met.row, wide: met.w || 1, sprite: c.sprite || met.sprite, grazes: c.grazes, head: met.head ?? GRAZE.down, frame: met.frame, dir: c.facing || met.facing || 'DOWN', met: true, thing: !met.sprite && !c.sprite, dead: c.dead, lies: c.lies });
                continue;
            }
            const there = c.find && find(c.find, c.nth || 0);
            if (c.find && !there && !c.sprite && !c.prop) continue;
            const at = c.stands || there || (c.here && c.at && Number.isFinite(c.at.col) ? c.at : this.place(c.at || [2, 0]));
            this.add(name, { col: at.col, row: at.row, wide: at.w || c.wide || 1, sprite: c.sprite || (there && there.sprite) || undefined, grazes: c.grazes, head: GRAZE.down, prop: there ? undefined : c.prop, frame: c.frame || (there && there.frame) || undefined, found: there ? there.object : null, betrayer: c.betrayer,
                dir: c.facing || (c.stands && c.stands.dir) || (there && there.facing) || dirTo(hero.col - at.col, hero.row - at.row), dead: c.dead, out: !there && c.out, picture: c.picture, here: c.here, fades: c.fades, sunk: 0, sinkTo: 0, sinkRate: 20, thing: !!c.picture || !!c.here || (!!c.prop && !there) || !!(there && !there.sprite && !c.sprite), lamp: c.lamp, lies: c.lies });
        }
        // nothing on the map began it (the one beaten in a fight speaks): the hero has turned to who is there
        const there = !met && [...this.actors.values()].find((a) => a.found && !a.thing);
        if (there) this.get('hero').dir = this.facing(this.get('hero'), there);
    }

    add(name, a) {
        const full = { name, wide: 1, state: 'idle', phase: 0, idle: this.actors.size * 0.37, alpha: a.out ? 0 : 1, alphaTo: a.out ? 0 : 1, path: [], hop: 0, shake: 0, mark: null, markT: 0, glow: null, dying: a.dead ? DEATH.frames - 1 : -1, high: 0, ...a, x: a.col, y: a.row };
        full.post = { col: a.col, row: a.row, dir: full.dir };
        if (full.grazes) full.headTo = GRAZE.down;
        this.actors.set(name, full);
        return full;
    }
    get(name) { return this.actors.get(name); }
    /** the hero (`a`), or one behind them, keeps an eye on `name`, or on nobody */
    watch(a, name) { if (a && (a.hero || a.party)) a.eye = name && name !== a.name ? name : null; }
    /** `n` people stand with the hero: whoever is not here yet takes a place beside or behind them (a shared encounter: the other players' characters, who come
     *  from wherever they were on their own screens, and stand in the same places on every one) */
    join(n) {
        for (let i = 1; i <= n; i++) if (!this.actors.has(`party${i}`)) {
            const at = this.place(BESIDE[(i - 1) % BESIDE.length]);
            this.add(`party${i}`, { col: at.col, row: at.row, dir: this.get('hero').dir, party: i });
        }
    }

    /** the tile at [ahead, side] of where the hero stood */
    spot(p) {
        if (p === 'from') return this.from;
        if (p === 'door') return this.world.door || this.from;
        if (p === 'next') return this.world.next || this.spot([4, 2]);
        if (p.before) { const o = this.actors.get(p.before) || this.get('hero'); return { col: Math.round(o.x + (o.wide - 1) / 2) + (p.side || 0), row: Math.round(o.y) + (p.by || 1) }; }
        if (p.of) {   // `by` tiles from the one it is `of` towards `to` (below 0: away from them), straight, the way they stand from each other now
            const o = this.actors.get(p.of) || this.get('hero'), t = this.actors.get(p.to) || this.get('hero'), x = Math.max(o.x, Math.min(o.x + o.wide - 1, t.x + (t.wide - 1) / 2));
            const [dx, dy] = DIRS[dirTo(t.x + (t.wide - 1) / 2 - x, t.y - o.y)]; return { col: x + dx * p.by, row: o.y + dy * p.by };
        }
        const from = p.length > 2 && this.actors.get(p[0]), [ahead, side] = p.length > 2 ? p.slice(1) : p, [ax, ay] = DIRS[this.ahead], rx = -ay, ry = ax;
        if (from) return { col: Math.round(from.x + (from.wide - 1) / 2) + ax * ahead + rx * side, row: Math.round(from.y) + ay * ahead + ry * side };
        return { col: this.origin.col + ax * ahead + rx * side, row: this.origin.row + ay * ahead + ry * side };
    }
    taken(c, r, but = null) {
        for (const a of this.actors.values()) {
            if (a === but || a.out || a.here || a.leaving || (a.dying >= 0 && !a.met)) continue;
            const e = a.path.length ? a.path[a.path.length - 1] : { col: a.col, row: a.row };
            if (r === e.row && c >= e.col && c < e.col + a.wide) return true;
        }
        return false;
    }
    /** every tile that can be walked to from here, and how: "c,r" -> { col, row, from, d } */
    reachable(col, row, far = REACH) {
        const seen = new Map([[key(col, row), { col, row, from: null, d: 0 }]]), queue = [seen.get(key(col, row))];
        for (let i = 0; i < queue.length; i++) {
            const at = queue[i]; if (at.d >= far) continue;
            for (const [dir, [dx, dy]] of Object.entries(DIRS)) {
                const c = at.col + dx, r = at.row + dy, k = key(c, r);
                if (seen.has(k) || !this.world.canMove(at.col, at.row, c, r, dir)) continue;
                const n = { col: c, row: r, from: at, dir, d: at.d + 1 };
                seen.set(k, n); queue.push(n);
            }
        }
        return seen;
    }
    /** the free tile the hero could reach that is nearest that place */
    place(where, but = null) {
        const want = Array.isArray(where) || where.before || where.of || typeof where === 'string' ? this.spot(where) : where;
        let best = null, least = Infinity;
        for (const n of this.reach.values()) {
            const d = Math.hypot(n.col - want.col, n.row - want.row) + (n.d > 9 ? 3 : 0);
            if (d < least && !this.taken(n.col, n.row, but)) { least = d; best = n; }
        }
        return best || want;
    }
    /** the way for `a` to `to`: a name (up to beside them), a place, their own 'post', or 'off' */
    way(a, to) {
        const all = this.reachable(a.col, a.row), who = typeof to === 'string' && this.actors.get(to);
        const at = to === 'post' ? a.post : who ? { col: who.path.length ? who.path[who.path.length - 1].col : who.col, row: who.path.length ? who.path[who.path.length - 1].row : who.row } : to === 'off' ? null : this.spot(to);
        const h = this.get('hero'), sx = Math.sign(a.x - h.x), sy = Math.sign(a.y - h.y);
        let best = null, least = Infinity;
        for (const n of all.values()) {
            let d;
            if (to === 'off') d = Math.max(0, OUT - Math.hypot(n.col - h.col, n.row - h.row)) * 4 + n.d * 0.2 - ((n.col - a.col) * sx + (n.row - a.row) * sy) * 0.5;
            else if (who) {
                const gx = Math.max(0, at.col - n.col, n.col - (at.col + who.wide - 1)), gy = Math.abs(n.row - at.row), off = gx + gy;
                if (!off) continue;
                d = Math.abs(off - 1) * 3 + n.d * 0.05 + (gx && gy ? 1 : 0);
            } else d = Math.hypot(n.col - at.col, n.row - at.row) * 3 + n.d * 0.05;
            if (a.lies && this.world.bare && !this.world.bare(n.col, n.row)) d += 1;   // (who is going to lie there does not fall over the furniture)
            if (a.lies && who && n.col === at.col && n.row < at.row) d += 1;   // (... nor right behind who fells them, where the body would seem to hang on their shoulders)
            if (a.lies && who && !who.hero && ((n.col === at.col && at.col === h.col && (n.row - at.row) * (n.row - h.row) < 0) || (n.row === at.row && at.row === h.row && (n.col - at.col) * (n.col - h.col) < 0))) d += 1;   // (... nor between them and the hero, straight ahead: they may be coming that way next)
            if (d < least && (n.d === 0 || to === 'post' || !this.taken(n.col, n.row, a))) { least = d; best = n; }
        }
        const path = [];
        for (let n = best; n && n.from; n = n.from) path.unshift({ col: n.col, row: n.row, dir: n.dir });
        return path;
    }

    /** the stage `id` opens: what it shows is cued (what the last one had left is done now) */
    open(id, stage) {
        for (const c of [...this.cues, ...this.later]) this.cue(c, true);
        const first = this.stage === null, play = (stage && stage.play) || [], after = (c) => typeof c[0] === 'string';
        this.stage = id; this.t = 0;
        this.cues = play.filter((c) => !after(c)).sort((a, b) => a[0] - b[0]);
        this.later = play.filter(after);                             // what waits for the words
        if (first) for (const [name, a] of this.actors) if (a.met && a.sprite && !a.thing && a.dying < 0 && !play.some((c) => c[1] === name && TURNS.includes(c[2]))) a.dir = this.facing(a, this.get('hero'));
        if (!this.cues.some((c) => c[1] === 'camera' && c[2] === 'on')) this.focus = null;
    }
    /** cut short: whatever was still cued is done, and the light is what it would have come to */
    finish() {
        for (const c of [...this.cues, ...this.later]) this.cue(c, true);
        this.cues = []; this.later = []; this.dark = this.darkTo;
    }
    /** nothing more is cued, and nobody is on the way anywhere (but those who are leaving) */
    get still() { return !this.cues.length && !this.later.length && !this.flying.length && [...this.actors.values()].every((a) => (a.leaving || !a.path.length) && !a.high && (a.dying < 0 || (!a.rising && !a.gettingUp && a.dying >= DEATH.frames - 1))); }

    cue([, who, verb, a1, a2], late = false) {
        if (who === 'camera') { if (verb === 'on') this.focus = a1; else if (verb === 'jolt' && !late) this.jolt = 0.45; return; }
        if (who === 'screen') { this.darkTo = verb === 'dark' ? a2 ?? 1 : 0; this.darkRate = 1 / Math.max(0.05, a1 || 1); return; }
        if (verb === 'sfx') { if (!late) this.emit('PLAY_SFX', { id: a1, volume: a2 ?? 1 }); return; }
        const names = who === 'party' ? [...this.actors.keys()].filter((n) => n.startsWith('party')) : [who];
        for (const n of names) { const a = this.actors.get(n); if (a) this.act(a, verb, a1, a2, late); }
    }
    act(a, verb, a1, a2, late) {
        if (a.grazes) {
            if (verb === 'look') a.headTo = a1 === 'away' ? GRAZE.down : 0;
            else if (verb === 'shake' || verb === 'fall' || (verb === 'mark' && (a1 === '!' || a1 === '?'))) a.headTo = 0;
        }
        const to = typeof a1 === 'string' ? this.actors.get(a1) : null;
        switch (verb) {
            case 'walk': case 'run': case 'back':
                this.settle(a); if (a.hero) this.backed = a1 === 'from';
                a.path = this.way(a, a1); a.gait = verb; a.then = to ? a1 : null; a.stands = a1 === 'post' && verb === 'walk' ? a.post.dir : null; a.leaving = a1 === 'off' || a1 === 'door';
                if (verb !== 'back') this.watch(a, null);
                if (to && to.hero && verb !== 'back' && !a.party && a.path.length) for (const p of this.actors.values()) if (!p.eye || !this.actors.get(p.eye).path.length) this.watch(p, a.name);
                if (a.leaving && !a.path.length) a.alphaTo = 0;
                if (a.stands && !a.path.length) a.dir = a.stands;
                break;
            case 'come': {
                a.out = false; a.alphaTo = 1; a.alpha = a.fades && !late ? 0 : 1; a.leaving = false;   // (`fades`: out of hiding)
                const p = this.place(a1 || [7, 0], a); a.col = a.x = p.col; a.row = a.y = p.row; a.path = [];
                this.act(a, a.comes || 'run', a2 || 'hero');
                if (!a.then && !a.leaving) a.then = 'hero';   // (wherever they come to a stand: with their face to the player, not to whoever they came past)
                break;
            }
            case 'look':
                this.watch(a, to && !to.party && to.path.length ? a1 : null);
                if (a.rising || a.gettingUp) { a.turns = a1; break; }               // (getting up: it turns once it stands)
                if (a.path.length && to && !a.leaving) a.then = a1;  // (on the way somewhere: it turns when it gets there)
                if (!a.path.length && a.dying < 0) a.dir = a1 === 'away' ? this.facing(a, this.get('hero'), -1) : DIRS[a1] ? a1 : to ? this.facing(a, to) : a.dir;
                break;
            case 'hop': a.hop = 0.32; break;
            case 'shake': a.shake = a1 || 0.6; break;
            case 'mark': a.mark = a1; a.markT = a2 || 1.4; a.markAge = 0; break;
            case 'fall':
                this.settle(a); a.x = a.col; a.y = a.row; a.path = []; a.rising = a.gettingUp = false; a.dying = late ? DEATH.frames - 1 : Math.max(0, a.dying);
                break;
            case 'rise': if (a.dying >= 0) { a.gettingUp = !late; if (late) a.dying = -1; } break;
            case 'sink': a.sinkTo = a1 || 0; a.sinkRate = Math.abs(a.sinkTo - (a.sunk || 0)) / Math.max(0.05, a2 || 0.6); if (late) a.sunk = a.sinkTo; break;
            case 'drop': {
                const p = this.place(to || a1 || [3, 0], a);
                a.out = false; a.alpha = a.alphaTo = 1; a.leaving = false; a.path = []; a.col = a.x = p.col; a.row = a.y = p.row; a.high = late ? 0 : 1;
                break;
            }
            case 'gone': a.alphaTo = 0; if (late) a.alpha = 0; break;
            case 'show':
                if (Array.isArray(a1) || to || (a1 && (a1.before || a1.of))) { const p = this.place(to || a1, a); a.col = a.x = p.col; a.row = a.y = p.row; }
                a.out = false; a.alphaTo = 1; break;
            case 'become': if (a.sprite && !a.thing) a.sprite = a1; else { a.prop = a1; a.made = null; } break;
            case 'throw': case 'shoot': {
                const p = to || (Array.isArray(a1) && (({ col, row }) => ({ x: col, y: row }))(this.spot(a1)));
                if (!p || late) break;
                a.dir = dirTo(p.x - a.x, p.y - a.y);
                this.flying.push({ kind: verb, x: a.x, y: a.y, to: { x: p.x, y: p.y }, t: 0, dur: Math.max(0.12, Math.hypot(p.x - a.x, p.y - a.y) / (verb === 'shoot' ? 16 : 7)) });
                break;
            }
            case 'glow': a.glow = a1 ? { rgb: a1, t: 0, dur: a2 || 0 } : null; break;
        }
    }
    /** which of its standing pictures a grazer shows (undefined: the usual ones, in turn) */
    standing(a) { return !a.grazes ? undefined : a.head < GRAZE.down ? Math.floor(a.head) : GRAZE.chew[Math.floor(a.idle * GRAZE.chewing) % GRAZE.chew.length]; }
    facing(a, b, sign = 1) { return dirTo((b.x + (b.wide - 1) / 2 - a.x) * sign, (b.y - a.y) * sign) }
    /** someone in the middle of a step stands on the tile they were going to */
    settle(a) { if (a.path.length) { const n = a.path[0]; a.col = n.col; a.row = n.row; } }

    /** `said`: the stage's words are said */
    update(dt, said = true) {
        this.t += dt;
        if (said && this.later.length) { this.cues = [...this.cues, ...this.later.map((c) => [this.t + Number(c[0]), ...c.slice(1)])].sort((a, b) => a[0] - b[0]); this.later = []; }
        while (this.cues.length && this.cues[0][0] <= this.t) this.cue(this.cues.shift());
        this.jolt = Math.max(0, this.jolt - dt);
        this.dark = step(this.dark, this.darkTo, dt * this.darkRate);
        for (const f of this.flying) f.t += dt;
        this.flying = this.flying.filter((f) => f.t < f.dur);
        for (const a of this.actors.values()) {
            a.alpha = step(a.alpha, a.alphaTo, dt * 2.5);
            if (a.sinkTo !== undefined) a.sunk = step(a.sunk || 0, a.sinkTo, dt * a.sinkRate);
            a.hop = Math.max(0, a.hop - dt); a.shake = Math.max(0, a.shake - dt);
            if (a.mark) { a.markAge += dt; if ((a.markT -= dt) <= 0) a.mark = null; }
            if (a.glow) { a.glow.t += dt; if (a.glow.dur && a.glow.t > a.glow.dur) a.glow = null; }
            if (a.high > 0) { a.high = Math.max(0, a.high - dt * 3.2); if (!a.high) this.jolt = 0.45; }
            if (a.dying >= 0) {
                if (a.gettingUp && a.dying >= DEATH.frames - 1) { a.gettingUp = false; a.rising = true; }   // (down first, all the way)
                a.dying = a.rising ? a.dying - dt * DEATH.rate : Math.min(DEATH.frames - 1, a.dying + dt * DEATH.rate); a.state = 'idle';
                if (a.dying >= 0) continue;
                a.dying = -1; a.rising = false; if (a.turns) { this.act(a, 'look', a.turns); a.turns = null; }                     // (on its feet again: what it was told to do meanwhile, it does now)
            }
            this.move(a, dt);
        }
    }
    move(a, dt) {
        let left = dt * SPEED[a.gait || 'walk'];
        if (!a.path.length) { const e = a.eye && this.actors.get(a.eye); if (e) a.dir = this.facing(a, e); a.state = 'idle'; a.idle += dt; if (a.grazes) a.head = step(a.head, a.headTo, dt * GRAZE.rate); return; }
        if (a.grazes) a.head = 0;
        a.phase = (a.phase + left / STRIDE[a.gait]) % 1; a.state = a.gait === 'run' ? 'run' : 'walk';
        while (left > 0 && a.path.length) {
            const n = a.path[0], dx = n.col - a.x, dy = n.row - a.y, d = Math.hypot(dx, dy);
            if (d > 0.001) a.dir = dirTo(a.gait === 'back' ? -dx : dx, a.gait === 'back' ? -dy : dy);
            if (d > left) { a.x += (dx / d) * left; a.y += (dy / d) * left; left = 0; } else { a.x = n.col; a.y = n.row; a.col = n.col; a.row = n.row; a.path.shift(); left -= d; }
        }
        const h = this.get('hero');
        if (a.leaving && (!a.path.length || Math.hypot(a.x - h.x, a.y - h.y) > OUT - 2)) a.alphaTo = 0;
        if (!a.path.length) { a.state = 'idle'; const t = a.then && this.actors.get(a.then); if (t) a.dir = this.facing(a, t); else if (a.stands) a.dir = a.stands; }
    }

    /** where the hero and those behind have ended up, or null where they stood all along: { col, row, dir, trail } */
    ended() {
        const h = this.get('hero'), at = (a) => { const n = a.path[a.path.length - 1] || a; return { col: Math.round(n.col), row: Math.round(n.row) }; }, now = at(h);
        if (now.col === this.origin.col && now.row === this.origin.row && h.dir === this.faced) return null;
        return { ...now, dir: h.dir };
    }

    /** what the camera looks at, in tiles: whom it is on; else the hero, and as much of the others as keeps the hero near the middle */
    look() {
        const h = this.get('hero'), on = this.focus && this.focus !== 'all' && this.actors.get(this.focus);
        if (on) return { x: on.x + (on.wide - 1) / 2, y: on.y };
        const about = [...this.actors.values()].filter((a) => a !== h && !a.party && !a.here && !a.out && !a.leaving && a.alphaTo > 0 && Math.abs(a.x - h.x) < 9 && Math.abs(a.y - h.y) < 6);
        const xs = [h.x, ...about.map((a) => a.x + (a.wide - 1) / 2)], ys = [h.y, ...about.map((a) => a.y)];
        return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    }
}
