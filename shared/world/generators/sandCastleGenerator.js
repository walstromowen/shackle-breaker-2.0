// shared/world/generators/sandCastleGenerator.js
//
// Inside the Sand Castle (interiorDefinitions.js SAND_CASTLE): a castle's halls, not a cave's. One flat floor (floorTile) cut out of solid
// masonry (wallTile, whose top is void), every wall dressed stone (getWallStyle 'brick'), the floor flagstones with sand blown in over it in places
// and a sand runner up the throne room (getFloorStyle 'natural').
//
//   ENTRANCE    a hall at the south; the stairway back up to the desert (doorObject) in its north wall, like a cave mouth (isDoorway).
//   GUARD ROOM  off the entrance hall: LEVER 1, which raises GATE 1 across the long corridor north.
//   GREAT HALL  pillared (SAND_PILLAR, two cells wide), its statues flanking the way north; a long corridor out of each side to a wing.
//   WEST WING   a puzzle room: a sand block to push onto a pressure plate, which raises GATE 2 in the east wing's corridor.
//   EAST WING   behind GATE 2, a second puzzle room: its plate raises GATE 3, on the way to the lever room.
//   LEVER ROOM  LEVER 2, which raises the THRONE GATE at the north end of the great hall.
//   THRONE ROOM pillared, a sand runner up to the throne, where the Sand King sits (SAND_KING, story/encounters/sandCastle.js), his
//               chests beside the throne.
//   Two side rooms off the wings' corridors: barracks (crates and barrels) and a shrine (chests).
//
// The wings swap sides from castle to castle; each puzzle room is made at random and kept only when a solver (solvePush) finds the block can be
// pushed onto its plate, in several pushes and more than one direction, with the way on still open afterwards. A block never leaves its room. The
// state of the puzzles is the world's changes (world/sandCastlePuzzle.js); one left unsolved is set back when the castle is entered again
// (onEnter), so a block pushed into a corner is never lost for good. `this.castle` holds where everything is, for the puzzle and the tests.

import { CONFIG } from '../../core/constants.js';
import { biomeFactory } from '../biomeFactory.js';
import { resetUnsolved } from '../sandCastlePuzzle.js';
import { gameState } from '../../core/gameState.js';
import { ActSystem } from '../../story/actSystem.js';
import { QuestModel } from '../../story/questModel.js';

const layerNumber = (name) => parseInt(String(name).replace('LAYER_', ''), 10);
const BRICK = 1, SAND = 2;
const PUZZLE = { tries: 400, minPushes: 7, maxPushes: 18 };

export class SandCastleGenerator {
    constructor(seed, type, config, interiorId) {
        this.type = type;
        this.config = config;
        this.TILES = CONFIG.TILE_TYPES;
        let mod = 0;
        if (interiorId) mod = String(interiorId).split('_').reduce((acc, v) => acc + (isNaN(parseInt(v)) ? 0 : parseInt(v)), 0);
        this.seed = seed + mod;
        this.floorN = layerNumber(config.floorTile || 'LAYER_6');
        this.wallN = layerNumber(config.wallTile || 'LAYER_7');
        this._rng = this._makeRng(this.seed);
        this._build();
    }

