/* BRIDGE SITES - two-tall mesas with natural bridges: ground that is walked on top of AND underneath.

   Every cell of the world has one level (TerrainGenerator.getTileAt). A bridge cell keeps that: its level is its deck's. What is new is a PASS, a list of
   cells that can also be walked at the low ground's level, beneath the deck. Which of the two a walker is on is the walker's own business
   (`under`: WorldManager.canMove / underAfter), decided by where they came from: off the low ground you go under, off the plateau you go over.

   A mesa stands two levels (DECK - LOW) straight up out of the low ground, so there is headroom. Its south faces are two cells tall: the top level stands
   on a one-row step of the level between (as a castle's walls do: the packs' cliffExtStep), so below a deck's last row lie the step's row and the
   row its foot hangs into. Those two belong to the pass: they are its open side.

   A bridge joins a mesa on its west to one on its east, over a gap that is open low ground north and south of it all the way out of the site, or
   (`dir: 'NS'`) one on its north to one on its south, over a gap open to its west and east: never a tunnel into a block of rock. The second kind has no
   open side to be seen from the south: it is a neck of rock seen from above, and what is walked beneath it, from west to east, starts below the northern
   mesa's two-tall face. PLANS: one span, two over the same canyon, three mesas in a row, a span to the south, and one of each.

   Which squares of the world hold one comes from the seed. Nothing is stored. */
import { LAND } from './landPlan.js';
export const BRIDGE_SITES = {
    ON: true,
    REGION: 170,
    CHANCE: 0.5,
    TRIES: 40,
    VILLAGE_CLEAR: 26,    // no village is begun this near one (StructureSpawner): its streets would run into the mesa
    START_CLEAR: 110,     // none within this many cells of the start of the world: the first villages keep their ground
    LOW: 2, STEP: 3, DECK: 4,
    BIOMES: ['PLAINS', 'DESERT', 'SNOWY_MOUNTAINS'],
};
const W = 42, H = 31;

const SPAN = 3;                // rows of a deck (the last is its lip, where nobody walks)

/* `draw(rect)` lays the mesas out; spans: [c0, c1, top] a deck over the columns of the gap c0..c1; necks: [c0, c1, edge, south] one from the row under
   the northern mesa's last, `edge`, to the row before the southern one's first, `south` */
function buildPlan(draw, spans, necks = []) {
    const { LOW, STEP, DECK } = BRIDGE_SITES;
    const g = Array.from({ length: H }, () => new Array(W).fill(LOW));
    const rect = (v, x0, x1, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = v; };
    // the west mesa and the terrace the way up goes by
    rect(DECK, 3, 15, 5, 20); rect(LOW, 3, 4, 5, 9); rect(LOW, 5, 8, 5, 6);
    rect(STEP, 1, 9, 21, 26); rect(LOW, 1, 1, 21, 22);
    draw((...a) => rect(DECK, ...a), (...a) => rect(LOW, ...a));
    for (const [c0, c1, top] of spans) rect(DECK, c0, c1, top, top + SPAN - 1);
    for (const [c0, c1, edge, south] of necks) rect(DECK, c0, c1, edge, south - 1);
    for (let x = 0; x < W; x++) for (let y = H - 2; y >= 0; y--) if (g[y][x] === DECK && g[y + 1][x] === LOW) g[y + 1][x] = STEP;
    const stair = (ox, oy) => ({ kind: 'S', ox, oy, w: 5, h: 3, walk: [ox + 1, oy, 3, 3], carve: [ox + 1, oy + 1, 3, 1], dirs: ['UP', 'DOWN'], mask: ['FWWWF', 'RWWWR', 'RWWWR'], style: 0 });
    return {
        level: g,
        stairs: [stair(4, 19), stair(3, 25)],
        // c0..c1 x r0..r1: the cells walked beneath (north to south); r0: the deck's first row, lip: its last; the open side is lip, lip + 1 and lip + 2 = r1
        passes: [...spans.map(([c0, c1, top], i) => ({ kind: 'span' + i, c0, c1, r0: top, lip: top + SPAN - 1, r1: top + SPAN + 1 })), ...necks.map(([c0, c1, edge, south], i) => neck(c0, c1, edge, south, { kind: 'neck' + i }))],
    };
}
/* the pass under a north-south deck: walked from its west to its east. `edge`: the row under the northern mesa's last (its face runs down there, and its foot
   hangs into the next: r0 is the one after), `south`: the southern mesa's first */
