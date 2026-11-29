// shared/world/generators/icePuzzle.js
//
// The ice caves' puzzle (interiorDefinitions.js ICE_CAVE: `iceFloor`, `icePuzzle`). The floor of an ice cave is ice: step onto it and you slide
// on in that direction until something solid stops you (you rest on the ice in front of it) or you reach land (you rest on the land)
// (OverworldController.continueSlide). In the middle of the main dome's frozen lake rises an island: a crag of rock one cliff above the ice, its
// outline as uneven as the rest of the cave, with the cave's prize on top (the iron chest, or the mysterious altar). The only way up is one
// flight of stairs cut into its cliff, and the ice runs right up to their foot: you have to come to a stop in line with the stairs, and only
// the right slides, in the right order, past the boulders scattered on the ice, leave you there.
//
// Every puzzle is built from the cave's own seed and checked before it is kept: the stairs can be reached, it takes several slides, there is
// no spot on the ice that cannot be left again, and from the stairs the way back to the shore is open.

import { FIRST_PLATEAU } from '../biomeDefinitions.js';

const MARGIN = 3;                                    // ice at least this wide all round the island
const RADIUS = { min: 6, max: 7.5, least: 5.5 };     // the island's size (cells from its centre, before its outline is roughened); in a
                                                     // smaller lake it shrinks, down to `least` (room for the altar and its torches on top)
export const MOVES = { min: 4, max: 10, good: 6 };   // slides it takes, the fewest way: at least `min`; stop looking once one takes `good`
const TRIES = 200;                                   // random sets tried for a first fair puzzle
const CLIMB = 1200;                                  // boulders moved, one at a time, to make it harder
const RESTARTS = 3;                                  // fresh starts while the climb ends short of `min`

/* The cave as a slide sees it, cell by cell (the generator's own index, gen._idx): `ground` where a slide can go (the two ground layers that
   worldManager.canMove lets you walk between, the ice LAYER_1 and the land LAYER_2 beside it; not under a rock face, not a stair), `ice` where it
   carries on, `rock` where a boulder stands, and `goal`: the foot of the island's stairs, which can only be stepped onto the way up them
   (`goalStep`). Built once; only `rock` changes while the puzzle is made. */
