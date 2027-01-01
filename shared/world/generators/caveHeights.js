/* Two-tall cliffs and natural bridges in the caves (CaveGenerator), as on the overworld (bluffs.js, bridgeSites.js). Both are added once a cave is dug and
   its ledges are joined by stairs:
     TALL CLIFFS   a piece of a ledge in front of a rock face is filled up to the face's top but for its last row: the face then drops two levels, over
                   that one-row step.
     BRIDGES       a spur of the ledge two levels above the ground runs out from either side of a cavern, and an arch joins them: its cells are the
                   deck's level and also a PASS, walked beneath at the ground's level (WorldManager.passAt).
   Each is kept only if every part of the cave can still be reached (new stairs may be cut for that); otherwise the cave is put back as it was. */
import { FIRST_PLATEAU } from '../biomeDefinitions.js';

export const CAVE_HEIGHTS = {
    BRIDGE: { CHANCE: 0.9, SECOND: 0.35, TRIES: 10, ARM: 22, APART: 16 },   // how many caves have one, and a second; the longest spur; cells between two bridges
    CLIFFS: { MIN: 2, MAX: 5, TRIES: 14, WIDE: [6, 15], DEEP: 6 },         // pieces of tall cliff in a cave; how wide a piece is; the widest ledge that is filled up
};
const GROUND = FIRST_PLATEAU - 1;       // the ground beneath a bridge
const STEP = FIRST_PLATEAU, DECK = FIRST_PLATEAU + 1;
const SPAN = 3;                         // rows of a deck (the last is its lip)

/* the passes of a cave, with what WorldManager and the renderer ask of BridgeSites */
export class CavePasses {
    constructor() { this.passes = []; }
    passAt(c, r) { return this.passes.find((p) => c >= p.c0 && c <= p.c1 && r >= p.r0 && r <= p.r1) || null; }
    passesIn(c0, r0, c1, r1) { return this.passes.filter((p) => p.c0 <= c1 && p.c1 >= c0 && p.r0 <= r1 && p.r1 >= r0); }
    /* whether the cavern's floor under a bridge is the dirt (or ice) that lies before and behind it */
    dirtUnder(c, r) { return this.passes.some((p) => p.dirt.has(c + ',' + r)); }
    /* kept bare: the deck, its ends and the ground before and behind it */
    clearAt(c, r) { return this.passes.some((p) => c >= p.c0 - 2 && c <= p.c1 + 2 && r >= p.r0 - 4 && r <= p.r1 + 4); }
}

const snapshot = (gen) => ({ level: gen.level.slice(), protect: gen.protect.slice(), held: gen.held.slice(), stairs: gen.stairs.slice(), cells: new Map(gen._stairCells) });
const restore = (gen, s) => { gen.level = s.level; gen.protect = s.protect; gen.held = s.held; gen.stairs = s.stairs; gen._stairCells = s.cells; };

/* what may not be touched: the doorway, a bridge, a puzzle; a stair's pad may (commit takes the stair away, and another is cut) */
function fixedCells(gen) {
    const fixed = gen.protect.slice();
    for (const s of gen.stairs) for (const [c0, r0, c1, r1] of s.pad || []) for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) fixed[gen._idx(c, r)] = 0;
    for (let i = 0; i < fixed.length; i++) if (gen.held[i]) fixed[i] = 1;
    return fixed;
}
/* take away the stairs whose pads the cells lie on */
export function dropStairs(gen, cells) {
    const on = new Set(cells.map(([c, r]) => c + ',' + r));
    const hit = (s) => (s.pad || []).some(([c0, r0, c1, r1]) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (on.has(c + ',' + r)) return true; return false; });
    const gone = gen.stairs.filter(hit);
    if (!gone.length) return;
    gen.stairs = gen.stairs.filter((s) => !gone.includes(s));
    gen._stairCells = new Map([...gen._stairCells].filter(([, s]) => !gone.includes(s)));
    for (const s of gone) for (const [c0, r0, c1, r1] of s.pad) for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!gen.held[gen._idx(c, r)]) gen.protect[gen._idx(c, r)] = 0;
    for (const s of gen.stairs) for (const [c0, r0, c1, r1] of s.pad || []) for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) gen.protect[gen._idx(c, r)] = 1;   // (pads can touch)
}

/* write the cells ([c, r, level]) for good and mend what they cut off; false (and the cave as it was) when some of it stays cut off */
function commit(gen, cells, pass, ok) {
    const was = snapshot(gen), before = gen._reachable();
    dropStairs(gen, cells);
    for (const [c, r, lv] of cells) { const i = gen._idx(c, r); gen.level[i] = lv; gen.protect[i] = gen.held[i] = 1; }
    if (pass) gen.bridges.passes.push(pass);
    let now = gen._reachable();
    for (let i = 0; i < 3 && now.lost.length; i++) { gen._connect(false); gen._cleanUp(); now = gen._reachable(); }
    // (a cave that had to be filled in a good deal to join it up again is not worth it)
    if (!now.lost.length && now.nReached > before.nReached * 0.9 - cells.length && cells.every(([c, r, lv]) => gen._lv(c, r) === lv) && ok(now)) return true;
    if (pass) gen.bridges.passes.pop();
    restore(gen, was);
    return false;
}

