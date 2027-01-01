/* The overgrown cave (interiorDefinitions.js FOREST_CAVE; world/headhunter.js): there is one of it in a world, so it is laid out by hand, not at random. A spring falls out of the
   roof in its north-east corner and the cave has grown up round the stream:

        mouth (on a ledge) \                 / the spring
                            the drowned hall: a lake with an island, a giant mushroom on it
        the mushroom grove /       |         \
                          the root hollow --- the lair: the nest of the Poacher's Nightmare, the stream ending beside it

   The seed turns it about left to right, shifts its rooms a little and roughens their walls (the noise in CaveGenerator._roomLevel).

   WATER (_flood): `this.water` holds 1 for the shallows, waded through, and 2 for the deep, which nobody crosses. It is the forest's bog drawn by SeaRenderer, so a cell in it or
   within BANK of it belongs to the biome FOREST_CAVE_WATER_INTERIOR: there LAYER_2 is the bank, LAYER_1 the shallows, LAYER_0 the deep. Ledges, stairs and bridges keep off it.

   What grows (_dress): vines down the rock faces, reeds and lily pads in the water, mushrooms small to giant, the thickest in the grove; the rest is scattered like any cave's. */
import { CaveGenerator } from './caveGenerator.js';
import { biomeFactory } from '../biomeFactory.js';

const BANK = 2;
/* centre, radius of the floor, cells to a ledge (the rim starts four on), stretch along x and y. The first is where the depth objects go */
const ROOMS = {
    lair: { at: [31, 25], f: 10.5, tw: 1.7, ax: 1.05, ay: 0.95 },
    hall: { at: [2, -1], f: 11.5, tw: 1.7, ax: 1.35, ay: 0.95 },
    mouth: { at: [-27, -27], f: 4.5, tw: 4.5, ax: 1.2, ay: 0.9, b: 3 },
    spring: { at: [31, -24], f: 7, tw: 1.7, ax: 1.1, ay: 1 },
    grove: { at: [-36, 12], f: 7, tw: 1.7, ax: 0.95, ay: 1.25 },
    hollow: { at: [-9, 30], f: 6, tw: 1.7, ax: 1.5, ay: 0.85 },
};
/* ways between them: through these points, half as wide as w, from ledge la down to lb */
const WAYS = [
    { via: ['mouth', [-31, -14], [-20, -7], 'hall'], w: 2.6, bank: 2.5, la: 3, lb: 1 },
    { via: ['spring', [27, -13], [18, -8], 'hall'], w: 4, bank: 1.7 },
    { via: ['hall', [-20, 3], [-28, 9], 'grove'], w: 2.8, bank: 1.7 },
    { via: ['hall', [14, 11], [20, 19], 'lair'], w: 4, bank: 1.7 },
    { via: ['grove', [-34, 25], [-23, 31], 'hollow'], w: 2.2, bank: 1.6 },
    { via: ['hollow', [4, 34], [16, 32], 'lair'], w: 2.2, bank: 1.6 },
];
/* the stream, a point and its half width each; the lake, the island in it, the pool it ends in */
const STREAM = [[31, -28, 2.2], [30, -21, 1.5], [26, -13, 1.2], [18, -8, 1.3], [8, -3, 2], [2, -1, 3], [11, 8, 1.6], [16, 14, 1.2], [21, 20, 1.3], [25, 24, 1.8]];
const LAKE = { at: [1, -1], rx: 10.5, ry: 7.5 }, ISLAND = { at: [4, 0], r: 2.4 }, FORD = { to: [2, 12], w: 1.8 };
const POOLS = [{ at: [31, -27], rx: 4.6, ry: 3.4 }, { at: [24, 25], rx: 3.8, ry: 5 }, { at: [-36, 15], rx: 2.6, ry: 2.2 }];
const S = ['GLOWSHROOM_S1', 'GLOWSHROOM_S2', 'GLOWSHROOM_S3'], M = ['GLOWSHROOM_M1', 'GLOWSHROOM_M2', 'GLOWSHROOM_M3'], L = ['GLOWSHROOM_L1', 'GLOWSHROOM_L2', 'GLOWSHROOM_L3'];
const GIANTS = ['GLOWSHROOM_G1', 'GLOWSHROOM_G2', 'GLOWSHROOM_G3'];
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