export class IceGrid {
    constructor(gen, goal = [], goalStep = 0) {
        const n = gen.W * gen.H;
        this.gen = gen;
        this.ground = new Uint8Array(n);
        this.ice = new Uint8Array(n);
        this.rock = new Uint8Array(n);
        this.goal = new Uint8Array(n);
        for (const i of goal) this.goal[i] = 1;
        this.goalStep = goalStep;
        for (let r = gen.bounds.minR; r <= gen.bounds.maxR; r++)
            for (let c = gen.bounds.minC; c <= gen.bounds.maxC; c++) {
                const i = gen._idx(c, r), lv = gen.level[i];
                if (lv !== gen.floorN && lv !== gen.floorN + 1) continue;
                const up = gen._lv(c, r - 1);
                if (up >= FIRST_PLATEAU && up > lv) continue;
                if (gen.getStairAt(c, r)) continue;
                this.ground[i] = 1;
                if (lv === gen.floorN) this.ice[i] = 1;
            }
        this.steps = [-gen.W, 1, gen.W, -1];   // up, right, down, left
        this._seen = new Int32Array(n);
        this._stamp = 0;
        this._q = new Int32Array(n);
    }
    open(i) { return this.ground[i] === 1 && this.rock[i] === 0; }
    /* A move from cell i one way (d: an index step): the cell the player comes to rest on, or -1 if it cannot be made (or is only a walk from
       land to land). Onto the stairs' foot: only going up them. Onto land from the ice: one step. Onto ice: a slide, on until the next cell is
       the stairs' foot going up them (rest there), is not open (rest on the ice) or is land (rest on it). The cave's edge is solid rock. */
    move(i, d) {
        let n = i + d;
        if (this.goal[n]) return d === this.goalStep ? n : -1;
        if (!this.open(n)) return -1;
        if (!this.ice[n]) return this.ice[i] ? n : -1;
        for (;;) {
            const f = n + d;
            if (this.goal[f]) return d === this.goalStep ? f : n;
            if (!this.open(f)) return n;
            if (!this.ice[f]) return f;
            n = f;
        }
    }
    /* every resting spot a run of moves from `starts` reaches, each handed to visit(i); true from visit ends the search (found) */
    search(starts, visit) {
        const seen = this._seen, q = this._q, stamp = ++this._stamp;
        let len = 0;
        for (const i of starts) { seen[i] = stamp; q[len++] = i; }
        for (let h = 0; h < len; h++) {
            const i = q[h];
            for (const d of this.steps) {
                const t = this.move(i, d);
                if (t < 0 || seen[t] === stamp) continue;
                seen[t] = stamp;
                if (visit(t)) return true;
                if (this.ice[t]) q[len++] = t;
            }
        }
        return false;
    }
    /* How the puzzle plays. `shore`: the land cells round the lake (walked along freely, so each is a start, at 0 slides). { moves: the fewest
       slides from the shore to the foot of the stairs (Infinity: never), traps: spots on the ice that are reached and cannot be left for land
       again, back: whether the shore can be reached from the stairs }. Below `atLeast` moves the rest is not checked. */
    analyse(shore, atLeast = 0) {
        const dist = new Map();
        const q = [...shore];
        for (const i of shore) dist.set(i, 0);
        let moves = Infinity;
        const rests = [];
        for (let h = 0; h < q.length; h++) {
            const i = q[h], d = dist.get(i);
            for (const step of this.steps) {
                const t = this.move(i, step);
                if (t < 0) continue;
                if (this.goal[t]) { if (d + 1 < moves) moves = d + 1; continue; }
                if (dist.has(t)) continue;
                dist.set(t, d + 1);
                if (this.ice[t]) { rests.push(t); q.push(t); }
            }
        }
        if (moves === Infinity || moves < atLeast) return { moves, traps: 0, back: false };
        // the way back: down the stairs, out onto the ice, and on to the shore
        const shoreSet = shore instanceof Set ? shore : new Set(shore);
        const foot = [];
        for (let i = 0; i < this.goal.length; i++) if (this.goal[i]) foot.push(i);
        const back = this.search(foot, (t) => { if (this.ice[t]) rests.push(t); return shoreSet.has(t); });
        // a trap: a spot on the ice from which no run of slides ever reaches land (or the stairs)
        let traps = 0;
        const checked = new Set();
        for (const i of rests) {
            if (checked.has(i)) continue;
            checked.add(i);
            if (!this.search([i], (t) => !this.ice[t])) traps++;
        }
        return { moves, traps, back };
    }
    /* A fewest-slides way to the stairs: { start: the shore cell to set off from, dirs: the moves in order, 0 up, 1 right, 2 down, 3 left }, or null */
    route(shore) {
        const from = new Map();
        const q = [...shore];
        for (const i of shore) from.set(i, null);
        for (let h = 0; h < q.length; h++) {
            const i = q[h];
            for (let k = 0; k < 4; k++) {
                const t = this.move(i, this.steps[k]);
                if (t < 0 || from.has(t)) continue;
                from.set(t, [i, k]);
                if (this.goal[t]) {
                    const dirs = [];
                    let at = t;
                    while (from.get(at)) { const [p, d] = from.get(at); dirs.unshift(d); at = p; }
                    return { start: at, dirs };
                }
                if (this.ice[t]) q.push(t);
            }
        }
        return null;
    }
}

/* Build the puzzle into the cave `gen` (a CaveGenerator, once its stairs are planned): raise the island out of the lake, cut its stairs, and
   choose the boulders on the ice (`rocksPool`: their object ids). Returns null where the main dome's lake is too small for it (an ordinary ice
   cave), else { centre, top: the island's level, island, lake, goal (the stairs' foot): Sets of "c,r", rocks: Map "c,r" -> object id,
   stair: { kind, top, foot }, moves, solution }. */
