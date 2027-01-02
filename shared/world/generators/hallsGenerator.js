// shared/world/generators/hallsGenerator.js
//
// The Panzerian halls (interiorDefinitions.js PANZERIAN_HALLS), down through the hatch in the outpost: a whole sealed city of the Panzerians, as
// wide as a biome, built over a sea of lava under a cavern roof held up by great stone pillars. Its districts are castles of basalt, walled and
// towered, each on its own rock in the lava, joined by bridges: most of them hallways, walled on both sides with windows over the lava.
//
// Levels: the lava is LAYER_0 (drawn as the pack's animated "water": tools/art/panzerianHalls.py), every floor LAYER_3, every wall LAYER_4 (its top
// is void, PANZERIAN_HALLS_INTERIOR voidFromLayer 4). A floor's edge over the lava to its south is a lip (a cliff face), so a bridge running east-west
// is four rows wide and walkable on three. The lava flows as one field (tools/art/hallsLava.py) and lights the stone about it (lightsIn, `glow`).
//
// The districts but the hangar are quarters packed tight with houses and blocks, alleys one to three cells wide between them (_buildings):
// a city of its own, a maze to find the way through. Every house can be walked into, and nothing shuts a way that matters.
//
//   LANDING      at the south: the stairway back up to the outpost (doorObject), a walled bridge north to
//   GATE WARD    whose north gate (GATE 'ward') the barracks' lever raises. A bridge west to the barracks, one east to the clan halls.
//   BARRACKS     (south-west) bunks, stores, the lever of the ward's gate. A broken bridge north to the foundry, fallen into the lava.
//   GREAT HALL   the hall of great pillars, in the middle of the city. Bridges west to the foundry, east to the works, and north, through the
//                GREAT GATE, over the Great Bridge to the hangar. The great gate rises when all three of the city's steam valves are open:
//                the gauges beside it (HALLS_GAUGE) light one by one.
//   FOUNDRY      (west) the slag yard: blocks of slag (HALLS_SLAG) to push into a lava channel, where they cool to a crust (SLAG_CRUST). Two
//                filled one behind the other in the one column where the far bank is open make a way over to VALVE 1.
//   WORKS        (east) a plate room: a slag block pushed onto its pressure plate (HALLS_PLATE) raises the gate to VALVE 2.
//   CLAN HALLS   (south-east) a plate room whose plate raises the gate of a second slag yard, over whose channel lies VALVE 3.
//   HANGAR       (north, behind the great gate) where the Maulwurf stands, the construct that can dig into the capital.
//
// For the waking of the Maulwurf (story/encounters/story/maulwurf.js) the foundry has its GREAT FORGE and the clan halls an OLD CISTERN (_storyPlaces: placed
// last, on ground nothing else uses, so nothing built before them moves), and the story's people stand about the hangar (storyObjects).
//
// Each puzzle is made at random and kept only when a solver finds it can be solved in a fair number of pushes (solvePush for the plate rooms,
// solveFill for the slag yards). The state of the city is the world's changes (world/hallsPuzzle.js): a slag yard or a plate room not yet solved is
// set back when the halls are entered again (onEnter), and every puzzle room has a reset lever (HALLS_RESET) at its door. `this.halls` holds where
// everything is, for the puzzle and the tests.

import { CONFIG } from '../../core/constants.js';
import { biomeFactory } from '../biomeFactory.js';
import { gameState } from '../../core/gameState.js';
import { ActSystem } from '../../story/actSystem.js';
import { QuestModel } from '../../story/questModel.js';
import { hallsPeople, newRoad } from '../../story/heroes.js';
import { noteCage, CAGE_REACH, LEVER_REACH } from '../../story/storyAmbush.js';
import { resetHalls, HP } from '../hallsPuzzle.js';
import { solvePush } from './sandCastleGenerator.js';

const layerNumber = (name) => parseInt(String(name).replace('LAYER_', ''), 10);
const LAVA = 0;
const BRICK = 1, NATURAL = 2;         // a wall's style: dressed basalt, or the cavern's raw rock
const HALF = 136;                     // the map: 273 x 273 cells
const PLATE_PUZZLE = { tries: 300, minPushes: 7, maxPushes: 20 };
const FILL_PUZZLE = { tries: 300, minPushes: 9, maxPushes: 26 };
/* what stands along the back wall of a house, by quarter */
const HOUSE_STUFF = {
    WARD: ['CRATE', 'SACKS', 'ANCIENT_BARREL', 'FORT_WEAPON_RACK', 'HALLS_BRAZIER', 'CRATE', 'RUINED_BARREL'],
    BARRACKS: ['FORT_WEAPON_RACK', 'FORT_WEAPON_RACK', 'CRATE', 'ANCIENT_BARREL', 'SACKS', 'HALLS_BRAZIER', 'WOODEN_CHEST'],
    FOUNDRY: ['HALLS_ANVIL', 'HALLS_BOILER', 'HALLS_GEARS', 'CRATE', 'HALLS_BRAZIER', 'SACKS'],
    WORKS: ['HALLS_GEARS', 'HALLS_BOILER', 'HALLS_GEARS', 'CRATE', 'ANCIENT_BARREL', 'HALLS_BRAZIER'],
    CLAN: ['SACKS', 'CRATE', 'ANCIENT_BARREL', 'HALLS_BRAZIER', 'RUINED_BARREL', 'WOODEN_CHEST', 'FORT_WEAPON_RACK'],
};

/* The districts, x0, y0, x1, y1 (north is -y). Each is a castle: its outer two cells all round are wall. */
export const DISTRICTS = {
    LANDING: [-20, 104, 20, 121],
    WARD: [-24, 60, 24, 84],
    BARRACKS: [-106, 52, -60, 96],
    HALL: [-38, -32, 38, 32],
    FOUNDRY: [-118, -46, -64, 22],
    WORKS: [64, -46, 118, 22],
    CLAN: [60, 52, 106, 96],
    HANGAR: [-46, -122, 46, -70],
};

export class HallsGenerator {
    constructor(seed, type, config, interiorId) {
        this.type = type;
        this.config = config;
        this.TILES = CONFIG.TILE_TYPES;
        this.interiorId = interiorId;
        let mod = 0;
        if (interiorId) mod = String(interiorId).split('_').reduce((acc, v) => acc + (isNaN(parseInt(v)) ? 0 : parseInt(v)), 0);
        this.seed = seed + mod;
        this.floorN = layerNumber(config.floorTile || 'LAYER_3');
        this.wallN = layerNumber(config.wallTile || 'LAYER_4');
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
    /* smooth value noise in -1..1 */
    _noise(x, y, scale, salt) {
        const fx0 = x / scale, fy0 = y / scale, gx = Math.floor(fx0), gy = Math.floor(fy0), fx = fx0 - gx, fy = fy0 - gy;
        const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        const h = (i, j) => this._hash(i, j, salt) * 2 - 1;
        return (h(gx, gy) * (1 - u) + h(gx + 1, gy) * u) * (1 - v) + (h(gx, gy + 1) * (1 - u) + h(gx + 1, gy + 1) * u) * v;
    }

    /* ------------------------------------------------------------------ the grid */
    _idx(c, r) { return (r + HALF) * this.W + (c + HALF); }
    _inside(c, r) { return c >= -HALF && c <= HALF && r >= -HALF && r <= HALF; }
    _set(c, r, lv, style = BRICK) { if (!this._inside(c, r)) return; const i = this._idx(c, r); this.level[i] = lv; this.style[i] = style; }
    _lv(c, r) { return this._inside(c, r) ? this.level[this._idx(c, r)] : this.wallN; }
    _rect(x0, y0, x1, y1, lv, style = BRICK) { for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) this._set(c, r, lv, style); }
    /* the key of a cell in the world's changes (WorldManager._s) */
    _key(c, r) { return `INT_${(gameState.world && gameState.world.interiorId) || this.interiorId}_${c},${r}`; }
    /* a cell of a slag yard's channel that a block has filled: its lava cooled to a crust, floor now */
    isCrust(c, r) {
        if (!this.channel.has(`${c},${r}`)) return false;
        const ch = gameState.world && gameState.world.changes;
        return !!ch && ch['crust:' + this._key(c, r)] === true;
    }
    _wall(c, r) { return this._lv(c, r) >= this.wallN; }
    _lava(c, r) { return this._lv(c, r) === LAVA && !this.isCrust(c, r); }
    _floor(c, r) { const lv = this._lv(c, r); return lv === this.floorN || (lv === LAVA && this.isCrust(c, r)); }
    /* a floor cell the player can stand on: not under the face of a wall, not the lip of a floor over the lava south of it, nothing standing on it
       for good (an anvil, a column) */
    _walkable(c, r) {
        if (!this._floor(c, r)) return false;
        if (this.blocked.has(`${c},${r}`)) return false;
        if (c === this.doorCol && r === this.doorRow) return true;
        return !this._wall(c, r - 1) && !this._lava(c, r + 1);
    }
    _put(c, r, id) { this.objects.set(`${c},${r}`, id); }
    _free(c, r) { return !this.objects.has(`${c},${r}`); }
    /* a solid thing standing for good on (c, r): no one walks through it, no block is pushed through it */
    _solid(c, r, id) { this._put(c, r, id); this.blocked.add(`${c},${r}`); }
    /* decoration: only on open floor, with nothing there yet, never in a doorway or a lane kept clear */
    _decor(c, r, id, w = 1) {
        for (let k = 0; k < w; k++) if (!this._walkable(c + k, r) || !this._free(c + k, r) || this.keepClear.has(`${c + k},${r}`)) return false;
        this._put(c, r, id);
        for (let k = 1; k < w; k++) this.keepClear.add(`${c + k},${r}`);   // (the rest of a wide thing's base: nothing else put there)
        for (let k = 0; k < w; k++) this.decorCells.add(`${c + k},${r}`);  // (and no one walks through it: _reachable)
        return true;
    }
    /* decoration that may stand in a street: kept only if every way that matters can still be walked */
    _decorSafe(c, r, id, w = 1) {
        if (!this._decor(c, r, id, w)) return false;
        if (this._reachable(this._targets())) return true;
        this.objects.delete(`${c},${r}`);
        for (let k = 0; k < w; k++) { this.decorCells.delete(`${c + k},${r}`); if (k) this.keepClear.delete(`${c + k},${r}`); }
        return false;
    }

