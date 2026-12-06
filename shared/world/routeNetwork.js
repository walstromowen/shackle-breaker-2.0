/* The routes: a network of valleys and canyons that the land of the open world is cut along (TerrainGenerator, a biome opts in with `routes`).

   The world is cut into CELL x CELL squares. Each square has one node in it (a hashed spot, away from the square's edges); most nodes are a basin,
   an open bowl of low ground. Neighbouring nodes are joined by a valley: a bent line (a quadratic curve with a hashed bow) whose width breathes
   along its length. A node is joined to each of its four neighbours with chance KEEP (a node that would get none keeps its east one), and some
   squares also get one diagonal. Some basins hold a lake, and some valleys widen round a long lake on their way. So the low ground is a web of long, bending corridors between basins, and everything else is high ground.

   at(col, row) -> [margin, centre, lake, river]:
     margin  how far (cells) the cell is outside the nearest valley or basin: below 0 inside one, 0 on its wall line, growing into the high ground
     centre  how far the cell is from the middle line of the nearest valley (the beaten path runs along it)
     lake    how far the cell is from the shore of the nearest lake (below 0 in the water): the lakes of the basins, and the long lakes some valleys
             widen round
     river   how far the cell is from the middle line of the nearest valley that carries a river
   Both are read at the generator's warped position, so the lines wiggle a little on top of their bend. */
