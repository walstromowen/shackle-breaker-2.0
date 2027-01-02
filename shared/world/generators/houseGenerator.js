// src/world/generators/HouseGenerator.js
import { CONFIG } from '../../core/constants.js';
import { biomeFactory } from '../biomeFactory.js';
import { BIOME_DEFINITIONS } from '../biomeDefinitions.js';

/* the share of houses that hold a second loot chest, besides the one every house has */
export const SECOND_CHEST_CHANCE = 0.25;

/* ===== Interior kit: shared helpers for the house and the workshop (CraftingHouseGenerator imports them from this file) ===== */
// Shared helpers for the house generators: a seeded random generator, the furniture catalogue and a "Furnisher" that places furniture
// without ever blocking a doorway or cutting a room in two.

/* a stable 32-bit hash of a string (an interior id like "h_3_4"), so two different houses never share a layout */
export function hashString(str) {
    let h = 2166136261;
    const s = String(str);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
}

/* mulberry32: a small, well-mixed seeded generator (the old LCG repeated itself on near seeds) */
export function makeRng(seed) {
    let a = (seed >>> 0) || 1;
    const rand = () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    rand.int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1)); // inclusive
    rand.pick = (arr) => arr[Math.floor(rand() * arr.length)];
    rand.shuffle = (arr) => { const a2 = arr.slice(); for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a2[i], a2[j]] = [a2[j], a2[i]]; } return a2; };
    return rand;
}

/* who waits in the corners of one (map objects HOUSE_LURKER_<who>_<facing>: story/encounters/houseLurkers.js) */
const LURKERS = ['MAD_MAN', 'MAD_WOMAN', 'ROTTER', 'MAGIC_ADDICT'];

/* the mad who lie dead in a house (map objects DEAD_FOLK_<n>): the men, and the women */
export const DEAD_FOLK = [['DEAD_FOLK_1', 'DEAD_FOLK_3', 'DEAD_FOLK_6'], ['DEAD_FOLK_2', 'DEAD_FOLK_4', 'DEAD_FOLK_5']];

/* What each map object needs from the layout. w = cells wide; h = cells of floor it occupies (counted up from its anchor, the bottom-left cell);
   wall = it stands against the north wall (its tall sprite overlaps the wall face); ground = a rug (nothing solid, drawn under everything). */
export const FURNITURE = {
    BARREL: { w: 1, h: 1 }, CRATE: { w: 1, h: 1 }, CRATE_SACK: { w: 1, h: 1 }, SACKS: { w: 1, h: 1 }, POTTED_PLANT: { w: 1, h: 1 },
    STOOL: { w: 1, h: 1 }, CHAIR: { w: 1, h: 1 }, SMALL_TABLE: { w: 1, h: 1 }, CANDELABRA: { w: 1, h: 1 },
    TABLE_LONG: { w: 2, h: 1 }, COUNTER: { w: 2, h: 1, wall: true },
    BED_RED: { w: 1, h: 2, wall: true }, BED_BLUE: { w: 1, h: 2, wall: true }, TENT_BEDROLL: { w: 1, h: 2, wall: true },
    SHOP_COUNTER: { w: 2, h: 1 }, SHOP_SHELF_1: { w: 1, h: 1, wall: true }, SHOP_SHELF_2: { w: 1, h: 1, wall: true }, SHOP_SHELF_3: { w: 1, h: 1, wall: true },
    SHOP_RACK: { w: 2, h: 1, wall: true }, SHOP_DISPLAY_1: { w: 2, h: 1 }, SHOP_DISPLAY_2: { w: 2, h: 1 },
    BOOKSHELF: { w: 1, h: 1, wall: true }, WARDROBE: { w: 1, h: 1, wall: true }, FIREPLACE: { w: 2, h: 1, wall: true },
    RUG_SMALL: { w: 2, h: 2, ground: true }, RUG_GREEN: { w: 2, h: 2, ground: true }, RUG_LONG: { w: 3, h: 2, ground: true }, DOORMAT: { w: 1, h: 1, ground: true },
    TENT_LANTERN: { w: 1, h: 1 },   // a lantern on a little table (a desert fort's tents)
    BONE_PILE: { w: 1, h: 1, ground: true }, DESERT_SKULL: { w: 1, h: 1, ground: true },   // litter in the dirt of a tent (picked up, never in the way)
};
/* objects from the game's own list that have no entry above are treated as one solid cell */
const DEFAULT_FOOT = { w: 1, h: 1 };

const k = (c, r) => c + ',' + r;

