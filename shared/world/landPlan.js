/* THE LAY OF THE LAND - places first, then the ways between them, then everything else.

   The open world used to be shaped by noise, with paths cut through it afterwards, and most of it led nowhere. Here it is drawn the way a map made by hand
   would be. The world is cut into CELL x CELL squares and each has one PLACE in it: a town, a lake, a mountain that is climbed to its top, a hollow with a cave,
   a quarry, a grove, an old battlefield. Neighbouring places are joined by a ROUTE, with a beaten path all the way down its middle:

     canyon   between sheer walls two levels tall, now and then under a natural bridge
     forest   a way through a wood too thick to walk into
     pass     a canyon that climbs a stair, runs along on high ground and comes down again
     shoals   over the sea and through the rivers (ocean.js, rivers.js): never deeper than one can wade, with sand breaking the surface

   and from many routes a side path leads off to something small. Whatever lies between is WALL: rock where the land is rocky, a wood where it is not. So
   wherever one stands there is a path, and every path arrives somewhere. The only brown on the ground is the path itself and the shores.

   Every square is joined to the one east or south of it, whichever its hash says, and to some more: that alone joins all of them together.

   Rock is laid in blocks BW x BH cells, so its walls run straight and nothing is too thin to draw; paths, shores and the edges of woods are cell by cell. A
   wall two levels tall stands on a one-row step where it faces south (as a castle's does: the packs' cliffExtStep).

   Everything comes from the seed and nothing is stored. A world begun before this (gameState.world.guided) keeps its own land. */
import { CONFIG } from '../core/constants.js';
import { neck, nearPass } from './bridgeSites.js';
import { paludisPlan } from './paludis.js';

export const LAND = {
    CELL: 80,
    EXTRA: 0.45,            // chance that a square is also joined to the neighbour its hash did not pick
    CROSSING: 4,            // over open sea the ways run together into one in so many rows of squares
    SPUR: [0.85, 0.55],     // share of routes with a side path off their first half, and off their second
    PASS: 0.4, ARCH: 0.7,   // of the canyons: how many climb, and how many of the rest that could go under a bridge do
    WALL: 4,                // the level of the rock right beside a way (the ground is 2)
    TOP: { PLAINS: 5, DESERT: 5, SNOWY_MOUNTAINS: 7, CRATERS: 6, NAMUH_WASTES: 4, MARIONETTE_FOREST: 4 },   // the highest the rock behind it goes
    ROCKY: { PLAINS: 0.05, DESERT: 0.9, SNOWY_MOUNTAINS: 0.16, CRATERS: 1.3 },   // how rocky a land is: added to a noise of about -0.5 .. 0.5; above 0 is rock, below it wood
};
const SEA = 'OCEAN';
const KEPT = 700;   // sheets remembered
const BW = 4, BH = 3, SHEET = 48, PAD = 12;   // (a sheet: the cells worked out at once. PAD: how far a stamp or a step reaches)
const GROUND = 2;
const TREE = { PLAINS: 'PINE_TREE', CAPITAL_BLIGHT: 'DEAD_TREE', NAMUH_WASTES: 'DEAD_TREE', MARIONETTE_FOREST: 'OAK_TREE_1', SNOWY_MOUNTAINS: 'SNOWY_PINE_TREE' };
const OPEN = { PLAINS: ['PINE_TREE', 'PINE_TREE', 'PINE_TREE', 'OAK_TREE_1'], CAPITAL_BLIGHT: ['DEAD_TREE'], NAMUH_WASTES: ['DEAD_TREE'], MARIONETTE_FOREST: [...Array(4).fill('OAK_TREE_1'), ...Array(3).fill('PINE_TREE'), 'DEAD_TREE', 'DEAD_TREE'] };   // lands whose woods are open: their trees
const ORES = { PLAINS: ['COAL_DEPOSIT', 'TIN_ORE_DEPOSIT', 'TIN_ORE_DEPOSIT', 'COPPER_ORE_DEPOSIT'], DESERT: ['SALT_DEPOSIT', 'COAL_DEPOSIT', 'COPPER_ORE_DEPOSIT'], SNOWY_MOUNTAINS: ['IRON_ORE_DEPOSIT', 'IRON_ORE_DEPOSIT', 'COAL_DEPOSIT'], NAMUH_WASTES: ['IRON_ORE_DEPOSIT', 'COAL_DEPOSIT'], MARIONETTE_FOREST: ['IRON_ORE_DEPOSIT'], CRATERS: ['IRON_ORE_DEPOSIT', 'COAL_DEPOSIT', 'COPPER_ORE_DEPOSIT'] };
const HERBS = ['HEALING_HERB', 'INVIGORATING_HERB', 'ILLUMINATING_HERB', 'CHOKING_NETTLE'], FLOWERS = ['TULIPS_ORANGE', 'TULIPS_WHITE', 'TULIPS_RED'];
/* CAMPS (_camp): what those who passed through left standing, on open ground clear of the paths. IN: the share of a kind of place that has one (HOLLOW and
   JUNCTION are clearings and crossings with nothing else in them; WAY is a stretch of a route, beside its path: each of WAYS' points along it; CAMP is a side
   path that leads to nothing else). KINDS: a tent pitched by a fire with its stores; a fire and something to sit on (not on the plains: every fire there has its
   tent, and barrels by it); barrels and crates nobody came back for. TENT: only in the lands people travel. WRECK: at how many of the crossroads (three ways or more meeting on open ground, CROSSED) a carriage came to grief:
   the only places one is found. */
const CAMPS = {
    IN: { CAMP: 1, HOLLOW: 0.75, JUNCTION: 0.6, CHEST: 0.5, HERBS: 0.25, ORE: 0.25, QUARRY: 0.4, MEADOW: 0.5, GROVE: 0.4, WAY: 0.45 },
    WAYS: [0.28, 0.5, 0.72],
    KINDS: { CAMP: 5, FIRE: 4, STORES: 3 },
    TENT: { PLAINS: 'FORT_TENT', DESERT: 'FORT_TENT', SNOWY_MOUNTAINS: 'OUTPOST_TENT' },
    SEAT: { PLAINS: 'TREE_STUMP', SNOWY_MOUNTAINS: 'SNOWY_TREE_STUMP' },
    STORES: ['BARREL', 'BARREL', 'CRATE', 'CRATE', 'SACKS', 'CRATE_SACK', 'RUINED_BARREL', 'ANCIENT_BARREL'],
    WRECK: 0.75, CROSSED: ['JUNCTION', 'MEADOW', 'GROVE', 'QUARRY', 'HOLLOW'],
};
const STRUCTURE = {
    TOWN: { PLAINS: 'ABANDONED_VILLAGE', DESERT: 'DESERT_FORT', SNOWY_MOUNTAINS: 'ABANDONED_VILLAGE_SNOWY' },
    GRAVE: { PLAINS: 'GRAVEYARD', DESERT: 'GRAVEYARD_DESERT', SNOWY_MOUNTAINS: 'GRAVEYARD_SNOWY' },
    FIELD: { PLAINS: 'BATTLEFIELD', DESERT: 'GRAVEYARD_DESERT', SNOWY_MOUNTAINS: 'GRAVEYARD_SNOWY' },
};
/* How likely a place is what. The squares are dealt out like a chessboard's, so that two places side by side are never the same: a town's neighbours are
   lakes, mountains, bridges and hollows. (An end is a place with one way in.) */
const KINDS = [
    { rock: { TOWN: 8, QUARRY: 4, GRAVE: 2 }, wood: { TOWN: 8, MEADOW: 3, GRAVE: 3 }, end: { QUARRY: 2, GRAVE: 2, TOWN: 1 } },
    { rock: { SUMMIT: 4, LAKE: 6, SPAN: 3, HOLLOW: 3, FIELD: 2 }, wood: { LAKE: 6, FIELD: 4, GROVE: 2, HOLLOW: 2, SPAN: 1 }, end: { HOLLOW: 4, SUMMIT: 2, GROVE: 2, LAKE: 1 } },
];
/* THE CRATERS (worldMap.js): high burnt rock, and sunk in it the bowls the stones made, each with a pool in its middle and a rim a level higher round it (`RIM`:
   how wide), joined by canyons that run under one natural bridge after another. r: how far the open ground of one reaches, and the greatest's; POOL: the share its
   pool takes. Its other squares: */
const CRATER = { r: [21, 30], GREAT: 60, POOL: [0.3, 0.46], RIM: 11, KINDS: [{ CRATER: 1 }, { SPAN: 3, CRATER: 3, HOLLOW: 2, QUARRY: 2 }], CRAGS: ['CRATER_CRAG_1', 'CRATER_CRAG_2', 'CRATER_CRAG_3', 'CRATER_CRAG_4'] };
/* THE NAMUH WASTES (worldMap.js): flat from end to end, no rock and no water, and cut by ravines nobody has seen the bottom of. A ravine follows the line where a slow
   noise (RUN) is 0, so they wind on for hundreds of cells, meet and part. HALF: half as wide as this, give or take that (below 0 it has closed). They keep
   off the places; where a way crosses one it is left a natural bridge, SPAN cells either side of its path. The dark in them is the biome NAMUH_RAVINE
   (level 0), drawn by SeaRenderer. */
const RAVINE = { RUN: 0.007, STEEP: 0.0085, HALF: [11, 12], SPAN: 3.1, HOLDS: { CHEST: 2, RING: 3, BONES: 3, OBELISK: 1, ORE: 2 } };
const WASTES = 'NAMUH_WASTES';
/* THE MARIONETTE FOREST (worldMap.js): a swamp, thick with trees, its ways churned to mud, and low hills in it (KNOLL). Where a slow noise is over WET lies a bog, waded through, and over
   DEEP nobody can stand in it (the biome MARIONETTE_BOG, drawn by SeaRenderer); about one, over MUD, the ground is mud, and in patches everywhere (SPLASH). THICK:
   how thick its trees stand at the least, how much thicker than elsewhere, and at the most. A path is MUDDY cells wide either way
   and is never under water. Among its trees stand great ones the hanged turn in in their sacks (MARIONETTE_TREE): one to a plot of PLOT cells,
   and nothing else grows against it (_hangingTree), HUNG: in how many plots of the thickest wood; and in a ring about some of its places. WAKES: in how many of those trees one of them is not dead (AWAKE_MARIONETTE_TREE, thingAt). */
const MIRE = { WAKES: 0.12, PLOT: [7, 5], HUNG: 0.75, RUN: 0.034, MUD: 0.13, SPLASH: 0.42, WET: 0.22, DEEP: 0.5, MUDDY: 2.4, THICK: [0.74, 0.5, 0.94], HOLDS: { PUPPETS: 4, BONES: 2, HERBS: 2 } };
const FOREST = 'MARIONETTE_FOREST', LEVEL = new Set([WASTES, FOREST]);   // (the lands with no rock in them)
/* THE FOREST'S LOW HILLS (_knoll): one to a PLOT of it at the most, TRIES places for it, the first with room (clear of every path, place and water) taken. HALF: half as
   wide and half as deep as one is, in cells (whole blocks of BW x BH), the likeliest first. Each is one level up, by a stair on two of its sides; one of the biggest has
   a second level on it, INNER cells from its middle to the edge of that, with a stair of its own: the ground never rises by more than one level at a time. OUT: how far a
   stair reaches out, BY: how much ground is left on its other sides. WOOD: how thick the trees stand on top. */
const KNOLL = { PLOT: [38, 36], HALF: [[16, 12], [12, 9], [12, 9], [8, 9], [12, 6], [8, 6]], TRIES: 30, INNER: [8, 6], OUT: 6, BY: 2, WOOD: 0.96 };
/* THE GLASS GLACIER (worldMap.js: the band of glass between the Namuh Wastes and everything else): one wall, sheer from the ground to the top level (TOP), that
   nobody climbs, and no way leads through it: Namuh is shut. But there are hollows in it (POCKET: how many of the squares that have room for one), each at the end of one way in, from the land
   outside or from the Wastes, never from both (_pocket: ROOM cells of glass, at least, between one and the other side). FOOT: how far from the glass's own edge the wall stands. Where it faces south its last FACE rows are the face itself (level TOP - 1, sheerAt),
   drawn as one tall sheet of glass (BlobTerrainRenderer: a pack's `sheer`): no part of it is less deep than that and a little more. */
export const GLACIER = { TOP: 7, FOOT: 4, FACE: 9, POCKET: 0.7, ROOM: 54, HOLDS: { CHEST: 3, ORE: 2, BONES: 2, HANDS: 3 } };
const SPURS = { mire: { PUPPETS: 3, BONES: 2, HERBS: 2 }, waste: { CHEST: 3, BONES: 3, ORE: 2, OBELISK: 1 }, crater: { ORE: 4, BONES: 2 }, rock: { ORE: 4, CHEST: 2, GRAVE: 2, OBELISK: 1 }, wood: { CHEST: 2, GRAVE: 3, CAMP: 2, HERBS: 3, OBELISK: 1 }, dry: { ORE: 3, CHEST: 2, GRAVE: 2, BONES: 4 } };
const STAND = { RUN: 7, GONE: 0.08, BACK: 0.22 };   // the snow's woods (_stem): the share of trees missing, and of those a cell behind their row
const BLUFF_RUN = 9;   // cells of a water's edge: no bluff is shorter
const FLOOR = { STICK: 0.022, ROCK: 0.024 };   // of the cells between a wood's trees (_floor)
const STREWN = /MARIONETTE_TREE|BOULDER|DEPOSIT|BONE_PILE|SKULL|DEAD_TREE|METEORITE/;
const CRATER_ROCKS = ['CRATER_BOULDER_1', 'CRATER_BOULDER_2'];
const CAVES = 0.6;   // of the side paths that arrive from the south: how many end at a cave (its mouth looks south)
/* the desert has no water and no woods: what stands there instead */
const DRY = { LAKE: 'BONES', MEADOW: 'RUIN', GROVE: 'RUIN', FIELD: 'BONES', GRAVE: 'GRAVE' };
const RADIUS = { TOWN: 35, HOLLOW: 13, QUARRY: 13, GROVE: 12, GRAVE: 12, FIELD: 17, MEADOW: 21, SPAN: 29, SUMMIT: 33, JUNCTION: 9, RUIN: 17, BONES: 13, GATE: 14, ISLE: 0, SHOAL: 0, WASTE: 12, MIRE: 12, POCKET: 12 };
const ISLES = { CHEST: 4, OBELISK: 1, HERBS: 2, BONES: 1, ORE: 2 };   // what an island in the sea has in its middle

