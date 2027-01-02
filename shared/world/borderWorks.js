/* BORDER WORKS - the battlements at the crossings of the river between Altus and Panzeria.

   The two were at war once, and wherever a way wades through the border river (landPlan.js, rivers.js) both banks were walled against each other. The war is
   over and nobody won it: the walls stand in pieces, the siege weapons rot where they were last loaded, and the soldiers of both sides, shackled and
   hollow, go on keeping watch on each other, and killing each other, for no one.

   Each bank has, from the water up: stakes, ballistas aimed across, its wall (stretches of real battlement, a level high and THICK rows deep, drawn as a
   castle's on the Altus bank and as a Panzerian outpost's on the other, with breaches, broken ends and gaps in the parapet) open where the way goes through, and
   behind it a trebuchet, the banners and what the garrison left. Legionaries and watchmen keep the Altus side, frostbitten warriors and trappers the
   Panzerian. By the water some of them are still at it (the DUEL figures: story/encounters/borderDuel.js).

   Everything follows the bank, column by column, and comes from the seed: nothing is stored, and a crossing has its works in a world begun before there were any.
   The land is told to lie level and bare where they stand (LandPlan._sheetSteps asks levelAt and clearAt), and the world asks objectAt what is on a cell.
   Only worlds with a map (worldMap.js) have them. */
import { LAND } from './landPlan.js';

export const BORDER_WORKS = {
    HALF: 17,            // columns either side of the way
    THICK: 3,            // rows of wall
    WALL: 3, GROUND: 2,  // levels
    STAKES: 2, GUNS: 5, LINE: 9, CAMP: 17, DEEP: 20,   // how many rows up from the water each stands, and how deep the works go in all
    WAY: 3.3,            // cells from the middle of a path that nothing solid stands on
    BREACH: 0.3, WRECKED: 0.5, DUEL: 0.75,
};
const B = BORDER_WORKS, K = 4194304, BUCKET = 32, C = LAND.CELL, BW = 4, BH = 3;   // (BW x BH: the blocks the land's rock is cut in)
const SNOW = 'SNOWY_MOUNTAINS', ALTUS = new Set(['PLAINS', 'MARIONETTE_FOREST']);
const key = (c, r) => c * K + r;