    /* ------------------------------------------------------------------ the plan */
    _build() {
        this.W = this.H = HALF * 2 + 1;
        this.bounds = { minC: -HALF, maxC: HALF, minR: -HALF, maxR: HALF };
        this.level = new Int8Array(this.W * this.H).fill(LAVA);
        this.style = new Uint8Array(this.W * this.H);
        this.ash = new Uint8Array(this.W * this.H);
        this.objects = new Map();
        this.blocked = new Set();
        this.keepClear = new Set();
        this.decorCells = new Set();
        this.noBuild = [];          // boxes no building may stand in: the puzzle rooms whole, the alcoves of their valves
        this.channel = new Set();

        // the cavern's rim: raw rock, ragged
        for (let r = -HALF; r <= HALF; r++) for (let c = -HALF; c <= HALF; c++) {
            const d = Math.min(c + HALF, HALF - c, r + HALF, HALF - r);
            const t = 6 + 3 * this._noise(c, r, 9, 1) + 1.5 * this._noise(c, r, 3, 2);
            if (d < t) this._set(c, r, this.wallN, NATURAL);
        }

        // the districts, each a walled castle on its rock
        const D = {};
        for (const [k, [x0, y0, x1, y1]] of Object.entries(DISTRICTS)) D[k] = { key: k, x0, y0, x1, y1, cx: Math.round((x0 + x1) / 2), cy: Math.round((y0 + y1) / 2), openings: [] };
        this.districts = D;
        // where the bridges meet them (an opening in the wall, flanked by towers)
        const opening = (d, side, at) => d.openings.push({ side, at });
        const links = [
            ['ns', 0, 'WARD', 'LANDING', true], ['ns', 0, 'HALL', 'WARD', true], ['ns', 0, 'HANGAR', 'HALL', true],
            ['ew', 0, 'FOUNDRY', 'HALL', true], ['ew', 0, 'HALL', 'WORKS', true],
            ['ew', 72, 'BARRACKS', 'WARD', true], ['ew', 72, 'WARD', 'CLAN', true],
            ['ns', 84, 'WORKS', 'CLAN', false],
        ];
        for (const [kind, at, a, b] of links) {
            if (kind === 'ns') { opening(D[a], 'S', at); opening(D[b], 'N', at); }
            else { opening(D[a], 'E', at); opening(D[b], 'W', at); }
        }
        // the broken bridge between the foundry and the barracks: a stub out of each, and lava between
        opening(D.FOUNDRY, 'S', -84); opening(D.BARRACKS, 'N', -84);
        for (const d of Object.values(D)) this._castle(d);

        // the bridges
        for (const [kind, at, a, b, walled] of links) {
            if (kind === 'ns') this._bridgeNS(at, D[a].y1 - 1, D[b].y0 + 1, walled);
            else this._bridgeEW(at, D[a].x1 - 1, D[b].x0 + 1, walled);
        }
        this._bridgeNS(-84, D.FOUNDRY.y1 - 1, 31, false);
        this._bridgeNS(-84, 43, D.BARRACKS.y0 + 1, false);
        this.brokenBridge = { c: -84, north: 31, south: 43 };

        // the great pillars of the cavern, standing in the lava wherever there is room: three cells square, dressed basalt (the roof is out of sight)
        for (let gy = -HALF + 14; gy <= HALF - 14; gy += 17) for (let gx = -HALF + 14; gx <= HALF - 14; gx += 17) {
            const c = gx + Math.floor(this._hash(gx, gy, 31) * 7) - 3, r = gy + Math.floor(this._hash(gx, gy, 32) * 7) - 3;
            if (!this._clearOfAll(c - 5, r - 5, c + 7, r + 7)) continue;
            const big = this._hash(c, r, 33) < 0.6;
            this._rect(c, r, c + (big ? 2 : 1), r + (big ? 2 : 1), this.wallN, BRICK);
        }
        // and a few crags of raw rock breaking the surface
        for (let k = 0; k < 40; k++) {
            const c = this._int(-HALF + 12, HALF - 12), r = this._int(-HALF + 12, HALF - 12), rad = this._int(1, 3);
            if (!this._clearOfAll(c - rad - 4, r - rad - 4, c + rad + 4, r + rad + 4)) continue;
            for (let y = r - rad; y <= r + rad; y++) for (let x = c - rad; x <= c + rad; x++)
                if (Math.hypot(x - c, y - r) + this._noise(x, y, 2, 34) * 0.9 <= rad + 0.2) this._set(x, y, this.wallN, NATURAL);
        }

        this._landing(D.LANDING);
        this._greatHall(D.HALL);
        this.halls = { gates: {}, levers: [], valves: [], plates: [], blocks: [], fills: [], rooms: {}, resets: [], great: null };
        this._gates(D);
        this._foundry(D.FOUNDRY);
        this._works(D.WORKS);
        this._clanHalls(D.CLAN);
        this._barracks(D.BARRACKS);
        this._ward(D.WARD);
        this._hangar(D.HANGAR);
        this._buildings(D);
        this._dressing(D);
        this._storyPlaces(D);
        this._sealSlivers();

        // ash and cinders over the flagstones in drifts (the level's secondary floor, isSandAt)
        for (let r = -HALF; r <= HALF; r++) for (let c = -HALF; c <= HALF; c++) {
            if (this._lv(c, r) !== this.floorN || this._inPuzzle(c, r)) continue;
            const n = 0.6 * this._noise(c, r, 8, 11) + 0.4 * this._noise(c, r, 3, 12);
            if (n > 0.38) this.ash[this._idx(c, r)] = 1;
        }
        this._glows();
    }

