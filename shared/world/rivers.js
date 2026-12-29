/* THE RIVERS of a planned world (landPlan.js, ocean.js): each runs all the way from one ocean to another, and there are no others.

   Every sea is joined to its LINKS nearest. A river's course is the cheapest way over a coarse grid of the land between the two, where the line on which two
   lands meet costs least by far: so a river mostly is the border between them, and only cuts across a land to get from one border to the next. It
   keeps off the start, meets a coast head on, and wanders a little. Whatever sea it comes through on its way it ends in and leaves again.

   It is an arm of the sea: `at(c, r)` is, as Ocean.at, how many cells in from its bank a cell is, and Ocean takes the higher of the two, so its water, its
   bluffs and the shallows where a path wades through it are the sea's. Its cells are of the biome it runs through (TerrainGenerator._riverIn).

   A course depends on the seas and the climate alone, never on what is built (castles, outposts and Seas of Glass keep off it instead), and is worked out
   when somewhere it could run is first asked for. */
export const RIVERS = {
    LINKS: 3,
    HALF: [6.6, 8.6],    // from its middle to the last cell of its banks, about
    MOUTH: 5,            // and as much more where it meets the sea
    STEP: 12,            // the grid's
    MARGIN: 240,         // how far outside the box round its two seas' middles it may swing
    WIND: [64, 7],       // how far from its straight way it winds over open land, about twice, and over how many steps that sets in
    BRANCH: [0.72, 13],  // one that branches off: how wide it is to the others, and how big the pool is that it rises in
    START_CLEAR: 75,
    COST: { BORDER: 1, LAND: 3.4, COAST: 5, SEA: 0.6, START: 40 },
    COAST: 55,           // cells from the shore that count as coast
};
const BUCKET = 32, FAR = 24;   // (nothing further than FAR from a river's middle knows of it)

export class Rivers {
    constructor(gen, ocean) {
        this.gen = gen; this.ocean = ocean;
        this._links = new Map(); this._made = new Map(); this._ready = new Set(); this._buckets = new Map();
    }
    /* the pairs of seas whose river could come into a region: [{ key, a, b, box }] */
    _linksAbout(rx, ry) {
        const k = rx + ',' + ry;
        let out = this._links.get(k);
        if (out) return out;
        const seas = new Map(), add = (q) => seas.set(q.key, q), R = this.ocean.region;
        add(this.ocean._home());
        for (let y = ry - 5; y <= ry + 5; y++) for (let x = rx - 5; x <= rx + 5; x++) { const q = this.ocean.seaOf(x, y); if (q) add(q); }
        const all = [...seas.values()], found = new Map();
        for (const a of all) {
            if (Math.abs(a.x / R - rx - 0.5) > 3 || Math.abs(a.y / R - ry - 0.5) > 3) continue;   // (further off, not all of its neighbours are known here)
            const near = all.filter((b) => b !== a).map((b) => [Math.hypot(a.x - b.x, a.y - b.y), b]).sort((p, q) => p[0] - q[0] || (p[1].key < q[1].key ? -1 : 1));
            for (const [d, b] of near.slice(0, RIVERS.LINKS)) {
                if (d > 2.2 * R) continue;
                const [p, q] = a.key < b.key ? [a, b] : [b, a], key = p.key + '>' + q.key, M = RIVERS.MARGIN;
                found.set(key, { key, a: p, b: q, box: [Math.min(p.x, q.x) - M, Math.min(p.y, q.y) - M, Math.max(p.x, q.x) + M, Math.max(p.y, q.y) + M] });
            }
        }
        out = [...found.values()].filter(({ box }) => box[0] < (rx + 1) * R + FAR && box[2] > rx * R - FAR && box[1] < (ry + 1) * R + FAR && box[3] > ry * R - FAR);
        this._links.set(k, out);
        return out;
    }
    /* the pieces of rivers near a cell: [x0, y0, x1, y1, half0, half1][] or undefined */
    _about(c, r) {
        if (this.gen.map && !this._mapped) this._makeMap();
        const bx = Math.floor(c / BUCKET), by = Math.floor(r / BUCKET), k = bx * 65536 + by;
        if (!this.gen.map && !this._ready.has(k)) {
            const R = this.ocean.region, x0 = bx * BUCKET, y0 = by * BUCKET;
            for (const q of this._linksAbout(Math.floor((x0 + BUCKET / 2) / R), Math.floor((y0 + BUCKET / 2) / R))) {
                if (this._made.has(q.key) || q.box[0] > x0 + BUCKET + FAR || q.box[2] < x0 - FAR || q.box[1] > y0 + BUCKET + FAR || q.box[3] < y0 - FAR) continue;
                this._made.set(q.key, this._make(q));
            }
            this._ready.add(k);
        }
        return this._buckets.get(k);
    }
    /* a map's rivers (worldMap.js), all at once: the great one, and those that branch off it, each from the nearest point of the river it leaves to a pool */
    _makeMap() {
        this._mapped = true;
        const { rivers, branches } = this.gen.map, made = rivers.map((q) => this._make(q).flat());
        for (const { of, near, to, keep } of branches) {
            const old = made[of];
            let a = null, d = Infinity;
            for (const [x, y] of old) { const e = Math.hypot(x - near.x, y - near.y); if (e < d && this.ocean.open(x, y) < -120) { d = e; a = { x, y }; } }
            if (!a) { made.push([]); continue; }
            const G = RIVERS.STEP, M = 120, b = { x: Math.round(to.x / G) * G, y: Math.round(to.y / G) * G };
            // (off and away from the river it leaves, and from every other)
            const others = made.flat().filter((p, i) => i % 6 === 0 && Math.hypot(p[0] - a.x, p[1] - a.y) > 110);
            const off = (x, y) => others.some((p) => Math.abs(p[0] - x) < 90 && Math.abs(p[1] - y) < 90);
            made.push(this._make({ a, b, keep, off, branch: true, box: [Math.min(a.x, b.x) - M, Math.min(a.y, b.y) - M, Math.max(a.x, b.x) + M, Math.max(a.y, b.y) + M] }).flat());
        }
    }
    /* cells in from the bank of the nearest river, below 0 outside; -FAR where none is near */
    at(c, r) {
        const near = this._about(c, r);
        if (!near) return -FAR;
        let best = -FAR;
        for (const [x0, y0, x1, y1, h0, h1] of near) {
            const ex = x1 - x0, ey = y1 - y0, L = ex * ex + ey * ey, u = L ? Math.max(0, Math.min(1, ((c - x0) * ex + (r - y0) * ey) / L)) : 0;
            const v = h0 + (h1 - h0) * u - Math.hypot(c - x0 - u * ex, r - y0 - u * ey);
            if (v > best) best = v;
        }
        if (best <= -FAR + 6) return -FAR;
        return best + 1.6 * this.ocean._n(this.ocean.fine, c, r, 0.07, 1020) + 0.7 * this.ocean._n(this.ocean.fine, c, r, 0.19, 1080);
    }
    /* does one run through a box, or within d cells of it? */
    crosses(x0, y0, x1, y1, d = 0) {
        for (let y = y0 - d; ; y = Math.min(y + 8, y1 + d)) {
            for (let x = x0 - d; ; x = Math.min(x + 8, x1 + d)) { if (this.at(x, y) > -2) return true; if (x >= x1 + d) break; }
            if (y >= y1 + d) return false;
        }
    }