function bridge(gen, n) {
    const B = CAVE_HEIGHTS.BRIDGE, lv = (c, r) => gen._lv(c, r), b = gen.bounds;
    const fixed = fixedCells(gen), free = (c, r) => gen._inside(c, r) && !fixed[gen._idx(c, r)];
    const low = (c, r) => free(c, r) && lv(c, r) <= GROUND;
    // rows of open ground from here down, per cell
    const run = new Int16Array(gen.W * (gen.H + 1));
    for (let r = b.maxR; r >= b.minR; r--) for (let c = b.minC; c <= b.maxC; c++) { const i = gen._idx(c, r); run[i] = low(c, r) ? run[i + gen.W] + 1 : 0; }
    const NORTH = 3, ROWS = NORTH + SPAN + 2 + 3;
    /* no nicks where a spur joins its ledge: what lies one or two cells wide between high ground on both sides is filled up */
    const close = (cells) => {
        const at = new Map(cells.map(([c, r, l]) => [c + ',' + r, l])), get = (c, r) => at.get(c + ',' + r) ?? lv(c, r);
        const cs = cells.map((p) => p[0]), rs = cells.map((p) => p[1]);
        const x0 = Math.min(...cs) - 5, x1 = Math.max(...cs) + 5, y0 = Math.min(...rs) - 2, y1 = Math.max(...rs) + 2;
        for (let go = 0; go < 3; go++) for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) {
            if (!free(c, r) || get(c, r) >= DECK) continue;
            const h = (dc, dr, n) => { for (let i = 1; i <= n; i++) if (get(c + dc * i, r + dr * i) >= DECK) return i; return 9; };
            if (h(-1, 0, 2) + h(1, 0, 2) <= 3 || h(0, -1, 1) + h(0, 1, 1) <= 2) at.set(c + ',' + r, DECK);
        }
        const out = [...at].map(([k, l]) => [...k.split(',').map(Number), l]);
        for (const [c, r, l] of [...out]) if (l === DECK && get(c, r + 1) < STEP) { if (!free(c, r + 1)) return null; out.push([c, r + 1, STEP]); }
        return out;
    };
    /* the spur from the gap's side at column `from` out to the ledge it grows from: its cells, or null */
    const spur = (from, dir, r0) => {
        const cells = [];
        let up = 0, down = 0;
        for (let k = 1; k <= B.ARM; k++) {
            const c = from + dir * k;
            if ([0, 1, 2].every((d) => [0, 1, 2].every((j) => lv(c + dir * j, r0 + d) === DECK))) return k > 2 ? close(cells) : null;
            const wide = (salt) => (k < 3 ? 0 : Math.min(3, Math.floor((k - 1) / 3 + gen._hash(Math.floor(k / 3) * dir, r0, salt) * 1.4)));
            up = Math.max(up, wide(951)); down = Math.max(down, wide(952));   // (ever broader towards the ledge)
            const top = r0 - up, end = r0 + SPAN - 1 + down;
            for (let r = top; r <= end + 1; r++) {
                if (!free(c, r) || lv(c, r) > DECK) return null;
                if (r <= end) cells.push([c, r, DECK]);
                else if (lv(c, r) < STEP) cells.push([c, r, STEP]);
            }
            if (!free(c, end + 2) && lv(c, end + 2) < STEP) return null;
        }
        return null;
    };
    const found = [];
    for (let r0 = b.minR + 7; r0 <= b.maxR - 12; r0++) for (let c0 = b.minC + 7; c0 <= b.maxC - 14; c0++) {
        if (run[gen._idx(c0, r0 - NORTH)] < ROWS) continue;
        const w = 5 + Math.floor(gen._hash(c0, r0, 950 + n) * 3);
        let open = true;
        for (let c = c0 + 1; c < c0 + w && open; c++) open = run[gen._idx(c, r0 - NORTH)] >= ROWS;
        if (!open || gen.bridges.passes.some((p) => Math.hypot(p.c0 - c0, p.r0 - r0) < B.APART)) continue;
        const west = spur(c0, -1, r0), east = west && spur(c0 + w - 1, 1, r0);
        if (east) found.push({ c0, w, r0, cells: [...west, ...east], score: west.length + east.length + gen._hash(c0, r0, 955) * 40 });
    }
    found.sort((x, y) => x.score - y.score);
    const tried = [];
    for (const f of found) {
        if (tried.length >= B.TRIES) break;
        if (tried.some((t) => Math.abs(t.c0 - f.c0) < 4 && Math.abs(t.r0 - f.r0) < 4)) continue;   // (much the same place)
        tried.push(f);
        const { c0, w, r0 } = f, c1 = c0 + w - 1, lip = r0 + SPAN - 1, cells = f.cells, dirt = new Set();
        for (let c = c0 - 1; c <= c1 + 1; c++) for (let r = r0; r <= lip + 2; r++) if (lv(c, r) === 1) dirt.add(c + ',' + r);
        for (let c = c0; c <= c1; c++) {
            for (let r = r0; r <= lip; r++) cells.push([c, r, DECK]);
            cells.push([c, lip + 1, STEP]);
            for (const r of [lip + 2, r0 - 2, r0 - 1, lip + 3, lip + 4]) cells.push([c, r, lv(c, r)]);   // (the ground before and behind it stays as it is)
        }
        const pass = { kind: 'cave' + n, id: `cave:${gen.interiorId}:${gen.seed}:${n}`, c0, c1, r0, lip, r1: lip + 2, dirt };
        const mid = (c0 + c1) >> 1;
        if (commit(gen, cells, pass, (now) => [[mid, r0], [mid, r0 - 1], [mid, lip + 3]].every((p) => now.seen.has(now.at(p))))) return true;
    }
    return false;
}