    /* The tops of the walls are black (the pack's void), and no light gets in there: so floor no one can stand in must not show inside them, lit.
       Buildings packed close leave slots of floor a cell wide between them, some shut in all round, some a dead end poking into a wall. Walled
       up: every pocket of floor shut in by walls alone, and every floor cell with wall on three sides (again and again, as walling one up may leave
       the next a dead end), so a slot is filled back to the street it opens on. Never a cell kept clear, a door, a target, one in a puzzle, one with
       anything on it or beside it (what is interacted with from there). */
    _sealSlivers() {
        const F = this.floorN, Wl = this.wallN, near = new Set();
        const mark = (c, r) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near.add(`${c + dx},${r + dy}`); };
        for (const k of this.objects.keys()) mark(...k.split(',').map(Number));
        for (const [c, r] of [...this._targets(), ...(this.houseDoors || []), [this.doorCol, this.doorRow]]) mark(c, r);
        const keep = (c, r) => near.has(`${c},${r}`) || this.keepClear.has(`${c},${r}`) || this._inPuzzle(c, r);
        const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        // the shut-in pockets
        const seen = new Uint8Array(this.W * this.H);
        for (let r = -HALF; r <= HALF; r++) for (let c = -HALF; c <= HALF; c++) {
            if (seen[this._idx(c, r)] || this._lv(c, r) !== F) continue;
            const cells = [[c, r]], q = [[c, r]];
            let shut = true;
            seen[this._idx(c, r)] = 1;
            while (q.length) {
                const [x, y] = q.pop();
                if (keep(x, y)) shut = false;
                for (const [dx, dy] of D4) {
                    const nx = x + dx, ny = y + dy, l = this._lv(nx, ny);
                    if (l === F) { if (!seen[this._idx(nx, ny)]) { seen[this._idx(nx, ny)] = 1; cells.push([nx, ny]); q.push([nx, ny]); } }
                    else if (l < Wl) shut = false;   // lava beside it: a bank, not a pocket
                }
                if (cells.length > 40) shut = false;
            }
            if (shut) for (const [x, y] of cells) this._set(x, y, Wl);
        }
        // the dead ends
        const walls = (c, r) => D4.reduce((n, [dx, dy]) => n + (this._lv(c + dx, r + dy) >= Wl ? 1 : 0), 0);
        const q = [];
        for (let r = -HALF; r <= HALF; r++) for (let c = -HALF; c <= HALF; c++) if (this._lv(c, r) === F && walls(c, r) >= 3) q.push([c, r]);
        while (q.length) {
            const [c, r] = q.pop();
            if (this._lv(c, r) !== F || walls(c, r) < 3 || keep(c, r)) continue;
            this._set(c, r, Wl);
            for (const [dx, dy] of D4) q.push([c + dx, r + dy]);
        }
    }

    /* nothing but lava in the box (room for a pillar or a crag, clear of every castle and bridge and the rim) */
    _clearOfAll(x0, y0, x1, y1) {
        for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) if (!this._inside(c, r) || this._lv(c, r) !== LAVA) return false;
        return true;
    }

    /* A district: its floor, its curtain wall two cells thick, a tower at each corner and along each side, and its openings, each flanked by towers.
       An opening on the north or south side is three cells wide (column `at` and either side); on the east or west, four rows (at - 2 .. at + 1). */
    _castle(d) {
        const { x0, y0, x1, y1 } = d;
        this._rect(x0, y0, x1, y1, this.floorN);
        for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) if (c < x0 + 2 || c > x1 - 2 || r < y0 + 2 || r > y1 - 2) this._set(c, r, this.wallN);
        const tower = (cx, cy, s = 2) => this._rect(cx - s, cy - s, cx + s, cy + s, this.wallN);
        for (const [cx, cy] of [[x0 + 1, y0 + 1], [x1 - 1, y0 + 1], [x0 + 1, y1 - 1], [x1 - 1, y1 - 1]]) tower(cx, cy, 3);
        const near = (side, v) => d.openings.some((o) => o.side === side && Math.abs(o.at - v) < 8);
        for (let c = x0 + 14; c <= x1 - 14; c += 14) { if (!near('N', c)) tower(c, y0 + 1, 1); if (!near('S', c)) tower(c, y1 - 1, 1); }
        for (let r = y0 + 14; r <= y1 - 14; r += 14) { if (!near('W', r)) tower(x0 + 1, r, 1); if (!near('E', r)) tower(x1 - 1, r, 1); }
        // the openings, between two towers standing out into the lava
        for (const o of d.openings) {
            if (o.side === 'N' || o.side === 'S') {
                const y = o.side === 'N' ? y0 + 1 : y1 - 1;
                tower(o.at - 4, y, 2); tower(o.at + 4, y, 2);
                this._rect(o.at - 1, o.side === 'N' ? y0 : y1 - 1, o.at + 1, o.side === 'N' ? y0 + 1 : y1, this.floorN);
                const inner = o.side === 'N' ? y0 + 2 : y1 - 2;
                for (let c = o.at - 1; c <= o.at + 1; c++) for (let k = 0; k < 3; k++) this.keepClear.add(`${c},${o.side === 'N' ? inner + k : inner - k}`);
                (this.anchors ||= []).push([o.at, o.side === 'N' ? inner + 2 : inner - 2]);
            } else {
                const x = o.side === 'W' ? x0 + 1 : x1 - 1;
                tower(x, o.at - 5, 2); tower(x, o.at + 4, 2);
                this._rect(o.side === 'W' ? x0 : x1 - 1, o.at - 2, o.side === 'W' ? x0 + 1 : x1, o.at + 1, this.floorN);
                const inner = o.side === 'W' ? x0 + 2 : x1 - 2;
                for (let r = o.at - 2; r <= o.at + 1; r++) for (let k = 0; k < 3; k++) this.keepClear.add(`${o.side === 'W' ? inner + k : inner - k},${r}`);
                (this.anchors ||= []).push([o.side === 'W' ? inner + 2 : inner - 2, o.at]);
            }
        }
    }

    /* A bridge north-south: three cells of floor (columns cx - 1 .. cx + 1) from row yTop to row yBot; walled, a wall down either side with windows
       over the lava every few cells. Only what is lava is built over (a castle's walls and floor are its own). */
    _bridgeNS(cx, yTop, yBot, walled) {
        for (let r = yTop; r <= yBot; r++) {
            for (let c = cx - 1; c <= cx + 1; c++) { this._set(c, r, this.floorN); this.keepClear.add(`${c},${r}`); }
            if (!walled) continue;
            const k = r - yTop, window = k > 3 && yBot - r > 3 && k % 7 >= 4 && k % 7 <= 5;
            for (const c of [cx - 2, cx + 2]) if (this._lv(c, r) === LAVA && !window) this._set(c, r, this.wallN);
        }
    }
    /* A bridge east-west: four rows of floor (cy - 2 .. cy + 1; the last, over the lava, is a lip) from column xL to column xR; walled, a wall along
       either side (rows cy - 3 and cy + 2) with windows. */
    _bridgeEW(cy, xL, xR, walled) {
        for (let c = xL; c <= xR; c++) {
            for (let r = cy - 2; r <= cy + 1; r++) { this._set(c, r, this.floorN); this.keepClear.add(`${c},${r}`); }
            if (!walled) continue;
            const k = c - xL, window = k > 3 && xR - c > 3 && k % 8 >= 5 && k % 8 <= 6;
            for (const r of [cy - 3, cy + 2]) if (this._lv(c, r) === LAVA && !window) this._set(c, r, this.wallN);
        }
    }

    /* the landing: the stairway up to the outpost in its north wall, west of the bridge */
    _landing(L) {
        this.doorCol = L.x0 + 8;
        this.doorRow = L.y0 + 3;   // (the first row clear of the wall's face)
        this.exit = { c: this.doorCol, r: this.doorRow };
        for (let r = this.doorRow; r <= this.doorRow + 2; r++) for (let c = this.doorCol - 1; c <= this.doorCol + 1; c++) this.keepClear.add(`${c},${r}`);
        this._decor(this.doorCol - 3, this.doorRow, 'HALLS_BRAZIER'); this._decor(this.doorCol + 3, this.doorRow, 'HALLS_BRAZIER');
        for (const [dx, dy] of [[4, 11], [5, 11], [4, 10]]) this._decor(L.x0 + dx, L.y0 + dy, 'CRATE');
        this._decor(L.x1 - 4, L.y1 - 6, 'ANCIENT_BARREL'); this._decor(L.x1 - 5, L.y1 - 6, 'RUINED_BARREL');
    }

    /* the great hall: rows of great columns either side of the crossing aisles (terrain: 2 x 2 of wall, their tops lost in the dark) */
    _greatHall(H) {
        for (const x of [-31, -22, -13, 12, 21, 30]) for (const y of [-26, -17, -8, 6, 15, 24]) this._rect(x, y, x + 1, y + 1, this.wallN);
        for (let r = H.y0 + 2; r <= H.y1 - 2; r++) for (let c = -3; c <= 3; c++) this.keepClear.add(`${c},${r}`);
        for (let c = H.x0 + 2; c <= H.x1 - 2; c++) for (let r = -3; r <= 3; r++) this.keepClear.add(`${c},${r}`);
    }

    /* the gates across the openings: the ward's north gate, and the great gate at the head of the great hall (3 wide, anchored bottom-left) */
    _gates(D) {
        const gate = (key, cx, r) => { this._put(cx - 1, r, 'CATACOMB_GATE'); this.halls.gates[key] = { key, c: cx - 1, r }; };
        gate('ward', 0, D.WARD.y0 + 1);
        gate('great', 0, D.HALL.y0 + 1);
        // the three gauges of the great gate, west of it, cold until their valves are opened
        const H = D.HALL;
        this.halls.great = { gate: 'great', gauges: [-11, -9, -7].map((c) => ({ c, r: H.y0 + 5 })) };
        for (const g of this.halls.great.gauges) this._solid(g.c, g.r, HP.GAUGE);
    }

    /* the barracks: its bunks and stores, and the lever of the ward's gate in the far corner */
    _barracks(B) {
        const lever = { c: B.x0 + 7, r: B.y0 + 6, gate: 'ward' };
        this._solid(lever.c, lever.r, 'LEVER');
        this.halls.levers.push(lever);
        this._put(lever.c + 2, lever.r, 'HALLS_BRAZIER');
        for (let c = B.x0 + 8; c <= B.x1 - 8; c += 3) { this._decor(c, B.y1 - 3, this._hash(c, 1, 40) < 0.5 ? 'CRATE' : 'ANCIENT_BARREL'); this._decor(c, B.y0 + 4, 'FORT_WEAPON_RACK'); }
        this._decor(B.cx - 6, B.cy, 'WOODEN_CHEST'); this._decor(B.cx + 6, B.cy + 4, 'IRON_CHEST');
    }

    _ward(W) {
        for (const [dx, dy] of [[4, 4], [-4, 4]]) this._decor(W.cx + dx, W.y0 + dy, 'HALLS_BRAZIER');
        this._decor(W.x0 + 4, W.y1 - 3, 'CRATE'); this._decor(W.x0 + 5, W.y1 - 3, 'CRATE'); this._decor(W.x1 - 4, W.y1 - 3, 'ANCIENT_BARREL');
        this._decor(W.x1 - 6, W.y0 + 4, 'OUTPOST_BANNER'); this._decor(W.x0 + 6, W.y0 + 4, 'OUTPOST_BANNER');
    }

    /* the hangar: the Maulwurf in the middle, and the Panzerians' war machines and stores about it */
    _hangar(N) {
        this.maulwurf = { c: N.cx - 2, r: N.cy };
        this._put(this.maulwurf.c, this.maulwurf.r, 'MAULWURF');
        for (let c = this.maulwurf.c - 1; c <= this.maulwurf.c + 6; c++) for (let r = this.maulwurf.r - 1; r <= this.maulwurf.r + 2; r++) this.keepClear.add(`${c},${r}`);
        for (const [dx, dy] of [[-30, -14], [24, -14], [-30, 14], [24, 14]]) this._decor(N.cx + dx, N.cy + dy, 'FORT_BALLISTA_1');
        for (let c = N.x0 + 6; c <= N.x1 - 6; c += 10) this._decor(c, N.y0 + 4, 'OUTPOST_BANNER');
        for (const [dx, dy] of [[-8, 6], [8, 6], [-8, -6], [8, -6]]) this._decor(N.cx + dx, N.cy + dy, 'HALLS_BRAZIER');
        for (let c = N.x0 + 4; c <= N.x0 + 10; c++) this._decor(c, N.y1 - 3, this._hash(c, 2, 41) < 0.5 ? 'CRATE' : 'SACKS');
        this._decor(N.x1 - 5, N.y1 - 3, 'IRON_CHEST');
    }

    /* The great forge (foundry) and the old cistern (clan halls): each on the open ground nearest its quarter's middle that has room for it (four
       cells wide, two deep, and the row before it to stand on), kept only where every way that matters can still be walked and it can be walked up
       to. And where the story's people stand in the hangar, about the Maulwurf and in the gateway (`this.spots`). No die is rolled: a city already
       played in stays as it was. */
    _storyPlaces(D) {
        const base = this._targets, front = [];
        this._targets = () => [...base(), ...front];
        const free = (c, r) => this._walkable(c, r) && this._free(c, r) && !this.keepClear.has(`${c},${r}`) && !this.decorCells.has(`${c},${r}`) && !this._inPuzzle(c, r);
        // (`w` cells wide, nearest to `to`; no id: the ground is only kept free for it)
        const place = (d, id, w = 4, to = [d.cx, d.cy]) => {
            const at = [];
            for (let r = d.y0 + 4; r <= d.y1 - 4; r++) for (let c = d.x0 + 3; c <= d.x1 - 6; c++) {
                let ok = true;
                for (let y = r - 1; ok && y <= r + 1; y++) for (let x = c; ok && x < c + w; x++) ok = free(x, y);
                if (ok) at.push([Math.hypot(c + 2 - to[0], r - to[1]), c, r]);
            }
            at.sort((a, b) => a[0] - b[0]);
            for (const [, c, r] of at) {
                const cells = [];
                for (let y = r - 1; y <= r; y++) for (let x = c; x < c + w; x++) cells.push(`${x},${y}`);
                cells.forEach((k) => this.decorCells.add(k));
                front.push([c + 1, r + 1], [c + 2, r + 1]);
                if (this._reachable(this._targets())) {
                    if (id) this._put(c, r, id);
                    cells.forEach((k) => this.keepClear.add(k));
                    return { c, r };
                }
                front.length -= 2;
                cells.forEach((k) => this.decorCells.delete(k));
            }
            return null;
        };
        this.forge = place(D.FOUNDRY, 'HALLS_FORGE');
        this.cistern = place(D.CLAN, 'HALLS_CISTERN');
        // Nikolai's cage, by the lever of the ward's gate (storyObjects stands it there on the new road)
        const lever = this.halls.levers.find((l) => l.gate === 'ward') || this.halls.levers[0];
        this.cage = place(D.BARRACKS, null, 3, [lever.c, lever.r + 1]);
        const M = this.maulwurf, taken = new Set();
        const near = (c, r) => {
            for (let k = 0; k < 9; k++) for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) {
                const x = c + dx, y = r + dy;
                if (Math.max(Math.abs(dx), Math.abs(dy)) !== k || taken.has(`${x},${y}`) || !this._walkable(x, y) || !this._free(x, y) || this.decorCells.has(`${x},${y}`)) continue;
                if (x >= M.c && x <= M.c + 5 && y >= M.r - 1 && y <= M.r + 1) continue;   // (the machine, and the way up to it)
                taken.add(`${x},${y}`);
                return [x, y];
            }
            return [c, r];
        };
        this.spots = { JAEGER: near(M.c - 1, M.r), NIKOLI: near(M.c + 6, M.r), MENTORAS: near(M.c - 2, M.r + 2), CODEY: near(M.c + 8, M.r + 2), GATEWAY: near(1, D.HANGAR.y1 - 4) };
    }

    /* The city's buildings. Each district but the hangar is a quarter packed tight: its ground cut again and again into lots by alleys (one or
       two cells wide running north-south, two or three running east-west, as a building's face takes the row below it), and on most lots a
       building: a house of rooms with a door or two (a hall split by a wall with a way through it, now and then), or a solid block whose roof is
       lost in the dark. A few lots are left open: yards and little squares. Every building is kept only if every way that matters can still be
       walked (_reachable): the openings, the doors of the puzzle rooms, the levers, the valves that can be walked to, the Maulwurf, and the door
       of every house built before it. The hangar keeps its open floor, with a few sheds round it. */
    _buildings(D) {
        this.buildings = [];
        this.houseDoors = [];
        const byWalk = new Set(this.halls.fills.map((f) => f.room));
        this._targets = () => [
            ...(this.anchors || []),
            ...this.halls.resets.map((s) => [s.c - 3, s.r]),
            ...this.halls.levers.map((l) => [l.c, l.r + 1]),
            ...this.halls.valves.filter((v) => !byWalk.has(v.key)).map((v) => [v.c, v.r + 1]),
            [this.maulwurf.c, this.maulwurf.r + 2],
            ...this.houseDoors,
        ];
        for (const key of ['WARD', 'BARRACKS', 'FOUNDRY', 'WORKS', 'CLAN']) {
            const d = D[key];
            this._lots(d, d.x0 + 3, d.y0 + 4, d.x1 - 3, d.y1 - 4, 0);
        }
        const N = D.HANGAR;
        for (let k = 0, placed = 0; k < 72 && placed < 6; k++) {
            const w = this._int(4, 9), h = this._int(3, 5);
            const x = this._int(N.x0 + 4, N.x1 - 4 - w), y = this._int(N.y0 + 4, N.y1 - 4 - h);
            if (!this._open(x - 2, y - 2, x + w + 1, y + h + 3)) continue;
            this._rect(x, y, x + w - 1, y + h - 1, this.wallN);
            if (!this._reachable(this._targets())) { this._rect(x, y, x + w - 1, y + h - 1, this.floorN); continue; }
            placed++;
            this.buildings.push({ x, y, w, h, district: 'HANGAR', kind: 'block' });
        }
    }
    /* nothing in the box but open floor that no one has a use for: no lane kept clear, nothing standing there, no puzzle room */
    _open(x0, y0, x1, y1) {
        for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++)
            if (this._lv(c, r) !== this.floorN || this.keepClear.has(`${c},${r}`) || this.objects.has(`${c},${r}`) || this._inPuzzle(c, r)) return false;
        return !this.noBuild.some((B) => x1 >= B.x0 && x0 <= B.x1 && y1 >= B.y0 && y0 <= B.y1);
    }
    /* Cut a quarter's ground x0..x1, y0..y1 into lots, an alley at each cut, and build on them. */
    _lots(d, x0, y0, x1, y1, depth) {
        const w = x1 - x0 + 1, h = y1 - y0 + 1;
        if (w < 4 || h < 4) return;
        const small = w <= 11 && h <= 8;
        if (!small || (depth < 2 && w * h > 60)) {
            // cut across the longer way (a lot no wider than tall is cut east-west)
            const across = w > h * 1.3 ? true : h > w * 1.3 ? false : this._rng() < 0.5;
            if (across && w >= 11) {
                const aw = this._rng() < 0.55 ? 1 : 2;
                const s = this._int(x0 + 4, x1 - 4 - aw);
                this._lots(d, x0, y0, s - 1, y1, depth + 1);
                this._lots(d, s + aw, y0, x1, y1, depth + 1);
                return;
            }
            if (!across && h >= 11) {
                const ah = this._rng() < 0.6 ? 2 : 3;
                const s = this._int(y0 + 4, y1 - 4 - ah);
                this._lots(d, x0, y0, x1, s - 1, depth + 1);
                this._lots(d, x0, s + ah, x1, y1, depth + 1);
                return;
            }
        }
        if (this._rng() < 0.08) return;                                  // a yard, a little square
        // something along the lot's edge that must stay (a lane, a barrel, the furniture of a district): pare the lot away from it
        for (let k = 0; k < 8 && !this._open(x0, y0, x1, y1) && x1 - x0 >= 3 && y1 - y0 >= 3; k++) {
            if (!this._open(x0, y0, x1, y0)) y0++;
            else if (!this._open(x0, y1, x1, y1)) y1--;
            else if (!this._open(x0, y0, x0, y1)) x0++;
            else if (!this._open(x1, y0, x1, y1)) x1--;
            else break;
        }
        if (x1 - x0 < 3 || y1 - y0 < 3) return;
        if (!this._open(x0, y0, x1, y1)) {
            // something on the lot that must stay (a lane, a chest, a puzzle room's edge): cut it smaller and build round it
            if (depth < 7 && (w >= 9 || h >= 9)) {
                const W2 = x1 - x0 + 1, H2 = y1 - y0 + 1;
                if (W2 >= H2 && W2 >= 9) { const s = Math.round((x0 + x1) / 2); this._lots(d, x0, y0, s - 1, y1, depth + 1); this._lots(d, s + 1, y0, x1, y1, depth + 1); }
                else if (H2 >= 9) { const s = Math.round((y0 + y1) / 2); this._lots(d, x0, y0, x1, s - 1, depth + 1); this._lots(d, x0, s + 2, x1, y1, depth + 1); }
            }
            return;
        }
        if (x1 - x0 >= 4 && y1 - y0 >= 4 && this._rng() < 0.82) this._house(d, x0, y0, x1, y1);
        else this._block(d, x0, y0, x1, y1);
    }
    /* a solid block of basalt on the lot */
    _block(d, x0, y0, x1, y1) {
        this._rect(x0, y0, x1, y1, this.wallN);
        if (!this._reachable(this._targets())) { this._rect(x0, y0, x1, y1, this.floorN); return false; }
        this.buildings.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, district: d.key, kind: 'block' });
        return true;
    }
    /* A house: its walls round the lot, a door in its south wall (and now and then one in its north, a way through), a wide one split in two by
       a wall with a way through at its foot (two rows open, as the face of the wall takes the upper). Furnished along its back wall. */
    _house(d, x0, y0, x1, y1) {
        const w = x1 - x0 + 1, h = y1 - y0 + 1;
        this._rect(x0, y0, x1, y1, this.wallN);
        this._rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, this.floorN);
        const split = w >= 11 && h >= 6 ? x0 + Math.floor(w / 2) : null;
        if (split !== null) for (let r = y0 + 1; r <= y1 - 3; r++) this._set(split, r, this.wallN);
        const doorAt = () => { let c; do c = this._int(x0 + 1, x1 - 1); while (c === split); return c; };
        const doors = [[doorAt(), y1]];
        if (this._rng() < 0.4) doors.push([doorAt(), y0]);
        for (const [c, r] of doors) this._set(c, r, this.floorN);
        // the door must open onto a street that leads somewhere, and the house must not shut any other way
        const inside = doors.map(([c, r]) => [c, r === y1 ? y1 - 1 : y0 + 1]);
        const outside = doors.map(([c, r]) => [c, r === y1 ? y1 + 1 : y0 - 1]);
        if (!this._reachable([...this._targets(), ...outside, ...inside])) {
            this._rect(x0, y0, x1, y1, this.floorN);
            return this._block(d, x0, y0, x1, y1);
        }
        this.houseDoors.push(...inside);
        for (const [c, r] of doors) for (const k of [-1, 0, 1]) this.keepClear.add(`${c},${r + k}`);
        if (split !== null) for (const r of [y1 - 2, y1 - 1]) { this.keepClear.add(`${split},${r}`); this.keepClear.add(`${split - 1},${r}`); this.keepClear.add(`${split + 1},${r}`); }
        this.buildings.push({ x: x0, y: y0, w, h, district: d.key, kind: 'house', doors, split });
        // furnished along the back wall (the first row clear of its face), never in front of a door; most with a brazier burning, so light
        // spills out of the doors into the alleys
        const stuff = HOUSE_STUFF[d.key] || HOUSE_STUFF.WARD;
        if (this._hash(x0, y0, 73) < 0.75) {
            const cols = [];
            for (let c = x0 + 1; c <= x1 - 1; c++) if (!doors.some(([dc]) => Math.abs(dc - c) <= 1)) cols.push(c);
            if (cols.length) this._decor(cols[Math.floor(this._hash(x0, y0, 74) * cols.length)], y0 + 2, 'HALLS_BRAZIER');
        }
        for (let c = x0 + 1; c <= x1 - 1; c++) {
            const hsh = this._hash(c, y0, 71);
            if (hsh > 0.55 || doors.some(([dc]) => Math.abs(dc - c) <= 1)) continue;
            const id = stuff[Math.floor(this._hash(c, y0, 72) * stuff.length)];
            const wide = id === 'HALLS_BOILER' || id === 'HALLS_GEARS';
            if (wide && (c + 1 > x1 - 1 || doors.some(([dc]) => Math.abs(dc - c - 1) <= 1))) continue;
            if (this._decor(c, y0 + 2, id, wide ? 2 : 1)) c += wide ? 2 : 1;
        }
        return true;
    }
    /* every target cell can be walked to from the stairway, the gates taken as open and the blocks as pushed aside */
    _reachable(targets) {
        // (on the bare grid: no crust is made while the city is built, so a floor cell is walkable when it is not under a wall's face, not a
        // lip over lava, and nothing stands on it for good)
        const W = this.W, L = this.level, F = this.floorN, Wl = this.wallN, N = W * this.H;
        const seen = new Uint8Array(N), q = new Int32Array(N);
        const walk = (i) => L[i] === F && !(i >= W && L[i - W] >= Wl) && !(i + W < N && L[i + W] === LAVA);
        const blocked = new Uint8Array(N);
        for (const set of [this.blocked, this.decorCells]) for (const k of set) { const [c, r] = k.split(',').map(Number); blocked[this._idx(c, r)] = 1; }
        let head = 0, tail = 0;
        const s = this._idx(this.doorCol, this.doorRow);
        seen[s] = 1; q[tail++] = s;
        while (head < tail) {
            const i = q[head++], c = i % W;
            const ns = [i - W, i + W, c > 0 ? i - 1 : -1, c < W - 1 ? i + 1 : -1];
            for (const n of ns) {
                if (n < 0 || n >= N || seen[n] || blocked[n] || !walk(n)) continue;
                seen[n] = 1; q[tail++] = n;
            }
        }
        return targets.every(([c, r]) => this._inside(c, r) && seen[this._idx(c, r)] === 1);
    }

    /* braziers along the inside of every district's walls, and between the great hall's columns */
    _dressing(D) {
        for (const d of Object.values(D)) {
            if (d.key === 'LANDING') continue;
            for (let c = d.x0 + 6; c <= d.x1 - 6; c += 9) { this._decorSafe(c, d.y0 + 3, 'HALLS_BRAZIER'); this._decorSafe(c, d.y1 - 2, 'HALLS_BRAZIER'); }
        }
        // against the fronts of the hangar's sheds: boilers and machines of gears, and stores (the quarters' houses are furnished inside)
        for (const b of (this.buildings || []).filter((x) => x.district === 'HANGAR')) {
            const r = b.y + b.h + 1;
            for (let c = b.x; c <= b.x + b.w - 2; c += 3) {
                const h = this._hash(c, r, 61);
                if (h < 0.3) this._decor(c, r, 'HALLS_BOILER', 2);
                else if (h < 0.55) this._decor(c, r, 'HALLS_GEARS', 2);
                else if (h < 0.7) this._decor(c, r, h < 0.62 ? 'CRATE' : 'SACKS');
            }
        }
        const H = D.HALL, N = D.HANGAR;
        // tigers in basalt: either side of the great gate, of the way into the hall from the south, and of the hangar's door
        for (const [c, r] of [[-16, H.y0 + 5], [5, H.y0 + 5], [-7, H.y1 - 4], [5, H.y1 - 4], [-7, N.y1 - 4], [5, N.y1 - 4]]) this._decor(c, r, 'HALLS_TIGER', 2);
        for (const y of [-21, -12, 10, 19]) for (const x of [-26, -17, 16, 25]) this._decor(x + (y % 2 ? 0 : 1), y, 'HALLS_BRAZIER');
        this._decor(H.cx - 6, H.y1 - 4, 'OUTPOST_BANNER'); this._decor(H.cx + 5, H.y1 - 4, 'OUTPOST_BANNER');
    }

    /* ------------------------------------------------------------------ the puzzles */
    _inPuzzle(c, r) {
        for (const R of Object.values(this.halls ? this.halls.rooms : {})) if (c >= R.x0 - 1 && c <= R.x1 + 1 && r >= R.y0 - 1 && r <= R.y1 + 1) return true;
        return false;
    }
    /* a room inside a district: a ring of wall one cell thick round x0..x1, y0..y1, with gaps for its doors ({ side, at, w }) */
    _room(x0, y0, x1, y1, doors) {
        for (let c = x0 - 1; c <= x1 + 1; c++) { this._set(c, y0 - 1, this.wallN); this._set(c, y1 + 1, this.wallN); }
        for (let r = y0 - 1; r <= y1 + 1; r++) { this._set(x0 - 1, r, this.wallN); this._set(x1 + 1, r, this.wallN); }
        for (const d of doors) {
            const h = d.w >> 1;
            if (d.side === 'N' || d.side === 'S') for (let c = d.at - h; c <= d.at + h; c++) this._set(c, d.side === 'N' ? y0 - 1 : y1 + 1, this.floorN);
        }
    }

    /* The plate room of the works: blocks of slag, anvils and boilers that cannot be moved, a pressure plate; its plate raises the gate in its north
       wall, to the alcove of the valve. */
    _works(K) {
        const R = { key: 'works', x0: 80, x1: 100, y0: -36, y1: -24 };
        R.cx = 90;
        this._room(R.x0, R.y0, R.x1, R.y1, [{ side: 'S', at: R.cx, w: 3 }, { side: 'N', at: R.cx, w: 3 }]);
        // the alcove: walled off from the rest of the works up to the curtain wall
        for (let r = K.y0 + 2; r <= R.y0 - 1; r++) { this._set(R.x0 - 1, r, this.wallN); this._set(R.x1 + 1, r, this.wallN); }
        this.noBuild.push({ x0: R.x0 - 2, y0: K.y0, x1: R.x1 + 2, y1: R.y1 + 4 });
        const gate = { key: 'works', c: R.cx - 1, r: R.y0 - 1 };
        this._put(gate.c, gate.r, 'CATACOMB_GATE');
        this.halls.gates.works = gate;
        const p = this._plateRoom(R, { north: true });
        this.halls.plates.push({ ...p.plate, gate: 'works', room: 'works' });
        this.halls.rooms.works = R;
        R.pushes = p.pushes;
        this._valve(R.x0 + 3, K.y0 + 5, 'works');
        this._decor(R.x1 - 3, K.y0 + 5, 'IRON_CHEST');
        this._reset(R.cx + 3, R.y1 + 3, 'works');
    }

    /* The foundry's slag yard (valve 1) */
    _foundry(F) {
        const y = this._slagYard('foundry', -108, -88, F.y0 + 6, null);
        this._valve(y.valve.c, y.valve.r, 'foundry');
        for (const [dx, dy] of [[10, 8], [14, 8], [18, 8], [10, 12], [14, 12], [18, 12]]) this._decor(F.cx + dx, F.y0 + dy, HP.ANVIL);
    }

    /* The clan halls: a plate room, whose plate raises the gate of a slag yard (valve 3) */
    _clanHalls(C) {
        const R = { key: 'clanPlate', x0: 64, x1: 80, y0: 76, y1: 88 };
        R.cx = 72;
        this._room(R.x0, R.y0, R.x1, R.y1, [{ side: 'S', at: R.cx, w: 3 }]);
        this.noBuild.push({ x0: R.x0 - 2, y0: R.y0 - 2, x1: R.x1 + 2, y1: R.y1 + 4 });
        const p = this._plateRoom(R, {});
        this.halls.plates.push({ ...p.plate, gate: 'clan', room: 'clanPlate' });
        this.halls.rooms.clanPlate = R;
        R.pushes = p.pushes;
        this._reset(R.cx + 3, R.y1 + 3, 'clanPlate');
        const y = this._slagYard('clan', 88, 102, C.y0 + 5, 'clan');
        this._valve(y.valve.c, y.valve.r, 'clan');
    }

    /* a valve of the great gate (HALLS_VALVE, a SWITCH): opened, it lights its gauge */
    _valve(c, r, key) {
        this._solid(c, r, HP.VALVE);
        const gauge = this.halls.great.gauges[this.halls.valves.length];
        this.halls.valves.push({ c, r, key, gauge });
    }
    /* the reset lever at a puzzle room's door: sets the room back as it was built */
    _reset(c, r, room) {
        this._solid(c, r, HP.RESET);
        this.halls.resets.push({ c, r, room });
    }

    /* A plate room: anvils at random, a slag block and its plate, tried until the solver finds a good one (as the Sand Castle's). */
    _plateRoom(R, doors) {
        const cells = [];
        for (let r = R.y0 + 1; r <= R.y1; r++) for (let c = R.x0; c <= R.x1; c++) cells.push([c, r]);
        const lane = (c, r) => Math.abs(c - R.cx) <= 1 && (r >= R.y1 - 2 || (doors.north && r <= R.y0 + 2));
        let best = null;
        for (let t = 0; t < PLATE_PUZZLE.tries && !(best && best.pushes >= PLATE_PUZZLE.minPushes); t++) {
            const anvils = [];
            const n = this._int(9, 15);
            for (let k = 0; k < n * 6 && anvils.length < n; k++) {
                const c = this._int(R.x0, R.x1), r = this._int(R.y0 + 1, R.y1);
                if (lane(c, r) || anvils.some(([ac, ar]) => Math.abs(ac - c) <= 1 && Math.abs(ar - r) <= 1)) continue;
                anvils.push([c, r]);
            }
            for (const [c, r] of anvils) this.blocked.add(`${c},${r}`);
            const behind = (c, r) => anvils.some(([ac, ar]) => c === ac && r === ar - 1);   // (hidden behind an anvil)
            const open = cells.filter(([c, r]) => this._walkable(c, r) && !lane(c, r) && !behind(c, r));
            const pick = () => open[this._int(0, open.length - 1)];
            const block = pick(), plate = pick();
            const ok = block && plate && block[0] !== plate[0] && block[1] !== plate[1];
            const res = ok ? solvePush(this, R, [R.cx, R.y1], block, plate, doors.north ? [R.cx, R.y0] : null) : null;
            if (res && res.pushes <= PLATE_PUZZLE.maxPushes && (!best || res.pushes > best.pushes)) best = { anvils, block, plate, pushes: res.pushes };
            for (const [c, r] of anvils) this.blocked.delete(`${c},${r}`);
        }
        if (!best) throw new Error('[HallsGenerator] no plate room');
        for (const [c, r] of best.anvils) this._solid(c, r, HP.ANVIL);
        this._put(best.block[0], best.block[1], HP.BLOCK);
        this._put(best.plate[0], best.plate[1], HP.PLATE);
        this.halls.blocks.push({ c: best.block[0], r: best.block[1], room: R.key });
        return { block: { c: best.block[0], r: best.block[1] }, plate: { c: best.plate[0], r: best.plate[1] }, pushes: best.pushes };
    }

    /* A slag yard, columns x0..x1, from row a0 down:
         a0 .. a0+3   the alcove of the valve (its first row under the wall's face)
         b = a0+4     the far bank: wall, but for one gap (column g)
         b+1, b+2     the channel: lava, from wall to wall
         b+3 .. b+11  the yard, where the blocks of slag lie among the anvils
         b+12         its south wall and door (with `gate`, three wide and gated; else one wide)
       A block pushed into the channel cools to a crust there; two in column g, one behind the other, bridge it to the gap. */
    _slagYard(key, x0, x1, a0, gate) {
        const b = a0 + 4, yb = b + 12, cx = Math.round((x0 + x1) / 2);
        const doorW = gate ? 3 : 1;
        this._room(x0, a0, x1, yb - 1, [{ side: 'S', at: cx, w: doorW }]);
        this.noBuild.push({ x0: x0 - 2, y0: a0 - 2, x1: x1 + 2, y1: yb + 3 });
        for (let c = x0; c <= x1; c++) { this._set(c, b, this.wallN); this._set(c, b + 1, LAVA); this._set(c, b + 2, LAVA); this.channel.add(`${c},${b + 1}`); this.channel.add(`${c},${b + 2}`); }
        if (gate) { const g = { key: gate, c: cx - 1, r: yb }; this._put(g.c, g.r, 'CATACOMB_GATE'); this.halls.gates[gate] = g; }
        const R = { key, x0, x1, y0: b + 1, y1: yb - 1, cx };
        const yard = [];
        for (let r = b + 3; r <= yb - 1; r++) for (let c = x0; c <= x1; c++) yard.push([c, r]);
        const lane = (c, r) => Math.abs(c - cx) <= (doorW >> 1) && r >= yb - 2;
        let best = null;
        for (let t = 0; t < FILL_PUZZLE.tries && !(best && best.pushes >= FILL_PUZZLE.minPushes); t++) {
            const g = this._int(x0 + 1, x1 - 1);
            if (Math.abs(g - cx) < 3) continue;
            const anvils = [];
            const n = this._int(8, 13);
            for (let k = 0; k < n * 6 && anvils.length < n; k++) {
                const c = this._int(x0, x1), r = this._int(b + 4, yb - 1);
                if (lane(c, r) || anvils.some(([ac, ar]) => Math.abs(ac - c) <= 1 && Math.abs(ar - r) <= 1)) continue;
                anvils.push([c, r]);
            }
            for (const [c, r] of anvils) this.blocked.add(`${c},${r}`);
            const open = yard.filter(([c, r]) => this._walkable(c, r) && !lane(c, r) && r > b + 3 && Math.abs(c - g) > 1);
            const A = open[this._int(0, open.length - 1)], B = open[this._int(0, open.length - 1)];
            let res = null;
            if (A && B && (A[0] !== B[0] || A[1] !== B[1])) {
                for (const [p, q] of [[A, B], [B, A]]) {
                    const r1 = solveFill(this, R, [cx, yb - 1], p, [g, b + 2], [q]);
                    if (!r1) continue;
                    const r2 = solveFill(this, R, r1.end, q, [g, b + 1], [], [[g, b + 2]]);
                    if (!r2) continue;
                    const pushes = r1.pushes + r2.pushes;
                    if (!res || pushes < res.pushes) res = { pushes, order: [p, q] };
                }
            }
            if (res && res.pushes <= FILL_PUZZLE.maxPushes && (!best || res.pushes > best.pushes)) best = { g, anvils, blocks: [A, B], pushes: res.pushes };
            for (const [c, r] of anvils) this.blocked.delete(`${c},${r}`);
        }
        if (!best) throw new Error('[HallsGenerator] no slag yard');
        this._set(best.g, b, this.floorN);   // the gap in the far bank
        for (const [c, r] of best.anvils) this._solid(c, r, HP.ANVIL);
        for (const [c, r] of best.blocks) { this._put(c, r, HP.BLOCK); this.halls.blocks.push({ c, r, room: key }); }
        R.pushes = best.pushes;
        R.gap = best.g;
        R.bank = b;
        this.halls.rooms[key] = R;
        this.halls.fills.push({ room: key, gap: best.g, bank: b, cells: [[best.g, b + 2], [best.g, b + 1]] });
        this._reset(cx + 3, yb + 2, key);
        this._decor(best.g < cx ? x1 - 2 : x0 + 2, a0 + 2, 'IRON_CHEST');
        return { valve: { c: best.g < cx ? x0 + 2 : x1 - 2, r: a0 + 2 } };
    }

    /* ------------------------------------------------------------------ the lava's glow */
    /* points over the open lava that light the dark about them (LightingRenderer, terrain.lightsIn): every few cells, wherever the lava runs on */
    _glows() {
        this.glows = [];
        for (let r = -HALF + 2; r <= HALF - 2; r += 4) for (let c = -HALF + 2; c <= HALF - 2; c += 4) {
            const x = c + Math.floor(this._hash(c, r, 51) * 2), y = r + Math.floor(this._hash(c, r, 52) * 2);
            let lava = 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this._lv(x + dx, y + dy) === LAVA) lava++;
            if (lava >= 5 && this._lv(x, y) === LAVA) this.glows.push({ x: x + 0.5, y: y + 0.5 });
        }
        for (const k of this.channel) { const [c, r] = k.split(',').map(Number); if ((c & 1) === 0 && r % 2 === 0) this.glows.push({ x: c + 0.5, y: r + 0.5, small: true }); }
    }
    /** the lava's lights in a box of cells: { x, y, light, fixed } for LightingRenderer */
    lightsIn(c0, r0, c1, r1) {
        const out = [];
        for (const g of this.glows) {
            if (g.x < c0 - 6 || g.x > c1 + 6 || g.y < r0 - 6 || g.y > r1 + 6) continue;
            if (g.small && this.isCrust(Math.floor(g.x), Math.floor(g.y))) continue;
            out.push({ x: g.x, y: g.y, light: g.small ? GLOW_SMALL : GLOW, fixed: true, level: this.floorN });   // shining up onto the floors
        }
        return out;
    }

    /* ------------------------------------------------------------------ the generator interface */
    getBiomeAt() { return biomeFactory.getBiome(this.config.biome || 'PANZERIAN_HALLS_INTERIOR') || biomeFactory.getBiome('CAVE_INTERIOR'); }
    getTileAt(col, row) {
        if (!this._inside(col, row)) return this.TILES['LAYER_' + this.wallN];
        const lv = this.level[this._idx(col, row)];
        if (lv === LAVA) return this.isCrust(col, row) ? this.TILES['LAYER_' + this.floorN] : this.TILES.LAYER_0;
        return this.TILES['LAYER_' + lv];
    }
    getStairAt() { return null; }
    isDoorway(col, row) { return col === this.doorCol && row === this.doorRow; }
    isWallCell(col, row) { return this._wall(col, row); }
    getObjectIdAt(col, row) {
        if (!this._inside(col, row)) return null;
        if (col === this.doorCol - 1 && row === this.doorRow) return this.config.doorObject;
        return this.objects.get(`${col},${row}`) || null;
    }
    /** Who and what the story has in the hangar now: a Map "col,row" -> map object id (WorldManager._storyObjects), over what the city itself put
     *  there. The dig done, the Maulwurf's tunnel is where the Maulwurf stood. */
    storyObjects() {
        const out = new Map();
        for (const [spot, id] of Object.entries(hallsPeople())) out.set(this.spots[spot].join(','), id);
        if (this.cage && newRoad()) out.set(`${this.cage.c},${this.cage.r}`, ActSystem.hasMilestone('nikolai_freed') ? 'HALLS_CAGE_OPEN' : 'NIKOLAI_CAGE');
        if (ActSystem.hasMilestone('dig_done')) out.set(`${this.maulwurf.c},${this.maulwurf.r}`, 'MAULWURF_TUNNEL');
        return out;
    }
    getEntrySpawnPoint() { return { col: this.doorCol, row: this.doorRow + 1 }; }
    /** the castles are dressed basalt; the cavern's rim and its crags raw rock */
    getWallStyle(col, row) {
        if (!this._inside(col, row)) return 'natural';
        const i = this._idx(col, row);
        // (a floor on a cliff level is drawn from the same sheet as the walls: the floors take its flagstones, the walls its dressed brick)
        if (this.level[i] === this.floorN || this.level[i] === LAVA) return 'natural';
        return this.style[i] === NATURAL ? 'natural' : 'brick';
    }
    getFloorStyle() { return 'brick'; }
    /** ash and cinders over the flagstones: the level's secondary floor (WorldManager.isLevelPath) */
    isSandAt(col, row) { return this._inside(col, row) && this.level[this._idx(col, row)] === this.floorN && this.ash[this._idx(col, row)] === 1; }
    /** Read by the renderers each frame: it changes whenever a crust is made in a channel or the lava comes back (a reset), so they plan the
        ground afresh. (A sum over the channel's cells, which are few.) */
    get overrideVersion() {
        let v = 0, i = 1;
        for (const k of this.channel) { const [c, r] = k.split(',').map(Number); if (this.isCrust(c, r)) v += i * 7919; i++; }
        return v;
    }
    set overrideVersion(_) {}
    /* each time the player comes in: what is not yet solved is set back (hallsPuzzle.js), and the world knows the halls are found
       (milestone halls_entered: the quest The Halls Below) */
    onEnter(wm) {
        resetHalls(wm);
        noteCage(this.cageGround());
        if (!ActSystem.hasMilestone('halls_entered')) ActSystem.grantMilestone('halls_entered');
        QuestModel.noteMilestone(gameState, 'halls_entered');
    }
    /** The ground Nikolai's cage is met on (story/storyAmbush.js cageDue): the cells within CAGE_REACH steps of its front, and LEVER_REACH of the lever beside it. Walked, not measured: not through a wall. */
    cageGround() {
        const out = new Set(), lever = this.halls.levers.find((l) => l.gate === 'ward'), inCage = (c, r) => c >= this.cage.c && c < this.cage.c + 3 && r <= this.cage.r && r > this.cage.r - 2;
        for (const [at, n] of this.cage ? [[[this.cage.c + 1, this.cage.r + 1], CAGE_REACH], [lever && [lever.c, lever.r + 1], LEVER_REACH]] : []) {
            let edge = at ? [at] : []; const seen = new Set(edge.map(String));
            for (let k = 0; k <= n; k++) {
                edge.forEach((p) => out.add(String(p)));
                edge = edge.flatMap(([c, r]) => [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]).filter(([c, r]) => this._walkable(c, r) && !inCage(c, r) && !seen.has(`${c},${r}`) && seen.add(`${c},${r}`));
            }
        }
        return out.size ? out : null;
    }
    invalidateTile() {}
    clearCacheForKeys() {}
}