export class Furnisher {
    /* kind(col,row) -> 'F' floor, 'D' doorway (floor in a wall line), 'W' wall, 'O' outside
       spawn = { col, row } where the player appears */
    constructor(kind, bounds, spawn) {
        this.kind = kind; this.bounds = bounds; this.spawn = spawn;
        this.solid = new Set(); this.ground = new Set(); this.reserved = new Set();
        this.items = new Map();        // 'col,row' (anchor) -> object id
        this.solidIds = [];            // placed solid items: { id, col, row }
        this.dead = [];                // [col, row] of whoever lies dead on the floor (lay)
        this.baseConnected = this._connected();
    }
    /* a cell the player can stand on: floor that is not the row under a wall's face (that row is blocked in the game); doorway cells are exempt */
    walk(c, r) {
        const t = this.kind(c, r);
        if (t === 'D') return true;
        if (t !== 'F') return false;
        const up = this.kind(c, r - 1);
        return up === 'F' || up === 'D';
    }
    free(c, r) { return this.kind(c, r) === 'F' && this.walk(c, r) && !this.solid.has(k(c, r)) && !this.reserved.has(k(c, r)); }
    reserve(c, r) { this.reserved.add(k(c, r)); }
    reserveDoor(d) {
        // keep two cells clear on each side of the doorway, along the way through it
        const horizontal = d.dir === 'h';   // a doorway in a horizontal wall: you pass north-south
        for (let i = -2; i <= 2; i++) {
            if (horizontal) this.reserve(d.col, d.row + i); else this.reserve(d.col + i, d.row);
        }
    }
    _footprint(id, col, row) {
        const f = FURNITURE[id] || DEFAULT_FOOT; const cells = [];
        for (let dr = 0; dr < f.h; dr++) for (let dc = 0; dc < f.w; dc++) cells.push([col + dc, row - dr]);
        return cells;
    }
    _connected() {
        const { minC, maxC, minR, maxR } = this.bounds;
        const open = (c, r) => this.walk(c, r) && !this.solid.has(k(c, r));
        let total = 0;
        for (let r = minR; r <= maxR; r++) for (let c = minC; c <= maxC; c++) if (open(c, r)) total++;
        if (!open(this.spawn.col, this.spawn.row)) return false;
        const seen = new Set([k(this.spawn.col, this.spawn.row)]); const q = [[this.spawn.col, this.spawn.row]];
        while (q.length) {
            const [c, r] = q.pop();
            for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nc = c + dc, nr = r + dr, key = k(nc, nr);
                if (!seen.has(key) && open(nc, nr)) { seen.add(key); q.push([nc, nr]); }
            }
        }
        return seen.size === total;
    }
    _hasAccess(cells) {
        const own = new Set(cells.map(([c, r]) => k(c, r)));
        for (const [c, r] of cells) for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nc = c + dc, nr = r + dr;
            if (!own.has(k(nc, nr)) && this.walk(nc, nr) && !this.solid.has(k(nc, nr))) return true;
        }
        return false;
    }
    /* try to put an object with its anchor (bottom-left cell) at col,row. Returns true when it was placed. */
    place(id, col, row) {
        const f = FURNITURE[id] || DEFAULT_FOOT;
        const cells = this._footprint(id, col, row);
        if (this.items.has(k(col, row))) return false;   // the game keeps one object per anchor cell, so a rug and a chair cannot share one
        if (f.ground) {
            for (const [c, r] of cells) if (this.kind(c, r) !== 'F' || !this.walk(c, r) || this.ground.has(k(c, r))) return false;
            for (const [c, r] of cells) this.ground.add(k(c, r));
            this.items.set(k(col, row), id);
            return true;
        }
        for (const [c, r] of cells) if (!this.free(c, r)) return false;
        if (f.wall) {   // the cell above each column of its top row must not be open floor: it is the wall, or the blocked row under the wall
            const top = row - f.h + 1;
            for (let dc = 0; dc < f.w; dc++) if (this.walk(col + dc, top - 1)) return false;
        }
        for (const [c, r] of cells) this.solid.add(k(c, r));
        if (!this._hasAccess(cells) || (this.baseConnected && !this._connected())) {
            for (const [c, r] of cells) this.solid.delete(k(c, r));
            return false;
        }
        this.items.set(k(col, row), id);
        this.solidIds.push({ id, col, row });
        return true;
    }
    /* takes back what place(id, col, row) put down (the last solid object placed) */
    unplace(id, col, row) {
        if (this.items.get(k(col, row)) !== id) return;
        this.items.delete(k(col, row));
        for (const [c, r] of this._footprint(id, col, row)) this.solid.delete(k(c, r));
        const i = this.solidIds.findIndex(o => o.id === id && o.col === col && o.row === row);
        if (i >= 0) this.solidIds.splice(i, 1);
    }
    /* usable floor rectangle of a room: inside its walls, below the blocked row under the north wall */
    area(room) { return { c0: room.minC + 1, c1: room.maxC - 1, r0: room.minR + 2, r1: room.maxR - 1 }; }
    /* candidate anchors along the north wall of a room, nearest to `prefer` (a column) first, or shuffled */
    northWall(room, rng, prefer = null) {
        const a = this.area(room); const cols = [];
        for (let c = a.c0; c <= a.c1; c++) cols.push(c);
        if (prefer === null) return rng.shuffle(cols).map(c => [c, a.r0]);
        return cols.sort((x, y) => Math.abs(x - prefer) - Math.abs(y - prefer) || rng() - 0.5).map(c => [c, a.r0]);
    }
    placeOnNorthWall(room, id, rng, prefer = null) {
        const a = this.area(room);
        const f = FURNITURE[id] || DEFAULT_FOOT;
        const row = a.r0 + f.h - 1;   // a bed 2 cells deep: its anchor is the lower cell
        for (const [c] of this.northWall(room, rng, prefer)) if (c + f.w - 1 <= a.c1 && this.place(id, c, row)) return [c, row];
        return null;
    }
    /* cells beside a wall (a ring of the usable area), shuffled; good spots for barrels, plants and the like */
    ringCells(room, rng) {
        const a = this.area(room); const out = [];
        for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) if (c === a.c0 || c === a.c1 || r === a.r1 || r === a.r0) out.push([c, r]);
        return rng.shuffle(out);
    }
    placeOnRing(room, id, rng) {
        for (const [c, r] of this.ringCells(room, rng)) if (this.place(id, c, r)) return [c, r];
        return null;
    }
    placeAnywhere(room, id, rng) {
        const a = this.area(room); const out = [];
        for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) out.push([c, r]);
        for (const [c, r] of rng.shuffle(out)) if (this.place(id, c, r)) return [c, r];
        return null;
    }
    /* litter on the floor (bones, a skull: ground things, never in the way) anywhere but on the way in: the cells kept clear by a doorway */
    placeLitter(room, id, rng) {
        const a = this.area(room); const out = [];
        for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) if (!this.reserved.has(k(c, r)) && !(c === this.spawn.col && r === this.spawn.row)) out.push([c, r]);
        for (const [c, r] of rng.shuffle(out)) if (this.place(id, c, r)) return [c, r];
        return null;
    }
    /* a rug as close to (cc, cr) (its centre) as it fits */
    placeRugNear(room, id, cc, cr) {
        const f = FURNITURE[id]; const a = this.area(room); const spots = [];
        for (let r = a.r0 + f.h - 1; r <= a.r1; r++) for (let c = a.c0; c + f.w - 1 <= a.c1; c++) {
            const mx = c + (f.w - 1) / 2, my = r - (f.h - 1) / 2;
            spots.push([c, r, Math.abs(mx - cc) + Math.abs(my - cr)]);
        }
        spots.sort((p, q) => p[2] - q[2]);
        for (const [c, r] of spots) if (this.place(id, c, r)) return [c, r];
        return null;
    }
    /* one of the dead (two cells of picture, one of map) on open floor of a room, away from its doorways and from each other, on a rug if need be: never in the way. [col, row] or null */
    lay(room, id, rng) {
        const a = this.area(room), open = (c, r) => this.free(c, r) && !(this.items.has(k(c, r)) && !this.ground.has(k(c, r))), spots = [];
        for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) if (open(c, r) && !this.items.has(k(c, r)) && (open(c - 1, r) || open(c + 1, r))) spots.push([c, r]);
        const ok = rng.shuffle(spots).filter(([x, y]) => !this.dead.some(([p, q]) => Math.abs(p - x) < 3 && Math.abs(q - y) < 2));
        // (rather where nothing beside or before them hides them)
        const [c, r] = ok.find(([x, y]) => open(x - 1, y) && open(x + 1, y) && open(x, y + 1)) || ok[0] || [];
        if (c === undefined) return null;
        this.items.set(k(c, r), id); this.dead.push([c, r]);
        return [c, r];
    }
    objectAt(col, row) { return this.items.get(k(col, row)) || null; }
}

