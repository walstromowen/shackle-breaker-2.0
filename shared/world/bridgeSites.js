/* BRIDGE SITES (an experiment) - two-tall mesas with natural bridges: ground that is walked on top of AND underneath.

   Every cell of the world has one level (TerrainGenerator.getTileAt). A bridge cell keeps that: its level is its deck's. What is new is a PASS, a list of
   cells that can also be walked at the low ground's level, beneath the deck. Which of the two a walker is on is the walker's own business
   (`under`: WorldManager.canMove / underAfter), decided by where they came from: off the low ground you go under, off the plateau you go over.

   A mesa stands two levels (DECK - LOW) straight up out of the low ground, so there is headroom. Its south faces are two cells tall: the top level stands
   on a one-row step of the level between (as a castle's walls do: the packs' cliffExtStep), so below a deck's last row lie the step's row and the
   row its foot hangs into. Those two belong to a pass that comes out to the south: they are the arch.

   Three crossings on the one landform, PLAN:
     arch     a deck over a valley between two mesas; the valley runs on north and south
     tunnel   straight through a mesa, from its north side to an arch in its south face
     lane     a deck over a sunken lane that runs east-west (no arch to be seen from here: you walk in at its sides)

   Which squares of the world hold one comes from the seed. Nothing is stored. */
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

function buildPlan() {
    const { LOW, STEP, DECK } = BRIDGE_SITES;
    const g = Array.from({ length: H }, () => new Array(W).fill(LOW));
    const rect = (v, x0, x1, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = v; };
    // the west mesa, the east mesa, and the lane sunk through the east one
    rect(DECK, 3, 15, 5, 20); rect(LOW, 3, 4, 5, 9); rect(LOW, 5, 8, 5, 6); rect(LOW, 14, 15, 20, 20);
    rect(DECK, 22, 38, 5, 24); rect(LOW, 22, 24, 5, 6); rect(DECK, 28, 33, 3, 4); rect(LOW, 37, 38, 5, 8); rect(LOW, 32, 38, 24, 24);
    rect(LOW, 22, 27, 14, 18); rect(LOW, 32, 38, 14, 18);
    rect(DECK, 16, 21, 9, 12);                                    // the arch's deck
    rect(STEP, 1, 9, 21, 26); rect(LOW, 1, 1, 21, 22);            // the terrace the way up goes by
    for (let x = 0; x < W; x++) for (let y = H - 2; y >= 0; y--) if (g[y][x] === DECK && g[y + 1][x] === LOW) g[y + 1][x] = STEP;
    const stair = (ox, oy) => ({ kind: 'S', ox, oy, w: 5, h: 3, walk: [ox + 1, oy, 3, 3], carve: [ox + 1, oy + 1, 3, 1], dirs: ['UP', 'DOWN'], mask: ['FWWWF', 'RWWWR', 'RWWWR'], style: 0 });
    return {
        level: g,
        stairs: [stair(4, 19), stair(3, 25)],
        // c0..c1 x r0..r1: the cells walked beneath; top: the deck's first row; lip: its last one (axis 'NS': the arch is in lip, lip + 1 and lip + 2 = r1)
        passes: [
            { kind: 'arch', axis: 'NS', c0: 16, c1: 21, r0: 9, r1: 14, top: 9, lip: 12 },
            { kind: 'tunnel', axis: 'NS', c0: 11, c1: 13, r0: 5, r1: 22, top: 5, lip: 20 },
            { kind: 'lane', axis: 'EW', c0: 28, c1: 31, r0: 16, r1: 18, top: 14, lip: 18 },
        ],
    };
}
export const BRIDGE_PLAN = { W, H, ...buildPlan() };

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
    /* the site of region (rx, ry), or null: { id, x, y (its box's corner), passes, stairs } in world cells */
    _site(rx, ry) {
        const k = rx + ',' + ry;
        let site = this._regions.get(k);
        if (site !== undefined) return site;
        this._regions.set(k, null);
        const B = BRIDGE_SITES, s = this.terrain.seed;
        site = null;
        if (B.ON && hash(s, rx, ry, 311) < B.CHANCE) {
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
        const id = 'bridge:' + k;
        return {
            id, x, y,
            passes: BRIDGE_PLAN.passes.map((p) => ({ ...p, id: id + ':' + p.kind, c0: p.c0 + x, c1: p.c1 + x, r0: p.r0 + y, r1: p.r1 + y, top: p.top + y, lip: p.lip + y })),
            stairs: BRIDGE_PLAN.stairs.map((st, i) => ({ ...st, id: id + ':s' + i, ox: st.ox + x, oy: st.oy + y, walk: [st.walk[0] + x, st.walk[1] + y, 3, 3], carve: [st.carve[0] + x, st.carve[1] + y, 3, 1] })),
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
        const R = BRIDGE_SITES.REGION, site = this._site(Math.floor(c / R), Math.floor(r / R));
        return site && c >= site.x && c < site.x + W && r >= site.y && r < site.y + H ? site : null;
    }
    /* does a site reach into the box? */
    near(x0, y0, x1, y1) {
        const R = BRIDGE_SITES.REGION;
        for (let ry = Math.floor(y0 / R); ry <= Math.floor(y1 / R); ry++) for (let rx = Math.floor(x0 / R); rx <= Math.floor(x1 / R); rx++) {
            const s = this._site(rx, ry);
            if (s && s.x <= x1 && s.x + W > x0 && s.y <= y1 && s.y + H > y0) return true;
        }
        return false;
    }
    levelAt(c, r) {
        const site = this.siteAt(c, r);
        return site ? BRIDGE_PLAN.level[r - site.y][c - site.x] : -1;
    }
    stairAt(c, r) {
        const site = this.siteAt(c, r);
        return (site && site.stairs.find((s) => c >= s.ox && c < s.ox + s.w && r >= s.oy && r < s.oy + s.h)) || null;
    }
    /* the pass the cell can be walked under in, or null */
    passAt(c, r) {
        const site = this.siteAt(c, r);
        return (site && site.passes.find((p) => c >= p.c0 && c <= p.c1 && r >= p.r0 && r <= p.r1)) || null;
    }
    /* kept bare (no tree, rock or ore): the decks with the ground either side of them, the passes and the ground before their ends, the valley and the
       lane, and the way up */
    clearAt(c, r) {
        const site = this.siteAt(c, r);
        if (!site) return false;
        if (site.passes.some((p) => p.axis === 'NS' ? c >= p.c0 - (p.kind === 'arch' ? 2 : 0) && c <= p.c1 + (p.kind === 'arch' ? 2 : 0) && r >= p.top - 4 && r <= p.r1 + 4
            : (c >= p.c0 - 7 && c <= p.c1 + 7 && r >= p.r0 && r <= p.r1) || (c >= p.c0 && c <= p.c1 && r >= p.top - 3 && r <= p.lip + 3))) return true;
        return site.stairs.some((s) => c >= s.ox && c < s.ox + s.w && r >= s.oy - 2 && r <= s.oy + s.h + 2);
    }
    /* the passes with a cell in the box */
    passesIn(c0, r0, c1, r1) {
        const R = BRIDGE_SITES.REGION, out = [];
        for (let ry = Math.floor(r0 / R); ry <= Math.floor(r1 / R); ry++) for (let rx = Math.floor(c0 / R); rx <= Math.floor(c1 / R); rx++) {
            const site = this._site(rx, ry);
            if (site) for (const p of site.passes) if (p.c0 <= c1 && p.c1 >= c0 && p.top <= r1 && p.r1 >= r0) out.push(p);
        }
        return out;
    }
}