const CROSSING_CLEAR = { TOWN: [44, 62], LAKE: [36, 52], SUMMIT: [44, 62], SPAN: [40, 56], ANY: [26, 46] };   // how near the middle of a crossing of the border river none of a kind lies
const ROOM = { TOWN: 0.8, SPAN: 0.92, SUMMIT: 0.94, RUIN: 0.85, GATE: 0.8, BONES: 0.75 };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const turnTo = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };   // from angle b to a, the short way
const snap = (v, n) => Math.round(v / n) * n;
/* a ramp: one level up by a stair. (x, y) is on the line between the two levels, `up` the way it climbs; the ground round it is laid exactly as the stair needs
   it. { box: [c0, r0, c1, r1], high(c, r), stair } */
function ramp(x, y, up, low) {
    let box, high, s;
    if (up === 'N') { const c = x - 1, r = y - 1; box = [c - 3, r - 4, c + 5, r + 5]; high = (cc, rr) => rr <= r; s = { kind: 'S', ox: c - 1, oy: r - 1, w: 5, h: 3, walk: [c, r - 1, 3, 3], carve: [c, r, 3, 1], dirs: ['UP', 'DOWN'] }; }
    else if (up === 'S') { const c = x - 1, r = y; box = [c - 3, r - 5, c + 5, r + 5]; high = (cc, rr) => rr >= r; s = { kind: 'N', ox: c - 1, oy: r, w: 5, h: 2, walk: [c, r, 3, 2], carve: [c, r, 3, 1], dirs: ['UP', 'DOWN'] }; }
    else if (up === 'W') { const c = x - 1; box = [c - 5, y - 4, c + 5, y + 4]; high = (cc) => cc <= c; s = { kind: 'E', ox: c - 2, oy: y - 2, w: 3, h: 4, walk: [c - 2, y, 3, 1], carve: [c - 2, y - 1, 3, 2], dirs: ['LEFT', 'RIGHT'] }; }
    else { const c = x; box = [c - 5, y - 4, c + 5, y + 4]; high = (cc) => cc >= c; s = { kind: 'W', ox: c, oy: y - 2, w: 3, h: 4, walk: [c, y, 3, 1], carve: [c, y - 1, 3, 2], dirs: ['LEFT', 'RIGHT'] }; }
    return { x, y, up, low, box, high, stair: s };
}