/* who and what stands on either bank. `gun`: aimed at the other one */
export const SIDES = {
    ALTUS: { grounds: 'CASTLE_GROUNDS', guns: { N: ['FORT_BALLISTA_1', 'FORT_BALLISTA_2', 'BALLISTA_WRECK'], S: ['FORT_BALLISTA_S', 'FORT_BALLISTA_S', 'BALLISTA_WRECK_S'] },
        front: 'LEGIONARY_PATROL', rear: 'WATCHMAN_PATROL', dead: ['BORDER_DEAD_LEGIONARY', 'BORDER_DEAD_WATCHMAN'], banner: 'ALTUS_WAR_BANNER', rubble: 'ALTUS_RUBBLE', duel: 'BORDER_DUEL_LEGIONARY' },
    PANZERIA: { grounds: 'OUTPOST_GROUNDS', guns: { N: ['FORT_BALLISTA_1', 'FORT_BALLISTA_2', 'BALLISTA_WRECK'], S: ['FORT_BALLISTA_S', 'FORT_BALLISTA_S', 'BALLISTA_WRECK_S'] },
        front: 'FROSTBITTEN_WARRIOR_PATROL', rear: 'FROZEN_TRAPPER_PATROL', dead: ['BORDER_DEAD_WARRIOR', 'BORDER_DEAD_TRAPPER'], banner: 'PANZERIAN_WAR_BANNER', rubble: 'PANZERIAN_RUBBLE', duel: 'BORDER_DUEL_WARRIOR' },
};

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
    /* The works of one crossing: { x, y, north, south, wall: Map cell -> { grounds, bare (no parapet) }, clear: Set of cells, things: Map cell -> id, box } */
    *_planSteps(q, gx, gy) {
        const t = this.terrain, land = t.land, rivers = t.ocean.rivers, salt = q.x * 7 + q.y * 13;
        const H = (n, m = 0) => t._hash(q.x + m * 31, q.y - m * 17, 9300 + n);
        const w = { ...q, wall: new Map(), clear: new Set(), things: new Map(), cells: new Map(), box: null, salt };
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
            for (let y = r - deep + 1 - pad; y <= r + pad; y++) for (let x = c - pad; x < c + wide + pad; x++) if (!open(x, y) || !mine(x) || w.wall.has(key(x, y)) || taken.has(key(x, y)) || (y > r - deep && y <= r && x >= c && x < c + wide && !offWay(x, y, way))) return false;
            for (const y of [r + 1, r + 2]) for (let x = c; x < c + wide; x++) if (w.wall.has(key(x, r - deep + 1 - (y - r)))) return false;   // (under a wall's face, or its foot, nothing can stand)
            w.things.set(key(c, r), id);
            for (let y = r - Math.max(deep, tall) + 1; y <= r; y++) for (let x = c; x < c + wide; x++) taken.add(key(x, y));
            return true;
        };
        for (const dir of [-1, 1]) {
            const side = SIDES[dir < 0 ? q.north : q.south], edge = bank[dir], cols = [...edge.keys()].filter((c) => Math.abs(c - q.x) <= B.HALF && mine(c)).sort((a, b) => a - b), s = dir < 0 ? 0 : 400;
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
            const level = (c, r) => w.clear.has(key(c, r));
            // the wall: stretches of it, each straight, as far from the water as its columns need, broken by the way and by the years
            const ends = [], rowsOf = (base) => Array.from({ length: B.THICK }, (_, i) => base + dir * (B.LINE + i));
            const fits = (a, b, base) => { for (let c = a; c <= b; c++) { if (!mine(c) || !edge.has(c)) return false; for (let i = -2; i < B.THICK + 2; i++) { const r = base + dir * (B.LINE + i); if (!level(c, r) || !offWay(c, r)) return false; } } return true; };
            for (let c = lo, n = 0, last = null; c <= hi - 3; n++) {
                let b = Math.min(hi, c + 5 + Math.floor(5 * H(s + n))), base = null, flat = 0;
                for (; b >= c + 3; b--) {
                    base = over(c - 1, b + 1);
                    flat = Math.abs(base - dir * 0 - (dir > 0 ? Math.min : Math.max)(...Array.from({ length: b - c + 1 }, (_, i) => edge.get(c + i) ?? base)));
                    if (last !== null && last.b === c - 1 && Math.abs(last.base - base) <= 2 && fits(c, b, last.base)) base = last.base;   // (it goes on in one line)
                    if ((flat <= 5 || b === c + 3) && fits(c, b, base)) break;
                }
                if (b < c + 3) { c++; continue; }
                if (last && last.b === c - 1 && last.base !== base) { c++; last = null; continue; }   // (a step in it is a break in it)
                for (const r of rowsOf(base)) for (let x = c; x <= b; x++) w.wall.set(key(x, r), { grounds: side.grounds, bare: false });
                last = { a: c, b, base };
                ends.push(last);
                c = b + 1;
                if (H(s + 40 + n) < B.BREACH) { c += 2 + Math.floor(2 * H(s + 60 + n)); last = null; }
            }
            yield;
            // what joins what; then its ends crumble, and its parapet
            const runs = ends.reduce((l, e) => { const p = l[l.length - 1]; if (p && p.b === e.a - 1 && p.base === e.base) p.b = e.b; else l.push({ ...e }); return l; }, []);
            runs.forEach((e, n) => {
                for (const [c, step, m] of [[e.a, 1, 0], [e.b, -1, 1]]) if (e.b - e.a >= 5 && H(s + 80 + n * 2 + m) < 0.55) for (const x of [c, c + step]) w.wall.delete(key(x, e.base + dir * B.LINE));   // (the row towards the river, two cells of it)
                for (let c = e.a; c <= e.b; c++) if (H(s + 120 + ((c - lo) >> 1)) < 0.3) for (const r of rowsOf(e.base)) { const v = w.wall.get(key(c, r)); if (v) v.bare = true; }
            });
            w[dir < 0 ? 'northWall' : 'southWall'] = runs;
            // down the south face of a wall its picture hangs two rows: on the Altus bank behind it, on the other before it
            for (const k of [...w.wall.keys()]) for (const d of [1, 2]) { const c = Math.floor(k / K + 0.5), r = k - c * K; taken.add(key(c, r + d)); }
            const at = (c, d, wide = 1) => over(c, c + wide - 1) + dir * d, shut = (d, deep) => (dir > 0 ? d + deep - 1 : d);   // (a thing's lowest row, its nearest to the river d up from the water)
            // stakes along the water
            for (let c = lo, n = 0; c < hi; n++) { c += H(s + 160 + n) < 0.72 && put(`FORT_BARRICADE_${1 + Math.floor(2 * H(s + 180 + n))}`, c, at(c, B.STAKES, 2), 2, 1, { tall: 2 }) ? 2 + Math.floor(1.6 * H(s + 200 + n)) : 1; }
            yield;
            // the siege weapons: one each side of the way, aimed across it, and a trebuchet behind the wall
            const guns = side.guns[dir > 0 ? 'N' : 'S'];
            for (const way of [-1, 1]) {
                const from = way < 0 ? q.x - 7 : q.x + 5, wreck = H(s + 220 + way) < B.WRECKED;
                for (let i = 0; i < 12; i++) { const c = from + way * i; if (put(wreck ? guns[2] : guns[i & 1], c, at(c, shut(B.GUNS, 2), 3), 3, 2, { tall: 3 })) break; }
            }
            const behind = H(s + 230) < 0.5 ? -1 : 1, engine = H(s + 231) < B.WRECKED ? 'TREBUCHET_WRECK' : 'FORT_TREBUCHET';
            for (let i = 0; i < 22; i++) {   // (on one side of the way, or where it has no room there on the other)
                const way = i < 11 ? behind : -behind, c = (way < 0 ? q.x - 9 : q.x + 6) + way * (i % 11);
                if (put(engine, c, at(c, shut(B.CAMP - (dir > 0 ? 0 : 2), 2), 4), 4, 2, { tall: dir > 0 ? 3 : 2 })) break;
            }
            yield;
            // its banners, by the way through the wall
            for (const way of [-1, 1]) for (let i = 4; i < 9; i++) { const c = q.x + way * i - (way < 0 ? 1 : 0); if (put(side.banner, c, at(c, dir > 0 ? B.LINE + B.THICK + 3 : B.LINE + B.THICK + 1, 2), 2, 1, { tall: 3 })) break; }
            // the fallen stone, in the breaches and at the wall's foot
            for (let n = 0, left = 4; n < 26 && left; n++) { const c = lo + Math.floor(H(s + 240 + n) * (hi - lo)); if (put(side.rubble + '_' + (1 + (n & 1)), c, at(c, B.LINE - 1 + Math.floor(4 * H(s + 270 + n)), 2), 2, 1, { tall: 2 })) left--; }
            for (let n = 0, left = 2; n < 20 && left; n++) { const c = lo + Math.floor(H(s + 300 + n) * (hi - lo)); if (put(n & 1 ? 'FORT_WEAPON_RACK' : 'BARREL', c, at(c, B.LINE + B.THICK + 3 + Math.floor(3 * H(s + 320 + n)), 2), n & 1 ? 2 : 1, 1)) left--; }
            yield;
            // who keeps it: one between the water and the wall, one behind, either side of the way
            const turn = H(s + 340) < 0.5 ? -1 : 1;
            for (const [who, way, d] of [[side.front, turn, B.LINE - 3], [side.rear, -turn, B.LINE + B.THICK + 3]])
                for (let i = 0, done = false; i < 48 && !done; i++) { const c = q.x + way * (5 + (i % 12)) * (i < 24 ? 1 : -1); done = edge.has(c) && put(who, c, at(c, d + (Math.floor(i / 12) % 2)), 1, 1, { pad: i < 24 ? 1 : 0 }); }
            // the dead: its own, and one of those who came across
            const foe = SIDES[dir < 0 ? q.south : q.north];
            for (let n = 0, left = 3; n < 30 && left; n++) { const c = lo + Math.floor(H(s + 350 + n) * (hi - lo + 1)); if (put((left === 1 ? foe : side).dead[n & 1], c, at(c, 1 + Math.floor(7 * H(s + 380 + n))), 1, 1, { way: 1 })) left--; }
        }
        // by the way, at the water's edge or on the sand in the river, two of them at it still
        if (H(900) < B.DUEL) {
            const sand = (c, r) => (t.ocean.has(c, r) ? t.ocean.river(c, r) && t.ocean.depthAt(c, r, path(c, r)) === 2 : open(c, r)) && !taken.has(key(c, r)) && !w.wall.has(key(c, r));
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
    _wall(c, r) { const l = this._at(c, r); if (l) for (const w of l) { const v = w.wall.get(key(c, r)); if (v) return v; } return null; }
    /* a wall's level, -1 where there is none */
    levelAt(c, r) { return this._wall(c, r) ? B.WALL : -1; }
    groundsAt(c, r) { const v = this._wall(c, r); return v ? v.grounds : null; }
    /* has the parapet fallen off it here? */
    bareAt(c, r) { const v = this._wall(c, r); return !!v && v.bare; }
    /* is this ground the works keep level and bare? */
    clearAt(c, r) { const l = this._at(c, r); return !!l && l.some((w) => w.clear.has(key(c, r))); }
    /* what stands on a cell: an id; null where nothing may (a wall); undefined where they have no say */
    objectAt(c, r) {
        const l = this._at(c, r);
        if (!l) return undefined;
        for (const w of l) { const id = w.things.get(key(c, r)); if (id) return id; }
        return this._wall(c, r) ? null : undefined;
    }
    /* could any of it lie within a box? */
    touches(x0, y0, x1, y1) {
        for (let y = y0; ; y = Math.min(y + BUCKET, y1)) { for (let x = x0; ; x = Math.min(x + BUCKET, x1)) { if (this._at(x, y)) return true; if (x >= x1) break; } if (y >= y1) return false; }
    }
}
const inBox = (b, c, r, pad = 0) => c >= b[0] - pad && c <= b[2] + pad && r >= b[1] - pad && r <= b[3] + pad;