/* ===== House generator ===== */
/* A procedural house: a main hall with the front door, a room behind it, one or two rooms beside it, joined by doorways, every room furnished for
   what it is (hall, bedroom, study, kitchen, storage). The layout is fixed by the interior id, so a house is the same every time you enter it.
   config.shopfront: the hall is a shop instead, always as big (room on its floor for three parties of three), its way to the back in a corner. */
export class HouseGenerator {
    constructor(seed, type, config, interiorId) {
        this.type = type;
        this.config = config;
        this.TILES = CONFIG.TILE_TYPES;
        this.seed = (seed | 0) ^ hashString(interiorId || 'house');
        this.layoutState = this._generateLayout(this.seed);
        this.bounds = this.layoutState.bounds;
        this._furnish(this.layoutState, this.seed);
    }

    /* ------------------------------------------------------------ layout ------------------------------------------------------------ */
    _separated(a, b) { // at least one empty cell between the two rooms' outer walls
        return a.maxC + 1 <= b.minC || b.maxC + 1 <= a.minC || a.maxR + 1 <= b.minR || b.maxR + 1 <= a.minR;
    }

    _tryLayout(rand, simple) {
        // --- the hall: the front door is in the middle of its south wall ---
        const shop = !!this.config.shopfront, w1 = shop ? 6 : rand.int(4, 6), h1 = shop ? 6 : rand.int(3, 5);
        const hall = { minC: -w1, maxC: w1, minR: -h1, maxR: h1, kind: 'hall' };
        const rooms = [hall], doors = [];

        // --- the room behind (north) ---
        const iw2 = rand.int(5, 9), ih2 = rand.int(4, 6);
        const minC2 = shop ? (rand() < 0.5 ? hall.minC - 2 : hall.maxC + 2 - (iw2 + 1)) : rand.int(hall.minC - 2, hall.maxC + 2 - (iw2 + 1));
        const back = { minC: minC2, maxC: minC2 + iw2 + 1, minR: hall.minR - (ih2 + 1), maxR: hall.minR, kind: rand() < 0.6 ? 'bedroom' : rand.pick(['study', 'storage']) };
        const lo = Math.max(hall.minC + 1, back.minC + 1), hi = Math.min(hall.maxC - 1, back.maxC - 1);
        if (hi - lo + 1 < 3) return null;
        rooms.push(back);
        doors.push({ col: shop ? (minC2 < hall.minC ? lo : hi) : rand.int(lo, hi), row: hall.minR, dir: 'h' });

        // --- rooms beside the hall ---
        const sides = simple ? [] : (rand() < 0.4 ? [1, -1] : [rand() < 0.5 ? 1 : -1]);
        const kinds = rand.shuffle(['kitchen', 'storage', 'bedroom', 'study']);
        for (const dir of sides) {
            const iw = rand.int(5, 8), ih = rand.int(5, 8);
            const minR = rand.int(hall.minR - 2, hall.maxR - 3);
            const room = dir > 0
                ? { minC: hall.maxC, maxC: hall.maxC + iw + 1, minR, maxR: minR + ih + 1, kind: kinds.pop() }
                : { minC: hall.minC - iw - 1, maxC: hall.minC, minR, maxR: minR + ih + 1, kind: kinds.pop() };
            // a doorway row both rooms can walk to: not under the blocked row of either, not in the bottom wall
            const dlo = Math.max(hall.minR, room.minR) + 2, dhi = Math.min(hall.maxR, room.maxR) - 1;
            if (dhi < dlo) return null;
            for (const other of rooms) if (other !== hall && !this._separated(room, other)) return null;
            rooms.push(room);
            doors.push({ col: dir > 0 ? hall.maxC : hall.minC, row: rand.int(dlo, dhi), dir: 'v' });
        }
        const bounds = {
            minC: Math.min(...rooms.map(r => r.minC)), maxC: Math.max(...rooms.map(r => r.maxC)),
            minR: Math.min(...rooms.map(r => r.minR)), maxR: Math.max(...rooms.map(r => r.maxR)),
        };
        return { rooms, room1: hall, internalDoors: doors, bounds };
    }