export const neck = (c0, c1, edge, south, more) => ({ ...more, dir: 'NS', c0, c1, top: edge, r0: edge + 2, r1: south - 1, lip: south - 1 });
export const BRIDGE_PLANS = [
    // one span
    buildPlan((up, down) => { up(23, 38, 5, 24); down(23, 25, 5, 6); up(29, 34, 3, 4); down(37, 38, 5, 8); down(32, 38, 23, 24); down(15, 15, 5, 7); }, [[16, 22, 11]]),
    // two over one canyon, which bends between them
    buildPlan((up, down) => { up(22, 38, 3, 26); down(22, 27, 3, 4); down(36, 38, 3, 8); down(30, 38, 25, 26); down(37, 38, 21, 24); up(14, 17, 15, 24); up(9, 13, 3, 4); }, [[16, 21, 7], [18, 21, 18]]),
    // three mesas in a row
    buildPlan((up, down) => { up(21, 27, 7, 18); down(21, 21, 7, 7); down(26, 27, 18, 18); up(34, 39, 6, 22); down(38, 39, 6, 9); down(34, 35, 21, 22); }, [[16, 20, 10], [28, 33, 12]]),
    // round the head of a canyon and over it to the south
    buildPlan((up, down) => { up(16, 38, 3, 10); down(16, 19, 3, 4); down(36, 38, 3, 5); up(23, 38, 19, 27); down(23, 24, 25, 27); down(36, 38, 26, 27); }, [], [[29, 33, 11, 19]]),
    // one of each: east, and then south
    buildPlan((up, down) => { up(23, 38, 3, 11); up(23, 25, 12, 12); down(35, 38, 3, 4); up(22, 38, 19, 27); down(22, 25, 26, 27); down(37, 38, 19, 21); }, [[16, 22, 7]], [[28, 32, 12, 19]]),
];
export const BRIDGE_PLAN = { W, H };

/* the ground about a deck that is kept bare: its ends, and the way in and out beneath it */
export const nearPass = (p, c, r) => { const w = p.dir ? 4 : 2; return c >= p.c0 - w && c <= p.c1 + w && r >= p.r0 - 4 && r <= p.r1 + 4; };

