/* THE OCEAN - where the sea lies in a planned world (landPlan.js), biome OCEAN: few and wide, one to a REGION of the world at most and one always
   within reach of the start (never on it), and the rivers that run from one to the next (rivers.js). The climate gives way to it: no snow lies by its coast
   (`thaws`), and its islands are all plains.

   The whole of it is one field, `at(c, r)`: how many cells out from the land a cell is (below 0 on the land). From the land's last cell outwards: a beach of
   sand, the shallows (waded through like any ground), and then the deep, which nobody crosses. The shallows are LAYER_1 here, the deep LAYER_0, all sand
   LAYER_2. Islands stand well offshore, one to a square of the land plan at most: each lifts the field round itself, so it has a beach and shallows
   of its own, and what is inside is the land its climate asks for, trees and all. Where the shore is sheer (`sheer`) there is no beach: the land
   runs on to the water and stands over it as a bluff, with the deep at its foot (LandPlan marks its cells). Sandbars lie in the shallows and in long winding lines further out.

   A few of the land plan's routes run on across it (LandPlan: every place and every island can still be walked to): along those it is never more than
   shallow, with sand breaking the surface here and there. The rest is open water. Everything comes from the seed. */
import { Rivers } from './rivers.js';

export const OCEAN = {
    CELL: 80,          // (the land plan's squares: LAND.CELL)
    REGION: 1500, CHANCE: 0.85,   // one to a square of so many cells, with that chance
    SIZE: [300, 440], LONG: 1.35, // from its middle to its shore, about, and how much longer than wide it may be
    START_CLEAR: 210,
    APART: 260,        // cells of land between the start's own sea and the next, at least
    THAW: 62,          // no snow within so many cells of the shore, about: plains lie there
    BEACH: 5, SHELF: 10,       // cells of sand, and then of shallows, about
    BLUFF: 4,          // cells of the beach that are land where the shore is a bluff
    ISLE: 0.24,        // of the squares far enough out: how many have an island
    OFFSHORE: 20,      // how far out its middle is, more than its own size
};
export const DEPTH = { SAND: 2, SHALLOW: 1, DEEP: 0 };