    _generateLayout(seed) {
        const rand = makeRng(seed);
        let layout = null;
        for (let i = 0; i < 40 && !layout; i++) layout = this._tryLayout(rand, false);
        for (let i = 0; i < 40 && !layout; i++) layout = this._tryLayout(rand, true);
        if (!layout) layout = this._tryLayout(makeRng(1), true); // a fixed seed that always fits
        return layout;
    }

    /* 'F' floor, 'D' doorway, 'W' wall, 'O' outside */
    _kind(col, row) {
        const L = this.layoutState, b = L.bounds;
        if (col < b.minC || col > b.maxC || row < b.minR || row > b.maxR) return 'O';
        if (col === 0 && row === L.room1.maxR) return 'D';
        for (const d of L.internalDoors) {
            if (col === d.col && row === d.row) return 'D';
            // a doorway in a side wall is two cells tall: the upper one is the lintel (floor, but under the wall's face so you cannot step on it), the lower one is the way through
            if (d.dir === 'v' && col === d.col && row === d.row - 1) return 'F';
        }
        for (const r of L.rooms) if (col > r.minC && col < r.maxC && row > r.minR && row < r.maxR) return 'F';
        for (const r of L.rooms) if (col >= r.minC && col <= r.maxC && row >= r.minR && row <= r.maxR) return 'W';
        return 'O';
    }