    /* ------------------------------------------------------------------ random numbers */
    _makeRng(s) {
        let a = (s ^ 0x9e3779b9) >>> 0;
        return () => {
            a = (a + 0x6d2b79f5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    _int(lo, hi) { return lo + Math.floor(this._rng() * (hi - lo + 1)); }
    _hash(a, b, salt) {
        let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul((salt + this.seed) | 0, 83492791);
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }

    /* ------------------------------------------------------------------ the grid */
    _idx(c, r) { return (r - this.bounds.minR) * this.W + (c - this.bounds.minC); }
    _inside(c, r) { const b = this.bounds; return c >= b.minC && c <= b.maxC && r >= b.minR && r <= b.maxR; }
    _floor(c, r) { return this._inside(c, r) && this.level[this._idx(c, r)] === this.floorN; }
    /* a floor cell the player can stand on: not under the face of a wall (a wall's face hangs into the cell below it) */
    _walkable(c, r) {
        if (!this._floor(c, r)) return false;
        if (this.blocked && this.blocked.has(`${c},${r}`)) return false;   // under a pillar
        if (c === this.doorCol && r === this.doorRow) return true;
        return this._floor(c, r - 1);
    }
    /* a sandstone pillar (SAND_PILLAR): an object standing on two cells, (c, r) and (c + 1, r), which no one can walk through */
    _pillar(c, r) { this._put(c, r, 'SAND_PILLAR'); this.blocked.add(`${c},${r}`); this.blocked.add(`${c + 1},${r}`); }
    _carve(x0, y0, x1, y1, style = BRICK) {
        for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) {
            if (!this._inside(c, r)) continue;
            const i = this._idx(c, r);
            this.level[i] = this.floorN;
            this.style[i] = style;
        }
    }
    _put(c, r, id) { this.objects.set(`${c},${r}`, id); }
    _free(c, r) { return !this.objects.has(`${c},${r}`); }

    /* ------------------------------------------------------------------ the plan */
    _build() {
        const half = 50;
        this.bounds = { minC: -half, maxC: half, minR: -half, maxR: half };
        this.W = this.H = half * 2 + 1;
        this.level = new Int8Array(this.W * this.H).fill(this.wallN);
        this.style = new Uint8Array(this.W * this.H);
        this.objects = new Map();
        this.blocked = new Set();
        const s = this._rng() < 0.5 ? 1 : -1;   // which side the west wing's puzzle is on (the wings swap from castle to castle)
        const X = (x) => x * s;                  // a column on the plan, on this castle's side
        const rect = (xa, y0, xb, y1) => ({ x0: Math.min(X(xa), X(xb)), x1: Math.max(X(xa), X(xb)), y0, y1, cx: Math.round((X(xa) + X(xb)) / 2), cy: Math.round((y0 + y1) / 2) });
        const room = (r, style) => { this._carve(r.x0, r.y0, r.x1, r.y1, style); return r; };
        const vcorr = (cx, ya, yb) => this._carve(cx - 1, Math.min(ya, yb), cx + 1, Math.max(ya, yb));   // a 3-wide passage, north-south
        const hcorr = (xa, xb, cy) => this._carve(Math.min(xa, xb), cy - 1, Math.max(xa, xb), cy + 1);   // and east-west (its top row lies under the wall's face)

        // the rooms: entrance, guard room, great hall, the wings (corridor, puzzle room), the lever room, the throne room, the side rooms
        const ex = this._int(-1, 1);
        const E = room(rect(-7 + ex, 34, 7 + ex, 42));
        const G = room(rect(-21, 34, -13, 41));                       // the guard room (lever 1), west of the entrance on the plan
        const H = room(rect(-9, 6, 9, 17));                           // the great hall
        const PW = room(rect(-33, -14, -17, -3));                     // the west wing's puzzle room (its plate: gate 2)
        const PE = room(rect(17, -14, 33, -3));                       // the east wing's (its plate: gate 3)
        const L = room(rect(19, -34, 31, -27));                       // the lever room (lever 2: the throne gate)
        const T = room(rect(-12, -46, 12, -27));                      // the throne room
        const B = room(rect(-24, 20, -14, 27));                       // barracks
        const S = room(rect(14, 20, 24, 27));                         // shrine
        // the passages
        vcorr(0, 18, 33);                                             // entrance to great hall: gate 1
        hcorr(X(-12), s > 0 ? E.x0 - 1 : E.x1 + 1, 38);               // entrance to guard room
        hcorr(X(-10), X(-25), 15); vcorr(X(-25), 16, -2);             // great hall to the west wing
        hcorr(X(10), X(25), 15); vcorr(X(25), 16, -2);                // great hall to the east wing: gate 2
        vcorr(X(25), -15, -26);                                       // east wing to the lever room: gate 3
        vcorr(0, 5, -26);                                             // great hall to the throne room: the throne gate
        vcorr(X(-19), 16, 19);                                        // west corridor down to the barracks
        vcorr(X(19), 16, 19);                                         // east corridor down to the shrine
        this.rooms = { E, G, H, PW, PE, L, T, B, S };

        // the way out: the stairway in the entrance hall's north wall, on the guard room's side
        this.doorCol = s > 0 ? E.x0 + 2 : E.x1 - 2;
        this.doorRow = E.y0 + 1;
        this.exit = { c: this.doorCol, r: this.doorRow };

        // pillars: the great hall's two rows, the throne room's two rows (each two cells wide)
        for (const c of [H.cx - 6, H.cx + 5]) for (let r = H.y0 + 4; r <= H.y1 - 2; r += 4) this._pillar(c, r);
        for (const c of [T.cx - 8, T.cx + 7]) for (let r = T.y0 + 8; r <= T.y1 - 2; r += 4) this._pillar(c, r);
        // the throne room's sand runner, from its door to the throne
        for (let r = T.y0 + 6; r <= T.y1; r++) for (let c = T.cx - 1; c <= T.cx + 1; c++) this.style[this._idx(c, r)] = SAND;
        // sand blown in through the ruin: patches over the flagstones of the halls and passages
        for (let r = this.bounds.minR; r <= this.bounds.maxR; r++) for (let c = this.bounds.minC; c <= this.bounds.maxC; c++) {
            const i = this._idx(c, r);
            if (this.level[i] !== this.floorN || this.style[i] === SAND) continue;
            const n = 0.6 * this._noise(c, r, 7, 11) + 0.4 * this._noise(c, r, 3, 12);
            if (n > 0.34) this.style[i] = SAND;
        }

        // the gates (3 wide, across the north-south passages; their anchor the bottom-left of their 3 x 2 cells) and what opens them
        const gate = (cx, r, key) => { this._put(cx - 1, r, 'CATACOMB_GATE'); return { key, c: cx - 1, r }; };
        const gates = {
            entrance: gate(0, 27, 'entrance'),
            wing: gate(X(25), 6, 'wing'),
            lever: gate(X(25), -19, 'lever'),
            throne: gate(0, -1, 'throne'),
        };
        const levers = [{ c: G.cx, r: G.y0 + 1, gate: 'entrance' }, { c: L.cx, r: L.y0 + 1, gate: 'throne' }];
        for (const l of levers) this._put(l.c, l.r, 'LEVER');

        // the puzzle rooms
        const pw = this._puzzleRoom(PW, { south: true });
        const pe = this._puzzleRoom(PE, { south: true, north: true });
        const plates = [{ ...pw.plate, gate: 'wing', room: 'PW' }, { ...pe.plate, gate: 'lever', room: 'PE' }];
        this.castle = { gates, levers, plates, blocks: [{ ...pw.block, room: 'PW' }, { ...pe.block, room: 'PE' }], rooms: { PW, PE }, pushes: [pw.pushes, pe.pushes] };

        // the throne room: the Sand King on his throne at its head, his chests either side, torches up the runner
        const throneRow = T.y0 + 5;
        this._put(T.cx - 2, throneRow, 'SAND_KING');
        this.king = { c: T.cx - 2, r: throneRow };
        this._put(T.cx - 5, throneRow, 'IRON_CHEST'); this._put(T.cx + 5, throneRow, 'IRON_CHEST');
        this._put(T.cx - 8, throneRow - 1, 'WOODEN_CHEST'); this._put(T.cx + 8, throneRow - 1, 'WOODEN_CHEST');
        for (let r = T.y0 + 9; r <= T.y1 - 2; r += 4) { this._put(T.cx - 3, r, 'STANDING_TORCH'); this._put(T.cx + 3, r, 'STANDING_TORCH'); }
        // the great hall: two sand statues flanking the way north, torches in its corners
        this._put(H.cx - 4, H.y0 + 4, 'SAND_STATUE'); this._put(H.cx + 2, H.y0 + 4, 'SAND_STATUE');
        for (const [dx, dy] of [[-8, 2], [8, 2], [-8, 6], [8, 6]]) this._put(H.cx + dx, H.y0 + dy, 'STANDING_TORCH');
        // the entrance hall: torches either side of the passage north; the guard room and the lever room their own
        this._put(-3, E.y0 + 2, 'STANDING_TORCH'); this._put(3, E.y0 + 2, 'STANDING_TORCH');
        this._put(G.cx - 3, G.y0 + 2, 'STANDING_TORCH'); this._put(G.cx + 3, G.y0 + 2, 'STANDING_TORCH');
        this._put(L.cx - 3, L.y0 + 2, 'STANDING_TORCH'); this._put(L.cx + 3, L.y0 + 2, 'STANDING_TORCH');
        // torches down the long passages, against their walls
        for (let r = 30; r >= 19; r -= 5) this._put(r % 2 ? -1 : 1, r, 'STANDING_TORCH');
        for (let r = -4; r >= -24; r -= 6) this._put(r % 2 ? -1 : 1, r, 'STANDING_TORCH');
        // the barracks: crates and barrels along its walls; the shrine: chests between torches
        for (let c = B.x0 + 1; c <= B.x1 - 1; c += 2) { const h = this._hash(c, B.y1, 3); this._put(c, B.y1 - 1, h < 0.4 ? 'CRATE' : h < 0.75 ? 'ANCIENT_BARREL' : 'RUINED_BARREL'); }
        this._put(S.cx, S.y0 + 2, 'WOODEN_CHEST'); this._put(S.cx - 2, S.y0 + 2, 'STANDING_TORCH'); this._put(S.cx + 2, S.y0 + 2, 'STANDING_TORCH');
        // a few bones in the sand
        for (let r = this.bounds.minR; r <= this.bounds.maxR; r++) for (let c = this.bounds.minC; c <= this.bounds.maxC; c++) {
            if (!this._walkable(c, r) || !this._free(c, r) || this._inPuzzleRoom(c, r)) continue;
            const h = this._hash(c, r, 21);
            if (h > 0.985) this._put(c, r, h > 0.993 ? 'DESERT_SKULL' : 'BONE_PILE');
        }
        // nothing in the way of a gate, a lever or the stairway
        for (const g of Object.values(gates)) for (let dr = -1; dr <= 1; dr++) for (let dc = 0; dc <= 2; dc++) if (dr || dc) this.objects.delete(`${g.c + dc},${g.r + dr}`);
    }

    _inPuzzleRoom(c, r) {
        for (const rm of [this.rooms.PW, this.rooms.PE]) if (rm && c >= rm.x0 && c <= rm.x1 && r >= rm.y0 && r <= rm.y1) return true;
        return false;
    }

    /* smooth value noise in -1..1 */
    _noise(x, y, scale, salt) {
        const fx0 = x / scale, fy0 = y / scale, gx = Math.floor(fx0), gy = Math.floor(fy0), fx = fx0 - gx, fy = fy0 - gy;
        const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        const h = (i, j) => this._hash(i, j, salt) * 2 - 1;
        return (h(gx, gy) * (1 - u) + h(gx + 1, gy) * u) * (1 - v) + (h(gx, gy + 1) * (1 - u) + h(gx + 1, gy + 1) * u) * v;
    }

    /* A puzzle room: pillars at random, a sand block and its pressure plate, tried until the solver finds a good one (or the tries run out: the
       best found is kept, however short). `doors`: which walls it has passages through (their lanes are kept clear). */
    _puzzleRoom(R, doors) {
        const cells = [];
        for (let r = R.y0 + 1; r <= R.y1; r++) for (let c = R.x0; c <= R.x1; c++) cells.push([c, r]);
        const lane = (c, r) => Math.abs(c - R.cx) <= 1 && ((doors.south && r >= R.y1 - 2) || (doors.north && r <= R.y0 + 2));
        let best = null;
        for (let t = 0; t < PUZZLE.tries && !(best && best.pushes >= PUZZLE.minPushes); t++) {
            const pillars = [];   // each two cells wide: (c, r) and (c + 1, r)
            const n = this._int(4, 7);
            for (let k = 0; k < n * 6 && pillars.length < n; k++) {
                const c = this._int(R.x0 + 1, R.x1 - 2), r = this._int(R.y0 + 2, R.y1 - 1);
                if (lane(c, r) || lane(c + 1, r) || pillars.some(([pc, pr]) => Math.abs(pc - c) <= 2 && Math.abs(pr - r) <= 1)) continue;
                pillars.push([c, r]);
            }
            for (const [c, r] of pillars) { this.blocked.add(`${c},${r}`); this.blocked.add(`${c + 1},${r}`); }
            // the two rows behind a pillar's base are hidden by its column: the block never starts there, nor the plate lies there
            const behind = (c, r) => pillars.some(([pc, pr]) => (c === pc || c === pc + 1) && (r === pr - 1 || r === pr - 2));
            const open = cells.filter(([c, r]) => this._walkable(c, r) && !lane(c, r) && !behind(c, r));
            const pick = () => open[this._int(0, open.length - 1)];
            const block = pick(), plate = pick();
            const ok = block && plate && (block[0] !== plate[0] && block[1] !== plate[1]);   // never straight in line: at least two directions of push
            const res = ok ? solvePush(this, R, [R.cx, R.y1], block, plate, doors.north ? [R.cx, R.y0] : null) : null;
            if (res && res.pushes <= PUZZLE.maxPushes && (!best || res.pushes > best.pushes)) best = { pillars, block, plate, pushes: res.pushes };
            for (const [c, r] of pillars) { this.blocked.delete(`${c},${r}`); this.blocked.delete(`${c + 1},${r}`); }   // (each try judged on its own pillars alone)
        }
        if (!best) throw new Error('[SandCastleGenerator] no puzzle room');
        for (const [c, r] of best.pillars) this._pillar(c, r);
        this._put(best.block[0], best.block[1], 'SAND_BLOCK');
        this._put(best.plate[0], best.plate[1], 'SAND_PLATE');
        return { block: { c: best.block[0], r: best.block[1] }, plate: { c: best.plate[0], r: best.plate[1] }, pushes: best.pushes };
    }

    /* ------------------------------------------------------------------ the generator interface */
    getBiomeAt() { return biomeFactory.getBiome(this.config.biome || 'SAND_CASTLE_INTERIOR') || biomeFactory.getBiome('CAVE_INTERIOR'); }
    getTileAt(col, row) {
        const b = this.bounds;
        if (col < b.minC - 2 || col > b.maxC + 2 || row < b.minR - 2 || row > b.maxR + 2) return this.TILES.LAYER_0;
        if (!this._inside(col, row)) return this.TILES['LAYER_' + this.wallN];
        return this.TILES['LAYER_' + this.level[this._idx(col, row)]];
    }
    getStairAt() { return null; }
    isDoorway(col, row) { return col === this.doorCol && row === this.doorRow; }
    isWallCell(col, row) { return !this._inside(col, row) || this.level[this._idx(col, row)] >= this.wallN; }
    getObjectIdAt(col, row) {
        if (!this._inside(col, row)) return null;
        if (col === this.doorCol - 1 && row === this.doorRow) return this.config.doorObject;
        return this.objects.get(`${col},${row}`) || null;
    }
    getEntrySpawnPoint() { return { col: this.doorCol, row: this.doorRow + 1 }; }
    /** every wall is dressed stone (the brick half of the dungeon wall sheets) */
    getWallStyle() { return 'brick'; }
    /** flagstones everywhere; the sand over them is drawn on top, with soft edges (isSandAt) */
    getFloorStyle() { return 'brick'; }
    /** sand blown in over the floor, and the throne room's runner: drawn as the level's secondary floor (WorldManager.isLevelPath), whose edges blend */
    isSandAt(col, row) { return this._inside(col, row) && this.level[this._idx(col, row)] === this.floorN && this.style[this._idx(col, row)] === SAND; }
    /* entering: a puzzle left unsolved is set back as it was built (world/sandCastlePuzzle.js) */
    /* each time the player comes in: the puzzles not yet solved are set back (sandCastlePuzzle.js), and the world knows someone has been inside
       (milestone sand_castle_entered: Kagerou's second quest, story/encounters/story/kagerou.js) */
    onEnter(wm) {
        resetUnsolved(wm);
        if (!ActSystem.hasMilestone('sand_castle_entered')) ActSystem.grantMilestone('sand_castle_entered');
        QuestModel.noteMilestone(gameState, 'sand_castle_entered');
    }
    invalidateTile() {}
    clearCacheForKeys() {}
}

/* The block puzzle of one room: can the block at `block` be pushed onto `plate`, by a player who comes in at `start`, without the block ever
   leaving the room R? The player walks the room's walkable cells; walking into the block pushes it one cell if the cell beyond is walkable and
   in the room. { pushes: the fewest pushes it takes, moves: the steps of a way to do it ('UP', 'RIGHT', 'DOWN', 'LEFT', walking and pushing
   alike) } or null. With `exit` (the room's way on), that must still be reachable once the block is on its plate. A 0-1 search: walking costs
   nothing, a push one. */
export function solvePush(gen, R, start, block, plate, exit = null) {
    const W = R.x1 - R.x0 + 1, Hh = R.y1 - R.y0 + 1, N = W * Hh;
    const inR = (c, r) => c >= R.x0 && c <= R.x1 && r >= R.y0 && r <= R.y1;
    const id = (c, r) => (r - R.y0) * W + (c - R.x0);
    const walk = new Uint8Array(N);
    for (let r = R.y0; r <= R.y1; r++) for (let c = R.x0; c <= R.x1; c++) if (gen._walkable(c, r)) walk[id(c, r)] = 1;
    const st = id(start[0], start[1]), b0 = id(block[0], block[1]), goal = id(plate[0], plate[1]);
    if (!walk[st] || !walk[b0] || !walk[goal]) return null;
    const dist = new Int16Array(N * N).fill(-1);
    const from = new Int32Array(N * N).fill(-1), how = new Int8Array(N * N);
    const dq = new Int32Array(N * N * 2);
    let head = N * N, tail = N * N;   // a deque in the middle of the buffer
    let cur = -1, curDir = 0;
    const push = (front, p, b, d) => { const k = p * N + b; if (dist[k] !== -1 && dist[k] <= d) return; dist[k] = d; from[k] = cur; how[k] = curDir; if (front) dq[--head] = k; else dq[tail++] = k; };
    push(false, st, b0, 0);
    const steps = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    while (head < tail) {
        const k = dq[head++], p = Math.floor(k / N), b = k % N, d = dist[k];
        if (b === goal) {
            if (exit) {
                // the way on, with the block left on its plate
                const seen = new Uint8Array(N), q = [p]; seen[p] = 1;
                const ex = id(exit[0], exit[1]);
                let found = false;
                while (q.length && !found) { const x = q.pop(); if (x === ex) found = true; const xc = R.x0 + (x % W), xr = R.y0 + Math.floor(x / W);
                    for (const [dc, dr] of steps) { const nc = xc + dc, nr = xr + dr; if (!inR(nc, nr)) continue; const y = id(nc, nr); if (walk[y] && !seen[y] && y !== b) { seen[y] = 1; q.push(y); } } }
                if (!found) continue;
            }
            const moves = [];
            for (let x = k; from[x] !== -1; x = from[x]) moves.unshift(['UP', 'RIGHT', 'DOWN', 'LEFT'][how[x]]);
            return { pushes: d, moves };
        }
        const pc = R.x0 + (p % W), pr = R.y0 + Math.floor(p / W);
        cur = k;
        for (const [si, [dc, dr]] of steps.entries()) {
            curDir = si;
            const nc = pc + dc, nr = pr + dr;
            if (!inR(nc, nr)) continue;
            const n = id(nc, nr);
            if (!walk[n]) continue;
            if (n === b) {
                const bc = nc + dc, br = nr + dr;
                if (!inR(bc, br)) continue;
                const nb = id(bc, br);
                if (!walk[nb]) continue;
                push(false, n, nb, d + 1);
            } else push(true, n, b, d);
        }
    }
    return null;
}