export class LandPlan {
    /* `masks`: what each cell of a stair piece is, by kind (TerrainGenerator's) */
    constructor(gen, masks) {
        this.gen = gen;
        this.masks = masks;
        this._nodes = new Map(); this._spots = new Map(); this._edges = new Map(); this._around = new Map(); this._sheets = new Map(); this._kinds = new Map(); this._empty = new Map(); this._ways = new Map(); this._ices = new Map(); this._pockets = new Map(); this._knolls = new Map();
    }
    _h(a, b, salt) { return this.gen._hash(a, b, 7000 + salt); }
    _pick(weights, roll) {
        let sum = 0;
        for (const k in weights) sum += weights[k];
        let at = roll * sum;
        for (const k in weights) if ((at -= weights[k]) < 0) return k;
        return Object.keys(weights)[0];
    }
    _biome(c, r) { return this.gen._naturalBiomeAt(c, r).id; }
    /* is the cell the Glass Glacier's? (only the world map has one: elsewhere the glass is a flat sheet, GlassSites) */
    glacier(c, r) { return !!this.gen.map && this.gen.glass.has(c, r); }
    /* and far enough in for the wall to stand there */
    _iceWall(c, r) { const d = GLACIER.FOOT; return this.glacier(c, r) && this.glacier(c - d, r) && this.glacier(c + d, r) && this.glacier(c, r - d) && this.glacier(c, r + d); }
    /* is the place of a square in the glacier? */
    _iced(gx, gy) {
        if (!this.gen.map) return false;
        const key = gx + ',' + gy;
        let v = this._ices.get(key);
        if (v === undefined) { const [x, y] = this._spot(gx, gy); this._ices.set(key, (v = this.glacier(x, y))); }
        return v;
    }
    /* what the glacier says of the way from a square to the one east (0) or south (1) of it: true or false, undefined where it is not near. None
       enters it but the one way into each of its hollows, and none runs between the land outside and the Wastes; along its foot, on either side, every square is joined to the next, so that nothing is cut off there */
    _byGlacier(gx, gy, dir) {
        if (!this.gen.map || (gy + 2) * LAND.CELL < this.gen.map.centre.y + 600) return undefined;   // (quick: it lies far to the south)
        const a = this._iced(gx, gy), b = this._iced(gx + (dir ? 0 : 1), gy + dir);
        if (a || b) { const p = a !== b && this._pocket(a ? gx : gx + (dir ? 0 : 1), a ? gy : gy + dir); return !!p && p.gx === (a ? gx + (dir ? 0 : 1) : gx) && p.gy === (a ? gy + dir : gy); }
        const within = (x, y) => this._biome(...this._spot(x, y)) === WASTES;
        if (within(gx, gy) !== within(gx + (dir ? 0 : 1), gy + dir)) return false;
        for (let y = gy - 1; y <= gy + 1 + dir; y++) for (let x = gx - 1; x <= gx + 2 - dir; x++) if (this._iced(x, y)) return !this._openSea(gx, gy) && !this._openSea(gx + (dir ? 0 : 1), gy + dir) || undefined;
        return undefined;
    }
    /* the side of the glacier a square beside it lies on: 'IN' the Wastes, 'OUT' the lands outside, null for the glacier itself and for the sea */
    _side(gx, gy) {
        if (this._iced(gx, gy) || this._openSea(gx, gy)) return null;
        const id = this._biome(...this._spot(gx, gy));
        return id === WASTES ? 'IN' : id === SEA ? null : 'OUT';
    }
    /* A hollow in the glacier in the square (gx, gy), or null: the square its one way comes from, { gx, gy, side }. It has glass all round it, and none that opens to
       the other side lies within two squares of it */
    _pocket(gx, gy) {
        if (!this._iced(gx, gy)) return null;
        const key = gx + ',' + gy;
        let p = this._pockets.get(key);
        if (p !== undefined) return p;
        this._pockets.set(key, null);
        p = this._pocketOf(gx, gy);
        if (p && p.side === 'IN') for (let y = gy - 2; y <= gy + 2 && p; y++) for (let x = gx - 2; x <= gx + 2; x++) { const q = x === gx && y === gy ? null : this._iced(x, y) && this._pocketOf(x, y); if (q && q.side === 'OUT') { p = null; break; } }
        this._pockets.set(key, p);
        return p;
    }
    _pocketOf(gx, gy) {
        if (this._h(gx, gy, 20) >= GLACIER.POCKET) return null;
        const doors = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([dx, dy]) => ({ gx: gx + dx, gy: gy + dy, side: this._side(gx + dx, gy + dy) })).filter((d) => d.side);
        const out = doors.filter((d) => d.side === 'OUT'), from = out.length ? out : doors, d = from[Math.floor(this._h(gx, gy, 21) * from.length)];
        if (!d) return null;
        const [x, y] = this._spot(gx, gy), R = GLACIER.ROOM, far = (c, r) => !this.glacier(c, r) && (this._biome(c, r) === WASTES) !== (d.side === 'IN');   // (the other side, or the sea's)
        if ([...Array(16).keys()].some((i) => [R / 2, R].some((q) => far(Math.round(x + q * Math.cos(i * Math.PI / 8)), Math.round(y + q * Math.sin(i * Math.PI / 8)))))) return null;
        return d;
    }

    /* how rocky the land is at a cell: above 0 the walls are rock, below it woods */
    rock(c, r) {
        const g = this.gen;
        if (this.glacier(c, r)) return 1;
        if (this._biome(c, r) === SEA || LEVEL.has(this._biome(c, r))) return -1;
        return 0.75 * g.massifNoise.get(c * 0.0085 + g.offsetX, r * 0.0085 + g.offsetY) + 0.2 * g.massifDetailNoise.get(c * 0.03 + g.offsetX, r * 0.03 + g.offsetY) + (LAND.ROCKY[this._biome(c, r)] ?? 0);
    }

    // ---- places ----
    /* does the square (gx, gy) reach the one east (0) or south (1) of it? */
    joined(gx, gy, dir) {
        const ice = this._byGlacier(gx, gy, dir);
        if (ice !== undefined) return ice;
        if (this._onward(gx, gy) === dir) return this._crossed(gx, gy);
        return this._h(gx, gy, 2 + dir) < LAND.EXTRA && !this._openSea(gx, gy) && !this._openSea(gx + (dir ? 0 : 1), gy + dir);
    }
    /* the one of the two every square is sure to reach, so that all of them hang together. Out at sea the ways run together into a few, and on land they keep off it if they can */
    _onward(gx, gy) {
        const way = this._h(gx, gy, 1) < 0.5 ? 0 : 1;
        if (!this.gen.ocean) return way;
        if (this._openSea(gx, gy)) return gy % LAND.CROSSING === 0 ? 0 : 1;
        const [east, south] = [this._openSea(gx + 1, gy), this._openSea(gx, gy + 1)];
        return east === south ? way : east ? 1 : 0;
    }
    /* a square with nothing in it but water */
    _openSea(gx, gy) {
        const sea = this.gen.ocean;
        if (!sea) return false;
        const key = gx + ',' + gy;
        let v = this._empty.get(key);
        if (v === undefined) {
            v = sea.square(gx, gy) && !sea.isle(gx, gy) && !this._gateIn(gx, gy);
            if (v) { const [x, y] = this._spot(gx, gy); v = this._biome(x, y) === SEA; }
            this._empty.set(key, v);
        }
        return v;
    }
    /* does a way come through the square? (always, but for one of open sea that none leads into) */
    _crossed(gx, gy) {
        if (!this._openSea(gx, gy)) return true;
        const key = gx + ',' + gy;
        let v = this._ways.get(key);
        if (v === undefined) {
            v = (this._onward(gx - 1, gy) === 0 && this._crossed(gx - 1, gy)) || (this._onward(gx, gy - 1) === 1 && this._crossed(gx, gy - 1));
            this._ways.set(key, v);
        }
        return v;
    }
    _spot(gx, gy) {
        const key = gx + ',' + gy, C = LAND.CELL, m = 24;
        let best = this._spots.get(key), room = -1;
        if (best) return best;
        if (this._great(gx, gy)) { this._spots.set(key, (best = [snap((gx + 0.5) * C, BW), snap((gy + 0.5) * C, BH), 25])); return best; }
        const isle = this.gen.ocean && this.gen.ocean.isle(gx, gy);
        if (isle) { this._spots.set(key, (best = [snap(isle.x, BW), snap(isle.y, BH), 25])); return best; }
        // of a few spots the first with one land all round it, else the one with the most room
        for (let t = 0; t < 7 && room < 25; t++) {
            const x = snap(gx * C + m + this._h(gx, gy, 5 + t * 10) * (C - 2 * m), BW), y = snap(gy * C + m + this._h(gx, gy, 6 + t * 10) * (C - 2 * m), BH);
            const k = this._biome(x, y) === WASTES && this._ravine(x, y) < 18 ? 1 : this._whole(x, y, 25) ? 25 : this._whole(x, y, 14) ? 14 : 0;
            if (k > room) { room = k; best = [x, y, k]; }
        }
        this._spots.set(key, best);
        return best;
    }
    /* the square of the greatest crater? */
    _great(gx, gy) { const m = this.gen.map; return !!m && m.great[0] === gx && m.great[1] === gy; }
    /* is it all one land for d cells round? */
    _whole(x, y, d) {
        const id = this._biome(x, y);
        return [[-d, 0], [d, 0], [0, -d], [0, d], [-d, -d], [d, -d], [-d, d], [d, d]].every(([dx, dy]) => this._biome(x + dx, y + dy) === id);
    }
    _rollKind(gx, gy) {
        const [x, y, room] = this._spot(gx, gy), north = this.joined(gx, gy - 1, 1), rocky = this.rock(x, y) > 0, H = this._h(gx, gy, 7);
        if (this.gen.ocean && this.gen.ocean.isle(gx, gy)) return 'ISLE';
        if (this._biome(x, y) === SEA) return 'SHOAL';
        if (this._great(gx, gy)) return 'CRATER';
        if (!room) return 'JUNCTION';
        if (this._biome(x, y) === WASTES) return 'WASTE';
        if (this._biome(x, y) === FOREST) return 'MIRE';
        if (this._biome(x, y) === 'CRATERS') {
            const kind = room < 25 ? 'QUARRY' : this._pick(CRATER.KINDS[(gx + gy) & 1], H), [bx, by] = this.gen.map.great;
            if (Math.max(Math.abs(gx - bx), Math.abs(gy - by)) < 2) return 'JUNCTION';   // (room for the greatest's rim)
            return kind === 'HOLLOW' && north ? 'QUARRY' : kind;
        }
        const deg = [this.joined(gx, gy, 0), this.joined(gx, gy, 1), this.joined(gx - 1, gy, 0), north].filter(Boolean).length, odd = (gx + gy) & 1;
        let kind = this._pick(KINDS[odd][deg < 2 ? 'end' : rocky ? 'rock' : 'wood'], H);
        const big = ['TOWN', 'SPAN', 'SUMMIT', 'LAKE'].includes(kind), rivers = big && this.gen.ocean && this.gen.ocean.rivers;   // (a river can pass between the points _whole looks at)
        if (big && (room < 25 || (rivers && rivers.crosses(x - 24, y - 20, x + 24, y + 20)))) kind = this._pick(odd ? { HOLLOW: 2, GROVE: 1 } : rocky ? { QUARRY: 2, GRAVE: 1 } : { GRAVE: 1, MEADOW: 1 }, this._h(gx, gy, 8));
        return kind === 'HOLLOW' && north ? 'GROVE' : kind;   // (its cave looks south: no way comes in over it)
    }
    /* the place of a square: { x, y, kind, r (how far its open ground reaches), biome, lake?, ramps?, cave?, ... } */
    node(gx, gy) {
        const key = gx + ',' + gy;
        let n = this._nodes.get(key);
        if (n) return n;
        const gate = this._gateIn(gx, gy), [x, y] = gate || this._spot(gx, gy), biome = this._biome(x, y), H = (s) => this._h(gx, gy, s);
        let kind = this._rollKind(gx, gy);
        if (biome === 'DESERT') kind = kind === 'LAKE' && H(16) < 0.45 ? 'RUIN' : DRY[kind] || kind;
        n = { gx, gy, x, y, kind, biome, rocky: this.rock(x, y) > 0, id: key };
        // what a castle or an outpost stands on is no place of ours
        const site = this.gen.castles.sitesIn(x - 34, y - 34, x + 34, y + 34).length > 0;
        if (gate) n.kind = 'GATE';
        else if (site && this._built(x, y, 14)) n.kind = 'NONE';
        else if (site) n.kind = 'JUNCTION';   // (its box: nothing else is built there)
        else if (this._byCrossing(x, y, n.kind)) n.kind = 'JUNCTION';   // (the banks there are taken: borderWorks.js)
        else if (this.gen.glass.has(x, y)) { n.kind = this._pocket(gx, gy) ? 'POCKET' : 'NONE'; n.hold = this._pick(GLACIER.HOLDS, H(17)); }
        n.r = RADIUS[n.kind] || 0;
        if (n.kind === 'ISLE') {   // (a clearing in its wood)
            n.r = this.gen.ocean.isle(gx, gy).r * 0.55;
            n.hold = this._pick(ISLES, H(17));
        } else if (n.kind === 'SHOAL') n.bank = this._crossed(gx, gy) && H(17) < 0.7 ? { a: 7 + H(18) * 9, b: 2.4 + H(19) * 2.4, t: H(20) * Math.PI } : null;
        if (n.kind === 'WASTE') n.hold = this._pick(RAVINE.HOLDS, H(17));
        if (n.kind === 'MIRE') n.hold = this._pick(MIRE.HOLDS, H(17));
        if (n.kind === 'LAKE') {
            const a = 13 + H(11) * 10, b = 10 + H(12) * 4, t = (H(13) - 0.5) * 1.6;
            n.lake = { x, y, a, b, ux: Math.cos(t), uy: Math.sin(t) };
            n.r = 0;
        } else if (n.kind === 'CRATER') {
            const great = this._great(gx, gy), share = CRATER.POOL[0] + H(12) * (CRATER.POOL[1] - CRATER.POOL[0]), t = H(13) * Math.PI;
            n.r = great ? CRATER.GREAT : CRATER.r[0] + H(11) * (CRATER.r[1] - CRATER.r[0]);
            n.far = n.r + 22;
            n.lake = { x: x + (H(16) - 0.5) * n.r * 0.2, y: y + (H(17) - 0.5) * n.r * 0.2, a: n.r * share * 1.12, b: n.r * share * 0.9, ux: Math.cos(t), uy: Math.sin(t) };
        } else if (n.kind === 'SUMMIT') this._summit(n, H);
        else if (n.kind === 'HOLLOW') n.cave = this._cave(x, y - 6);
        this._nodes.set(key, n);
        return n;
    }
    /* is a place of a kind at (x, y) in the way of the battlements at a crossing of the border river? (not in a world begun before they were built: its places stay, and the walls go round them) */
    _byCrossing(x, y, kind) {
        const g = this.gen, works = g.warBanks && g.map && g.castles.works, [dx, dy] = CROSSING_CLEAR[kind] || CROSSING_CLEAR.ANY;
        return !!works && kind !== 'JUNCTION' && kind !== 'SHOAL' && kind !== 'ISLE' && works.crossingNear(x, y, dx, dy);
    }
    /* the foot of a castle's or an outpost's stair, where the ways that lead to it arrive, if it lies in the square */
    _gateIn(gx, gy) {
        const C = LAND.CELL, x0 = gx * C, y0 = gy * C;
        for (const site of this.gen.castles.sitesIn(x0, y0, x0 + C - 1, y0 + C - 1)) {
            let low = null;
            for (const s of this.gen.castles._data(site).stairs) if (s.kind === 'S' && (!low || s.oy > low.oy)) low = s;
            if (!low) continue;
            const x = low.ox + 2, y = low.oy + low.h + 5;
            if (x >= x0 && x < x0 + C && y >= y0 && y < y0 + C) return [x, y];
        }
        return null;
    }
    /* is anything of a castle or an outpost within d cells? */
    _built(x, y, d) {
        const s = this.gen.castles;
        for (const [dx, dy] of [[0, 0], [-d, 0], [d, 0], [0, -d], [0, d], [-d, -d], [d, -d], [-d, d], [d, d]]) if (s.castles.levelAt(x + dx, y + dy) >= 0 || s.outposts.levelAt(x + dx, y + dy) >= 0) return true;
        return false;
    }
    /* a cave mouth cut into a knob of rock two levels tall: its anchor (WorldManager._isCaveMouth: every 4th column) with the ground before it */
    _cave(x, y) { const a = snap(x - 1, 4); return { a, r: y, box: [a - 4, y - 9, a + 6, y + 2] }; }
    /* a mountain of terraces, each climbed by a stair on another side, with something at the top */
    _summit(n, H) {
        const tiers = [24, 16, 8], start = Math.floor(H(14) * 4), turn = H(15) < 0.5 ? 1 : 3, S = ['S', 'E', 'N', 'W'];
        n.tiers = tiers;
        n.ramps = tiers.map((q, i) => {
            const side = S[(start + turn * i) % 4], up = { S: 'N', N: 'S', E: 'W', W: 'E' }[side];
            const qy = [24, 15, 9][i];   // (its edges lie on the blocks')
            return ramp(n.x + (side === 'E' ? q : side === 'W' ? -q : 0), n.y + (side === 'S' ? qy : side === 'N' ? -qy : 0), up, GROUND + i);
        });
        n.turn = turn; n.start = start;
    }
    /* how far out from a summit's middle a cell is: square with its corners off, each corner by as much as it likes, its sides drawn in here and there
       (never where a stair is cut: about the middle of each) */
    _summitAt(n, c, r) {
        const dx = Math.abs(c - n.x), dy = Math.abs(r - n.y), q = (c > n.x ? 1 : 0) + (r > n.y ? 2 : 0), corner = 0.62 + 0.24 * this._h(n.x, n.y, 90 + q);
        const off = clamp((Math.min(dx, dy) - 5) / 4, 0, 1);
        return Math.max(dx, dy, (dx + dy) * corner) + off * 5 * Math.max(0, this.gen.hillDetailNoise.get(c * 0.11 + n.x, r * 0.11 + n.y) + 0.15);
    }
    /* the stretches of the path round a summit's foot that are walked: from where each way arrives to the first stair, the short way round */
    _arcs(n, edges) {
        if (n.arcs) return n.arcs;
        const st = n.ramps[0], a0 = Math.atan2(st.y - n.y, st.x - n.x);
        n.arcs = [];
        for (const e of edges) for (const [m, u] of [[e.from, 0], [e.to, 1]]) if (m === n) {
            let k = u;
            for (let i = 0; i <= 40; i++) { const t = u ? 1 - i / 40 : i / 40, p = e.at(t); if (Math.hypot(p[0] - n.x, p[1] - n.y) > 29) { k = t; break; } }
            const p = e.at(k);
            n.arcs.push([a0, turnTo(Math.atan2(p[1] - n.y, p[0] - n.x), a0)]);
        }
        return n.arcs;
    }

    // ---- routes ----
    /* the line a route takes from one place to the next: { pts, len, N } */
    _course(gx, gy, dir, [ax, ay], [bx, by]) {
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, bow = (this._h(gx * 2 + dir, gy, 31) - 0.5) * 0.7 * len, N = 14, pts = [];
        for (let i = 0; i <= N; i++) {
            const u = i / N, w = 4 * u * (1 - u), k = bow * w * 0.6 + 7 * Math.min(1, w * 1.6) * this.gen.hillDetailNoise.get(u * 3.1 + gx * 5.3 + dir * 40, gy * 3.7 + 11.5);
            pts.push([ax + dx * u + nx * k, ay + dy * u + ny * k]);
        }
        return { pts, len, N };
    }
    /* the lines of the routes that could run through a square, whatever their places are (known before any place is: borderWorks.js) */
    coursesNear(gx, gy) {
        const out = [], at = (x, y) => this._gateIn(x, y) || this._spot(x, y);
        // (a route keeps to its two places' squares and bows at most half a square to the side: only those next to this one count, so no castle far off has to be planned for it)
        for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) for (const d of [0, 1]) if ((d ? y : x) <= (d ? gy : gx) && this.joined(x, y, d)) out.push(this._course(x, y, d, at(x, y), at(x + (d ? 0 : 1), y + d)));
        return out;
    }
    edge(gx, gy, dir) {
        const key = gx + ',' + gy + ',' + dir;
        let e = this._edges.get(key);
        if (e !== undefined) return e;
        this._edges.set(key, null);
        if (!this.joined(gx, gy, dir)) return null;
        const A = this.node(gx, gy), B = this.node(gx + (dir ? 0 : 1), gy + (dir ? 1 : 0)), g = this.gen;
        const H = (s) => this._h(gx * 2 + dir, gy, 30 + s);
        const { pts, len, N } = this._course(gx, gy, dir, [A.x, A.y], [B.x, B.y]);
        const at = (u) => { const t = clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(t)), f = t - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; };
        const mid = at(0.5), biome = this._biome(...mid), rocky = this.rock(...mid) > 0, iced = [0.1, 0.3, 0.5, 0.7, 0.9].some((u) => this.glacier(...at(u)));
        e = { key, from: A, to: B, pts, at, len, biome, rocky, kind: rocky ? 'canyon' : 'forest', hw: (rocky ? 5 + H(2) * 3.6 : 4.6 + H(2) * 1.8) + (biome === 'DESERT' ? 1.5 : 0), ramps: [], spurs: [], arch: null };
        // no climbing and no bridge on a way that touches the sea
        const sea = biome === SEA || [0, 0.1, 0.2, 0.35, 0.65, 0.8, 0.9, 1].some((u) => this._biome(...at(u)) === SEA);
        const reach = (n) => (n.kind === 'LAKE' ? n.lake.a + 8 : n.r) / len;   // the share of the way that lies in the place itself
        const ua = reach(A), ub = 1 - reach(B);
        if (biome === 'CRATERS') {   // (as many bridges as it has room for)
            const all = [];
            for (const u of [0.5, 0.38, 0.62, 0.28, 0.72]) for (const q of [this._arch(e, ua - 0.06, ub + 0.06, [u]) || this._neck(e, ua - 0.06, ub + 0.06, [u])]) if (q && all.every((p) => q.box[0] > p.box[2] - 6 || q.box[2] < p.box[0] + 6 || q.box[1] > p.box[3] - 6 || q.box[3] < p.box[1] + 6)) all.push(q);
            e.arch = all[0] || null; e.arches = all;
        } else if (!sea && rocky && !iced && ub - ua > 0.5 && len > 60 && H(6) < LAND.PASS) {
            const r1 = this._climb(e, ua + 0.17, 1), r2 = this._climb(e, ub - 0.17, -1);
            if (r1 && r2 && Math.hypot(r1.x - r2.x, r1.y - r2.y) > 16) { e.kind = 'pass'; e.hw = Math.max(e.hw, 7); e.ramps = [r1, r2]; e.u0 = ua + 0.17; e.u1 = ub - 0.17; }
        } else if (!sea && rocky && !iced && H(7) < LAND.ARCH) e.arch = this._arch(e, ua, ub) || this._neck(e, ua, ub);
        if (ub - ua > 0.35) for (const i of [0, 1]) if (H(8 + i * 20) < LAND.SPUR[i]) { const s = this._spur(e, (k) => H(k + i * 20), ua + (ub - ua) * (0.14 + 0.4 * i), ua + (ub - ua) * (0.46 + 0.4 * i)); if (s && !(iced && !this._iceWall(s.n.x, s.n.y))) { s.n.id += i; e.spurs.push(s); } }
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of [...pts, ...e.spurs.flatMap((s) => s.pts)]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        e.box = [x0 - 30, y0 - 30, x1 + 30, y1 + 30];
        this._edges.set(key, e);
        return e;
    }
    /* the way a route runs at u, as one of the four */
    _dir(e, u) {
        const a = e.at(u - 0.05), b = e.at(u + 0.05), dx = b[0] - a[0], dy = b[1] - a[1];
        return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'E' : 'W') : dy > 0 ? 'S' : 'N';
    }
    /* where a pass climbs (sign 1) or comes down (-1): a ramp square across it */
    _climb(e, u, sign) {
        const back = { N: 'S', S: 'N', E: 'W', W: 'E' }, d = this._dir(e, u), p = e.at(u);
        return ramp(snap(p[0], BW), snap(p[1], BH), sign > 0 ? d : back[d], GROUND);
    }
    /* a natural bridge over a stretch that runs north and south: { c0, c1 (the gap), r0 (the deck's first row), box } */
    _arch(e, ua, ub, at = [0.5, 0.42, 0.58, 0.35, 0.65]) {
        for (const u of at) {
            if (u < ua + 0.12 || u > ub - 0.12) continue;
            const p = e.at(u), a = e.at(u - 12 / e.len), b = e.at(u + 12 / e.len);
            if (Math.abs(b[0] - a[0]) > 5 || Math.abs(b[1] - a[1]) < 16) continue;
            const c0 = snap(p[0], BW) - 4, r0 = snap(p[1], BH) - 1;
            if ([[-14, -10], [21, -10], [-14, 14], [21, 14]].some(([x, y]) => this._biome(c0 + x, r0 + y) !== e.biome)) continue;
 return { id: 'arch:' + e.key + (at.length < 2 ? ':' + u : ''), kind: 'arch', c0, c1: c0 + 7, r0, lip: r0 + 2, r1: r0 + 4, box: [c0 - 10, r0 - 9, c0 + 17, r0 + 12] };
        }
        return null;
    }
    /* and one over a stretch that runs west and east, from the wall north of the way to the one south of it */
    _neck(e, ua, ub, at = [0.5, 0.42, 0.58, 0.35, 0.65]) {
        const WIDE = 5, GAP = 8;   // its columns; rows from under the northern wall's last to the southern one's first
        for (const u of at) {
            if (u < ua + 0.12 || u > ub - 0.12) continue;
            const p = e.at(u), c0 = Math.round(p[0]) - 2, x0 = c0 - 8, x1 = c0 + WIDE + 7;
            // the path runs through between the two walls all the way past them, and does not double back
            let w = Infinity, x = -Infinity, y0 = Infinity, y1 = -Infinity;
            for (let i = -40; i <= 40; i++) {
                const q = e.at(u + (i / 40) * 26 / e.len);
                if (q[0] < x0 - 3 || q[0] > x1 + 3) continue;
                w = Math.min(w, q[0]); x = Math.max(x, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
            }
            const edge = Math.round((y0 + y1) / 2) - 5, south = edge + GAP, box = [x0, edge - 8, x1, south + 8];
            if (y0 < edge + 2.6 || y1 > south - 1 || w > x0 || x < x1) continue;
            if ([[box[0] - 4, box[1] - 4], [box[2] + 4, box[1] - 4], [box[0] - 4, box[3] + 4], [box[2] + 4, box[3] + 4]].some(([a, b]) => this._biome(a, b) !== e.biome)) continue;
            return neck(c0, c0 + WIDE - 1, edge, south, { id: 'neck:' + e.key + (at.length < 2 ? ':' + u : ''), kind: 'neck', box });
        }
        return null;
    }
    /* a side path off a route and the small place it leads to */
    _spur(e, H, ua, ub) {
        const g = this.gen, u = ua + (ub - ua) * H(10), side = H(11) < 0.5 ? 1 : -1, L = 22 + H(12) * 8;
        for (const [s, k] of [[side, L], [-side, L], [side, 18], [-side, 18]]) {
            const p = e.at(u), a = e.at(u - 0.06), b = e.at(u + 0.06), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const x = snap(p[0] - ((b[1] - a[1]) / l) * k * s, BW), y = snap(p[1] + ((b[0] - a[0]) / l) * k * s, BH), biome = this._biome(x, y);
            if (biome !== e.biome || !LAND.TOP[biome] || (e.arches || [e.arch]).some((q) => q && Math.hypot(p[0] - q.c0 - 4, p[1] - q.r0) < 20) || e.ramps.some((q) => Math.hypot(p[0] - q.x, p[1] - q.y) < 14)) continue;
            if ([[-9, 0], [9, 0], [0, -9], [0, 9]].some(([dx, dy]) => this._biome(x + dx, y + dy) !== biome) || g.glass.has(x, y) || (biome === WASTES && this._ravine(x, y) < 14) || g.castles.sitesIn(x - 14, y - 14, x + 14, y + 14).length) continue;
            const kind = !LEVEL.has(biome) && p[1] > y + 3 && H(15) < CAVES ? 'CAVE' : this._pick(SPURS[biome === 'DESERT' ? 'dry' : biome === 'CRATERS' ? 'crater' : biome === WASTES ? 'waste' : biome === FOREST ? 'mire' : this.rock(x, y) > 0 ? 'rock' : 'wood'], H(13));
            if (this._byCrossing(x, y, 'ANY')) continue;
            const n = { x, y, kind, biome, r: kind === 'GRAVE' ? 9 : 7.5, id: e.key + 's' };
            if (kind === 'CAVE') n.cave = this._cave(x, y - 3);
            const w = 4 * (H(14) - 0.5), pts = [];
            for (let i = 0; i <= 5; i++) { const t = i / 5, q = 4 * t * (1 - t) * w; pts.push([p[0] + (x - p[0]) * t + ((b[0] - a[0]) / l) * q, p[1] + (y - p[1]) * t + ((b[1] - a[1]) / l) * q]); }
            // (off a pass it leaves the high stretch at the high level)
            return { pts, n, floor: e.kind === 'pass' && u > e.u0 && u < e.u1 ? GROUND + 1 : GROUND };
        }
        return null;
    }
    /* does no path run where a cave's rock or a bridge's bank would stand? (asked once for each) */
    _clearOf(what, [x0, y0, x1, y1], key = 'a') {
        const k = '_clear' + key;
        if (what[k] === undefined) {
            what[k] = true;
            for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) if (this._field(x, y, this._near(Math.floor(x / LAND.CELL), Math.floor(y / LAND.CELL))).path < 2) { what[k] = false; return false; }
        }
        return what[k];
    }
    /* everything a cell of the square (gx, gy) can be near */
    _near(gx, gy) {
        const key = gx + ',' + gy;
        let a = this._around.get(key);
        if (a) return a;
        a = { nodes: [], edges: [] };
        for (let y = gy - 2; y <= gy + 2; y++) for (let x = gx - 2; x <= gx + 2; x++) {
            if (Math.abs(x - gx) < 2 && Math.abs(y - gy) < 2) { const n = this.node(x, y); if (n.kind !== 'NONE') a.nodes.push(n); }
            for (const d of [0, 1]) { const e = this.edge(x, y, d); if (e) a.edges.push(e); }
        }
        this._around.set(key, a);
        return a;
    }
    /* How far a place's open ground reaches towards a cell: longer one way than the other, with bays and headlands, and never so little that what stands
       there has no room (ROOM, a share of its radius) */
    _reach(n, c, r, d) {
        const g = this.gen, ux = (c - n.x) / (d || 1), uy = (r - n.y) / (d || 1), t = this._h(n.x, n.y, 80) * Math.PI, along = ux * Math.cos(t) + uy * Math.sin(t);
        const lobes = g.hillNoise.get(ux * 1.7 + n.x * 0.37, uy * 1.7 + n.y * 0.37) + 0.5 * g.hillDetailNoise.get(ux * 3.4 + n.y * 0.21, uy * 3.4 + n.x * 0.21);
        const bays = 9 * g.hillDetailNoise.get(c * 0.055 + g.offsetX + 60, r * 0.055 + g.offsetY + 60);
        return Math.max(n.r * (ROOM[n.kind] || 0.62), Math.min(46, n.r * (0.82 + 0.42 * along * along + 0.75 * lobes) + bays));
    }
    /* What a cell is to the ways and places near it: { m: cells outside the nearest of them (below 0 inside), path: from the middle of the nearest path,
       water: from the nearest shore (below 0 in it), floor: the level the way here runs at } */
    _field(c, r, near) {
        const g = this.gen;
        const rough = g.hillDetailNoise.get(c * 0.13 + g.offsetX + 700, r * 0.13 + g.offsetY + 700), wob = g.routeWidthNoise.get(c * 0.045 + g.offsetX, r * 0.045 + g.offsetY);
        let rim = Infinity, m = Infinity, path = Infinity, water = Infinity, floor = GROUND, way = Infinity;
        for (const e of near.edges) {
            const b = e.box;
            if (c < b[0] || c > b[2] || r < b[1] || r > b[3]) continue;
            let best = Infinity, bu = 0;
            const line = (p) => {
                best = Infinity;
                for (let i = 0; i < p.length - 1; i++) {
                    const ax = p[i][0], ay = p[i][1], ex = p[i + 1][0] - ax, ey = p[i + 1][1] - ay, L2 = ex * ex + ey * ey;
                    const u = L2 ? clamp(((c - ax) * ex + (r - ay) * ey) / L2, 0, 1) : 0, dx = c - ax - u * ex, dy = r - ay - u * ey, d2 = dx * dx + dy * dy;
                    if (d2 < best) { best = d2; bu = (i + u) / (p.length - 1); }
                }
                best = Math.sqrt(best);
            };
            line(e.pts);
            const em = Math.min(best - e.hw * (1 + 0.5 * wob) + 1.5 * rough, best - 3.9);
            if (best < path) path = best;
            if (best < way) {
                way = best;
                floor = GROUND;
                if (e.kind === 'pass' && best < e.hw + 14) {
                    let up = bu > e.u0 && bu < e.u1;
                    for (const q of e.ramps) if (Math.max(Math.abs(c - q.x), Math.abs(r - q.y)) < 13) up = q.high(c, r);
                    if (up) floor = GROUND + 1;
                }
            }
            if (em < m) m = em;
            for (const s of e.spurs) {
                line(s.pts);
                const d = Math.hypot(c - s.n.x, r - s.n.y), sm = Math.min(best - 4.1, d - s.n.r + 1.2 * rough);
                if (sm < m) m = sm;
                if (Math.min(best, d - s.n.r) < way) { way = Math.min(best, d - s.n.r); floor = s.floor; }
                if (best + 0.45 < path && d > (s.n.kind === 'GRAVE' || s.n.kind === 'BONES' ? 6 : 3)) path = best + 0.45;
            }
        }
        for (const n of near.nodes) {
            const d = Math.hypot(c - n.x, r - n.y);
            if (d > (n.far || 48)) continue;
            if (n.lake) {
                const L = n.lake, dx = c - L.x, dy = r - L.y, la = dx * L.ux + dy * L.uy, lb = -dx * L.uy + dy * L.ux;
                const ld = (Math.hypot(la / L.a, lb / L.b) - 1) * (L.a + L.b) / 2 + 2 * rough + 6 * g.hillDetailNoise.get(c * 0.06 + g.offsetX + 90, r * 0.06 + g.offsetY + 90);
                if (ld < water) water = ld;
                let out = ld - 8.5;   // cells outside its shore, or outside the crater it is in: round, but no circle
                if (n.kind === 'CRATER') { const w = 1 / (d || 1); rim = out = d - n.r * (1 + 0.13 * g.hillNoise.get((c - n.x) * w * 1.3 + n.x * 0.37, (r - n.y) * w * 1.3 + n.y * 0.37)) + 0.8 * rough; }
                if (out < m) m = out;
                if (out < 0) floor = GROUND;
                const ring = Math.abs(ld - 4.6);
                if (ld < 4.6) path = ring; else if (ring < path) path = ring;   // the path goes round it, not into it
            } else {
                const q = d - this._reach(n, c, r, d) + 1.6 * rough;
                if (q < m) m = q;
                if (q < 1) floor = GROUND;
                const stop = n.kind === 'TOWN' ? (n.biome === 'DESERT' ? 23 : 11) : n.kind === 'RUIN' ? 13 : n.kind === 'BONES' ? 6 : n.kind === 'FIELD' ? 11 : n.kind === 'GRAVE' ? 7 : n.kind === 'QUARRY' ? 4 : 0;
                if (d < stop) path = Infinity;
                if (n.kind === 'SUMMIT') {
                    const s = Math.hypot(c - n.x, r - n.y) * 0.5 + Math.max(Math.abs(c - n.x), Math.abs(r - n.y)) * 0.5, a = Math.atan2(r - n.y, c - n.x);
                    if (s < 28) path = Infinity;
                    if (Math.abs(s - 28) < path && this._arcs(n, near.edges).some(([a0, span]) => { const at = turnTo(a, a0); return span > 0 ? at > -0.06 && at < span + 0.06 : at < 0.06 && at > span - 0.06; })) path = Math.abs(s - 28);
                    // and in to the foot of the first stair
                    const st = n.ramps[0], lx = st.x - n.x, ly = st.y - n.y;
                    if (s < 28.5 && (ly === 0 ? Math.abs(r - st.y) < 1.4 && (c - n.x) * Math.sign(lx) >= Math.abs(lx) - 1 : Math.abs(c - st.x) < 1.4 && (r - n.y) * Math.sign(ly) >= Math.abs(ly) - 1)) path = 0;
                }
                if (n.kind === 'SPAN' && Math.abs(c - n.x) < 24 && Math.abs(r - n.y) < 19) path = Infinity;
            }
        }
        return { m, path, water, floor, rim };
    }
    /* the level of a cell of the sea: sand, shallows or the deep (ocean.js), with the banks its places are */
    _seaAt(c, r, near, path) {
        let bank = Infinity;
        for (const n of near.nodes) if (n.bank && Math.abs(c - n.x) < 30 && Math.abs(r - n.y) < 30) {
            const { a, b, t } = n.bank, dx = c - n.x, dy = r - n.y, la = dx * Math.cos(t) + dy * Math.sin(t), lb = dy * Math.cos(t) - dx * Math.sin(t) + 0.02 * la * la;
            bank = Math.min(bank, (Math.hypot(la / a, lb / b) - 1) * b + 2 * this.gen.hillDetailNoise.get(c * 0.11 + 33, r * 0.11 + 33));
        }
        return this.gen.ocean.depthAt(c, r, path, bank);
    }

    // ---- the land itself, a sheet at a time ----
    _sheet(sx, sy) {
        const key = sx * 65536 + sy, have = this._sheets.get(key);
        if (have) return have;
        const steps = this._sheetSteps(sx, sy);
        for (;;) { const s = steps.next(); if (s.done) return s.value; }
    }
    /* The sheets that reach into the box (cells) worked out before anything asks for them, a few milliseconds a step (StructureSpawner: on the loading screen and ahead
       of the player), with the places and ways about them */
    *warmSteps(c0, r0, c1, r1) {
        for (let sy = Math.floor(r0 / SHEET); sy <= Math.floor(r1 / SHEET); sy++) for (let sx = Math.floor(c0 / SHEET); sx <= Math.floor(c1 / SHEET); sx++) {
            const key = sx * 65536 + sy, have = this._sheets.get(key);
            if (have) { this._sheets.delete(key); this._sheets.set(key, have); }   // (in use: kept longest)
            else yield* this._sheetSteps(sx, sy);
        }
    }
    /* the places, ways and river crossings about a box, without the land itself (asked for first: an outpost looks for its summit among them) */
    *warmPlaces(c0, r0, c1, r1) {
        const C = LAND.CELL, works = this.gen.castles.works;
        for (let gy = Math.floor(r0 / C); gy <= Math.floor(r1 / C); gy++) for (let gx = Math.floor(c0 / C); gx <= Math.floor(c1 / C); gx++) {
            yield* this.placeSteps(gx, gy);
            if (works) yield* works.warmSteps(gx, gy);
        }
    }
    /* the places and ways about one square of the plan, one at a time (and the outposts and the river crossings they ask after) */
    *placeSteps(gx, gy) {
        if (this._around.has(gx + ',' + gy)) return;
        const C = LAND.CELL, { outposts, works } = this.gen.castles;
        if (outposts) yield* outposts.siteSteps((gx - 4) * C, (gy - 4) * C, (gx + 5) * C, (gy + 5) * C);
        for (let y = gy - 2; y <= gy + 2; y++) for (let x = gx - 2; x <= gx + 2; x++) if (!this._nodes.has(x + ',' + y)) {
            this._gateIn(x, y); yield;
            if (works) for (const d of [-1, 0, 1]) { works.crossingsIn(x, y + d); yield; }
            this.node(x, y); yield;
        }
        this._near(gx, gy);
        yield;
    }
    /* one sheet, in steps; it is kept only once it is whole */
    *_sheetSteps(sx, sy) {
        const key = sx * 65536 + sy;
        const g = this.gen, x0 = sx * SHEET - PAD, y0 = sy * SHEET - PAD, W = SHEET + 2 * PAD;
        const lv = new Int8Array(W * W).fill(GROUND), mark = new Uint8Array(W * W);   // mark: 1 path, 2 wood, 128 a bluff over water, 64 a path's verge, 32 wood beside a path, 4 kept bare, 8 path on a level
        yield* this.warmPlaces(x0, y0, x0 + W, y0 + W);
        const C = LAND.CELL, nearAt = (c, r) => this._near(Math.floor(c / C), Math.floor(r / C));
        const built = g.castles.sitesIn(x0 - 12, y0 - 12, x0 + W + 12, y0 + W + 12).length > 0;
        const nodes = new Set(), edges = new Set();
        for (const [c, r] of [[x0, y0], [x0 + W, y0], [x0, y0 + W], [x0 + W, y0 + W]]) { const a = nearAt(c, r); for (const n of a.nodes) nodes.add(n); for (const e of a.edges) edges.add(e); }
        const works = g.castles.works && g.castles.works.touches(x0, y0, x0 + W, y0 + W) ? g.castles.works : null;   // (the walls at a crossing of the border river, and the bare level ground about them: borderWorks.js)
        const own = built || works ? (c, r) => { let l = g.castles.castles.levelAt(c, r); if (l < 0) l = g.castles.outposts.levelAt(c, r); return l >= 0 || !works ? l : works.levelAt(c, r); } : null;   // (a castle's or an outpost's cells are its own)
        // the rock, block by block
        for (let y = 0; y < W; y += BH) for (let x = 0; x < W; x += BW) {
            const c = x0 + x + 2, r = y0 + y + 1;
            const f = this._field(c, r, nearAt(c, r)), biome = this._biome(c, r);
            let m = f.m;
            if (built && m > 0 && this._built(c, r, 10)) { m = -1; f.floor = GROUND; }
            if (biome === SEA) { m = -1; f.floor = GROUND; }
            // where two lands meet the ground lies low
            const border = this._borderIn(c, r, 3) || this._borderIn(c, r, 5);
            if (m > 0 && border) { m = -1; f.floor = GROUND; }
            const kept = works && works.clearAt(c, r);
            if (kept) { m = -1; f.floor = GROUND; }
            let level = f.floor;
            const rock = this.rock(c, r);
            if (this.glacier(c, r)) { if (m > 0 && this._iceWall(c, r) && [0, 1, 2, 3].every((i) => [0, 1, 2].every((j) => this.glacier(x0 + x + i, y0 + y + j)))) level = GLACIER.TOP; }
            else if (m > 0 && (rock > 0 || f.floor > GROUND || f.rim < CRATER.RIM)) {
                const deep = Math.min(m, rock * 90) - 9;
                level = clamp(LAND.WALL + (f.floor > GROUND ? 1 : 0) + (deep > 0 ? 1 + Math.floor(deep / 8) : 0), LAND.WALL, Math.max(LAND.WALL, LAND.TOP[biome] || LAND.WALL));
                if (f.rim < CRATER.RIM) level = Math.max(level, LAND.WALL + 1);
            }
            for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { lv[(y + j) * W + x + i] = level; if (kept) mark[(y + j) * W + x + i] = 4; }
            if (x + BW >= W && y % (4 * BH) === 0) yield;
        }
        yield;
        // the glacier's face: no wall too thin for it, and on each its own rows counted from the top
        let face = null;
        if (g.map && lv.includes(GLACIER.TOP)) {
            const ice = lv.map((v, i) => (v === GLACIER.TOP && this._biome(x0 + i % W, y0 + Math.floor(i / W)) === WASTES ? 1 : 0)), F = GLACIER.FACE, thin = [];
            for (let x = 0; x < W; x++) for (let y = 0, from = 0; y <= W; y++) {
                if (y < W && ice[y * W + x]) continue;
                if (y > from && from > 0 && y < W && y - from < F + BH) for (let k = from; k < y; k++) thin.push(k * W + x);
                from = y + 1;
            }
            for (const i of thin) { lv[i] = GROUND; ice[i] = 0; }
            face = new Int8Array(W * W).fill(-1);
            for (let x = 0; x < W; x++) for (let y = W - 2; y >= 0; y--) {
                const i = y * W + x;
                if (ice[i] && !ice[i + W]) for (let k = 0; k < F && y - k >= 0; k++) { face[i - k * W] = F - 1 - k; lv[i - k * W] = GLACIER.TOP - 1; }
            }
        }
        const put = (c, r, v) => { const x = c - x0, y = r - y0; if (x >= 0 && y >= 0 && x < W && y < W) lv[y * W + x] = v; };
        const get = (c, r) => { const x = c - x0, y = r - y0; return x >= 0 && y >= 0 && x < W && y < W ? lv[y * W + x] : -9; };
        const note = (c, r, v) => { const x = c - x0, y = r - y0; if (x >= 0 && y >= 0 && x < W && y < W) mark[y * W + x] |= v; };
        const touches = (b, pad = 0) => b[0] - pad < x0 + W && b[2] + pad >= x0 && b[1] - pad < y0 + W && b[3] + pad >= y0;
        const fill = (b, fn) => { for (let r = Math.max(b[1], y0); r <= Math.min(b[3], y0 + W - 1); r++) for (let c = Math.max(b[0], x0); c <= Math.min(b[2], x0 + W - 1); c++) fn(c, r); };
        // the places' own rock
        const stairs = [], caves = [], passes = [];
        const layRamp = (q) => {
            if (!touches(q.box)) return;
            fill(q.box, (c, r) => { put(c, r, q.high(c, r) ? q.low + 1 : q.low); });
            const s = q.stair;
            fill([s.ox - 1, s.oy - 3, s.ox + s.w, s.oy + s.h + 2], (c, r) => note(c, r, 4));
            stairs.push({ ...s, id: 'l' + s.ox + ',' + s.oy, style: Math.floor(g._hash(s.ox, s.oy, 47) * 2), mask: this.masks[s.kind] });
        };
        for (const n of nodes) {
            if (n.tiers && touches([n.x - 32, n.y - 32, n.x + 32, n.y + 32])) {
                fill([n.x - 24, n.y - 24, n.x + 24, n.y + 24], (c, r) => {
                    // (in the same blocks as the rest of the rock)
                    const q = this._summitAt(n, Math.floor((c - n.x) / BW) * BW + n.x + 2, Math.floor((r - n.y) / BH) * BH + n.y + 1.5), t = n.tiers.filter((v) => q < v).length;
                    if (t) put(c, r, GROUND + t);
                });
                n.ramps.forEach(layRamp);
                // the path goes on from the head of each stair to the foot of the next, round the terrace between
                fill([n.x - 22, n.y - 22, n.x + 22, n.y + 22], (c, r) => {
                    const t = get(c, r) - GROUND;
                    if (t < 1 || t > 2) return;
                    const q = this._summitAt(n, c, r), mid = (n.tiers[t - 1] + n.tiers[t]) / 2;
                    if (Math.abs(q - mid) > 0.9) return;
                    const turn = Math.PI / 2, a = Math.atan2(r - n.y, c - n.x), side = [turn, 0, -turn, Math.PI], a0 = side[(n.start + n.turn * (t - 1)) % 4], a1 = side[(n.start + n.turn * t) % 4];
                    const span = turnTo(a1, a0), at = turnTo(a, a0);
                    if (span > 0 ? at > -0.12 && at < span + 0.12 : at < 0.12 && at > span - 0.12) note(c, r, 8);
                });
            }
        }
        // the forest's low hills
        const knolls = this._knollsIn(x0, y0, x0 + W, y0 + W), hill = knolls.length > 0;
        for (const n of knolls) {
            fill([n.x - n.a, n.y - n.b, n.x + n.a, n.y + n.b], (c, r) => { const t = this._knollAt(n, c, r); if (t) put(c, r, GROUND + t); });
            n.ramps.forEach(layRamp);
        }
        yield;
        const small = [...nodes, ...[...edges].flatMap((e) => e.spurs.map((s) => ({ ...s.n, floor: s.floor })))];
        for (const n of small) if (n.cave && touches(n.cave.box, 3) && this._clearOf(n, n.cave.box)) {
            const { a, r: y, box } = n.cave, f = n.floor || GROUND;
            fill(box, (c, r) => { put(c, r, r <= y - 2 ? f + 2 : f); note(c, r, r > y - 2 ? 4 : 0); });
            caves.push(a + ',' + y);
        }
        for (const e of edges) {
            for (const q of e.arches || [e.arch]) if (q && q.dir) {
                if (touches(q.box) && this._clearOf(q, [q.box[0], q.box[1], q.box[2], q.top - 1]) && this._clearOf(q, [q.box[0], q.r1 + 2, q.box[2], q.box[3]], 'b')) {
                    fill(q.box, (c, r) => put(c, r, r > q.top && r <= q.r1 && (c < q.c0 || c > q.c1) ? GROUND : LAND.WALL));   // (the wall's last row becomes the step)
                    fill([q.c0 - 4, q.r0, q.c1 + 4, q.r1], (c, r) => note(c, r, 4));
                    passes.push(q);
                }
            } else if (q && touches(q.box) && this._clearOf(q, [q.c0 - 8, q.r0 - 6, q.c0 - 3, q.r0 + 9]) && this._clearOf(q, [q.c1 + 3, q.r0 - 6, q.c1 + 8, q.r0 + 9], 'b')) {
                fill(q.box, (c, r) => put(c, r, c >= q.c0 && c <= q.c1 ? GROUND : LAND.WALL));
                fill([q.c0 - 2, q.r0 - 4, q.c1 + 2, q.r0 + 8], (c, r) => note(c, r, 4));
                fill([q.c0, q.r0, q.c1, q.r0 + 3], (c, r) => put(c, r, LAND.WALL));   // (its last row becomes the step)
                passes.push(q);
            }
            e.ramps.forEach(layRamp);
        }
        if (own) for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const l = own(x0 + x, y0 + y); if (l >= 0) lv[y * W + x] = l; }
        // a wall two levels tall that faces south stands on a one-row step (from the bottom up)
        for (let y = W - 2; y >= 0; y--) for (let x = 0; x < W; x++) { const i = y * W + x; if (lv[i] > lv[i + W] + 1 && lv[i + W] >= GROUND && !(face && (face[i] >= 0 || (lv[i] === GLACIER.TOP && this._biome(x0 + x, y0 + y) === WASTES)))) lv[i] = lv[i + W] + 1; }
        yield;
        // the ground, cell by cell: water, shores, the path, and the woods
        const span = new Uint8Array(W * W), bog = new Uint8Array(W * W);   // (1: a natural bridge over a ravine; a cell of a bog)
        let deep = false;
        const wetAt = new Uint8Array(W * W), shore = new Uint8Array(W * W);   // water (the sea's shallows too); 1 where a shore would be a bluff, 2 the sea's own cells
        for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
            const i = y * W + x, c = x0 + x, r = y0 + y, level = lv[i];
            if (x === 0 && y % 8 === 7) yield;
            if (own && own(c, r) >= 0) { mark[i] = 0; continue; }
            const low = level === GROUND;
            if (!low && level !== GROUND + 1) continue;
            const f = this._field(c, r, nearAt(c, r));
            if (this._biome(c, r) === SEA) {
                if (low) {
                    const [dc, dr] = g.ocean.drift(c, r), way = this._field(c + dc, r + dr, nearAt(c, r)).path;
                    lv[i] = this._seaAt(c, r, nearAt(c, r), way);
                    mark[i] = way < 3.2 ? 64 : 0;
                    if (lv[i] < GROUND) wetAt[i] = 1;
                    shore[i] = 2;
                }
                continue;
            }
            const under = passes.some((q) => c >= q.c0 && c <= q.c1 && r >= q.r0 && r <= q.r1);
            const edgeOk = low && [-1, 0, 1].every((d) => lv[(y + d) * W + x] === undefined || lv[(y + d) * W + x] <= GROUND) && !(lv[i - 1] > GROUND) && !(lv[i + 1] > GROUND);
            const bare = mark[i] & 4, swamp = this._biome(c, r) === FOREST;
            if (low && f.path < (swamp ? MIRE.MUDDY + 0.8 * g.hillDetailNoise.get(c * 0.2 + 70, r * 0.2 + 70) : 1.35)) mark[i] |= 1;
            else if (!low && f.floor === GROUND + 1 && f.path < 1.35 && !under) mark[i] |= 8;
            if (under && f.path < 1.35) mark[i] |= 16;
            if (f.path < 3.2) mark[i] |= 64;
            if (!low) { if (swamp && !bare) mark[i] |= 2; continue; }   // (the wood goes on over its hills)
            if (!bare && this._biome(c, r) === WASTES && this._ravine(c, r) + small.reduce((m, n) => Math.max(m, 1.6 * ((n.r || 9) + 7 - Math.hypot(c - n.x, r - n.y))), 0) < 0 && this._chasm(c, r)) {
                if (f.path < RAVINE.SPAN + 0.9 * g.hillDetailNoise.get(c * 0.17 + 20, r * 0.17 + 20)) { span[i] = 1; mark[i] |= 4; }
                else { lv[i] = 0; mark[i] = 0; deep = true; continue; }
            }
            if (swamp && !bare && !(mark[i] & 1) && !(hill && this._byKnoll(lv, x, y, W))) {
                // (drier towards a path and about a place)
                const n = this._mire(c, r) - 0.6 * Math.max(0, 1 - f.path / 6) - small.reduce((m, q) => Math.max(m, 1 - Math.hypot(c - q.x, r - q.y) / ((q.r || 9) + 5)), 0);
                if (n > MIRE.WET && this._chasm(c, r)) { lv[i] = n > MIRE.DEEP ? 0 : 1; mark[i] = 0; bog[i] = 1; continue; }
                if (n + 0.3 * g.hillDetailNoise.get(c * 0.13 + 670, r * 0.17 + 670) > MIRE.MUD || g.hillDetailNoise.get(c * 0.09 + 690, r * 0.12 + 690) > MIRE.SPLASH) { lv[i] = 1; if (f.path > 3.4) mark[i] |= f.path < 11 ? 34 : 2; continue; }   // (trees stand in its mud too)
            }
            const wet = f.water;
            const sheer = ((wet < 3 && this._biome(c, r) !== 'SNOWY_MOUNTAINS') || this._coast(c, r, 6)) && !bare && f.path > 3 && g.ocean && g.ocean.sheer(c, r) > 0.5;   // (the snow's lakes are ice)
            if (sheer) shore[i] = 1;
            if (wet > 1.3 && !bare && !sheer && !this._coast(c, r, 3) && (this._borderIn(c, r, 1) || this._borderIn(c, r, 2))) { lv[i] = 1; continue; }
            if (wet < 0 && edgeOk && !bare) { lv[i] = f.path < 1.35 && wet >= -4 ? 1 : 0; wetAt[i] = lv[i] ? 0 : 1; continue; }
            if (wet < 1.3 && !bare && !sheer) { lv[i] = 1; continue; }
            if (mark[i] & 1) { lv[i] = 1; continue; }
            if ((f.m > 0.4 || (swamp && f.path > 3.4)) && !bare) mark[i] |= f.path < 11 ? 34 : 2;
        }
        yield;
        if (deep) this._brinks(lv, mark, span, wetAt, W);
        this._bluffs(lv, mark, wetAt, shore, W);
        const s = { x0, y0, W, lv, face, mark, span, bog, stairs, caves: new Set(caves), passes, things: this._things(small, x0, y0, W), small: [...small, ...[...edges].flatMap((e) => this._wayside(e))], camps: null };
        for (const k of this._sheets.keys()) { if (this._sheets.size < KEPT) break; this._sheets.delete(k); }   // (the ones longest unused, never all at once)
        this._sheets.set(key, s);
        return s;
    }
    /* cells from the brink of the nearest ravine there would be, about, below 0 in it */
    _ravine(c, r) {
        const g = this.gen, N = g.hillDetailNoise, { RUN: f, HALF: [a, b], STEEP } = RAVINE, ox = g.offsetX + 900, oy = g.offsetY + 900;
        const x = c + 9 * N.get(c * 0.022 + 210, r * 0.022 + 210), y = r + 9 * N.get(c * 0.022 + 260, r * 0.022 + 260), at = (u, v) => g.hillNoise.get(u * f + ox, v * f + oy);
        const n = at(x, y), slope = Math.max(STEEP, Math.hypot(at(x + 2, y) - n, at(x, y + 2) - n) / 2);
        const half = a + b * g.hillNoise.get(c * f * 0.7 + ox + 400, r * f * 0.7 + oy + 400);   // (it narrows, closes and opens again as it runs)
        return Math.abs(n) / slope - half + 2.6 * N.get(c * 0.075 + 310, r * 0.075 + 310) + 1.1 * N.get(c * 0.19 + 340, r * 0.19 + 340);
    }
    /* ---- the forest's low hills (KNOLL) ---- */
    _knollsIn(c0, r0, c1, r1) {
        const [w, h] = KNOLL.PLOT, out = [];
        for (let gy = Math.floor(r0 / h); gy <= Math.floor(r1 / h); gy++) for (let gx = Math.floor(c0 / w) - 1; gx <= Math.floor(c1 / w); gx++) {
            const key = gx + ',' + gy;
            let n = this._knolls.get(key);
            if (n === undefined) { if (this._knolls.size > 4000) this._knolls.clear(); this._knolls.set(key, (n = this._knoll(gx, gy))); }
            if (n && n.box[0] < c1 && n.box[2] >= c0 && n.box[1] < r1 && n.box[3] >= r0) out.push(n);
        }
        return out;
    }
    /* the hill of a plot: { x, y, a, b (half its width and depth), inner: [a, b] or null, ramps, box }, or null */
    _knoll(gx, gy) {
        const [w, h] = KNOLL.PLOT, x0 = gx * w + Math.floor(this._h(gy, 3, 210) * w), y0 = gy * h;   // (each row of plots begins elsewhere)
        if (![[0, 0], [w, 0], [0, h], [w, h], [w >> 1, h >> 1]].some(([x, y]) => this._biome(x0 + x, y0 + y) === FOREST)) return null;
        const town = paludisPlan(), T = town && town.box;
        for (let i = 0; i < KNOLL.TRIES; i++) {
            const H = (s) => this._h(gx, gy, 220 + i * 10 + s), [a, b] = KNOLL.HALF[Math.min(KNOLL.HALF.length - 1, Math.floor(i * KNOLL.HALF.length / KNOLL.TRIES + 2 * H(0)))];
            const inner = a >= 16 && b >= 12 ? KNOLL.INNER : null, across = !inner && b >= 9 && H(3) < 0.5;   // (its stairs: on its west and east, or on its south and north)
            const A = a + (across ? KNOLL.OUT : KNOLL.BY), B = b + (across ? KNOLL.BY : KNOLL.OUT), x = x0 + A + Math.floor(H(1) * (w - 2 * A)), y = y0 + B + Math.floor(H(2) * (h - 2 * B)), box = [x - A, y - B, x + A, y + B];
            if (T && box[0] <= T[2] + 2 && box[2] >= T[0] - 2 && box[1] <= T[3] + 2 && box[3] >= T[1] - 2) continue;
            if (!this._openTo(box)) continue;
            const ramps = across ? [ramp(x - a, y, 'E', GROUND), ramp(x + a, y, 'W', GROUND)] : [ramp(x + Math.round((H(4) - 0.5) * (a - 6)), y + b, 'N', GROUND), ramp(x + Math.round((H(5) - 0.5) * (a - 6)), y - b, 'S', GROUND)];
            if (inner) ramps.push(H(6) < 0.5 ? ramp(x - inner[0], y, 'E', GROUND + 1) : ramp(x + inner[0], y, 'W', GROUND + 1));
            return { x, y, a, b, inner, ramps, box };
        }
        return null;
    }
    /* how many levels up a cell of one is: an oval with flat sides, each of its corners cut as it likes (its edges on whole blocks, as all rock's are) */
    _knollAt(n, c, r) {
        const u = Math.floor((c - n.x) / BW) * BW + BW / 2, v = Math.floor((r - n.y) / BH) * BH + BH / 2, k = 2.1 + 1.6 * this._h(n.x + (u > 0 ? 1 : 0), n.y + (v > 0 ? 1 : 0), 211);
        const within = (a, b) => Math.abs(u) < a && Math.abs(v) < b && (Math.abs(u) / a) ** k + (Math.abs(v) / b) ** k < 1;
        return n.inner && within(...n.inner) ? 2 : within(n.a, n.b) ? 1 : 0;
    }
    /* forest all through, and nothing in it or by it: no path, no place, no river, nothing built */
    _openTo([c0, r0, c1, r1]) {
        const C = LAND.CELL, x = (c0 + c1) >> 1, y = (r0 + r1) >> 1;
        for (const [c, r] of [[x, y], [c0 - 6, r0 - 6], [c1 + 6, r0 - 6], [c0 - 6, r1 + 6], [c1 + 6, r1 + 6], [x, r0 - 6], [x, r1 + 6], [c0 - 6, y], [c1 + 6, y]]) if (this._biome(c, r) !== FOREST || this._coast(c, r, 9) || this.glacier(c, r)) return false;
        if (this._built(x, y, 30)) return false;
        const near = this._near(Math.floor(x / C), Math.floor(y / C)), places = [...near.nodes, ...[...near.edges].flatMap((e) => e.spurs.map((s) => s.n))];
        for (const n of places) { const d = (n.r || 9) + 2; if (n.x + d > c0 && n.x - d < c1 && n.y + d > r0 && n.y - d < r1) return false; }
        for (let r = r0; r <= r1; r += 3) for (let c = c0; c <= c1; c += 3) { const f = this._field(c, r, this._near(Math.floor(c / C), Math.floor(r / C))); if (f.path < 4.5 || f.water < 5) return false; }
        return true;
    }
    /* is a cell the swamp's low ground, moss or mud, with more of it on every side? */
    mireAt(c, r) {
        const [s, i] = this._cell(c, r);
        if (!(s.mark[i] & 2) || s.lv[i] > GROUND) return false;
        for (const d of [-s.W - 1, -s.W, -s.W + 1, -1, 0, 1, s.W - 1, s.W, s.W + 1]) if (s.lv[i + d] < 1 || s.lv[i + d] > GROUND || s.bog[i + d]) return false;
        return this._biome(c, r) === FOREST && !this._borderIn(c, r, 1);
    }
    /* is a cell at the foot of one? (no bog there, and no mud) */
    _byKnoll(lv, x, y, W) {
        for (let v = Math.max(0, y - 2); v <= Math.min(W - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(W - 1, x + 2); u++) if (lv[v * W + u] > GROUND) return true;
        return false;
    }
    /* when a town has been built since (Vicus Paludis): the ground is worked out again, without the hills that stood there */
    resettle() { this._knolls.clear(); this._sheets.clear(); this._last = null; }
    /* how wet the swamp would be at a cell: MIRE */
    _mire(c, r) { const N = this.gen.hillDetailNoise, f = MIRE.RUN; return N.get(c * f + 610, r * f * 1.3 + 610) + 0.3 * N.get(c * f * 3.1 + 640, r * f * 3.1 + 640); }
    bogAt(c, r) { const [s, i] = this._cell(c, r); return s.bog[i] === 1; }
    /* may the ground fall away here, or lie under a bog? (well inside its land, clear of the glass, the sea, the rivers and all that is built) */
    _chasm(c, r) {
        const g = this.gen;
        return !this._borderIn(c, r, 6) && !this._coast(c, r, 9) && ![[-6, 0], [6, 0], [0, -6], [0, 6]].some(([x, y]) => g.glass.has(c + x, r + y)) && !this._built(c, r, 8);
    }
    /* no slivers of ground between two ravines and none of ravine, a cell or two across */
    _brinks(lv, mark, span, wetAt, W) {
        const deep = (i) => lv[i] === 0 && !wetAt[i];
        for (let pass = 0; pass < 3; pass++) for (let y = 2; y < W - 2; y++) for (let x = 2; x < W - 2; x++) {
            const i = y * W + x;
            if (deep(i)) { if ((!deep(i - 1) && !deep(i + 1)) || (!deep(i - W) && !deep(i + W)) || (!deep(i - W) && !deep(i + 2 * W))) { lv[i] = GROUND; mark[i] = 4; } }
            else if (lv[i] <= GROUND && !span[i] && !(mark[i] & 77) && ((deep(i - 1) && deep(i + 1)) || (deep(i - W) && deep(i + W)))) lv[i] = mark[i] = 0;
        }
    }
    /* a cell of a ravine; a cell of a natural bridge over one */
    ravineAt(c, r) { if (this._ravine(c, r) > 3) return false; const [s, i] = this._cell(c, r); return s.lv[i] === 0; }
    spanAt(c, r) { const [s, i] = this._cell(c, r); return s.span[i] === 1; }
    /* Where the grass runs out over water as a bluff (mark 128): the land's last cells there, all but those with no room below for their face, and no scrap of
       one shorter than BLUFF_RUN. What is left of the water's edge is a shore of dirt. */
    _bluffs(lv, mark, wetAt, shore, W) {
        const D8 = [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1], edge = [], is = new Uint8Array(W * W);
        // no spits and no notches one cell wide along it
        for (let pass = 0; pass < 2; pass++) for (let y = 2; y < W - 2; y++) for (let x = 2; x < W - 2; x++) {
            const i = y * W + x;
            if (shore[i] === 2 || lv[i] > GROUND || mark[i] & 77) continue;
            if (!wetAt[i] && shore[i] && lv[i] === GROUND && ((wetAt[i - W] && wetAt[i + W]) || (wetAt[i - 1] && wetAt[i + 1]))) {
                if (shore[i - W] === 2 || shore[i + W] === 2 || shore[i - 1] === 2 || shore[i + 1] === 2) shore[i] = 0;   // (what is left of them at sea is no bluff: its water ends where its biome does)
                else { lv[i] = 0; wetAt[i] = 1; }
            }
            else if (wetAt[i] && ((shore[i - W] === 1 && !wetAt[i - W] && !wetAt[i + W]) || (shore[i - 1] === 1 && !wetAt[i - 1] && !wetAt[i + 1]))) { lv[i] = GROUND; wetAt[i] = 0; shore[i] = 1; }
        }
        for (let y = 1; y < W - 2; y++) for (let x = 1; x < W - 1; x++) {
            const i = y * W + x;
            if (wetAt[i] || shore[i] === 2 || lv[i] > GROUND || lv[i] < 1 || !D8.some((d) => wetAt[i + d])) continue;
            edge.push(i);
            // (a cell that only a corner of the water touches goes with the ones beside it)
            const D4 = [i - W, i + 1, i + W, i - 1], corner = !D4.some((k) => wetAt[k]);
            if (corner && !shore[i] && !(mark[i] & 5) && D4.some((k) => shore[k] === 1 && lv[k] === GROUND && D8.some((d) => wetAt[k + d]))) { lv[i] = GROUND; shore[i] = 1; }
            // (no rock over water a cell wide, nor on a side a cell long with a slope at both its ends)
            const slope = (k) => !wetAt[k] && shore[k] !== 1, end = (d, a) => !wetAt[i + a] && (slope(i + a) || slope(i + a + d));
            const inlet = [[-W, 1], [W, 1], [-1, W], [1, W]].some(([d, a]) => wetAt[i + d] && ((!wetAt[i + d - a] && !wetAt[i + d + a]) || (end(d, a) && end(d, -a))));
            if (shore[i] && lv[i] === GROUND && !inlet && !(wetAt[i + W] && !wetAt[i + 2 * W])) is[i] = 1;
        }
        const seen = new Uint8Array(W * W);
        for (const i of edge) if (is[i] && !seen[i]) {
            const run = [i]; seen[i] = 1;   // (side by side: cells that only touch at a corner are two)
            let cut = false;   // (one that leaves the sheet is as long as it likes)
            for (let k = 0; k < run.length; k++) {
                const x = run[k] % W, y = (run[k] - x) / W;
                if (x < 2 || y < 2 || x > W - 3 || y > W - 4) cut = true;
                for (const d of [-W, 1, W, -1]) if (is[run[k] + d] && !seen[run[k] + d]) { seen[run[k] + d] = 1; run.push(run[k] + d); }
            }
            if (!cut && run.length < BLUFF_RUN) for (const k of run) is[k] = 0;
        }
        for (const i of edge) { if (is[i]) mark[i] = (mark[i] & ~34) | 128; else if (!(mark[i] & 4)) lv[i] = 1; }
        // behind it grass, not the bare strip that runs where two lands meet
        const lies = new Uint8Array(W * W);
        for (const i of edge) lies[i] = 1;
        for (const i of edge) if (is[i]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            const k = i + dy * W + dx;
            if (k >= 0 && k < W * W && lv[k] === 1 && !lies[k] && !wetAt[k] && shore[k] !== 2 && !(mark[k] & 5)) lv[k] = GROUND;
        }
    }
    /* a bluff over water: its last cell of land; `face`: the ones whose rock is seen, over water to the south (nobody stands on those) */
    bluffAt(c, r) { const [s, i] = this._cell(c, r); return (s.mark[i] & 128) !== 0; }
    bluffFace(c, r) { return this.bluffAt(c, r) && this._water(c, r + 1); }
    _water(c, r) { const v = this.levelAt(c, r); return v === 0 || (v === 1 && this._biome(c, r) === SEA); }
    /* is there a bluff's edge between two cells side by side? (over the sea's shallows, which are walked in) */
    bluffBars(c, r, c1, r1) { return (this.bluffAt(c, r) && this._water(c1, r1)) || (this.bluffAt(c1, r1) && this._water(c, r)); }
    /* is the sea or a river within d cells? (none of the strips that run where two other lands meet) */
    _coast(c, r, d) { return !!this.gen.ocean && this.gen.ocean.at(c, r) > -d - 4; }
    _borderIn(c, r, d) {
        const id = this._biome(c, r);
        return this._biome(c - d, r) !== id || this._biome(c + d, r) !== id || this._biome(c, r - d) !== id || this._biome(c, r + d) !== id;
    }
    _cell(c, r) {
        const sx = Math.floor(c / SHEET), sy = Math.floor(r / SHEET), s = this._last && this._last[0] === sx && this._last[1] === sy ? this._last[2] : this._sheet(sx, sy);
        this._last = [sx, sy, s];
        return [s, (r - s.y0) * s.W + c - s.x0];
    }
    /* could a cell be water of a place's lake, or right beside it? (quick: the ground itself is not worked out for it) */
    nearLake(c, r) {
        for (let gy = Math.floor((r - 45) / LAND.CELL); gy <= Math.floor((r + 45) / LAND.CELL); gy++) for (let gx = Math.floor((c - 45) / LAND.CELL); gx <= Math.floor((c + 45) / LAND.CELL); gx++) {
            const { lake } = this.node(gx, gy);
            if (lake && Math.hypot(c - lake.x, r - lake.y) < 1.2 * Math.max(lake.a, lake.b) + 12) return true;
        }
        return false;
    }
    /* the row of the glacier's south face a cell is, from the top (0 .. GLACIER.FACE - 1), or -1 */
    sheerAt(c, r) { const [s, i] = this._cell(c, r); return s.face ? s.face[i] : -1; }
    levelAt(c, r) { const [s, i] = this._cell(c, r); return s.lv[i]; }
    /* the path where it runs on high ground (on the low ground it is dirt) */
    pathAt(c, r) { const [s, i] = this._cell(c, r); return (s.mark[i] & 8) !== 0; }
    /* on the path, high or low, or right beside it */
    onPath(c, r) { const [s, i] = this._cell(c, r); return (s.mark[i] & 9) !== 0; }
    stairAt(c, r) { const [s] = this._cell(c, r); return s.stairs.find((q) => c >= q.ox && c < q.ox + q.w && r >= q.oy && r < q.oy + q.h) || null; }
    /* ---- what stands on it ---- */
    /* the things the places of a sheet are there for: cell -> id */
    _things(places, x0, y0, W) {
        const out = new Map();
        for (const n of places) {
            if (n.x < x0 - 20 || n.x > x0 + W + 20 || n.y < y0 - 20 || n.y > y0 + W + 20) continue;
            const H = (s) => this._h(n.x, n.y, 60 + s), set = (dx, dy, id) => out.set((n.x + dx) + ',' + (n.y + dy), id), ores = ORES[n.biome] || ORES.PLAINS;
            const rocks = n.biome === 'CRATERS' ? CRATER_ROCKS : n.biome === WASTES ? ['WASTES_BOULDER_1', 'WASTES_BOULDER_2'] : n.biome === FOREST ? ['SWAMP_BOULDER_1', 'SWAMP_BOULDER_2'] : n.biome === 'SNOWY_MOUNTAINS' ? ['SNOWY_BOULDER_1', 'SNOWY_BOULDER_2'] : ['BOULDER_1', 'BOULDER_2'];
            const ring = (count, from, to, pool, salt, left = 0) => {   // `count` of a pool round the middle, none in front of it (`left`: a wide thing's anchor is this far from its middle)
                for (let i = 0; i < count; i++) {
                    const a = (i + 0.6 * H(salt + i)) / count * 2 * Math.PI, d = from + (to - from) * H(salt + 20 + i);
                    set(Math.round(Math.cos(a) * d) + left, Math.round(Math.sin(a) * d * 0.85), pool[Math.floor(H(salt + 40 + i) * pool.length)]);
                }
            };
            const kind = n.hold || n.kind;
            if (kind === 'QUARRY') { ring(9, 5, 10, ores, 100); ring(6, 7, 11, rocks, 200); }
            else if (kind === 'ORE') { ring(4, 2, 5, ores, 100); ring(2, 4, 6, rocks, 200); }
            else if (kind === 'CHEST') { set(0, -2, 'WOODEN_CHEST'); ring(3, 4, 6, rocks, 200); }
            else if (kind === 'HANDS') { set(-1, -2, 'GLASS_HANDS'); ring(4, 4, 8, rocks, 200); }
            else if (kind === 'OBELISK') set(-1, 0, 'STRANGE_OBELISK');
            else if (kind === 'HERBS') ring(7, 1, 5, HERBS, 100);
            else if (kind === 'GROVE') { set(-1, 0, 'STRANGE_OBELISK'); ring(8, 3, 9, HERBS, 100); }
            else if (kind === 'MEADOW') { ring(12, 4, 17, FLOWERS, 100); ring(5, 4, 16, HERBS, 200); }
            else if (kind === 'SUMMIT') { set(0, -2, 'WOODEN_CHEST'); set(H(1) < 0.5 ? -4 : 4, -3, rocks[0]); }
            else if (n.cave && n._cleara === false) { ring(4, 2, 5, ores, 100); }
            else if (kind === 'CRATER') {   // the stones that made it, by its pool, and what is left of the trees
                const inner = (n.lake.a + n.lake.b) / 2 + 4, many = n.r / 25;
                ring(Math.round(3 * many), inner, inner + 4, ['METEORITE_ROCK_1', 'METEORITE_ROCK_2'], 100);
                ring(Math.round(9 * many * many), inner + 1, n.r - 3, ['DEAD_TREE'], 200);
                ring(Math.round(6 * many), inner + 2, n.r - 2, CRATER_ROCKS, 400);
            } else if (kind === 'BONES' && n.biome === 'CRATERS') ring(5, 2, 6, ['BONE_PILE'], 100);
            else if (kind === 'BONES' && n.biome === WASTES) { ring(6, 2, 7, ['BONE_PILE'], 100); set(-1, -2, 'DEAD_TREE'); }
            else if (kind === 'PUPPETS') ring(n.gx === undefined ? 3 : 5, n.gx === undefined ? 6 : 8, n.gx === undefined ? 7 : 11, ['MARIONETTE_TREE'], 100, -2);
            else if (kind === 'RING') { ring(7, 8, 10, ['DEAD_TREE'], 100); set(-1, 0, H(2) < 0.3 ? 'STRANGE_OBELISK' : 'BONE_PILE'); }
            else if (kind === 'BONES') ring(4, n.gx === undefined ? 6 : 8, n.gx === undefined ? 8 : 11, ['BONE_PILE', 'DESERT_SKULL'], 100);   // (round the great skeleton: siteNear)
        }
        return out;
    }
    /* The camps and wrecks of a sheet: cell -> an id, or null where the ground is kept clear for them (worked out the first time something asks what stands there).
       Each lies wholly in the sheet its place is in, so no other sheet is ever worked out for it. */
    _campsOf(s) {
        if (s.camps) return s.camps;
        s.camps = new Map();
        s.stood = [];
        s.taken = s.small.filter((n) => STRUCTURE[n.kind]);
        for (const n of s.small) {
            if (n.x < s.x0 + PAD || n.x >= s.x0 + PAD + SHEET || n.y < s.y0 + PAD || n.y >= s.y0 + PAD + SHEET) continue;
            for (const what of ['_wreck', '_camp']) {
                const camp = this[what](n, s);
                if (!camp) continue;
                for (const [k, id] of camp.cells) s.camps.set(k, id);
                s.stood.push({ ...camp, at: n });
            }
        }
        return s.camps;
    }
    /** The carriage come to grief at the crossroads of a square of the plan (_wreck): the cell it is anchored on, [col, row], or null where there is none.
     *  In steps: the ground it stands on may have to be worked out first. */
    *wreckSteps(gx, gy) {
        const n = this.node(gx, gy);
        if (n.biome !== 'PLAINS' || n.hold || !CAMPS.CROSSED.includes(n.kind) || !this._ways3(n) || this._h(n.x, n.y, 740) >= CAMPS.WRECK) return null;   // (most squares are ruled out by that alone)
        const sx = Math.floor(n.x / SHEET), sy = Math.floor(n.y / SHEET);
        yield;
        if (!this._sheets.has(sx * 65536 + sy)) yield* this._sheetSteps(sx, sy);
        const s = this._sheet(sx, sy);
        this._campsOf(s);
        const at = s.stood.find((o) => o.kind === 'WRECK' && o.at.x === n.x && o.at.y === n.y);
        return at ? [at.x, at.y] : null;
    }
    /* the stretches of a route as places a camp can stand at: the points beside its path, about each of CAMPS.WAYS */
    _wayside(e) {
        if (e.wayside) return e.wayside;
        return (e.wayside = CAMPS.WAYS.map((u0) => {
            const [x, y] = e.at(u0).map(Math.round), spots = [], m = this._h(x, y, 690) < 0.5 ? 1 : -1;
            for (const u of [u0, u0 - 0.05, u0 + 0.05]) for (const side of [m, -m]) for (const d of [5, 8]) {
                const p = e.at(u), a = e.at(u - 0.05), b = e.at(u + 0.05), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
                spots.push([Math.round(p[0] - ((b[1] - a[1]) / l) * d * side) - x, Math.round(p[1] + ((b[0] - a[0]) / l) * d * side) - y]);
            }
            return { x, y, kind: 'WAY', biome: e.biome, spots };
        }));
    }
    /* how many ways meet at a place */
    _ways3(n) { return n.gx !== undefined && [this.joined(n.gx, n.gy, 0), this.joined(n.gx, n.gy, 1), this.joined(n.gx - 1, n.gy, 0), this.joined(n.gx, n.gy - 1, 1)].filter(Boolean).length >= 3; }
    /* the carriage that came to grief at a crossroads of the plains (CAMPS.WRECK), beside where the ways meet; as _camp */
    _wreck(n, s) {
        if (n.biome !== 'PLAINS' || n.hold || !CAMPS.CROSSED.includes(n.kind) || !this._ways3(n)) return null;
        const H = (q) => this._h(n.x, n.y, 740 + q), m = H(1) < 0.5 ? 1 : -1;
        if (H(0) >= CAMPS.WRECK) return null;
        for (const d of [4, 6, 8, 10, 12]) for (const [dx, dy] of [[m, -1], [-m, -1], [m, 1], [-m, 1], [m, 0], [-m, 0]]) {
            const x = Math.round(n.x + dx * d - 1), y = Math.round(n.y + dy * d * 0.7 + 1), cells = this._pitch(n, 'WRECK', x, y, 1, H, s);
            if (cells) return { kind: 'WRECK', x, y, cells };
        }
        return null;
    }
    /* The camp of a place (CAMPS): { kind, x, y, cells: Map of "c,r" -> id or null }, or null. The first spot round its middle with level open ground under all of
       it, no path and nothing that matters in the way; where the kind it rolled has no room, a smaller one. */
    _camp(n, s) {
        const H = (q) => this._h(n.x, n.y, 700 + q), share = n.hold ? 0 : CAMPS.IN[n.kind] || 0;
        if (!CAMPS.TENT[n.biome] || H(0) >= share) return null;
        const plains = n.biome === 'PLAINS', roll = n.kind === 'CHEST' || n.kind === 'CAMP' ? 'CAMP' : this._pick(CAMPS.KINDS, H(1)), first = plains && roll === 'FIRE' ? 'CAMP' : roll, m = H(2) < 0.5 ? 1 : -1, spur = n.gx === undefined;
        const spots = n.spots || (spur ? [[0, 0], [0, 2], [-3, 0], [3, 0], [-2, 3], [2, 3], [-3, -3], [3, -3]] : [[-7, 1], [7, 1], [-7, 6], [7, 6], [0, 6], [-8, -4], [8, -4], [-5, 3], [5, 3]]).map(([x, y]) => [x * m, y]);
        for (const kind of [...new Set([first, ...(first === 'CAMP' ? ['SNUG'] : []), ...(plains ? [] : ['FIRE']), 'STORES'])]) for (const [dx, dy] of spots) for (const way of [m, -m]) {
            const cells = this._pitch(n, kind, n.x + dx, n.y + dy, way, H, s);
            if (cells) return { kind, x: n.x + dx, y: n.y + dy, cells };
        }
        return null;
    }
    /* a camp of a kind set out round (x, y), `way` 1 or -1: which side its tent is on. Null where it does not fit */
    _pitch(n, kind, x, y, way, H, s) {
        const out = new Map(), need = [], tent = CAMPS.TENT[n.biome], seat = CAMPS.SEAT[n.biome];
        const put = (dx, dy, id) => { out.set((x + dx * way) + ',' + (y + dy), id); need.push([x + dx * way, y + dy]); };
        const plains = n.biome === 'PLAINS', felled = plains && (kind === 'CAMP' || kind === 'SNUG'), store = (dx, dy, i) => put(dx, dy, plains && i < 2 && kind !== 'STORES' ? 'BARREL' : CAMPS.STORES[Math.floor(H(20 + i) * CAMPS.STORES.length)]);
        if (kind === 'WRECK') {
            for (let r = y - 2; r <= y; r++) for (let c = x; c < x + 2; c++) { out.set(c + ',' + r, null); need.push([c, r]); }
            out.set(x + ',' + y, 'RUINED_CARRIAGE');
        } else if (kind === 'CAMP') {
            const x0 = way > 0 ? x - 6 : x + 2;   // (a tent's anchor is its bottom left cell, whichever side it stands on; its doorway the middle one)
            for (let r = y - 4; r <= y - 1; r++) for (let c = x0; c < x0 + 5; c++) { out.set(c + ',' + r, null); need.push([c, r]); }
            for (let c = x0 + 1; c < x0 + 4; c++) need.push([c, y]);
            out.set(x0 + ',' + (y - 1), tent); out.set((x0 + 2) + ',' + (y - 1), tent + '_DOOR');
            put(1, 1, 'CAMPFIRE');
            if (seat) { put(3, 1, seat); if (H(3) < 0.5) put(1, 3, seat); }
            store(4, -1, 0); store(5, -1, 1); if (H(4) < 0.6) store(5, 0, 2);
        } else if (kind === 'SNUG') {   // (the same with less room: the fire before the tent's door, the stores against its side)
            for (let r = y - 5; r <= y - 2; r++) for (let c = x - 2; c <= x + 2; c++) { out.set(c + ',' + r, null); need.push([c, r]); }
            need.push([x, y - 1]);
            out.set((x - 2) + ',' + (y - 2), tent); out.set(x + ',' + (y - 2), tent + '_DOOR');
            put(-2, 1, 'CAMPFIRE');
            if (seat && H(3) < 0.7) put(0, 2, seat);
            store(2, 0, 0); if (plains || H(4) < 0.6) store(3, 0, 1);
        } else if (kind === 'FIRE') {
            put(0, 0, 'CAMPFIRE');
            if (seat) { put(2, 0, seat); if (H(3) < 0.6) put(-1, 2, seat); }
            if (H(4) < 0.6) store(-2, -1, 0);
        } else {
            store(0, 0, 0); store(1, 0, 1); if (H(3) < 0.7) store(3, 1, 2); if (H(4) < 0.5) store(-1, 1, 3);
        }
        for (const [c, r] of need) {
            const lo = PAD + 2, cx = c - s.x0, cy = r - s.y0, hi = PAD + SHEET - 3;
            if (cx < lo || cy < lo || cx > hi || cy > hi) return null;
            if (s.camps.has(c + ',' + r) || s.taken.some((q) => Math.max(Math.abs(c - q.x), Math.abs(r - q.y)) < q.r + (q.kind === 'TOWN' ? 25 : 8))) return null;
            const i = cy * s.W + cx, id = s.things.get(c + ',' + r);
            if (s.mark[i] & (1 | (felled ? 0 : 2) | 8 | 16 | 128) || (s.face && s.face[i] >= 0) || (id && !STREWN.test(id)) || this.stairAt(c, r) || s.passes.some((q) => nearPass(q, c, r)) || this._borderIn(c, r, 2)) return null;
            for (let y1 = r - 1; y1 <= r + 1; y1++) for (let x1 = c - 1; x1 <= c + 1; x1++) if (s.lv[(y1 - s.y0) * s.W + x1 - s.x0] !== GROUND) return null;   // (nothing stands on the edge of a floor)
        }
        // (and nothing growing against it: a tree's trunk is wider than its cell. A tent of the plains may stand in a wood, its trees cut down for it: none in front, whose crown would hide it)
        for (const [c, r] of need) for (let y1 = r - 1; y1 <= r + (felled ? 4 : 1); y1++) for (let x1 = c - 2; x1 <= c + 2; x1++) {
            const k = x1 + ',' + y1;
            if (!out.has(k) && !s.things.has(k)) out.set(k, null);
        }
        return out;
    }
    /* what stands on a cell of the ground: an id, null for nothing, undefined where the land has no say */
    thingAt(c, r, biome) {
        const id = this._thingAt(c, r, biome);
        return id === 'MARIONETTE_TREE' && this._h(c, r, 191) < MIRE.WAKES ? 'AWAKE_MARIONETTE_TREE' : id;   // (one of the hanged is not dead)
    }
    _thingAt(c, r, biome) {
        const [s, i] = this._cell(c, r), id = s.things.get(c + ',' + r), mark = s.mark[i];
        if (s.face && s.face[i] >= 0) return null;   // (nothing grows on a sheer wall)
        const camp = this._campsOf(s).get(c + ',' + r);
        if (camp !== undefined) return camp;
        if (id === 'MARIONETTE_TREE') return [0, 1, 2, 3, 4].every((k) => { const [q, j] = this._cell(c + k, r); return (q.lv[j] === s.lv[i] || (q.lv[j] + s.lv[i] === 1 + GROUND)) && (q.lv[j] >= GROUND || (q.lv[j] === 1 && !q.bog[j])) && !(q.mark[j] & 9); }) ? id : null;   // (as wide as it stands: _hangingTree)
        if (id) return STREWN.test(id) && (mark & 1 || s.mark[i + 1] & 1 || (/_TREE$/.test(id) && (s.lv[i + 1] !== GROUND || s.mark[i + 2] & 1))) ? null : id;   // (none of a place's rocks and ore on the way into it)
        if (mark & 128) return null;   // (nothing on a bluff's edge)
        if (mark & 8) return null;   // (the path over high ground is kept clear)
        if (!(mark & 2) || !TREE[biome]) return undefined;
        if (OPEN[biome]) { const t = this._openWood(c, r, OPEN[biome]); return t === undefined ? this._floor(c, r) : t; }
        const a = this._stem(c, r);
        return a ? (a[0] === c && a[1] === r ? TREE[biome] : null) : this._floor(c, r) || null;
    }
    /* The spires of broken rock that stand about in a crater (their pictures: MapObjectDefinitions CRATER_CRAG_, `size` [w, h] by id): the id on the anchor of one, null
       on the other cells it keeps clear, undefined where none is near */
    cragAt(c, r, size) {
        for (const n of this._near(Math.floor(c / LAND.CELL), Math.floor(r / LAND.CELL)).nodes) {
            if (n.kind !== 'CRATER' || Math.abs(c - n.x) > n.r + 10 || Math.abs(r - n.y) > n.r + 10) continue;
            for (const q of n.crags || this._crags(n, size)) if (c >= q.x - 1 && c <= q.x + q.w && r > q.y - q.h && r <= q.y + 1) return c === q.x && r === q.y ? q.id : null;
        }
        return undefined;
    }
    _crags(n, size) {
        const H = (s) => this._h(n.x, n.y, 500 + s), inner = (n.lake.a + n.lake.b) / 2 + 5, many = Math.round((n.r * n.r) / 150);
        n.crags = [];
        for (let i = 0; i < many; i++) {
            const a = (i + 0.7 * H(i)) / many * 2 * Math.PI * 1.618, d = inner + (n.r - 2 - inner) * Math.sqrt(H(40 + i)), id = CRATER.CRAGS[Math.floor(H(80 + i) * CRATER.CRAGS.length)], [w, h] = size(id);
            const x = Math.round(n.x + Math.cos(a) * d - w / 2), y = Math.round(n.y + Math.sin(a) * d * 0.95);
            if (n.crags.some((q) => x < q.x + q.w + 3 && x + w + 3 > q.x && y < q.y + 4 && y > q.y - 4)) continue;
            let ok = true;   // (its feet and the ground round them level, and clear of the paths)
            for (let r = y - 2; r <= y + 1 && ok; r++) for (let c = x - 1; c <= x + w; c++) { const [s, k] = this._cell(c, r); if (s.lv[k] !== GROUND || s.mark[k] & 69) { ok = false; break; } }
            if (ok) n.crags.push({ id, x, y, w, h });
        }
        return n.crags;
    }
    /* what lies on a wood's floor between its trees: sticks they have dropped, and stones, more of both in some parts than in others */
    _floor(c, r) {
        const g = this.gen, much = 1 + 1.6 * g.clearingNoise.get(c * 0.09 + g.offsetX + 60, r * 0.09 + g.offsetY + 60), roll = this._h(c, r, 99) / Math.max(0.25, much);
        return roll < FLOOR.STICK ? 'STICK' : roll < FLOOR.STICK + FLOOR.ROCK ? 'SMALL_ROCKS_' + (1 + Math.floor(this._h(c, r, 100) * 3)) : undefined;
    }
    /* A wood stands in rows, one in two, but no row is ruled: every STAND.RUN cells of it hold three trees and one cell of open snow, in another place each
       time (so the trees after it stand a cell along), no two rows' runs begin together, some trees stand a cell further back than their row, and now and
       then one is missing. The anchor of the tree a cell of the wood belongs to: its own row's, or, between two rows, that of the row in front, whose
       boughs hang over it. Null where no tree stands. */
    _stem(c, r) {
        const y = r + (r & 1), run = STAND.RUN, x0 = c + Math.floor(this._h(y, 7, 91) * run), b = Math.floor(x0 / run), k = x0 - b * run;
        const open = Math.floor(this._h(b, y, 92) * (run + 1) / 2) * 2;   // where in the run the open cell is: before, between or after its trees
        if (k === open) return null;
        const x = c - ((k > open ? k - 1 : k) & 1), roll = this._h(x, y, 93);
        if (roll < STAND.GONE) return null;
        const back = roll < STAND.GONE + STAND.BACK ? 1 : 0, wood = (cc, rr) => { const [s, i] = this._cell(cc, rr); return (s.mark[i] & 2) !== 0 && s.lv[i] === GROUND; };
        if (!wood(x, y - back) || !wood(x + 1, y - back) || (back && r === y)) return null;   // (before a tree that stands back the snow is open)
        return [x, y - back];
    }
    /* The plains' woods are open ones, walked through anywhere: a tree or none to every 3 x 2 cells, close together in the copses and along the paths (so a
       path still reads as an avenue), few and far between elsewhere. What else grows on the plains grows between them. */
    _openWood(c, r, trees) {
        const great = trees === OPEN[FOREST], level = great ? Math.max(GROUND, this.levelAt(c, r)) : GROUND;   // (the forest's stand on its hills too, and in its mud)
        const g = this.gen, by = r >> 1, off = trees === OPEN[WASTES] || trees === OPEN[FOREST] ? Math.floor(this._h(by, 3, 94) * 3) : 0, bx = Math.floor((c + off) / 3),   // (out there no two rows' trees stand in line)
             wood = (cc) => { const [s, i] = this._cell(cc, r); return (s.mark[i] & 2) !== 0 && (s.lv[i] === level || (great && level === GROUND && s.lv[i] === 1)); };
        if (great) { const t = this._hangingTree(c, r, wood); if (t !== undefined) return t; }
        const [s, i] = this._cell(c, r), thick = clamp(0.2 + 1.5 * g.clearingNoise.get(c * 0.045 + g.offsetX + 30, r * 0.045 + g.offsetY + 30), 0.07, 0.62) + (s.mark[i] & 32 ? 0.16 : 0);
        if (this._h(bx, by, 95) >= (great ? (level > GROUND ? KNOLL.WOOD : clamp(thick + MIRE.THICK[1], MIRE.THICK[0], MIRE.THICK[2])) : thick)) return undefined;
        const id = trees[Math.floor(this._h(bx, by, 96) * trees.length)], wide = id === 'PINE_TREE' ? 2 : 3;
        const x = bx * 3 - off + (wide === 2 ? Math.floor(this._h(bx, by, 97) * 2) : 0), y = by * 2 + Math.floor(this._h(bx, by, 98) * 2);
        if (r !== y || c < x || c >= x + wide || !wood(x) || !wood(x + wide - 1)) return undefined;
        if (great && this._byGreat(x, y, wide)) return undefined;
        return c === x ? id : null;
    }
    /* The Marionette Forest's great trees, one to a plot of its ground, wherever in it chance puts it: the plot a cell is in ({ hung, x, y }: has it one, and its anchor) */
    _plot(c, r) {
        const [w, h] = MIRE.PLOT, by = Math.floor(r / h), off = Math.floor(this._h(by, 5, 194) * w), bx = Math.floor((c + off) / w), g = this.gen, x0 = bx * w - off, y0 = by * h;
        const thick = clamp(0.35 + 1.3 * g.clearingNoise.get((x0 + w / 2) * 0.045 + g.offsetX + 30, (y0 + h / 2) * 0.045 + g.offsetY + 30), 0.2, 1);
        return { hung: this._h(bx, by, 195) < thick * MIRE.HUNG, x: x0 + 1 + Math.floor(this._h(bx, by, 196) * (w - 5)), y: y0 + 2 + Math.floor(this._h(bx, by, 197) * (h - 2)) };
    }
    /* what of a great tree is on a cell: its id on its anchor, null on the rest of the ground it stands on, undefined elsewhere */
    _hangingTree(c, r, wood) {
        const p = this._plot(c, r);
        if (!p.hung) return undefined;
        if ((r !== p.y && r !== p.y - 1) || c < p.x || c >= p.x + 5) return undefined;
        return c === p.x && r === p.y && wood(p.x) && wood(p.x + 4) && !this._byGreat(c, r, 5, true) ? 'MARIONETTE_TREE' : null;
    }
    /* does a tree `wide` cells wide with its anchor on x, y stand against a great one, of a plot or (`placed`: only those) of a place's ring? */
    _byGreat(x, y, wide, placed = false) {
        for (let r = y - 1; r <= y + 1; r++) {
            for (let c = x - 5; c <= x + wide; c++) if (this._cell(c, r)[0].things.get(c + ',' + r) === 'MARIONETTE_TREE') return true;
            if (!placed) for (const c of [x - 1, x + wide]) { const p = this._plot(c, r); if (p.hung && p.y === r && p.x <= x + wide && p.x + 5 >= x) return true; }
        }
        return false;
    }
    /* a path and its verges: nothing solid is strewn there, so that the way ahead is seen */
    byPath(c, r) { const [s, i] = this._cell(c, r); return (s.mark[i] & 64) !== 0; }
    /* is the cell in a wood, whose trees are set here and nowhere else? */
    woodAt(c, r) { const [s, i] = this._cell(c, r); return (s.mark[i] & 2) !== 0; }
    boughAt(c, r) { const [s, i] = this._cell(c, r); return s.mark[i] & 2 && !OPEN[this.gen.getBiomeAt(c, r).id] ? this._stem(c, r) : null; }
    /* the structure a place in the chunk asks for: { id, x, y } */
    structureIn(cx, cy, size) {
        const x0 = cx * size, y0 = cy * size, near = this._near(Math.floor((x0 + size / 2) / LAND.CELL), Math.floor((y0 + size / 2) / LAND.CELL));
        const here = (n) => n.x >= x0 && n.x < x0 + size && n.y >= y0 && n.y < y0 + size;
        for (const n of near.nodes) if (here(n) && STRUCTURE[n.kind]) return { id: STRUCTURE[n.kind][n.biome], x: n.x, y: n.y };
        for (const e of near.edges) for (const s of e.spurs) if (here(s.n) && STRUCTURE[s.n.kind]) return { id: STRUCTURE[s.n.kind][s.n.biome], x: s.n.x, y: s.n.y };
        return null;
    }
    /* the places of a kind that hold one big thing (the sand castle's ruins, the great skeletons' bones) with their middle in the box */
    placesIn(kind, x0, y0, x1, y1) {
        const C = LAND.CELL, out = [], here = (n) => { if (n.kind === kind && n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1 && !out.includes(n)) out.push(n); };
        for (let gy = Math.floor(y0 / C); gy <= Math.floor(y1 / C); gy++) for (let gx = Math.floor(x0 / C); gx <= Math.floor(x1 / C); gx++) {
            const near = this._near(gx, gy);
            near.nodes.forEach(here);
            for (const e of near.edges) for (const s of e.spurs) here(s.n);
        }
        return out;
    }
    // ---- the bridges over its canyons (BridgeSites asks for them) ----
    passesAt(c, r) { return this._cell(c, r)[0].passes; }
    passesIn(c0, r0, c1, r1) {
        const out = [];
        for (let sy = Math.floor(r0 / SHEET); sy <= Math.floor(r1 / SHEET); sy++) for (let sx = Math.floor(c0 / SHEET); sx <= Math.floor(c1 / SHEET); sx++)
            for (const p of this._sheet(sx, sy).passes) if (p.c0 <= c1 && p.c1 >= c0 && p.r0 <= r1 && p.r1 >= r0 && !out.includes(p)) out.push(p);
        return out;
    }
    clearAt(c, r) { return this.passesAt(c, r).some((p) => nearPass(p, c, r)); }
    dirtUnder(c, r) { const [s, i] = this._cell(c, r); return (s.mark[i] & 16) !== 0; }
    caveAt(a, r) { const [s] = this._cell(a, r); return s.caves.has(a + ',' + r); }
    /* The nearest cave to a cell of those that `fits(anchor col, row)`, worked out a few milliseconds a step (as wreckSteps): [col, row] of its mouth's anchor, or null
       with none within `rings` sheets. */
    *caveSteps(c, r, fits, rings = 7) {
        const sx = Math.floor(c / SHEET), sy = Math.floor(r / SHEET);
        let best = null, far = Infinity;
        for (let k = 0; k <= rings && far > (k - 1) * SHEET; k++) for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x += Math.abs(y) === k || !k ? 1 : 2 * k) {
            const key = (sx + x) * 65536 + sy + y, s = this._sheets.get(key) || (yield* this._sheetSteps(sx + x, sy + y));
            for (const id of s.caves) {
                const at = id.split(',').map(Number), d = Math.hypot(at[0] + 1 - c, at[1] - r);
                if (d >= far) continue;
                yield* this.warmSteps(at[0] - 3, at[1] - 6, at[0] + 6, at[1] + 4);   // (the ground round the mouth, which `fits` looks at, may be the next sheet's)
                if (fits(at[0], at[1])) { best = at; far = d; }
            }
            yield;
        }
        return best;
    }
}