export function buildIcePuzzle(gen, rocksPool) {
    const main = gen.rooms[0];
    if (!main) return null;
    const top = gen.floorN + 2;               // one cliff above the ice
    if (top >= gen.wallN) return null;
    const ox = Math.round(main.cx), oy = Math.round(main.cy);
    let R = gen._range(RADIUS.min, RADIUS.max), reach = 0;
    // the island's centre: the middle of the main dome, or the nearest cell to it with ice all round the island
    const fits = (cx, cy) => {
        for (let r = cy - reach; r <= cy + reach; r++)
            for (let c = cx - reach; c <= cx + reach; c++) {
                if (Math.hypot(c - cx, r - cy) > reach) continue;
                if (!gen._inside(c, r) || gen._lv(c, r) !== gen.floorN || gen.getStairAt(c, r)) return false;
            }
        return true;
    };
    let centre = null;
    for (; !centre && R >= RADIUS.least; R -= 0.5) {
        reach = Math.ceil(R + 1 + MARGIN);
        for (let d = 0; d <= 5 && !centre; d++)
            for (let dr = -d; dr <= d && !centre; dr++)
                for (let dc = -d; dc <= d; dc++) {
                    if (Math.max(Math.abs(dc), Math.abs(dr)) !== d) continue;
                    if (fits(ox + dc, oy + dr)) { centre = { c: ox + dc, r: oy + dr }; break; }
                }
    }
    if (!centre) return null;
    R += 0.5;   // (the loop stepped once more after the fit)

    const undo = [];
    const set = (c, r, lv) => { const i = gen._idx(c, r); undo.push([i, gen.level[i], gen.protect[i]]); gen.level[i] = lv; gen.protect[i] = 1; };
    const undoTo = (mark) => { while (undo.length > mark) { const [i, lv, pr] = undo.pop(); gen.level[i] = lv; gen.protect[i] = pr; } };

    // the island: a crag with a ragged outline (a circle stretched a little and roughened by noise); only the piece joined to its middle is kept
    const ax = gen._range(0.85, 1.2), ay = gen._range(0.85, 1.2), salt = 5100 + gen._int(0, 999);
    const inside = (c, r) => Math.hypot((c - centre.c) / ax, (r - centre.r) / ay) + 1.6 * gen._vnoise(c, r, 4.5, salt) + 0.7 * gen._vnoise(c, r, 2.2, salt + 1) < R;
    const blob = new Set([`${centre.c},${centre.r}`]);
    const q = [[centre.c, centre.r]];
    for (let h = 0; h < q.length; h++) {
        const [c, r] = q[h];
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const k = `${c + dc},${r + dr}`;
            if (blob.has(k) || Math.hypot(c + dc - centre.c, r + dr - centre.r) > R + 1 || !inside(c + dc, r + dr)) continue;
            blob.add(k); q.push([c + dc, r + dr]);
        }
    }
    for (const k of blob) { const [c, r] = k.split(',').map(Number); set(c, r, top); }

    /* The stairs: a flight cut into the island's south or north edge (the pieces the planner uses everywhere else, generator._stairPlan), its
       walkway three cells wide. Its foot opens straight onto the ice: the land pad a stair usually stands on is left as ice, so the stairs are
       the one place where a slide can stop and climb. */
    const W = gen.W;
    const placeStair = (kind, x) => {
        let edge = null;   // the island's edge in that column: its lowest (S) or highest (N) row
        for (const k of blob) { const [c, r] = k.split(',').map(Number); if (c === x && (edge === null || (kind === 'S' ? r > edge : r < edge))) edge = r; }
        if (edge === null) return null;
        const c = x - 1;
        const plan = gen._stairPlan(kind, c, edge, top);
        // the ice it opens onto: the rows in front of it, all lake
        const front = kind === 'S' ? [edge + 1, edge + 4] : [edge - 4, edge - 1];
        for (let r = front[0]; r <= front[1]; r++)
            for (let cc = c - 2; cc <= c + 4; cc++) if (gen._lv(cc, r) !== gen.floorN || gen.getStairAt(cc, r)) return null;
        const mark = undo.length;
        // the island side of the pad becomes island; of the low side only the piece's own bottom row (S: its foot, on the land layer)
        for (const [c0, r0, c1, r1, lvl] of plan.writes)
            for (let rr = r0; rr <= r1; rr++)
                for (let cc = c0; cc <= c1; cc++) {
                    if (lvl === top) set(cc, rr, top);
                    else if (kind === 'S' && rr === edge + 1 && cc >= c - 1 && cc <= c + 3) set(cc, rr, top - 1);
                }
        const done = gen._apply({ ...plan, writes: [] });
        // (what the planner's reachability joins: the island above, and the ice a cell out from the foot, clear of the foot's own cells)
        done.piece.anchors = [plan.hiE, [plan.loE[0], plan.loE[1] + (kind === 'S' ? 1 : -1)]];
        done.piece.entries = done.piece.anchors;
        const footRow = kind === 'S' ? edge + 1 : edge;   // the walkway's cells on the ice side, stepped onto going up the stairs
        return { kind, x, mark, done, plan, foot: [c, c + 1, c + 2].map((cc) => gen._idx(cc, footRow)), goalStep: kind === 'S' ? -W : W };
    };
    const takeBack = (st) => { gen._revert(st.done); undoTo(st.mark); };

    // try the stairs on each side, near the middle first; keep the first place that makes a puzzle of `min` slides, else the best there was
    let chosen = null, fallback = null;
    const sides = gen._rng() < 0.5 ? ['S', 'N'] : ['N', 'S'];
    for (const kind of sides) {
        for (const dx of [0, -2, 2, -3, 3, -1, 1]) {
            const st = placeStair(kind, centre.c + dx);
            if (!st) continue;
            const result = solve(gen, st, blob);
            if (result && result.moves >= MOVES.min) { chosen = { st, result }; break; }
            if (result && (!fallback || result.moves > fallback.moves)) fallback = { kind, x: st.x, moves: result.moves };
            takeBack(st);
        }
        if (chosen) break;
    }
    if (!chosen && fallback) {
        const st = placeStair(fallback.kind, fallback.x);
        const result = st && solve(gen, st, blob);
        if (result) chosen = { st, result };
        else if (st) takeBack(st);
    }
    if (!chosen) { undoTo(0); return null; }   // the island could not be given a way up: none at all
    const { st, result } = chosen;

    const key = (i) => `${(i % W) + gen.bounds.minC},${Math.floor(i / W) + gen.bounds.minR}`;
    const cell = (i) => [(i % W) + gen.bounds.minC, Math.floor(i / W) + gen.bounds.minR];
    const rocks = new Map();
    for (const i of result.stones) {
        const [c, r] = cell(i);
        rocks.set(key(i), rocksPool[Math.floor(gen._hash(c, r, 4401) * rocksPool.length) % rocksPool.length]);
    }
    const island = new Set();
    for (const [i] of undo) if (gen.level[i] === top) island.add(key(i));
    return {
        centre, top, island, lake: new Set(result.lake.map(key)), goal: new Set(st.foot.map(key)), rocks, moves: result.moves,
        stair: { kind: st.kind, top: st.plan.hiE, foot: st.plan.loE },
        // a fewest-slides way to the stairs: the shore cell to start from and the moves ('UP', 'RIGHT', 'DOWN', 'LEFT')
        solution: result.way && { start: cell(result.way.start), moves: result.way.dirs.map((d) => ['UP', 'RIGHT', 'DOWN', 'LEFT'][d]) },
    };
}