export class Ocean {
    constructor(gen, Noise) {
        this.gen = gen;
        this.noise = new Noise(gen.seed + 60606);
        this.fine = new Noise(gen.seed + 70707);
        this._isles = new Map(); this._at = new Map(); this._seas = new Map();
        this.region = OCEAN.REGION;
        this.rivers = new Rivers(gen, this);
    }
    _n(noise, c, r, f, k = 0) { const g = this.gen; return noise.get(c * f + g.offsetX + k, r * f + g.offsetY + k); }
    /* the seas that can reach a cell: { x, y, r, long, cos, sin } */
    _near(c, r) {
        if (this.gen.map) return [];
        const R = OCEAN.REGION, rx = Math.floor(c / R), ry = Math.floor(r / R), k = rx * 65536 + ry;
        let out = this._seas.get(k);
        if (!out) {
            const home = this._home();
            out = [home];
            for (let y = ry - 1; y <= ry + 1; y++) for (let x = rx - 1; x <= rx + 1; x++) {
                const q = this.seaOf(x, y);
                if (q) out.push(q);
            }
            this._seas.set(k, out);
        }
        return out;
    }
    /* the sea of a region, or null */
    seaOf(rx, ry) {
        if (this.gen._hash(rx, ry, 8700) >= OCEAN.CHANCE) return null;
        const q = this._sea(rx, ry), home = this._home();
        return Math.hypot(q.x - home.x, q.y - home.y) > q.r + home.r + OCEAN.APART ? q : null;
    }
    _sea(rx, ry) {
        const H = (s) => this.gen._hash(rx, ry, 8700 + s), O = OCEAN, t = H(5) * Math.PI;
        return { key: rx + ',' + ry, x: (rx + 0.3 + 0.4 * H(1)) * O.REGION, y: (ry + 0.3 + 0.4 * H(2)) * O.REGION, r: O.SIZE[0] + H(3) * (O.SIZE[1] - O.SIZE[0]), long: 1 + H(4) * (O.LONG - 1), cos: Math.cos(t), sin: Math.sin(t) };
    }
    /* the start's own: some way off, in any direction, one of its long sides towards it */
    _home() {
        if (this._start) return this._start;
        const q = this._sea(99991, 7), t = this.gen._hash(99991, 7, 8706) * 2 * Math.PI, d = OCEAN.START_CLEAR + 40 + q.r / q.long;
        return (this._start = { ...q, key: 'home', x: d * Math.cos(t), y: d * Math.sin(t), cos: Math.cos(t + Math.PI / 2), sin: Math.sin(t + Math.PI / 2) });
    }
    /* does the sea nearby keep the snow off a cell? */
    thaws(c, r) {
        const s = this.open(c, r) + OCEAN.THAW;
        return s > 24 || (s > -24 && s + 24 * this._n(this.fine, c, r, 0.017, 960) > 0);
    }
    /* the open sea alone, without its islands */
    open(c, r) {
        const O = OCEAN;
        let sea = -Infinity;
        for (const q of this._near(c, r)) {
            const dx = c - q.x, dy = r - q.y, a = dx * q.cos + dy * q.sin, b = dy * q.cos - dx * q.sin;
            sea = Math.max(sea, q.r - Math.hypot(a / q.long, b * q.long));
        }
        if (this.gen.map) sea = Math.max(sea, this.gen.map.oceanAt(c, r));   // (worldMap.js: the endless one)
        if (sea < -400) return sea;
        // gulfs and broad capes
        sea += 170 * this._n(this.noise, c, r, 0.0036) + 75 * this._n(this.noise, c, r, 0.0085, 40);
        if (sea < -150) return sea;
        const map = this.gen.map, s = Math.min(sea, Math.hypot(c, r) - O.START_CLEAR, map ? map.shore(c, r) : Infinity);
        // the coast: broad bays and headlands, coves in those, and a ragged edge
        return s + 14 * this._n(this.fine, c, r, 0.021) + 5 * this._n(this.fine, c, r, 0.06, 90) + 2 * this._n(this.fine, c, r, 0.17, 180);
    }
    /* the island of a square of the land plan: { x, y, r, long, t } or null */
    isle(gx, gy) {
        const k = gx * 65536 + gy;
        let i = this._isles.get(k);
        if (i !== undefined) return i;
        const H = (s) => this.gen._hash(gx, gy, 8800 + s), C = OCEAN.CELL, r = 11 + H(3) * H(4) * 40;
        const x = Math.round(gx * C + 16 + H(1) * (C - 32)), y = Math.round(gy * C + 16 + H(2) * (C - 32));
        i = H(0) < OCEAN.ISLE && this.open(x, y) > r + OCEAN.OFFSHORE ? { x, y, r, long: 1 + H(5) * 0.7, t: H(6) * Math.PI } : null;
        this._isles.set(k, i);
        return i;
    }
    /* cells out from the nearest land (its last grass, or whatever it is), below 0 on it */
    at(c, r) {
        const k = c * 4194304 + r;
        let s = this._at.get(k);
        if (s !== undefined) return s;
        s = this.open(c, r);
        if (s > 0) {
            const C = OCEAN.CELL, gx = Math.floor(c / C), gy = Math.floor(r / C);
            for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) {
                const i = this.isle(x, y);
                if (!i) continue;
                const dx = c - i.x, dy = r - i.y, a = dx * Math.cos(i.t) + dy * Math.sin(i.t), b = dy * Math.cos(i.t) - dx * Math.sin(i.t), d = Math.hypot(a / i.long, b * i.long);
                if (d < i.r + 60) s = Math.min(s, d - i.r + 7 * this._n(this.fine, c, r, 0.055, 300) + 2.5 * this._n(this.fine, c, r, 0.15, 360));
            }
        }
        s = Math.max(s, this.rivers.at(c, r));
        if (this._at.size > 200000) this._at.clear();
        this._at.set(k, s);
        return s;
    }
    /* is a cell a river's, not the sea's? */
    river(c, r) { return this.open(c, r) <= 0 && this.rivers.at(c, r) > 0; }
    has(c, r) {
        const own = this._wet(c, r);
        if (Math.abs(this.at(c, r) - OCEAN.BLUFF) > 2 || this.sheer(c, r) <= 0.5) return own;
        // (the edge of a bluff has no spits and no notches one cell wide)
        const other = (dc, dr) => this._wet(c + dc, r + dr) !== own;
        return (other(0, -1) && other(0, 1)) || (other(-1, 0) && other(1, 0)) ? !own : own;
    }
    _wet(c, r) { const s = this.at(c, r); return s > 0 && (s > OCEAN.BLUFF || this.sheer(c, r) <= 0.5); }
    /* what kind of a shore any water has here, the sea's, a lake's or a river's: 0 a slope of sand or dirt .. 1 a bluff (over 0.5). Stretches of each, some 20 to 50 cells long */
    sheer(c, r) {
        const f = this.fine, n = this._n(f, c, r, 0.024, 900) + 0.12 * this._n(f, c, r, 0.11, 960);
        return Math.max(0, Math.min(1, 0.5 + (n - 0.03) * 3.2));
    }
    /* is a square of the land plan sea all about its middle? */
    square(gx, gy) { const C = OCEAN.CELL; return this.open((gx + 0.5) * C, (gy + 0.5) * C) > 24; }
    /* the ways over it wander: where to look for one from a cell, [dc, dr] (nothing near the shore, where they come from a path on land) */
    drift(c, r) {
        const k = Math.max(0, Math.min(1, (this.at(c, r) - 6) / 22)) * 26;
        return [k * this._n(this.fine, c, r, 0.019, 780), k * this._n(this.fine, c, r, 0.019, 840)];
    }
    /* What a cell of the sea is: DEPTH.*. `path`: cells from the middle of the nearest route across it; `bank`: from the edge of a sandbank set there */
    depthAt(c, r, path = Infinity, bank = Infinity) {
        const f = this.fine, O = OCEAN, rough = this._n(f, c, r, 0.13, 420);
        const run = this.rivers.at(c, r);
        if (run > 0 && run >= this.at(c, r)) {   // a river: narrow banks and narrower shallows, and all of it shallow where a path comes through
            const steep = this.sheer(c, r), out = run - (steep > 0.5 ? O.BLUFF : 2 + 0.6 * rough);
            return out <= 0 ? DEPTH.SAND : out < 1.6 * Math.max(0, 1 - 1.35 * steep) || path < 3.4 + 0.6 * rough ? DEPTH.SHALLOW : DEPTH.DEEP;
        }
        const shelf = Math.max(4, O.SHELF * (1 + 1.5 * this._n(f, c, r, 0.018, 480))), at = this.at(c, r), sheer = at < 40 ? this.sheer(c, r) : 0;
        // out from the shore: its beach and its shelf, neither of them under a bluff
        const out = at - (sheer > 0.5 ? O.BLUFF : Math.max(3, O.BEACH + 5 * this._n(f, c, r, 0.035, 540)));
        const low = shelf * Math.max(0, 1 - 1.35 * sheer);
        let d = Infinity;
        if (out > 3 + 12 * sheer) {
            // bars: along the winding zero line of a slow noise, in some stretches of the sea
            const line = Math.abs(this._n(f, c + 9 * rough, r, 0.016, 600)) / 0.024, where = this._n(f, c, r, 0.02, 660);
            d = Math.min(d, 2 * Math.max(line - 1.6, (0.33 - where) * 60) + 1.5 * rough);   // (steeper than a shore)
        }
        // a way over: shallow all along, with sand down its middle in places
        d = Math.min(d, path - 4 + shelf + rough, path - 2 + 1.5 * rough + 30 * Math.max(0, 0.08 - this._n(f, c, r, 0.045, 720)), 1.7 * bank);
        return out <= 0 || d <= 0 ? DEPTH.SAND : out < low || d < shelf ? DEPTH.SHALLOW : DEPTH.DEEP;
    }
}