export class OvergrownCaveGenerator extends CaveGenerator {
    _placeRooms() {
        this.turn = this._rng() < 0.5 ? -1 : 1;
        this.at = {};
        return Object.entries(ROOMS).map(([id, o], i) => {
            const jog = id === 'hall' || id === 'lair' || id === 'spring' ? 0 : 2;   // (where the stream runs they keep to it)
            const [cx, cy] = this.at[id] = this._turned([o.at[0] + this._int(-jog, jog), o.at[1] + this._int(-jog, jog)]), b = o.b || this.floorN;
            return { id, cx, cy, b, f: o.f, tw: o.tw, e: o.f + (this.wallN - 1 - b) * o.tw + 2, ax: o.ax, ay: o.ay, p: this.config.roomShape || 2.2, n1: 0.9, l1: 12, n2: 0.3, l2: 6, salt: 100 + i * 37 };
        });
    }
    _turned([c, r]) { return [c * this.turn, r]; }

    _planPaths() {
        for (const way of WAYS) {
            const pts = way.via.map((v) => (typeof v === 'string' ? this.at[v] : this._turned(v))), n = pts.length - 1, la = way.la || this.floorN, lb = way.lb || this.floorN;
            for (let i = 0; i < n; i++) {
                const lv = (k) => la + (lb - la) * (k / n);
                this.paths.push(this._makePath(pts[i], pts[i + 1], { w: way.w, bank: way.bank, la: lv(i), lb: lv(i + 1), wind: false }));
            }
        }
    }