    /* ---------------------------------------------------------- furnishing ---------------------------------------------------------- */
    _furnish(L, seed) {
        const rand = makeRng(seed ^ 0x9e3779b9);
        const hall = L.room1;
        const spawn = this.getEntrySpawnPoint();
        const F = new Furnisher((c, r) => this._kind(c, r), L.bounds, spawn);
        F.reserveDoor({ col: 0, row: hall.maxR, dir: 'h' });
        for (const d of L.internalDoors) F.reserveDoor(d);

        if (this.config.shopfront) this._furnishShop(F, hall, rand);
        else this._furnishHall(F, hall, rand);
        for (const room of L.rooms) if (room !== hall) this._furnishRoom(F, room, rand);

        // the loot chest (every house has one): in one of the rooms away from the front door, in the hall only if none of them has a free spot
        const lootObject = this.config.lootObject;
        if (lootObject) {
            const rest = rand.shuffle(L.rooms.filter(r => r !== hall));
            let placedRoom = null;
            for (const room of rest) if (F.placeOnRing(room, lootObject, rand)) { placedRoom = room; break; }
            if (!placedRoom && F.placeOnRing(hall, lootObject, rand)) placedRoom = hall;
            // now and then a second chest, in another room (the last thing placed, so the rest of the furnishing is the same as before)
            if (rand() < (this.config.secondChestChance ?? SECOND_CHEST_CHANCE)) {
                const others = rest.filter(r => r !== placedRoom);
                for (const room of rand.shuffle(others.length ? others : [hall])) if (F.placeOnRing(room, lootObject, rand)) break;
            }
        }
        // whoever is met in this house (config.neighbors), the last thing placed: the rest of the furnishing is the same without them
        for (const id of this.config.neighbors || []) this._placeNeighbor(F, hall, id);
        // and the mad who have died in it (config.dead), in two houses of three: one, two, or three of them
        if (this.config.dead) { const r = makeRng(seed ^ 0x0dead1e5), roll = r(); this._layDead(F, r.shuffle(L.rooms), roll < 0.34 ? 0 : roll < 0.7 ? 1 : roll < 0.92 ? 2 : 3, r); }
        // and last of all whoever waits in its corners (config.lurkers: in what share of the houses)
        this.lurkers = this.config.lurkers ? this._hideLurkers(F, makeRng(seed ^ 0x10a4ed5)) : [];
        this.furniture = F;
    }

