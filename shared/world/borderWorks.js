/* BORDER WORKS - the battlements at the crossings of the river between Altus and Panzeria.

   The two were at war once, and wherever a way wades through the border river (landPlan.js, rivers.js) both banks were made fast against each other. The war is
   over and nobody won it: the siege weapons rot where they were last loaded, and the soldiers of both sides, shackled and hollow, go on keeping watch on each
   other, and killing each other, for no one.

   Each bank has, from the water up: a line of wooden spikes, a ballista each side of the way, a second line of spikes, and behind it a trebuchet, the banners and what
   the garrison left. All of it is timber: no walls. Every siege weapon points at the other bank, whichever way that lies from it (`aim`: where the river runs steeply down
   the map the enemy is east or west). MEN soldiers keep each bank: legionaries and watchmen the Altus side, frostbitten warriors and trappers
   the Panzerian. By the water two of them are still at it (the DUEL figures: story/encounters/borderDuel.js).

   Everything follows the bank, column by column, and comes from the seed: nothing is stored, and a crossing has its works in a world begun before there were any.
   The land is told to lie level and bare where they stand (LandPlan._sheetSteps asks clearAt), and the world asks objectAt what is on a cell.
   Only worlds with a map (worldMap.js) have them. */
import { LAND } from './landPlan.js';

export const BORDER_WORKS = {
    HALF: 17,            // columns either side of the way
    GROUND: 2,           // the level they stand on
    STAKES: 2, GUNS: 5, LINE: 10, CAMP: 14, DEEP: 18,   // how many rows up from the water each stands, and how deep the works go in all
    MEN: [3, 5],         // soldiers on a bank, at least and at most
    WAY: 3.3,            // cells from the middle of a path that nothing solid stands on
    WRECKED: 0.5, DUEL: 0.75,
};
const B = BORDER_WORKS, K = 4194304, BUCKET = 32, C = LAND.CELL, BW = 4, BH = 3;   // (BW x BH: the blocks the land's rock is cut in)
const SNOW = 'SNOWY_MOUNTAINS', ALTUS = new Set(['PLAINS', 'MARIONETTE_FOREST']);
const key = (c, r) => c * K + r;

/* who and what stands on either bank */
export const SIDES = {
    ALTUS: { front: 'LEGIONARY_PATROL', rear: 'WATCHMAN_PATROL', dead: ['BORDER_DEAD_LEGIONARY', 'BORDER_DEAD_WATCHMAN'], banner: 'ALTUS_WAR_BANNER', duel: 'BORDER_DUEL_LEGIONARY' },
    PANZERIA: { front: 'FROSTBITTEN_WARRIOR_PATROL', rear: 'FROZEN_TRAPPER_PATROL', dead: ['BORDER_DEAD_WARRIOR', 'BORDER_DEAD_TRAPPER'], banner: 'PANZERIAN_WAR_BANNER', duel: 'BORDER_DUEL_WARRIOR' },
};
/* the siege weapons, by the way they point (N, S, E, W) */
const BALLISTAS = { N: ['FORT_BALLISTA_1', 'FORT_BALLISTA_2'], S: ['FORT_BALLISTA_S'], E: ['FORT_BALLISTA_E'], W: ['FORT_BALLISTA_W'] };
export const gun = (kind, way, wreck, n = 0) => (kind === 'TREBUCHET' ? `${wreck ? 'TREBUCHET_WRECK' : 'WAR_TREBUCHET'}_${way}` : wreck ? `BALLISTA_WRECK_${way}` : BALLISTAS[way][n % BALLISTAS[way].length]);