const GLOW = { hasLight: true, radius: 6.5, color: '255, 84, 18', tint: 0.9, maxAlpha: 0.85, glow: 0.09, flickerSpeed: 0.04, flickerAmp: 0.6 };
const GLOW_SMALL = { hasLight: true, radius: 3, color: '255, 84, 18', tint: 0.9, maxAlpha: 0.6, glow: 0.08 };

/* One block of a slag yard, pushed into the channel: can the block at `block` be pushed into the lava cell `goal` (it fills it) by a player who
   starts at `start`, the other blocks (`others`) standing where they are, the block never leaving the room R? `extra`: cells of the channel
   already filled (crust, walkable). The player walks the room's walkable cells; walking into the block pushes it on, if the cell beyond is
   walkable or is the goal. { pushes, end: where the player stands when the block drops in, moves } or null. A 0-1 search, as solvePush. */
export function solveFill(gen, R, start, block, goal, others = [], extra = []) {
    const W = R.x1 - R.x0 + 1, Hh = R.y1 - R.y0 + 1, N = W * Hh;
    const inR = (c, r) => c >= R.x0 && c <= R.x1 && r >= R.y0 && r <= R.y1;
    const id = (c, r) => (r - R.y0) * W + (c - R.x0);
    const walk = new Uint8Array(N);
    const extraSet = new Set(extra.map(([c, r]) => `${c},${r}`)), otherSet = new Set(others.map(([c, r]) => `${c},${r}`));
    for (let r = R.y0; r <= R.y1; r++) for (let c = R.x0; c <= R.x1; c++) {
        if (otherSet.has(`${c},${r}`)) continue;
        if (extraSet.has(`${c},${r}`) || gen._walkable(c, r)) walk[id(c, r)] = 1;
    }
    if (!inR(start[0], start[1]) || !inR(block[0], block[1]) || !inR(goal[0], goal[1])) return null;
    const st = id(start[0], start[1]), b0 = id(block[0], block[1]), gl = id(goal[0], goal[1]);
    if (!walk[st] || !walk[b0]) return null;
    const dist = new Int16Array(N * N).fill(-1);
    const from = new Int32Array(N * N).fill(-1), how = new Int8Array(N * N);
    const dq = new Int32Array(N * N * 2);
    let head = N * N, tail = N * N;
    let cur = -1, curDir = 0;
    const push = (front, p, b, d) => { const k = p * N + b; if (dist[k] !== -1 && dist[k] <= d) return; dist[k] = d; from[k] = cur; how[k] = curDir; if (front) dq[--head] = k; else dq[tail++] = k; };
    push(false, st, b0, 0);
    const steps = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    while (head < tail) {
        const k = dq[head++], p = Math.floor(k / N), b = k % N, d = dist[k];
        const pc = R.x0 + (p % W), pr = R.y0 + Math.floor(p / W);
        cur = k;
        for (const [si, [dc, dr]] of steps.entries()) {
            curDir = si;
            const nc = pc + dc, nr = pr + dr;
            if (!inR(nc, nr)) continue;
            const n = id(nc, nr);
            if (n === b) {
                const bc = nc + dc, br = nr + dr;
                if (!inR(bc, br)) continue;
                const nb = id(bc, br);
                if (nb === gl) {
                    // in: the lava takes it. The way there, and where the player stands
                    const moves = [];
                    for (let x = k; from[x] !== -1; x = from[x]) moves.unshift(['UP', 'RIGHT', 'DOWN', 'LEFT'][how[x]]);
                    moves.push(['UP', 'RIGHT', 'DOWN', 'LEFT'][si]);
                    return { pushes: d + 1, end: [nc, nr], moves };
                }
                if (!walk[nb]) continue;
                push(false, n, nb, d + 1);
            } else if (walk[n]) push(true, n, b, d);
        }
    }
    return null;
}