function hash(seed, a, b, salt) {
    let h = (seed | 0) ^ Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(salt | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

export class BridgeSites {
    constructor(terrain) {
        this.terrain = terrain;
        this._regions = new Map();
    }
    /* planned land (landPlan.js): a site is one of its places, one square of it a region, and bridges span its canyons too */
    get land() { return this.terrain.land || null; }
    get region() { return this.land ? LAND.CELL : BRIDGE_SITES.REGION; }
    /* the site of region (rx, ry), or null: { id, x, y (its box's corner), plan, passes, stairs } in world cells */
    _site(rx, ry) {
        const k = rx + ',' + ry;
        let site = this._regions.get(k);
        if (site !== undefined) return site;
        this._regions.set(k, null);
        if (this.land) {   // (one of its places)
            const n = this.land.node(rx, ry);
            site = BRIDGE_SITES.ON && n.kind === 'SPAN' ? this._place(k, n.x - (W >> 1), n.y - (H >> 1)) : null;
            this._regions.set(k, site);
            return site;
        }
        const B = BRIDGE_SITES, s = this.terrain.seed;
        site = null;
        if (B.ON && this.terrain.tallTerrain !== false && hash(s, rx, ry, 311) < B.CHANCE) {
            for (let t = 0; t < B.TRIES && !site; t++) {
                const x = rx * B.REGION + 4 + Math.floor(hash(s, rx, ry, 320 + t * 2) * (B.REGION - W - 8));
                const y = ry * B.REGION + 4 + Math.floor(hash(s, rx, ry, 321 + t * 2) * (B.REGION - H - 8));
                if (this._valid(x, y)) site = this._place(k, x, y);
            }
        }
        this._regions.set(k, site);
        return site;
    }
    _place(k, x, y) {
        const id = 'bridge:' + k, plan = BRIDGE_PLANS[Math.floor(hash(this.terrain.seed, x, y, 312) * BRIDGE_PLANS.length)];
        return {
            id, x, y, plan,
            passes: plan.passes.map((p) => ({ ...p, id: id + ':' + p.kind, c0: p.c0 + x, c1: p.c1 + x, r0: p.r0 + y, r1: p.r1 + y, lip: p.lip + y, ...(p.dir && { top: p.top + y }) })),
            stairs: plan.stairs.map((st, i) => ({ ...st, id: id + ':s' + i, ox: st.ox + x, oy: st.oy + y, walk: [st.walk[0] + x, st.walk[1] + y, 3, 3], carve: [st.carve[0] + x, st.carve[1] + y, 3, 1] })),
        };
    }
    /* one biome all over, dry, mostly open low ground by nature, clear of the start and of what else is stamped into the land */
    _valid(x, y) {
        const B = BRIDGE_SITES, t = this.terrain, S = B.START_CLEAR;
        if (x < S && x + W > -S && y < S && y + H > -S) return false;
        const castles = t.castles;
        if (castles && castles.sitesIn(x - 12, y - 12, x + W + 12, y + H + 12).length) return false;
        const biome = t.getBiomeAt(x + (W >> 1), y + (H >> 1)).id;
        if (!B.BIOMES.includes(biome)) return false;
        let high = 0;
        for (let r = y - 6; r <= y + H + 6; r += 7) for (let c = x - 6; c <= x + W + 6; c += 7) {
            if (t.getBiomeAt(c, r).id !== biome) return false;
            const l = t.noiseLevelAt(c, r);
            if (l === 0) return false;
            if (l !== 2 && ++high > 22) return false;   // (of the 8 x 7 samples)
        }
        return true;
    }
    siteAt(c, r) {
        const R = this.region, site = this._site(Math.floor(c / R), Math.floor(r / R));
        return site && c >= site.x && c < site.x + W && r >= site.y && r < site.y + H ? site : null;
    }
    /* does a site reach into the box? */
    near(x0, y0, x1, y1) {
        const R = this.region;
        for (let ry = Math.floor(y0 / R); ry <= Math.floor(y1 / R); ry++) for (let rx = Math.floor(x0 / R); rx <= Math.floor(x1 / R); rx++) {
            const s = this._site(rx, ry);
            if (s && s.x <= x1 && s.x + W > x0 && s.y <= y1 && s.y + H > y0) return true;
        }
        return false;
    }
    levelAt(c, r) {
        const site = this.siteAt(c, r);
        return site ? site.plan.level[r - site.y][c - site.x] : -1;
    }
    stairAt(c, r) {
        const site = this.siteAt(c, r);
        return (site && site.stairs.find((s) => c >= s.ox && c < s.ox + s.w && r >= s.oy && r < s.oy + s.h)) || null;
    }
    /* the pass the cell can be walked under in, or null */
    passAt(c, r) {
        const site = this.siteAt(c, r);
        return ((site ? site.passes : this.land ? this.land.passesAt(c, r) : []).find((p) => c >= p.c0 && c <= p.c1 && r >= p.r0 && r <= p.r1)) || null;
    }
    /* kept bare (no tree, rock or ore): the decks with the ground at either end of them, the ground beneath and before it, and the way up */
    clearAt(c, r) {
        const site = this.siteAt(c, r);
        if (!site) return !!this.land && this.land.clearAt(c, r);
        if (site.passes.some((p) => nearPass(p, c, r))) return true;
        return site.stairs.some((s) => c >= s.ox && c < s.ox + s.w && r >= s.oy - 2 && r <= s.oy + s.h + 2);
    }
    /* the path that runs on beneath a deck */
    dirtUnder(c, r) { return !!this.land && this.land.dirtUnder(c, r); }
    /* the passes with a cell in the box */
    passesIn(c0, r0, c1, r1) {
        const R = this.region, out = this.land ? this.land.passesIn(c0, r0, c1, r1) : [];
        for (let ry = Math.floor(r0 / R); ry <= Math.floor(r1 / R); ry++) for (let rx = Math.floor(c0 / R); rx <= Math.floor(c1 / R); rx++) {
            const site = this._site(rx, ry);
            if (site) for (const p of site.passes) if (p.c0 <= c1 && p.c1 >= c0 && p.r0 <= r1 && p.r1 >= r0) out.push(p);
        }
        return out;
    }
}