export class BorderWorks {
    constructor(terrain) {
        this.terrain = terrain;
        this._crossings = new Map(); this._works = new Map(); this._buckets = new Map();
        this._lastKey = null; this._lastBucket = null;
    }
    /* ---- where the ways cross ---- */
    /* the crossings with their middle in a square of the land plan: [{ x, y, north, south (a name in SIDES each) }] */
    crossingsIn(gx, gy) {
        const k = gx + ',' + gy;
        let out = this._crossings.get(k);
        if (!out) this._crossings.set(k, (out = this._find(gx, gy)));
        return out;
    }
    _find(gx, gy) {
        const t = this.terrain, x0 = gx * C, y0 = gy * C, land = t.land;
        if (!t.map || !land || !t.ocean) return [];
        // (quick: most squares are all one country)
        let snow = false, green = false;
        for (let y = y0 - 20; y <= y0 + C + 20; y += 20) for (let x = x0 - 20; x <= x0 + C + 20; x += 20) { const id = t._climateAt(x, y).id; if (id === SNOW) snow = true; else if (ALTUS.has(id)) green = true; }
        if (!snow || !green || !t.ocean.rivers.crosses(x0, y0, x0 + C, y0 + C)) return [];
        const rivers = t.ocean.rivers, out = [];
        for (const { pts, len, N } of land.coursesNear(gx, gy)) {
            if (pts.every((p) => p[0] > x0 + C) || pts.every((p) => p[0] < x0) || pts.every((p) => p[1] > y0 + C) || pts.every((p) => p[1] < y0)) continue;
            const n = Math.ceil(len), along = (u) => { const q = u * N, i = Math.min(N - 1, Math.floor(q)), f = q - i; return [0, 1].map((a) => Math.round(pts[i][a] + (pts[i + 1][a] - pts[i][a]) * f)); };
            for (let i = 0, best = null; i <= n + 1; i++) {
                const p = i <= n ? along(i / n) : null, v = p && t.ocean.river(...p) ? rivers.at(...p) : -1;
                if (v > 0) { if (!best || v > best[2]) best = [...p, v]; continue; }
                if (best && best[2] > 3) { const q = this._crossing(best[0], best[1]); if (q && Math.floor(q.x / C) === gx && Math.floor(q.y / C) === gy && !out.some((o) => Math.abs(o.x - q.x) < 8 && Math.abs(o.y - q.y) < 24)) out.push(q); }
                best = null;
            }
        }
        return out.sort((a, b) => a.x - b.x || a.y - b.y);
    }
    /* is (x, y), in the river, between the two countries, and which is on which bank? */
    _crossing(x, y) {
        const side = (dir) => { const n = { snow: 0, green: 0 }; for (let d = 12; d <= 24; d += 4) for (const dx of [-6, 0, 6]) { const id = this.terrain._climateAt(x + dx, y + dir * d).id; if (id === SNOW) n.snow++; else if (ALTUS.has(id)) n.green++; } return n.snow > 8 ? 'PANZERIA' : n.green > 8 ? 'ALTUS' : null; };
        const north = side(-1), south = side(1);
        return north && south && north !== south ? { x, y, north, south } : null;
    }
    /* does one lie within dx columns and dy rows of a cell? */
    crossingNear(c, r, dx, dy) {
        for (let y = Math.floor((r - dy) / C); y <= Math.floor((r + dy) / C); y++) for (let x = Math.floor((c - dx) / C); x <= Math.floor((c + dx) / C); x++)
            if (this.crossingsIn(x, y).some((q) => Math.abs(q.x - c) <= dx && Math.abs(q.y - r) <= dy)) return true;
        return false;
    }
    /* ---- what stands there ---- */
    worksIn(gx, gy) {
        const k = gx + ',' + gy;
        let out = this._works.get(k);
        if (!out) this._works.set(k, (out = this.crossingsIn(gx, gy).map((q) => this._plan(q, gx, gy))));
        return out;
    }
    /* Every works whose middle lies in a box */
    within(c0, r0, c1, r1) {
        const out = [];
        for (let gy = Math.floor(r0 / C); gy <= Math.floor(r1 / C); gy++) for (let gx = Math.floor(c0 / C); gx <= Math.floor(c1 / C); gx++) for (const w of this.worksIn(gx, gy)) if (w.x >= c0 && w.x <= c1 && w.y >= r0 && w.y <= r1) out.push(w);
        return out;
    }
    /* The same, worked out a few milliseconds a step, for the squares about one (LandPlan.warmSteps: on the loading screen and ahead of the player) */
    *warmSteps(gx, gy) {
        if (!this.terrain.map) return;
        for (let y = gy - 2; y <= gy + 2; y++) for (let x = gx - 2; x <= gx + 2; x++) if (!this._crossings.has(x + ',' + y)) { this.crossingsIn(x, y); yield; }
        for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) if (!this._works.has(x + ',' + y)) {
            const out = [];
            for (const q of this.crossingsIn(x, y)) for (const dy of [-24, 24]) for (const dx of [-24, 24]) yield* this.terrain.land.placeSteps(Math.floor((q.x + dx) / C), Math.floor((q.y + dy) / C));
            for (const q of this.crossingsIn(x, y)) out.push(yield* this._planSteps(q, x, y));
            this._works.set(x + ',' + y, out);
            yield;
        }
    }
    _plan(q, gx, gy) { const steps = this._planSteps(q, gx, gy); for (;;) { const s = steps.next(); if (s.done) return s.value; } }
    /* The works of one crossing: { x, y, north, south, clear: Set of cells, things: Map cell -> id, on: { -1, 1 } the cells of those on the north bank and on the south one, box } */
    *_planSteps(q, gx, gy) {
        const t = this.terrain, land = t.land, rivers = t.ocean.rivers, salt = q.x * 7 + q.y * 13;
        const H = (n, m = 0) => t._hash(q.x + m * 31, q.y - m * 17, 9300 + n);
        const w = { ...q, clear: new Set(), things: new Map(), on: { [-1]: [], 1: [] }, cells: new Map(), box: null, salt };
        // the columns that are this crossing's: those no other is nearer to
        const others = [];
        for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) for (const o of this.crossingsIn(x, y)) if ((o.x !== q.x || o.y !== q.y) && Math.abs(o.y - q.y) < 70) others.push(o);
        const mine = (c) => others.every((o) => Math.abs(c - o.x) > Math.abs(c - q.x) || (Math.abs(c - o.x) === Math.abs(c - q.x) && q.x < o.x));
        // the banks: bank[dir] is a Map from a column to the first row of land
        const mid = new Map([[q.x, q.y]]), bank = { [-1]: new Map(), 1: new Map() };
        for (const way of [-1, 1]) for (let c = q.x + way, y = q.y; Math.abs(c - q.x) <= B.HALF + 1; c += way) {
            let best = -9;
            for (let r = y - 3, y0 = y; r <= y0 + 3; r++) { const v = rivers.at(c, r); if (v > best) { best = v; y = r; } }
            if (best < 2) break;
            mid.set(c, y);
        }
        for (const [c, y] of mid) for (const dir of [-1, 1]) {
            let r = y, n = 0;
            while (n < 20 && (t.ocean.has(c, r) || t.ocean.has(c, r + dir))) { r += dir; n++; }
            if (n < 20) bank[dir].set(c, r);
        }
        yield;
        const nearAt = (c, r) => land._near(Math.floor(c / C), Math.floor(r / C)), sites = t.castles;
        const places = nearAt(q.x, q.y), spots = [...places.nodes, ...places.edges.flatMap((e) => e.spurs.map((s) => s.n))].filter((n) => Math.abs(n.x - q.x) < 75 && Math.abs(n.y - q.y) < 85);
        const ramps = [...places.edges.flatMap((e) => [...e.ramps, ...(e.arches || [e.arch]).filter(Boolean)]), ...spots.flatMap((n) => n.ramps || [])].map((p) => p.box).filter(Boolean);
        /* may the ground be cleared here? (not in the water, nor where a village, graves, a mountain, a cave, a stair or a castle is) */
        const seen = new Map();
        const open = (c, r) => {
            const k = key(c, r);
            let v = seen.get(k);
            if (v !== undefined) return v;
            v = !t.ocean.has(c, r) && sites.castles.levelAt(c, r) < 0 && sites.outposts.levelAt(c, r) < 0
                && !spots.some((n) => { const d = Math.max(Math.abs(c - n.x), Math.abs(r - n.y)); return (n.tiers && d < 32) || (/^(TOWN|GRAVE|FIELD|RUIN|GIANT|GATE)$/.test(n.kind) && d < (n.kind === 'TOWN' ? 40 : (n.r || 9) + 6)) || (n.lake && d < Math.max(n.lake.a, n.lake.b) + 6) || (n.cave && inBox(n.cave.box, c, r, 4)) || (n.kind === 'CHEST' && d < 4); })
                && !ramps.some((b) => inBox(b, c, r, 4));
            seen.set(k, v);
            return v;
        };
        const path = (c, r) => land._field(c, r, nearAt(c, r)).path;
        const paths = new Map(), offWay = (c, r, d = B.WAY) => { const k = key(c, r); let v = paths.get(k); if (v === undefined) paths.set(k, (v = path(c, r))); return v >= d; };
        const taken = new Set();
        /* stand something on w x h cells, its anchor the lowest row's first; `tall`: rows its picture goes up, kept free of whatever else would stand in them */
        const put = (id, c, r, wide = 1, deep = 1, { pad = 0, way = B.WAY, tall = deep } = {}) => {
            if (r === null) return false;   // (no bank there)
            for (let y = r - deep + 1 - pad; y <= r + pad; y++) for (let x = c - pad; x < c + wide + pad; x++) if (!open(x, y) || !mine(x) || taken.has(key(x, y)) || (y > r - deep && y <= r && x >= c && x < c + wide && !offWay(x, y, way))) return false;
            w.things.set(key(c, r), id);
            for (let y = r - Math.max(deep, tall) + 1; y <= r; y++) for (let x = c; x < c + wide; x++) taken.add(key(x, y));
            return true;
        };
        for (const dir of [-1, 1]) {
            const side = SIDES[dir < 0 ? q.north : q.south], edge = bank[dir], cols = [...edge.keys()].filter((c) => Math.abs(c - q.x) <= B.HALF && mine(c)).sort((a, b) => a - b), s = dir < 0 ? 0 : 400, before = w.things.size;
            if (cols.length < 4) continue;
            const lo = cols[0], hi = cols[cols.length - 1], out = dir > 0 ? Math.max : Math.min;
            /* the bank over some columns: its row furthest from the river */
            const over = (a, b) => { let v = null; for (let c = a; c <= b; c++) if (edge.has(c)) v = v === null ? edge.get(c) : out(v, edge.get(c)); return v; };
            // the ground first, in whole blocks
            for (const c of cols) for (let d = 0; d <= B.DEEP; d++) {
                const r = edge.get(c) + dir * d;
                if (!open(c, r)) continue;
                const x = Math.floor(c / BW) * BW, y = Math.floor(r / BH) * BH;
                for (let j = y; j < y + BH; j++) for (let i = x; i < x + BW; i++) if (open(i, j)) w.clear.add(key(i, j));
                if (d === B.DEEP && !(c & 7)) yield;
            }
            yield;
            /* the way a siege weapon at a cell points: up or down the map over the river, or to the side where it runs so steeply that the water is nearer there */
            const aim = (c, r) => {
                const l = [...mid].filter(([x]) => Math.abs(x - c) <= 7), mx = l.reduce((a, p) => a + p[0], 0) / l.length, my = l.reduce((a, p) => a + p[1], 0) / l.length;
                const slope = l.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) / (l.reduce((a, [x]) => a + (x - mx) ** 2, 0) || 1), turn = slope * dir > 0 ? 1 : -1;
                const far = (dx, dy) => { for (let n = 1; n < 40; n++) if (t.ocean.has(c + dx * n, r + dy * n)) return n; return 99; };
                return Math.abs(slope) > 0.5 && far(turn, 0) < 0.8 * far(0, -dir) ? (turn > 0 ? 'E' : 'W') : dir > 0 ? 'N' : 'S';
            };
            const at = (c, d, wide = 1) => { const v = over(c, c + wide - 1); return v === null ? null : v + dir * d; }, shut = (d, deep) => (dir > 0 ? d + deep - 1 : d);   // (a thing's lowest row, its nearest to the river d up from the water)
            // spikes along the water, and a second line of them further up
            const spikes = (d, chance, n0) => { for (let c = lo, n = n0; c < hi; n++) c += H(s + n) < chance && put(`FORT_BARRICADE_${1 + Math.floor(2 * H(s + 40 + n))}`, c, at(c, d, 2), 2, 1, { tall: 2 }) ? 2 + Math.floor(1.35 * H(s + 80 + n)) : 1; };
            // the siege weapons: a ballista each side of the way, and a trebuchet behind, all of them pointed at the other bank
            for (const way of [-1, 1]) {
                const from = way < 0 ? q.x - 7 : q.x + 5, wreck = H(s + 220 + way) < B.WRECKED;
                for (let i = 0; i < 48; i++) { const c = from + way * (i % 12), up = 3 * Math.floor(i / 12); const r = at(c, shut(B.GUNS + up, 2), 3); if (r !== null && put(gun('BALLISTA', aim(c + 1, r), wreck, i), c, r, 3, 2, { tall: 3 })) break; }   // (further up where the bank is cramped)
            }
            const behind = H(s + 230) < 0.5 ? -1 : 1, wreck = H(s + 231) < B.WRECKED;
            for (let i = 0; i < 22; i++) {   // (on one side of the way, or where it has no room there on the other)
                const way = i < 11 ? behind : -behind, c = (way < 0 ? q.x - 9 : q.x + 6) + way * (i % 11);
                const r = at(c, shut(B.CAMP, 2), 4);
                if (r !== null && put(gun('TREBUCHET', aim(c + 2, r), wreck), c, r, 4, 2, { tall: dir > 0 ? 4 : 3 })) break;
            }
            yield;
            spikes(B.STAKES, 0.88, 0);
            // its banners, by the way
            for (const way of [-1, 1]) for (let i = 4; i < 9; i++) { const c = q.x + way * i - (way < 0 ? 1 : 0); if (put(side.banner, c, at(c, B.LINE + 2, 2), 2, 1, { tall: 3 })) break; }
            spikes(B.LINE, 0.75, 120);
            for (let n = 0, left = 2; n < 20 && left; n++) { const c = lo + Math.floor(H(s + 300 + n) * (hi - lo)); if (put(n & 1 ? 'FORT_WEAPON_RACK' : 'BARREL', c, at(c, B.LINE + 3 + Math.floor(4 * H(s + 320 + n)), 2), n & 1 ? 2 : 1, 1)) left--; }
            yield;
            // who keeps it: by turns one of the front line and one of the rear, on both sides of the way, each with some ground of his own (less of it where there is no room)
            const men = [], need = B.MEN[0] + Math.floor((B.MEN[1] - B.MEN[0] + 1) * H(s + 340)), turn = H(s + 341) < 0.5 ? 0 : 1;
            for (const gap of [5, 3, 2, 1]) for (let i = 0; i < 90 && men.length < need; i++) {
                const front = !(men.length & 1), way = ((men.length >> 1) + men.length + turn) & 1 ? 1 : -1, near = i < 60, c = q.x + (near ? way : -way) * (4 + Math.floor((B.HALF - 3) * H(s + 342 + i, gap)));
                const r = edge.has(c) ? at(c, front ? 3 + Math.floor(6 * H(s + 343 + i, gap + 7)) : B.LINE + 1 + Math.floor(6 * H(s + 343 + i, gap + 7))) : 0;
                if (!edge.has(c) || men.some(([x, y]) => Math.max(Math.abs(x - c), Math.abs(y - r)) < gap) || !put(front ? side.front : side.rear, c, r, 1, 1, { pad: gap > 2 ? 1 : 0 })) continue;
                men.push([c, r]);
            }
            // the dead: its own, and one of those who came across
            const foe = SIDES[dir < 0 ? q.south : q.north];
            for (let n = 0, left = 3; n < 30 && left; n++) { const c = lo + Math.floor(H(s + 350 + n) * (hi - lo + 1)); if (put((left === 1 ? foe : side).dead[n & 1], c, at(c, 1 + Math.floor(7 * H(s + 380 + n))), 1, 1, { way: 1 })) left--; }
            w.on[dir] = [...w.things.keys()].slice(before);
        }
        // by the way, at the water's edge or on the sand in the river, two of them at it still
        if (H(900) < B.DUEL) {
            const sand = (c, r) => (t.ocean.has(c, r) ? t.ocean.river(c, r) && t.ocean.depthAt(c, r, path(c, r)) === 2 : open(c, r)) && !taken.has(key(c, r));
            let best = null;
            for (let r = q.y - 16; r <= q.y + 16; r++) { if (!(r & 3)) yield; for (let c = q.x - 9; c <= q.x + 8; c++) {
                const p = [path(c, r), path(c + 1, r)], lo = Math.min(...p), hi = Math.max(...p);
                if (lo < 1.9 || hi > 7 || !mine(c) || !mine(c + 1) || ![[c, r], [c + 1, r], [c - 1, r], [c + 2, r], [c, r + 1], [c + 1, r + 1]].every(([x, y]) => sand(x, y))) continue;
                const cost = Math.abs(r - q.y) + 2 * Math.abs(lo - 2.6) + 3 * H(901, c * 3 + r);
                if (!best || cost < best[2]) best = [c, r, cost];
            } }
            if (best) {
                const [c, r] = best, left = H(902) < 0.5 ? q.north : q.south, right = left === q.north ? q.south : q.north;
                w.things.set(key(c, r), SIDES[left].duel + '_RIGHT'); w.things.set(key(c + 1, r), SIDES[right].duel + '_LEFT');
                w.duel = [c, r];
            }
        }
        for (const k of [...w.clear, ...w.things.keys()]) w.cells.set(k, null);
        let box = [Infinity, Infinity, -Infinity, -Infinity];
        for (const k of w.cells.keys()) { const c = Math.floor(k / K + 0.5), r = k - c * K; box = [Math.min(box[0], c), Math.min(box[1], r), Math.max(box[2], c), Math.max(box[3], r)]; }
        w.box = box;
        return w;
    }
    /* the works that reach into the bucket of a cell, or null */
    _at(c, r) {
        const bx = Math.floor(c / BUCKET), by = Math.floor(r / BUCKET), k = bx * 65536 + by;
        if (k === this._lastKey) return this._lastBucket;
        let out = this._buckets.get(k);
        if (out === undefined) {
            out = null;
            const t = this.terrain;
            if (t.map && t.land && t.ocean) {
                const gx = Math.floor((bx + 0.5) * BUCKET / C), gy = Math.floor((by + 0.5) * BUCKET / C), x0 = bx * BUCKET, y0 = by * BUCKET;
                for (let y = gy - 1; y <= gy + 1; y++) for (let x = gx - 1; x <= gx + 1; x++) for (const w of this.worksIn(x, y)) if (w.box[0] < x0 + BUCKET && w.box[2] >= x0 && w.box[1] < y0 + BUCKET && w.box[3] >= y0) (out ||= []).push(w);
            }
            this._buckets.set(k, out);
        }
        this._lastKey = k; this._lastBucket = out;
        return out;
    }
    /* is this ground the works keep level and bare? */
    clearAt(c, r) { const l = this._at(c, r); return !!l && l.some((w) => w.clear.has(key(c, r))); }
    /* what stands on a cell: an id, or undefined where they have no say */
    objectAt(c, r) {
        const l = this._at(c, r);
        if (l) for (const w of l) { const id = w.things.get(key(c, r)); if (id) return id; }
        return undefined;
    }
    /* could any of it lie within a box? */
    touches(x0, y0, x1, y1) {
        for (let y = y0; ; y = Math.min(y + BUCKET, y1)) { for (let x = x0; ; x = Math.min(x + BUCKET, x1)) { if (this._at(x, y)) return true; if (x >= x1) break; } if (y >= y1) return false; }
    }
}
const inBox = (b, c, r, pad = 0) => c >= b[0] - pad && c <= b[2] + pad && r >= b[1] - pad && r <= b[3] + pad;