export class RouteNetwork {
    constructor(gen) {
        this.gen = gen;
        this.CELL = 112;          // one node per CELL x CELL square (cells)
        this.KEEP = 0.62;         // chance that a node is joined to a neighbour
        this.DIAG = 0.22;         // chance that a square also gets one diagonal valley
        this.BASIN = 0.7;         // share of nodes that open into a basin
        this.LAKE = 0.55;         // share of basins that hold a lake
        this.VALLEY_LAKE = 0.45;  // share of valleys that widen round a long lake somewhere along them
        this.RIVER = 0.25;        // share of valleys with a river down them
        this.SHORE = 5;           // cells of open shore round a valley's lake
        this._edges = new Map();  // square key -> the valleys and nodes a cell in that square can be near
        this._at = new Map();
    }
    _h(a, b, salt) { return this.gen._hash(a, b, 900 + salt); }
    /* the node of square (gx, gy): [x, y, basin radius (0: none, just a junction), lake radius (0: none), and for a lake: the angle of its long
       axis, how much longer than wide it is (1 .. 1.7), and how ragged its shore (1 .. 5 cells of wobble)]. A lake basin is wider, and its lake
       leaves a ring of shore round it that the valleys come down onto. */
    node(gx, gy) {
        const C = this.CELL, m = Math.round(C * 0.25);
        const x = gx * C + m + this._h(gx, gy, 1) * (C - 2 * m);
        const y = gy * C + m + this._h(gx, gy, 2) * (C - 2 * m);
        if (this._h(gx, gy, 3) >= this.BASIN) return [x, y, 0, 0];
        if (this._h(gx, gy, 5) < this.LAKE) { const r = 19 + this._h(gx, gy, 4) * 10; return [x, y, r, r * 0.6, this._h(gx, gy, 6) * Math.PI, 1 + this._h(gx, gy, 7) * 0.7, 1 + this._h(gx, gy, 8) * 4]; }
        return [x, y, 11 + this._h(gx, gy, 4) * 9, 0];
    }
    /* is the axis edge from (gx, gy) to its east (dir 0) or south (dir 1) neighbour kept? */
    _baseKeep(gx, gy, dir) { return this._h(gx, gy, 10 + dir) < this.KEEP; }
    _lonely(gx, gy) {
        return !this._baseKeep(gx, gy, 0) && !this._baseKeep(gx, gy, 1) && !this._baseKeep(gx - 1, gy, 0) && !this._baseKeep(gx, gy - 1, 1);
    }
    /* (an edge is the same edge seen from either end: the east node reads its west edge as keepEast of its neighbour) */
    keepEast(gx, gy) { return this._baseKeep(gx, gy, 0) || this._lonely(gx, gy); }
    keepSouth(gx, gy) { return this._baseKeep(gx, gy, 1); }
    /* the diagonal of the square whose top-left node is (gx, gy): null, or [ax, ay, bx, by] in square coordinates */
    diagonal(gx, gy) {
        if (this._h(gx, gy, 20) >= this.DIAG) return null;
        return this._h(gx, gy, 21) < 0.5 ? [gx, gy, gx + 1, gy + 1] : [gx + 1, gy, gx, gy + 1];
    }
    /* a valley from node a to node b: its middle line as points, the half width it starts from, and a box round it */
    _valley(ax, ay, bx, by) {
        const A = this.node(ax, ay), B = this.node(bx, by);
        const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1;
        const s = Math.min(ax, bx) * 7 + Math.max(ax, bx) * 3, t = Math.min(ay, by) * 5 + Math.max(ay, by) * 11;
        const bow = (this._h(s, t, 30) - 0.5) * 0.6 * len;
        const mx = (A[0] + B[0]) / 2 - dy / len * bow, my = (A[1] + B[1]) / 2 + dx / len * bow;
        const pts = [];
        const N = 16;
        for (let i = 0; i <= N; i++) {
            const u = i / N, v = 1 - u;
            pts.push([v * v * A[0] + 2 * u * v * mx + u * u * B[0], v * v * A[1] + 2 * u * v * my + u * u * B[1]]);
        }
        /* some valleys carry a river down their middle instead of a beaten path (a little wider for it); it is forded here and there */
        const river = this._h(s, t, 37) < this.RIVER;
        const hw = 4 + this._h(s, t, 31) * 3 + (river ? 2 : 0);
        /* a long lake on the way: an ellipse along the valley (its half length a, half width b) that the valley widens round, leaving a shore */
        let lake = null;
        if (this._h(s, t, 32) < this.VALLEY_LAKE && len > 70) {
            const u = 0.35 + this._h(s, t, 33) * 0.3, v = 1 - u;
            const px = v * v * A[0] + 2 * u * v * mx + u * u * B[0], py = v * v * A[1] + 2 * u * v * my + u * u * B[1];
            const tx = 2 * v * (mx - A[0]) + 2 * u * (B[0] - mx), ty = 2 * v * (my - A[1]) + 2 * u * (B[1] - my), tl = Math.hypot(tx, ty) || 1;
            lake = { x: px, y: py, ux: tx / tl, uy: ty / tl, a: 11 + this._h(s, t, 34) * 11, b: 5 + this._h(s, t, 35) * 4, rag: 1 + this._h(s, t, 36) * 4 };
        }
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        const pad = hw + 40;
        return { pts, hw, lake, river, box: [x0 - pad, y0 - pad, x1 + pad, y1 + pad] };
    }
    /* everything a cell in square (gx, gy) can be near: the valleys and basins of the squares round it */
    _near(gx, gy) {
        const key = gx + ',' + gy;
        let e = this._edges.get(key);
        if (e) return e;
        const valleys = [], basins = [];
        for (let y = gy - 2; y <= gy + 1; y++) for (let x = gx - 2; x <= gx + 1; x++) {
            if (this.keepEast(x, y)) valleys.push(this._valley(x, y, x + 1, y));
            if (this.keepSouth(x, y)) valleys.push(this._valley(x, y, x, y + 1));
            const d = this.diagonal(x, y);
            if (d) valleys.push(this._valley(d[0], d[1], d[2], d[3]));
        }
        for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) {
            const n = this.node(x, y);
            if (n[2] > 0) basins.push(n);
        }
        e = { valleys, basins };
        this._edges.set(key, e);
        return e;
    }
    at(col, row) {
        const k = col * 4194304 + row;
        let v = this._at.get(k);
        if (v) return v;
        const [x, y] = this.gen._warp(col, row);
        const C = this.CELL;
        const { valleys, basins } = this._near(Math.floor(x / C), Math.floor(y / C));
        let margin = Infinity, centre = Infinity, lake = Infinity, river = Infinity;
        /* ragged edges: the walls and the shores are pushed in and out a little, cell by cell (two octaves of noise, about -1 .. 1) */
        const g = this.gen, rough = g.hillDetailNoise.get(x * 0.11 + g.offsetX + 700, y * 0.11 + g.offsetY + 700) + 0.5 * g.hillDetailNoise.get(x * 0.27 + g.offsetX + 900, y * 0.27 + g.offsetY + 900);
        /* the width breathes along the valley: 0.7 .. 1.3 times its own */
        const breathe = 1 + 0.3 * this.gen.routeWidthNoise.get(x * 0.03 + this.gen.offsetX, y * 0.03 + this.gen.offsetY);
        for (const vl of valleys) {
            const b = vl.box;
            if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
            let best = Infinity;
            const p = vl.pts;
            for (let i = 0; i < p.length - 1; i++) {
                const ax = p[i][0], ay = p[i][1], ex = p[i + 1][0] - ax, ey = p[i + 1][1] - ay;
                const L2 = ex * ex + ey * ey;
                let u = L2 ? ((x - ax) * ex + (y - ay) * ey) / L2 : 0;
                u = u < 0 ? 0 : u > 1 ? 1 : u;
                const dx = x - ax - u * ex, dy = y - ay - u * ey;
                const d2 = dx * dx + dy * dy;
                if (d2 < best) best = d2;
            }
            best = Math.sqrt(best);
            if (vl.river) { if (best < river) river = best; }
            else if (best < centre) centre = best;
            const m = best - vl.hw * breathe + 1.6 * rough;
            if (m < margin) margin = m;
            const L = vl.lake;
            if (L) {
                const dx = x - L.x, dy = y - L.y, la = dx * L.ux + dy * L.uy, lb = -dx * L.uy + dy * L.ux;
                const q = Math.hypot(la / L.a, lb / L.b), ld = (q - 1) * L.b + L.rag * rough;   // (about the distance to its shore, in cells, ragged)
                if (ld < lake) lake = ld;
                if (ld - this.SHORE < margin) margin = ld - this.SHORE;
            }
        }
        for (const [bx, by, r, lr, ang, stretch, rag] of basins) {
            const d = Math.hypot(x - bx, y - by);
            if (d - r + 1.6 * rough < margin) margin = d - r + 1.6 * rough;
            if (!lr) continue;
            const dx = x - bx, dy = y - by, ca = Math.cos(ang), sa = Math.sin(ang);
            const la = (dx * ca + dy * sa) / stretch, lb = (-dx * sa + dy * ca) * Math.sqrt(stretch);
            const ld = Math.hypot(la, lb) - lr + rag * rough;
            if (ld < lake) lake = ld;
        }
        v = [margin, centre, lake, river];
        this._at.set(k, v);
        return v;
    }
}