function cliffs(gen) {
    const C = CAVE_HEIGHTS.CLIFFS, b = gen.bounds, found = [];
    for (let top = DECK; top <= gen.wallN; top++) {
        // per column: where a face of this level looks south onto a ledge that ends in a drop of its own not far off: [the ledge's first row, its last]
        const at = (c) => {
            const out = [];
            for (let r = b.minR + 2; r < b.maxR - 8; r++) {
                if (gen._lv(c, r) !== top || gen._lv(c, r + 1) !== top - 1) continue;
                let e = r + 1;
                while (gen._lv(c, e + 1) === top - 1) e++;
                if (e - r < 2 || e - r > C.DEEP || gen._lv(c, e + 1) >= top - 1) continue;
                let ok = true;
                for (let q = r + 1; q <= e + 1 && ok; q++) ok = gen._inside(c, q) && !gen.protect[gen._idx(c, q)] && !gen.bridges.clearAt(c, q);
                if (ok) out.push([r + 1, e]);
            }
            return out;
        };
        let runs = [];
        for (let c = b.minC + 3; c <= b.maxC - 3; c++) {
            const here = at(c), next = [];
            for (const h of here) {
                const run = runs.find((q) => !next.includes(q) && Math.abs(q[q.length - 1][1] - h[0]) <= 2 && Math.abs(q[q.length - 1][2] - h[1]) <= 2);
                if (run) { run.push([c, ...h]); next.push(run); } else next.push([[c, ...h]]);
            }
            for (const q of runs) if (!next.includes(q) && q.length >= C.WIDE[0]) found.push(q);
            runs = next;
        }
        for (const q of runs) if (q.length >= C.WIDE[0]) found.push(q);
    }
    const want = C.MIN + Math.floor(gen._hash(1, 1, 961) * (C.MAX - C.MIN + 1));
    found.sort((x, y) => gen._hash(x[0][0], x[0][1], 962) - gen._hash(y[0][0], y[0][1], 962));
    let made = 0, tries = 0;
    for (const q of found) {
        if (made >= want || tries++ >= C.TRIES) break;
        const w = Math.min(q.length, C.WIDE[0] + Math.floor(gen._hash(q[0][0], q[0][1], 963) * (C.WIDE[1] - C.WIDE[0] + 1)));
        const from = Math.floor(gen._hash(q[0][0], q[0][1], 964) * (q.length - w + 1));
        const cells = [], level = gen._lv(q[0][0], q[0][1]) + 1;
        for (const [c, r0, r1] of q.slice(from, from + w)) for (let r = r0; r <= r1; r++) cells.push([c, r, r < r1 ? level : level - 1]);
        if (cells.some(([c, r]) => gen.protect[gen._idx(c, r)])) continue;   // (a stair cut for an earlier one)
        if (commit(gen, cells, null, () => true)) made++;
    }
    return made;
}

/* `gen`: a CaveGenerator whose ground is dug and joined up (its `bridges` still empty) */
export function raiseHeights(gen) {
    // (the ice caves' lake with its island: a puzzle that must stay as it was set)
    if (gen.puzzle) for (const set of [gen.puzzle.lake, gen.puzzle.island]) for (const k of set) {
        const [c, r] = k.split(',').map(Number);
        for (let y = r - 2; y <= r + 2; y++) for (let x = c - 2; x <= c + 2; x++) if (gen._inside(x, y)) gen.protect[gen._idx(x, y)] = 1;
    }
    // cells that stay whatever comes: all that is protected but the stairs' own pads
    gen.held = new Uint8Array(gen.protect.length);
    gen.held = fixedCells(gen);
    if (gen.wallN <= DECK) return;
    if (gen._hash(1, 1, 965) < CAVE_HEIGHTS.BRIDGE.CHANCE && bridge(gen, 0) && gen._hash(1, 1, 966) < CAVE_HEIGHTS.BRIDGE.SECOND) bridge(gen, 1);
    gen.tallCliffs = cliffs(gen);
}