    /* the course of one: the stretches of it on land, each as points [x, y, half], and its pieces put where at() finds them */
    _make({ a, b, box, off = null, keep = [], branch = false }) {
        const G = RIVERS.STEP, P = RIVERS.COST, sea = this.ocean, gen = this.gen;
        const gx0 = Math.floor(box[0] / G), gy0 = Math.floor(box[1] / G), W = Math.ceil(box[2] / G) - gx0 + 1, H = Math.ceil(box[3] / G) - gy0 + 1;
        const X = (i) => (gx0 + (i % W)) * G, Y = (i) => (gy0 + Math.floor(i / W)) * G, cell = (q) => (Math.round(q.y / G) - gy0) * W + Math.round(q.x / G) - gx0;
        const land = new Map(), costs = new Float32Array(W * H);
        const landAt = (x, y) => { const k = x * 4194304 + y; let v = land.get(k); if (v === undefined) land.set(k, (v = gen._climateAt(x, y).id)); return v; };
        const cost = (i) => {
            if (costs[i]) return costs[i];
            const x = X(i), y = Y(i), o = sea.open(x, y);
            let v;
            if (o > 0) v = P.SEA;
            else {
                const id = landAt(x, y), border = [[G, 0], [0, G], [-G, 0], [0, -G]].some(([dx, dy]) => landAt(x + dx, y + dy) !== id);
                v = o > -RIVERS.COAST ? P.COAST : (border && !branch ? P.BORDER : P.LAND) * (1 + (branch ? 1.1 : 0.5) * Math.abs(sea._n(sea.fine, x, y, 0.013, 1140)));
                if (id === 'CRATERS' && !border) v *= 4;   // (their pools are their own: a river goes round them)
                if (Math.hypot(x, y) < RIVERS.START_CLEAR || keep.some((q) => Math.hypot(x - q.x, y - q.y) < q.r)) v = P.START;
                else if (off && off(x, y)) v *= 4;   // (the way round the other side)
            }
            return (costs[i] = v);
        };
        // the cheapest way (A*, its open list a binary heap)
        const from = cell(a), to = cell(b), tx = to % W, ty = Math.floor(to / W), least = Math.min(P.BORDER, P.SEA);
        const guess = (i) => { const dx = Math.abs((i % W) - tx), dy = Math.abs(Math.floor(i / W) - ty); return least * (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)); };
        const best = new Float64Array(W * H).fill(Infinity), back = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), heap = [];
        const push = (f, i) => { let k = heap.length; heap.push([f, i]); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
        const pop = () => {
            const top = heap[0], last = heap.pop();
            if (heap.length) {
                heap[0] = last;
                for (let k = 0; ;) { let m = k; for (const q of [2 * k + 1, 2 * k + 2]) if (q < heap.length && heap[q][0] < heap[m][0]) m = q; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; }
            }
            return top[1];
        };
        best[from] = 0; push(guess(from), from);
        while (heap.length) {
            const i = pop();
            if (done[i]) continue;
            if (i === to) break;
            done[i] = 1;
            const x = i % W, y = Math.floor(i / W);
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if ((!dx && !dy) || x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H) continue;
                const j = i + dy * W + dx;
                if (done[j]) continue;
                const d = best[i] + cost(j) * (dx && dy ? 1.414 : 1);
                if (d < best[j]) { best[j] = d; back[j] = i; push(d + guess(j), j); }
            }
        }
        const way = [];
        for (let i = to; i >= 0; i = back[i]) way.push(i);
        way.reverse();
        // its stretches on land, each running on into the sea at both ends
        const runs = [], INTO = 3;
        for (let k = 0; k < way.length; k++) {
            if (costs[way[k]] === Math.fround(P.SEA) || (k === 0 && !branch)) continue;
            let e = k;
            while (e + 1 < way.length && costs[way[e + 1]] !== Math.fround(P.SEA)) e++;
            runs.push(way.slice(Math.max(0, k - INTO), Math.min(way.length, e + 1 + INTO)));
            k = e;
        }
        return runs.map((run) => {
            // on to the very line where the two lands meet, where there is one
            const free = run.map(() => 0);   // (1 where it crosses a land instead: there it winds)
            let pts = run.map((i, at) => {
                const x = X(i), y = Y(i);
                if (branch && at === 0) return [a.x, a.y];   // (out of the middle of the river it leaves)
                if (sea.open(x, y) > -RIVERS.COAST) return [x, y];
                if (branch) { free[at] = 1; return [x, y]; }
                const id = landAt(x, y);
                let sx = 0, sy = 0, n = 0;
                for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
                    if (landAt(x + dx * G, y + dy * G) === id) continue;
                    let lo = 0, hi = G;
                    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (landAt(x + dx * m, y + dy * m) === id) lo = m; else hi = m; }
                    sx += dx * hi; sy += dy * hi; n++;
                }
                if (n) return [x + sx / n, y + sy / n];
                free[at] = 1;
                return [x, y];
            });
            pts = pts.map(([x, y], i) => {
                let w = 1;
                for (let k = 1; k <= RIVERS.WIND[1]; k++) if (!free[i - k] || !free[i + k]) { w = free[i] ? (k - 1) / RIVERS.WIND[1] : 0; break; }
                const A = w * RIVERS.WIND[0];
                return w ? [x + A * sea._n(sea.fine, x, y, 0.0085, 1200), y + A * sea._n(sea.fine, x, y, 0.0085, 1260)] : [x, y];
            });
            // (its corners rounded off)
            pts = pts.map((p, i) => (i && i < pts.length - 1 ? [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4] : p));
            for (let t = 0; t < 2; t++) pts = pts.flatMap((p, i) => (i === pts.length - 1 ? [p] : i === 0 ? [p, mix(p, pts[1], 0.75)] : [mix(p, pts[i + 1], 0.25), mix(p, pts[i + 1], 0.75)]));
            const [h0, h1] = RIVERS.HALF;
            const slim = (i) => (branch ? RIVERS.BRANCH[0] + (1 - RIVERS.BRANCH[0]) * Math.max(0, 1 - i / 14) : 1);
            pts = pts.map(([x, y], i) => [x, y, slim(i) * (h0 + (h1 - h0) * (0.5 + 0.8 * sea._n(sea.fine, x, y, 0.009, 1320)) + RIVERS.MOUTH * Math.max(0, Math.min(1, 1 + sea.open(x, y) / 40)))]);
            if (branch) { const [x, y] = pts.at(-1); pts.push([x, y, RIVERS.BRANCH[1]], [x + 9, y - 3, RIVERS.BRANCH[1] - 3]); }   // (its pool)
            for (let i = 0; i < pts.length - 1; i++) {
                const p = pts[i], q = pts[i + 1], piece = [p[0], p[1], q[0], q[1], p[2], q[2]];
                for (let y = Math.floor((Math.min(p[1], q[1]) - FAR) / BUCKET); y <= Math.floor((Math.max(p[1], q[1]) + FAR) / BUCKET); y++)
                    for (let x = Math.floor((Math.min(p[0], q[0]) - FAR) / BUCKET); x <= Math.floor((Math.max(p[0], q[0]) + FAR) / BUCKET); x++) {
                        const k = x * 65536 + y, l = this._buckets.get(k);
                        if (l) l.push(piece); else this._buckets.set(k, [piece]);
                    }
            }
            return pts;
        });
    }
}
const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
