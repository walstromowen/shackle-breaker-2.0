/* THE OCEAN - where the sea lies in a planned world (landPlan.js), biome OCEAN: a few hundred cells across, along the plains' and the desert's coasts, never
   against snow and never near the start.

   The whole of it is one field, `at(c, r)`: how many cells out from the land a cell is (below 0 on the land). From the land's last cell outwards: a beach of
   sand, the shallows (waded through like any ground), and then the deep, which nobody crosses. The shallows are LAYER_1 here, the deep LAYER_0, all sand
   LAYER_2. Islands stand well offshore, one to a square of the land plan at most: each lifts the field round itself, so it has a beach and shallows
   of its own, and what is inside is the land its climate asks for, trees and all. Where the shore is sheer (`sheer`) there is no beach: the land
   runs on to the water and stands over it as a bluff, with the deep at its foot (LandPlan marks its cells). Sandbars lie in the shallows and in long winding lines further out.

   The land plan's routes run on across it (LandPlan: every place can still be walked to): along those it is never more than shallow, with sand
   breaking the surface here and there. Everything comes from the seed. */
export const OCEAN = {
    CELL: 80,          // (the land plan's squares: LAND.CELL)
    FREQ: 0.0023, OVER: 0.15, // the field's noise, and how high it must be for sea: about a seventh of the world
    START_CLEAR: 210,
    COLD: 0.05,        // how much warmer than snow a coast is
    BEACH: 5, SHELF: 10,       // cells of sand, and then of shallows, about
    BLUFF: 4,          // cells of the beach that are land where the shore is a bluff
    ISLE: 0.42,        // of the squares far enough out: how many have an island
    OFFSHORE: 20,      // how far out its middle is, more than its own size
};
export const DEPTH = { SAND: 2, SHALLOW: 1, DEEP: 0 };

export class Ocean {
    constructor(gen, Noise) {
        this.gen = gen;
        this.noise = new Noise(gen.seed + 60606);
        this.fine = new Noise(gen.seed + 70707);
        this._isles = new Map(); this._at = new Map();
    }
    _n(noise, c, r, f, k = 0) { const g = this.gen; return noise.get(c * f + g.offsetX + k, r * f + g.offsetY + k); }
    /* the open sea alone, without its islands */
    open(c, r) {
        const O = OCEAN, g = this.gen, F = 0.0028;
        const sea = (this._n(this.noise, c, r, O.FREQ) + 0.3 * this._n(this.noise, c, r, O.FREQ * 2.4, 40) - O.OVER) / (O.FREQ * 1.7);
        if (sea < -60) return sea;
        const snowy = this._n(g.temperatureNoise, c, r, F), warm = Math.max(this._n(g.plainsNoise, c, r, F) + 0.04, this._n(g.moistureNoise, c, r, F));
        const s = Math.min(sea, (warm - snowy - O.COLD) / (F * 1.6), Math.hypot(c, r) - O.START_CLEAR);
        // the coast: broad bays and headlands, coves in those, and a ragged edge
        return s + 14 * this._n(this.fine, c, r, 0.021) + 5 * this._n(this.fine, c, r, 0.06, 90) + 2 * this._n(this.fine, c, r, 0.17, 180);
    }
    /* the island of a square of the land plan: { x, y, r, long, t } or null */
    isle(gx, gy) {
        const k = gx * 65536 + gy;
        let i = this._isles.get(k);
        if (i !== undefined) return i;
        const H = (s) => this.gen._hash(gx, gy, 8800 + s), C = OCEAN.CELL, r = 9 + H(3) * H(4) * 26;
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
        if (this._at.size > 200000) this._at.clear();
        this._at.set(k, s);
        return s;
    }
    has(c, r) { const s = this.at(c, r); return s > 0 && (s > OCEAN.BLUFF || this.sheer(c, r) <= 0.5); }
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