/* The boulders for one placing of the stairs: a random set that makes a fair puzzle (the stairs reachable, no trap, a way back), then moved
   about one at a time, keeping each move that leaves it fair and takes no fewer slides, until it takes `good` slides. Half the boulders tried go
   on the lines that lead to the stairs (the walkway's columns and those beside them, and the rows just in front), where they decide how the
   stairs can be reached. { stones, moves, lake, way } or null (the stairs could never be reached fairly from here). */
function solve(gen, st, blob) {
    const W = gen.W;
    const grid = new IceGrid(gen, st.foot, st.goalStep);
    // the lake: the ice joined to the island and its stairs; its shore: the land round it
    const lake = [];
    const inLake = new Uint8Array(grid.ice.length);
    const from = [...st.foot];
    for (const k of blob) { const [c, r] = k.split(',').map(Number); from.push(gen._idx(c, r)); }
    for (const i of from) for (const d of grid.steps) { const j = i + d; if (grid.ice[j] && !inLake[j]) { inLake[j] = 1; lake.push(j); } }
    for (let h = 0; h < lake.length; h++)
        for (const d of grid.steps) {
            const j = lake[h] + d;
            if (grid.ice[j] && !inLake[j]) { inLake[j] = 1; lake.push(j); }
        }
    const shore = new Set();
    for (const i of lake) for (const d of grid.steps) { const j = i + d; if (grid.ground[j] && !grid.ice[j] && !grid.goal[j]) shore.add(j); }
    if (!shore.size) return null;

    const fc = st.foot[1] % W, fr = Math.floor(st.foot[1] / W) + (st.kind === 'S' ? 1 : -1);
    const along = lake.filter((i) => Math.abs((i % W) - fc) <= 2 || Math.abs(Math.floor(i / W) - fr) <= 1);
    const pick = () => { const pool = along.length && gen._rng() < 0.5 ? along : lake; return pool[gen._int(0, pool.length - 1)]; };
    const score = (stones, atLeast) => {
        grid.rock.fill(0);
        for (const i of stones) grid.rock[i] = 1;
        const res = grid.analyse(shore, atLeast);
        return res.traps || !res.back || res.moves === Infinity || res.moves > MOVES.max ? -1 : res.moves;
    };
    const want = Math.max(6, Math.min(16, Math.round(lake.length / 26)));
    let best = null;
    for (let run = 0; run < RESTARTS && !(best && best.moves >= MOVES.min); run++) {
        let cur = null;
        for (let t = 0; t < TRIES && !cur; t++) {
            const stones = new Set();
            for (let g = 0; stones.size < want && g < want * 20; g++) stones.add(pick());
            const v = score(stones, 1);
            if (v > 0) cur = { stones, moves: v };
        }
        for (let t = 0; cur && t < CLIMB && cur.moves < MOVES.good; t++) {
            const stones = new Set(cur.stones);
            const list = [...stones];
            stones.delete(list[gen._int(0, list.length - 1)]);
            let add = pick();
            for (let g = 0; stones.has(add) && g < 20; g++) add = pick();
            stones.add(add);
            const v = score(stones, cur.moves);
            if (v >= cur.moves) cur = { stones, moves: v };
        }
        if (cur && (!best || cur.moves > best.moves)) best = cur;
    }
    if (!best) return null;
    grid.rock.fill(0);
    for (const i of best.stones) grid.rock[i] = 1;
    return { stones: [...best.stones], moves: best.moves, lake, way: grid.route(shore) };
}