    /* One, two or three (one most often) in the corners of a single room away from the front door, each in a corner of their own with their face to the wall, in nobody's way: [[col, row, id]].
       All in one room, so that whoever comes in has all of them to deal with, and no more. */
    _hideLurkers(F, rand) {
        if (rand() >= this.config.lurkers) return [];
        const roll = rand(), many = roll < 0.5 ? 1 : roll < 0.83 ? 2 : 3, rooms = rand.shuffle(this.layoutState.rooms.filter((r) => r !== this.layoutState.room1));
        for (let n = many; n > 0; n--) for (const room of rooms) {
            const a = F.area(room), there = [];
            for (const [x, y] of rand.shuffle([[a.c0, a.r0], [a.c1, a.r0], [a.c0, a.r1], [a.c1, a.r1]])) {
                if (there.length === n) break;
                const near = [];
                for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) { const d = Math.abs(c - x) + Math.abs(r - y); if (d <= 2) near.push([c, r, d]); }
                const id = `HOUSE_LURKER_${rand.pick(LURKERS)}_${y === a.r0 ? 'UP' : x === a.c0 ? 'LEFT' : 'RIGHT'}`;
                const spot = near.sort((p, q) => p[2] - q[2]).find(([c, r]) => there.every(([C, R]) => Math.abs(C - c) + Math.abs(R - r) > 1) && F.place(id, c, r));
                if (spot) there.push([spot[0], spot[1], id]);
            }
            if (there.length === n) return there;
            for (const [c, r, id] of there) F.unplace(id, c, r);
        }
        return [];
    }

    /* `n` of the mad lying dead where they fell, a man and a woman by turns, in one room after another */
    _layDead(F, rooms, n, rand) {
        const first = rand.int(0, 1);
        for (let i = 0; i < n; i++) for (let j = 0; j < rooms.length; j++) if (F.lay(rooms[(i + j) % rooms.length], rand.pick(DEAD_FOLK[(first + i) % 2]), rand)) break;
    }
    /** Which room the cell is in (its number; the hall is 0), or null in a wall or a doorway: who is come near only from inside the same room (OverworldController.sameRoom) */
    roomAt(col, row) {
        const i = this.layoutState.rooms.findIndex((r) => col > r.minC && col < r.maxC && row > r.minR && row < r.maxR);
        return i < 0 ? null : i;
    }
    /** For a scene played in the hall (story/staging/staging.js): where the way out is, and the tile just inside the room next to it that is nearest the cell */
    waysOf(col, row) {
        const { room1: hall, internalDoors } = this.layoutState;
        const inside = internalDoors.map((d) => (d.dir === 'h' ? { col: d.col, row: d.row - 1 } : { col: d.col + (d.col > hall.minC ? 1 : -1), row: d.row }));
        return { door: this.getEntrySpawnPoint(), next: inside.sort((a, b) => Math.hypot(a.col - col, a.row - row) - Math.hypot(b.col - col, b.row - row))[0] };
    }

    /* Somebody stands at the back of the hall with room about them, a few steps from the door: on the free spot furthest up the room with the most open floor round it */
    _placeNeighbor(F, hall, id) {
        const a = F.area(hall), cx = (a.c0 + a.c1) / 2, spots = [], door = this.getEntrySpawnPoint();
        for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) {
            if (!F.free(c, r) || Math.hypot(c, r - hall.maxR) < 3.5) continue;
            let open = 0;
            for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if ((x || y) && F.free(c + x, r + y)) open++;
            if (!F.free(c, r + 1) && !F.free(c - 1, r) && !F.free(c + 1, r)) continue;   // (nowhere to come up to them from)
            spots.push([c, r, open * 1.5 - (r - a.r0) * 0.8 - Math.abs(c - cx) * 0.3 - (Math.max(Math.abs(c - door.col), Math.abs(r - door.row)) > 2 ? 0 : 100)]);   // (nor come near as the door opens)
        }
        spots.sort((p, q) => q[2] - p[2]);
        for (const [c, r] of spots) if (F.place(id, c, r)) return;
    }

    /* The hall as a shop (config.shopfront). Along the north wall his goods, on shelves, and a rack of arms; before them, facing the door, the shopkeeper (config.resident:
       residentPos), a tile from the wall, and his counter; down both side walls tables laid out with wares and what came in crates and barrels. The middle of the floor
       is left to whoever comes in. */
    _furnishShop(F, hall, rand) {
        const a = F.area(hall), at = [0, a.r0 + 1];
        this.shopRoom = hall;
        this.callRow = Math.round((a.r0 + a.r1) / 2);
        if (this.config.resident && F.place(this.config.resident, at[0], at[1])) this.residentPos = at;
        for (const c of [-2, 0]) F.place('SHOP_COUNTER', c, at[1] + 1);
        for (const c of [-4, 3]) F.place('CANDELABRA', c, at[1] + 1);                                  // a light at each end of it, and a way round between
        for (let c = -3; c <= 2; c++) F.reserve(c, at[1]);                                             // (his side of it: he can step out, and be stepped up to)
        for (let r = at[1] + 2; r <= a.r1; r++) for (let c = a.c0 + 2; c <= a.c1 - 2; c++) F.reserve(c, r);   // the floor

        // the wall behind him
        const shelves = ['SHOP_SHELF_1', 'SHOP_SHELF_2', 'SHOP_SHELF_3'], from = rand.int(0, 2), rack = rand() < 0.5 ? 3 : -4;
        for (const c of [rack, -1 - rack]) if (F.place('SHOP_RACK', c, a.r0)) break;
        for (let c = -4; c <= 4; c++) F.place(shelves[(from + c + 6) % 3], c, a.r0);
        // down the sides, wall to wall opposite each other: a table of wares, what stands beside it, a table
        const stock = rand.shuffle(['CRATE', 'BARREL', 'SACKS', 'CRATE_SACK', 'BARREL', 'CRATE']);
        for (const [side, c] of [[0, a.c0], [1, a.c1 - 1]]) {
            for (const [i, r] of [at[1] + 2, at[1] + 5].entries()) if (F.place(`SHOP_DISPLAY_${((i + side) % 2) + 1}`, c, r)) F.place(stock.pop(), side ? a.c1 : a.c0, r + 1);
            F.place('CANDELABRA', side ? a.c1 : a.c0, a.r1);
        }
        F.placeRugNear(hall, 'RUG_LONG', 0, at[1] + 3.5);
        F.place('DOORMAT', 0, hall.maxR - 1);
    }

    /** Is the player far enough into the shop to be called out to by whoever keeps it (interaction.calls)? */
    calledAt(col, row) {
        const s = this.shopRoom;
        return !!s && row <= this.callRow && row > s.minR && col > s.minC && col < s.maxC;
    }

    _furnishHall(F, hall, rand) {
        const a = F.area(hall), cx = (a.c0 + a.c1) / 2, cy = (a.r0 + a.r1) / 2;
        F.place('DOORMAT', 0, hall.maxR - 1);
        F.placeRugNear(hall, rand.pick(['RUG_LONG', 'RUG_SMALL', 'RUG_GREEN']), cx, cy);
        F.placeOnNorthWall(hall, 'FIREPLACE', rand, Math.round(cx) + rand.int(-3, 3));
        // dining table in the middle with chairs behind it and stools at its ends
        const tableSpots = [];
        for (let r = a.r0 + 1; r <= a.r1 - 1; r++) for (let c = a.c0 + 1; c + 1 <= a.c1 - 1; c++) tableSpots.push([c, r, Math.abs(c + 0.5 - cx) + Math.abs(r - cy - 0.5)]);
        tableSpots.sort((p, q) => p[2] - q[2]);
        for (const [c, r] of tableSpots) {
            if (!F.place('TABLE_LONG', c, r)) continue;
            if (rand() < 0.85) F.place('CHAIR', c, r - 1);
            if (rand() < 0.85) F.place('CHAIR', c + 1, r - 1);
            if (rand() < 0.5) F.place('STOOL', c - 1, r);
            if (rand() < 0.5) F.place('STOOL', c + 2, r);
            break;
        }
        for (let i = 0; i < rand.int(0, 2); i++) F.placeOnNorthWall(hall, 'BOOKSHELF', rand);
        if (rand() < 0.5) F.placeOnNorthWall(hall, 'WARDROBE', rand);
        for (const c of [a.c0, a.c1]) if (rand() < 0.85) F.place('CANDELABRA', c, a.r1);
        F.placeOnRing(hall, 'POTTED_PLANT', rand);
        if (rand() < 0.7) F.placeOnRing(hall, 'BARREL', rand);
        if (rand() < 0.5) F.placeOnRing(hall, rand.pick(['CRATE', 'SACKS']), rand);
        if (rand() < 0.6) F.placeOnRing(hall, 'SMALL_TABLE', rand);
    }

    _furnishRoom(F, room, rand) {
        const a = F.area(room), cx = (a.c0 + a.c1) / 2, cy = (a.r0 + a.r1) / 2;
        const bed = () => rand.pick(['BED_RED', 'BED_BLUE']);
        switch (room.kind) {
            case 'bedroom': {
                const first = F.placeOnNorthWall(room, bed(), rand);
                if (first && a.c1 - a.c0 >= 5 && rand() < 0.6) F.placeOnNorthWall(room, bed(), rand);
                F.placeOnNorthWall(room, 'WARDROBE', rand);
                if (first) F.place('SMALL_TABLE', first[0] + (rand() < 0.5 ? 1 : -1), a.r0);
                F.placeRugNear(room, rand.pick(['RUG_SMALL', 'RUG_GREEN']), cx, cy + 0.5);
                F.placeOnRing(room, 'CANDELABRA', rand);
                if (rand() < 0.6) F.placeOnRing(room, 'POTTED_PLANT', rand);
                if (rand() < 0.5) F.placeOnRing(room, 'BARREL', rand);
                break;
            }
            case 'study': {
                for (let i = 0; i < rand.int(2, 3); i++) F.placeOnNorthWall(room, 'BOOKSHELF', rand);
                F.placeRugNear(room, rand.pick(['RUG_LONG', 'RUG_SMALL']), cx, cy);
                const t = F.placeAnywhere(room, 'SMALL_TABLE', rand);
                if (t) { F.place('CHAIR', t[0], t[1] - 1); F.place('STOOL', t[0] + 1, t[1]); }
                F.placeOnRing(room, 'CANDELABRA', rand);
                if (rand() < 0.7) F.placeOnRing(room, 'POTTED_PLANT', rand);
                if (rand() < 0.5) F.placeOnRing(room, 'CRATE', rand);
                break;
            }
            case 'kitchen': {
                F.placeOnNorthWall(room, 'COUNTER', rand);
                if (rand() < 0.5) F.placeOnNorthWall(room, 'COUNTER', rand);
                if (rand() < 0.5) F.placeOnNorthWall(room, 'FIREPLACE', rand);
                const tableSpots = [];
                for (let r = a.r0 + 1; r <= a.r1; r++) for (let c = a.c0; c + 1 <= a.c1; c++) tableSpots.push([c, r, Math.abs(c + 0.5 - cx) + Math.abs(r - cy)]);
                tableSpots.sort((p, q) => p[2] - q[2]);
                for (const [c, r] of tableSpots) if (F.place('TABLE_LONG', c, r)) { F.place('STOOL', c - 1, r); F.place('STOOL', c + 2, r); if (rand() < 0.6) F.place('STOOL', c, r + 1); break; }
                for (let i = 0; i < rand.int(2, 3); i++) F.placeOnRing(room, rand.pick(['BARREL', 'SACKS', 'CRATE_SACK']), rand);
                F.placeOnRing(room, 'CANDELABRA', rand);
                break;
            }
            default: { // storage
                for (let i = 0; i < rand.int(2, 4); i++) F.placeOnRing(room, rand.pick(['CRATE', 'CRATE_SACK', 'CRATE']), rand);
                for (let i = 0; i < rand.int(2, 3); i++) F.placeOnRing(room, 'BARREL', rand);
                for (let i = 0; i < rand.int(1, 3); i++) F.placeOnRing(room, 'SACKS', rand);
                if (rand() < 0.6) F.placeOnNorthWall(room, 'BOOKSHELF', rand);
                for (let i = 0; i < rand.int(1, 3); i++) F.placeAnywhere(room, rand.pick(['CRATE', 'BARREL', 'SACKS']), rand);
                if (rand() < 0.5) F.placeOnRing(room, 'CANDELABRA', rand);
            }
        }
    }

    /* -------------------------------------------------------------- terrain / API -------------------------------------------------------------- */
    getBiomeAt(col, row) {
        // its own biome (config.biome, or one named after the room type), else a house's inside: never the plains (biomeFactory falls back to
        // PLAINS for a name it does not know, which put the Crazed Shopkeeper's house, SHOPKEEPER_HOUSE, out on the grass)
        const own = (this.config && this.config.biome) || (BIOME_DEFINITIONS[this.type] ? this.type : null);
        return biomeFactory.getBiome(own || 'HOUSE_INTERIOR');
    }

    getTileAt(col, row) {
        const t = this._kind(col, row);
        if (t === 'F' && this.config.flagstoneRooms !== false && this.TILES.LAYER_1) {
            // kitchens and storerooms are paved with the second floor type (flagstone); LAYER_1 is walkable from the plank floor like dirt from grass
            for (const r of this.layoutState.rooms) if ((r.kind === 'kitchen' || r.kind === 'storage') && col > r.minC && col < r.maxC && row > r.minR && row < r.maxR) return this.TILES.LAYER_1;
        }
        if (t === 'F' || t === 'D') return this.TILES[this.config.floorTile];
        if (t === 'W') return this.TILES[this.config.wallTile];
        return this.TILES.LAYER_0;
    }

    getObjectIdAt(col, row) {
        const L = this.layoutState, b = this.bounds;
        /* the exit door is 2 tiles tall: it is anchored on the row BELOW the doorway cell (the lower wall-face row) and draws upward over both wall rows; its hitbox sits on the doorway cell. config.doorObject is the outside version of the door and would warp into another building */
        if (col === 0 && row === L.room1.maxR + 1) return this.config.exitObject || 'HOUSE_EXIT_DOOR';
        if (col < b.minC || col > b.maxC || row < b.minR || row > b.maxR) return null;
        return this.furniture.objectAt(col, row);
    }

    getEntrySpawnPoint() {
        return { col: 0, row: this.layoutState.room1.maxR - 1 };
    }

    invalidateTile(key) {
        // Not used for fixed layouts
    }
}