    /* ------------------------------------------------------------------ the water */
    /* how far a cell is into the water, in cells from its edge (0 and less: dry) */
    _wet(c, r) {
        const x = c * this.turn, ragged = 0.55 * this._vnoise(c, r, 4, 2203), round = (p) => (1 - Math.hypot((x - p.at[0]) / p.rx, (r - p.at[1]) / p.ry)) * Math.min(p.rx, p.ry);
        let d = Math.max(round(LAKE), ...POOLS.map(round));
        for (let i = 1; i < STREAM.length; i++) {
            const [ax, ay, aw] = STREAM[i - 1], [bx, by, bw] = STREAM[i], vx = bx - ax, vy = by - ay;
            const u = Math.max(0, Math.min(1, ((x - ax) * vx + (r - ay) * vy) / (vx * vx + vy * vy)));
            d = Math.max(d, aw + (bw - aw) * u - Math.hypot(x - ax - vx * u, r - ay - vy * u));
        }
        return Math.min(d + ragged, Math.hypot(x - ISLAND.at[0], r - ISLAND.at[1]) - ISLAND.r);
    }
    /* a ledge the digging left behind the rock, where it cannot be seen from the cave, is rock too */
    _sealOutside() {
        const { comp, seen } = this._reachable(), open = new Uint8Array(this.level.length);
        let edge = [...open.keys()].filter((i) => comp[i] >= 0 && seen.has(comp[i]));
        for (let far = 0; far < 7; far++) {   // (so many cells of rock face and ledge, from where one can stand)
            for (const i of edge) open[i] = 1;
            edge = edge.flatMap((i) => [i - 1, i + 1, i - this.W, i + this.W]).filter((i) => !open[i] && this.level[i] < this.wallN);
        }
        this.level = this.level.map((lv, i) => (open[i] ? lv : this.wallN));
    }
    _flood() {
        this._sealOutside();
        this.water = new Uint8Array(this.W * this.H);
        const dry = (c, r) => this._lv(c, r) >= 3 || this._stairCells.has((c + 2048) * 4096 + (r + 2048));
        const ford = (c, r) => {   // the way out to the island is never deep
            const x = c * this.turn, [ax, ay] = ISLAND.at, [bx, by] = FORD.to, vx = bx - ax, vy = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * vx + (r - ay) * vy) / (vx * vx + vy * vy)));
            return Math.hypot(x - ax - vx * u, r - ay - vy * u) < FORD.w || Math.hypot(x - ax, r - ay) < ISLAND.r + 1.6;
        };
        for (let r = this.bounds.minR + 3; r <= this.bounds.maxR - 3; r++)
            for (let c = this.bounds.minC + 3; c <= this.bounds.maxC - 3; c++) {
                const d = this._wet(c, r);
                if (d <= 0 || dry(c, r) || N8.some(([dc, dr]) => this._stairCells.has((c + dc + 2048) * 4096 + (r + dr + 2048)))) continue;
                this.water[this._idx(c, r)] = d > 2.6 && !ford(c, r) ? 2 : 1;
            }
        // one cell of it alone is a puddle, and one dry cell in it a stone: neither
        for (let pass = 0; pass < 2; pass++) for (let r = this.bounds.minR + 3; r <= this.bounds.maxR - 3; r++) for (let c = this.bounds.minC + 3; c <= this.bounds.maxC - 3; c++) {
            const i = this._idx(c, r), near = N8.filter(([dc, dr]) => this.water[this._idx(c + dc, r + dr)]).length;
            if (this.water[i] && near < 3) this.water[i] = 0;
            else if (!this.water[i] && near > 5 && !dry(c, r)) this.water[i] = 1;
        }
        // the deep has shallows all round it; and where it cuts something off, there is none
        const edge = [];
        for (let i = 0; i < this.water.length; i++) if (this.water[i] === 2 && N8.some(([dc, dr]) => !this.water[i + dr * this.W + dc])) edge.push(i);
        for (const i of edge) this.water[i] = 1;
        if (this._reachable().lost.length) this.water = this.water.map((w) => (w ? 1 : 0));
        // no cliff is raised in it, no stair cut, no bridge thrown over it (caveHeights.js)
        for (let i = 0; i < this.water.length; i++) if (this.water[i]) this.protect[i] = 1;
    }
    waterAt(c, r) { return this._inside(c, r) && this.water ? this.water[this._idx(c, r)] : 0; }
    _nearWater(c, r, n = BANK) {
        for (let dr = -n; dr <= n; dr++) for (let dc = -n; dc <= n; dc++) if (this.waterAt(c + dc, r + dr)) return true;
        return false;
    }
    _walkable(c, r) { return this.waterAt(c, r) !== 2 && super._walkable(c, r); }
    /* (nothing that is put down in any cave lies in the water) */
    _openCell(c, r) { return !this.waterAt(c, r) && super._openCell(c, r); }
    _groundCell(c, r) { return !this.waterAt(c, r) && super._groundCell(c, r); }

    /* ------------------------------------------------------------------ what grows */
    _dress() {
        const pick = (list, c, r, salt) => list[Math.floor(this._hash(c, r, salt) * list.length) % list.length], free = (c, r) => !this.objects.has(`${c},${r}`) && !this.reserved.has(`${c},${r}`);
        const put = (c, r, id, solid = false) => { this.objects.set(`${c},${r}`, id); if (solid) this.solid.add(`${c},${r}`); };
        const clear = (c, r, n) => { for (let dr = -n; dr <= n; dr++) for (let dc = -n; dc <= n; dc++) if (this.solid.has(`${c + dc},${r + dr}`)) return false; return true; };
        const stand = (c, r, id, apart = 2) => { if (!free(c, r) || !this._openCell(c, r) || !clear(c, r, apart)) return false; put(c, r, id, true); return true; };
        const place = ([x, y], id, reach, apart) => {   // as near as it will go
            const spots = [];
            for (let dr = -reach; dr <= reach; dr++) for (let dc = -reach; dc <= reach; dc++) spots.push([x + dc, y + dr, dc * dc + dr * dr]);
            return spots.sort((a, b) => a[2] - b[2]).find(([c, r]) => stand(c, r, id, apart)) || null;
        };
        // the giants: on the island, in the grove, in the hollow, by the spring
        this.giants = [[ISLAND.at, 0], [[-36, 9], 1], [[-9, 29], 2], [[36, -21], 0]].map(([p, n]) => place(this._turned(p), GIANTS[n], 4, 3)).filter(Boolean);
        // the spring, out of the dark of the roof and down the rock into its pool: the column of water stands in the first wet row under the face
        const [sc] = this._turned([31, 0]);
        for (let k = 0; k < 7 && !this.fall; k++) for (const c of k ? [sc - k, sc + k] : [sc]) {
            let r = -24;
            while (r > this.bounds.minR && this.waterAt(c, r) && this.waterAt(c + 1, r)) r--;
            if (r < -24 && !this.fall && this.waterAt(c - 1, r + 1) && this.waterAt(c + 2, r + 1)) { this.fall = [c, r + 1]; put(c, r + 1, 'CAVE_WATERFALL'); }
        }
        const grove = this.at.grove, hollow = this.at.hollow;
        for (let r = this.bounds.minR + 3; r <= this.bounds.maxR - 3; r++) for (let c = this.bounds.minC + 3; c <= this.bounds.maxC - 3; c++) {
            if (!free(c, r)) continue;
            const wet = this.waterAt(c, r), h = this._hash(c, r, 3001), lv = this._lv(c, r);
            if (wet) {
                const deep = N8.every(([dc, dr]) => this.waterAt(c + dc, r + dr));
                if (this.fall && Math.abs(c - this.fall[0]) < 4 && Math.abs(r - this.fall[1]) < 3) continue;
                if (deep && h < 0.07) put(c, r, pick(['LILY_PADS_1', 'LILY_PADS_2', 'LILY_PADS_3', 'LILY_PADS_4'], c, r, 3002));
                else if (!deep && wet === 1 && h < 0.3) put(c, r, pick(['SWAMP_REEDS_1', 'SWAMP_REEDS_2', 'SWAMP_REEDS_3'], c, r, 3003));
                continue;
            }
            // under a rock face that looks south: vines hang down it
            const over = this._lv(c, r - 1);
            if (over > lv && over >= 3 && lv < this.wallN && !this._stairCells.has((c + 2048) * 4096 + (r - 1 + 2048)) && !this._stairCells.has((c + 2048) * 4096 + (r + 2048)) && Math.abs(c - this.doorCol) > 1) {
                const wide = this._lv(c + 1, r - 1) === over && this._lv(c + 1, r) === lv && free(c + 1, r) && Math.abs(c + 1 - this.doorCol) > 1, left = this.objects.get(`${c - 1},${r}`);
                if (left && /^CAVE_VINES_W/.test(left)) continue;
                if (wide && h < 0.3) put(c, r, pick(['CAVE_VINES_W1', 'CAVE_VINES_W2', 'CAVE_VINES_W3', 'CAVE_VINES_W4'], c, r, 3004));
                else if (h < 0.62) put(c, r, pick(['CAVE_VINES_1', 'CAVE_VINES_2', 'CAVE_VINES_3', 'CAVE_VINES_4'], c, r, 3005));
                continue;
            }
            const near = (p, n) => Math.hypot(c - p[0], (r - p[1]) * 0.9) < n;
            if (near(grove, 11)) {
                if (h < 0.035) stand(c, r, pick(L, c, r, 3006), 1); else if (h < 0.1) stand(c, r, pick(M, c, r, 3007), 1); else if (h < 0.24 && this._groundCell(c, r)) put(c, r, pick(S, c, r, 3008));
            } else if (near(hollow, 11) && h < 0.09) stand(c, r, pick(['CAVE_ROOTS_1', 'CAVE_ROOTS_2', 'CAVE_ROOTS_3'], c, r, 3009), 1);
            else if (this._nearWater(c, r, 3) && h < 0.17 && this._groundCell(c, r)) put(c, r, pick(['CAVE_FERN_1', 'CAVE_FERN_2', 'CAVE_FERN_3', 'CAVE_PLANT_1', 'CAVE_PLANT_2', 'CAVE_PLANT_3', 'CAVE_PLANT_4', 'CAVE_BLOOMS_1', ...S], c, r, 3010));
        }
    }

    /* ------------------------------------------------------------------ the generator interface */
    getBiomeAt(col, row) { return this.water && this._inside(col, row) && this._lv(col, row) < 3 && this._nearWater(col, row) ? biomeFactory.getBiome('FOREST_CAVE_WATER_INTERIOR') : super.getBiomeAt(col, row); }
    getTileAt(col, row) {
        if (!this._inside(col, row)) return this.TILES['LAYER_' + this.wallN];   // (rock without end: LAYER_0 here is water)
        const w = this.waterAt(col, row);
        if (w) return w === 2 ? this.TILES.LAYER_0 : this.TILES.LAYER_1;
        if (this._lv(col, row) < 3 && this._nearWater(col, row)) return this.TILES.LAYER_2;
        return super.getTileAt(col, row);
    }
}
