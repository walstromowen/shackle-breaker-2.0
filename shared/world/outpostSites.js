/* OUTPOST SITES - where the Panzerian war outposts stand (structures.js PANZERIAN_OUTPOST): the Panzerian horde's walled camps in the snowy
   mountains, their walls raised in the terrain as a ruined castle's are (castleSites.js), not drawn as map objects, and walked as a castle's are:
   stone of many greys and blue-greys bound in riveted iron (tools/art/outpostArt.py), with spiked battlements and the horde's blue, white and gold
   tiger-claw banners.

   The world is cut into REGION x REGION squares. Each holds an outpost with chance CHANCE, on a summit: of TRIES spots picked from the world seed
   whose whole box is snowy mountains, away from the start of the world, with no older structure there, the one whose ground stands highest (see
   _site). The outpost stands on that summit's level (its `base`): its yard on it, and the outpost's outline (the spec's size and its notched
   corners, fortPlanner.fortShape) walled round THICK cells deep one level higher. Round the walls only a narrow apron and a rounded forecourt
   before the gate are levelled; the rest is the mountain's own, and a stairway of flights and landings comes down from the forecourt to the land
   below. The wall-walk runs right round it: stone flights climb from the yard onto the north wall (kind 'C', as a castle's), and
   from there it goes on round every corner; a watchtower (OUTPOST_TOWER_n, 3 x 3, solid) stands over each outer corner and along each long side, on
   the wall's outer two cells and a cell proud of it, so the walk passes it on the inside; the gatehouse (OUTPOST_GATE_L / _M / _R, 6 wide) stands
   in the middle of the south wall, its piers solid, its gateway (the middle two cells) the way in. The mountain about it steps down to its
   ground on its own (the terrain's slope limit reads the outpost's levels). Its cells are the OUTPOST_GROUNDS biome, and a cobbled way runs from the
   command tent's door out through the gate.

   Nothing of the walls is stored: every player computes the same outposts from the seed. What stands inside (the tents, the war machines, the
   garrison: fortPlanner._fortLayout in its outpost mode) and the towers and gatehouse are written into the world's changes once, the first time a
   chunk in the box has its turn at a structure (StructureSpawner._buildCastle), as a castle's are.

   It answers the same questions as CastleSites (levelAt, isCastleCell, coverAt, stairAt, ...), and SiteSet below asks both.
*/
import { CASTLE_SITES, CastleSites } from './castleSites.js';
import { STRUCTURES } from './structures.js';
import { fortShape } from './fortPlanner.js';
import { gameState } from '../core/gameState.js';
import { BridgeSites } from './bridgeSites.js';
import { BorderWorks } from './borderWorks.js';

export const OUTPOST_SITES = {
    REGION: 150,
    CHANCE: 0.7,
    TRIES: 16,
    BOX: 64,             // the most an outpost, its apron, forecourt and stairway can take, cells square
    BIOME: 'SNOWY_MOUNTAINS',
    START_CLEAR: 120,
    GROUND: 2, WALL: 3, PATH: 1,   // the plan's own levels (planOutpost): the yard, the walls, the cobbled way; in the world they stand on the site's base
    MIN_BASE: 4, MAX_BASE: 6,      // the summit an outpost stands on: no lower than LAYER_4 (else the region has none), no higher than LAYER_6 (its walls one more)
    THICK: 3,            // the walls' depth, as a castle's (castleLayout CASTLE.THICK): the walk, and the lip its battlements stand on
    TOWER: 3,            // a tower's footprint: over the wall's outer two cells and one proud of it
    GATE_W: 6,           // the gatehouse's width: a pier, the gateway's two cells, a pier
    TOWER_RUN: 24,       // a side at least this long has a tower along it
    FLIGHTS: 2,          // stone flights up onto the north wall
};
const NONE = -1, F_PATH = 1, F_CASTLE = 2, F_COVER = 4, F_FULL = 8;

function hash(seed, a, b, salt) {
    let h = (seed | 0) ^ Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(salt | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

/* An outpost's plan, in its own cells (the ward's top-left corner at (0, 0)), pure and seeded:
     w, h           the ward's size (spec.sizes)
     shape          Set 'x,y' of the cells inside the outline (fortShape)
     isWall(x, y)   on the wall: inside, with a cell outside within THICK
     towers         [{ col, row, frame }] towers, each on a TOWER x TOWER footprint (top-left col, row) over the wall's outer two cells at a convex
                    corner or the middle of a long side, and a cell proud of it, the whole footprint raised to the wall's level; frame: a bit for each
                    of its three columns (1, 2, 4, left to right) where the wall-walk runs on south from it (its picture's foot cut away there)
     gate           { col, row, w }: the gatehouse on the south wall's last row; the way through its middle two columns
     stairs         stone flights (kind 'C': terrainGenerator.getStairAt's shape) from the yard onto the north wall: each the wall's lip cell and the
                    two yard cells before it, climbed north
     level(x, y)    the cell's level (GROUND, WALL or PATH) */
export function planOutpost(seed, spec = STRUCTURES.PANZERIAN_OUTPOST) {
    const F = OUTPOST_SITES, T = F.THICK, TS = F.TOWER;
    const rnd = (x, y, salt) => hash(seed, x, y, salt);
    const [w, h] = spec.sizes[Math.floor(rnd(1, 2, 3) * spec.sizes.length) % spec.sizes.length];
    const shape = fortShape(w, h, spec, rnd);
    const ins = (x, y) => shape.has(x + ',' + y);
    const isWall = (x, y) => {
        if (!ins(x, y)) return false;
        for (let dy = -T; dy <= T; dy++) for (let dx = -T; dx <= T; dx++) if (!ins(x + dx, y + dy)) return true;
        return false;
    };
    const mid = w >> 1, gx = mid - (F.GATE_W >> 1);
    const gate = { col: gx, row: h - 1, w: F.GATE_W };
    const way = (x, y) => y >= h - T && y <= h - 1 && x >= gx + 2 && x < gx + F.GATE_W - 2;   // the gateway's two cells
    // the towers: over each convex corner (its outer two cells each way and one proud) and the middle of each long side, keeping their distance and
    // clear of the gatehouse
    const towers = [];
    const near = (c, r) => towers.some((t) => Math.abs(t.col - c) < TS + 5 && Math.abs(t.row - r) < TS + 5);
    const onGate = (c, r) => c + TS - 1 >= gx - 1 && c <= gx + F.GATE_W && r + TS - 1 >= h - T;
    const add = (c, r) => { if (!near(c, r) && !onGate(c, r)) towers.push({ col: c, row: r, frame: 0 }); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!ins(x, y)) continue;
        const n = !ins(x, y - 1), s = !ins(x, y + 1), e = !ins(x + 1, y), wv = !ins(x - 1, y);
        if ((n || s) && (e || wv)) add(x - 1, y - 1);
    }
    for (const r of sideRuns(w, h, ins)) {
        if (r.b - r.a + 1 < F.TOWER_RUN) continue;
        let i = (r.a + r.b) >> 1;
        if (r.dir === 'N' && Math.abs(i - mid) < 7) i = i < mid ? mid - 8 : mid + 7;   // (off the command tent below it)
        if (r.dir === 'N' || r.dir === 'S') add(i - 1, r.y - 1); else add(r.x - 1, i - 1);
    }
    const towerAt = new Set();
    for (const t of towers) for (let y = t.row; y < t.row + TS; y++) for (let x = t.col; x < t.col + TS; x++) towerAt.add(x + ',' + y);
    // the flights: up the north wall's inner face, where two rows of walk lie behind its lip and two yard cells before it, away from the towers, the
    // command tent and one another; the furthest apart of the candidates (one either side of the middle)
    const yard = (x, y) => ins(x, y) && !isWall(x, y);
    const cands = [];
    for (let y = T - 1; y < h - T; y++) for (let x = 1; x < w - 2; x++) {
        if (![0, 1].every((d) => isWall(x + d, y) && isWall(x + d, y - 1) && isWall(x + d, y - 2) && yard(x + d, y + 1) && yard(x + d, y + 2) && yard(x + d, y + 3))) continue;
        if (!yard(x - 1, y + 1) || !yard(x + 2, y + 1)) continue;
        if (Math.abs(x + 1 - mid) < (spec.craftTent.w >> 1) + 4) continue;
        let clear = true;
        for (let dy = -3; dy <= 4 && clear; dy++) for (let dx = -2; dx <= 3; dx++) if (towerAt.has((x + dx) + ',' + (y + dy))) { clear = false; break; }
        if (clear) cands.push([x, y]);
    }
    const stairs = [];
    const west = cands.filter(([x]) => x < mid).sort((p, q) => p[1] - q[1] || Math.abs(p[0] - (mid >> 1)) - Math.abs(q[0] - (mid >> 1)));
    const east = cands.filter(([x]) => x > mid).sort((p, q) => p[1] - q[1] || Math.abs(p[0] - ((mid + w) >> 1)) - Math.abs(q[0] - ((mid + w) >> 1)));
    for (const [x, y] of [west[0], east[0]].filter(Boolean).slice(0, F.FLIGHTS))
        stairs.push({ id: 'o' + x + ',' + y, kind: 'C', ox: x, oy: y, w: 2, h: 3, walk: [x, y, 2, 3], carve: [x, y, 2, 1], mask: ['WW', 'WW', 'WW'], dirs: ['UP', 'DOWN'], style: (x + y) & 1 });
    // the cobbled way: from the command tent's door down the middle, through the gateway and three rows out; never right against a wall (a path cell
    // is a step down from the ground: beside a wall's face it would show as a second step)
    const craftDoor = T + 1 + spec.craftTent.h;
    const pathSet = new Set();
    for (let y = craftDoor + 1; y <= h + 3; y++) for (let x = mid - 1; x <= mid; x++) pathSet.add(x + ',' + y);
    const level = (x, y) => {
        const key = x + ',' + y;
        if (towerAt.has(key)) return F.WALL;   // (its proud cells too: the tower's face runs down to the ground as the wall's does)
        if (isWall(x, y) && !way(x, y)) return F.WALL;
        if (pathSet.has(key)) {
            if (y >= h - T - 1) return F.PATH;   // (through the gateway and out: cobbled wall to wall)
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isWall(x + dx, y + dy) && !way(x + dx, y + dy)) return F.GROUND;
            return F.PATH;
        }
        return F.GROUND;
    };
    for (const t of towers) for (let k = 0; k < TS; k++) if (level(t.col + k, t.row + TS) === F.WALL) t.frame |= 1 << k;
    towers.sort((p, q) => p.row - q.row);
    return { w, h, shape, isWall, towers, gate, stairs, level, towerAt, pathSet, craftDoor };
}

/* the straight runs of the outline's outer wall: { dir: 'N' | 'S', y, a, b } (columns a..b) and { dir: 'E' | 'W', x, a, b } (rows a..b) */
function sideRuns(w, h, ins) {
    const runs = [];
    for (let y = 0; y < h; y++) for (const dir of ['N', 'S']) {
        let a = -1;
        for (let x = 0; x <= w; x++) {
            const ok = x < w && ins(x, y) && (dir === 'N' ? !ins(x, y - 1) : !ins(x, y + 1));
            if (ok && a < 0) a = x;
            if (!ok && a >= 0) { runs.push({ dir, y, a, b: x - 1 }); a = -1; }
        }
    }
    for (let x = 0; x < w; x++) for (const dir of ['W', 'E']) {
        let a = -1;
        for (let y = 0; y <= h; y++) {
            const ok = y < h && ins(x, y) && (dir === 'W' ? !ins(x - 1, y) : !ins(x + 1, y));
            if (ok && a < 0) a = y;
            if (!ok && a >= 0) { runs.push({ dir, x, a, b: y - 1 }); a = -1; }
        }
    }
    return runs;
}

export class OutpostSites {
    constructor(terrain) {
        this.terrain = terrain;
        this.seed = terrain.seed;
        this._regions = new Map();
        this._last = null;
    }
    /* The region's outpost: of TRIES spots (each whole box snowy mountains, away from the start, no older structure there) the one on the highest
       summit: the spot whose ground (the walls, the apron round them and the forecourt before the gate) stands highest at its lowest (the land's
       own level from its noise, terrainGenerator.noiseLevelAt). The outpost stands at that level (`base`): its yard on it, its walls one higher. */
    _site(rx, ry) {
        const key = rx * 65536 + ry;
        if (this._regions.has(key)) return this._regions.get(key);
        this._regions.set(key, null);   // (while it is chosen the region has none: the land it reads is the land's own)
        const F = OUTPOST_SITES, s = this.seed ^ 0x5f0a7;   // (the salt the snowy forts had: an outpost stands where a fort stood)
        let site = null;
        if (hash(s, rx, ry, 1) < F.CHANCE) {
            const room = F.REGION - F.BOX - 8, seed = Math.floor(hash(s, rx, ry, 4) * 2147483646) + 1;
            const plan = planOutpost(seed);
            let bestL = -1;
            for (let k = 0; k < F.TRIES; k++) {
                const bx = rx * F.REGION + 4 + Math.floor(hash(s, rx, ry, 10 + k * 2) * room);
                const by = ry * F.REGION + 4 + Math.floor(hash(s, rx, ry, 11 + k * 2) * room);
                const cand = { id: 'o' + rx + ',' + ry, kind: 'outpost', seed, bx, by, data: null };
                if (!this._valid(cand)) continue;
                const L = this._summit(cand, plan);
                if (L > bestL) { bestL = L; site = cand; }
            }
            const built = gameState.world && gameState.world.castlesBuilt;
            if (site && bestL < F.MIN_BASE && !(built && built[site.id])) site = null;
            if (site) site.base = this.terrain.land ? F.MIN_BASE : Math.max(F.MIN_BASE, Math.min(F.MAX_BASE, bestL));   // (planned land is low all round it)
        }
        this._regions.set(key, site);
        return site;
    }
    /* where an outpost of `plan` stands in a box: its top-left in the world (in the middle of the box across, near its top: the forecourt and the
       stairway down from it run south) */
    _origin(site, plan) {
        return [site.bx + ((OUTPOST_SITES.BOX - plan.w) >> 1), site.by + 3];
    }
    /* the lowest level the land has under the outpost's ground (sampled every few cells): how high it can stand there */
    _summit(site, plan) {
        const [ox, oy] = this._origin(site, plan), t = this.terrain;
        let low = 99;
        for (let y = oy - 3; y <= oy + plan.h + 10 && low > 0; y += 4) for (let x = ox - 3; x <= ox + plan.w + 3; x += 4) {
            const l = t.noiseLevelAt(x, y);
            if (l < low) { low = l; if (low <= 0) break; }
        }
        return low;
    }
    /* kept when it was built already, or when its whole box is snowy mountains, away from the start, with no older structure in it */
    _valid(site) {
        const F = OUTPOST_SITES, B = F.BOX;
        const built = gameState.world && gameState.world.castlesBuilt;
        if (built && built[site.id]) return built[site.id] === site.bx + ',' + site.by;
        const cx = site.bx + B / 2, cy = site.by + B / 2;
        if (Math.abs(cx) < F.START_CLEAR + B / 2 && Math.abs(cy) < F.START_CLEAR + B / 2) return false;
        for (let j = 0; j <= 6; j++) for (let i = 0; i <= 6; i++) {
            const b = this.terrain._naturalBiomeAt(site.bx + Math.round(i * (B - 1) / 6), site.by + Math.round(j * (B - 1) / 6));
            if (!b || b.id !== F.BIOME) return false;
        }
        if (this.terrain.ocean && this.terrain.ocean.rivers.crosses(site.bx, site.by, site.bx + B, site.by + B, 6)) return false;   // (nor does a river run through it)
        const rec = gameState.world && gameState.world.structureChunks;
        if (rec && rec.chunks) {
            const CS = 16;
            for (let y = Math.floor(site.by / CS); y <= Math.floor((site.by + B) / CS); y++)
                for (let x = Math.floor(site.bx / CS); x <= Math.floor((site.bx + B) / CS); x++)
                    if (rec.chunks[x + ',' + y]) return false;
        }
        return true;
    }
    siteAt(col, row) {
        const L = this._last, B = OUTPOST_SITES.BOX;
        if (L && col >= L.bx && col < L.bx + B && row >= L.by && row < L.by + B) return L;
        const R = OUTPOST_SITES.REGION;
        const site = this._site(Math.floor(col / R), Math.floor(row / R));
        if (!site || col < site.bx || col >= site.bx + B || row < site.by || row >= site.by + B) return null;
        this._last = site;
        return site;
    }
    /* the sites of the regions in a box looked for, one a step */
    *siteSteps(c0, r0, c1, r1) {
        const R = OUTPOST_SITES.REGION;
        for (let ry = Math.floor(r0 / R); ry <= Math.floor(r1 / R); ry++) for (let rx = Math.floor(c0 / R); rx <= Math.floor(c1 / R); rx++) { const t = performance.now(); this._site(rx, ry); if (performance.now() - t > 0.5) yield; }
    }
    sitesIn(c0, r0, c1, r1) {
        const R = OUTPOST_SITES.REGION, B = OUTPOST_SITES.BOX, out = [];
        for (let ry = Math.floor(r0 / R); ry <= Math.floor(r1 / R); ry++)
            for (let rx = Math.floor(c0 / R); rx <= Math.floor(c1 / R); rx++) {
                const s = this._site(rx, ry);
                if (s && s.bx <= c1 && s.bx + B > c0 && s.by <= r1 && s.by + B > r0) out.push(s);
            }
        return out;
    }
    /* The outpost's ground, cell by cell over its box: its walls, towers and yard (plan.level, set on the site's `base`: the yard on it, the walls
       one higher, the cobbled way a path on the yard's level); round the walls an apron of the same level that swells and draws in (2 to 5 cells);
       before the gate a rounded forecourt; and from the forecourt's foot a stairway of stone flights (kind 'S', as a castle's) down the mountain,
       a landing three rows deep after each, until the land below is as low as the landing. Everything else in the box is the land's own, so the
       outpost sits on its summit and the mountain goes on round it. */
    _data(site) {
        if (site.data) return site.data;
        site.building = true;   // (the stairway reads the land below: meanwhile the outpost's own cells answer as the land's, see _idx)
        const F = OUTPOST_SITES, B = F.BOX, base = site.base || F.MIN_BASE;
        const plan = planOutpost(site.seed);
        const [ox, oy] = this._origin(site, plan);
        const lvl = new Int8Array(B * B).fill(NONE), flag = new Uint8Array(B * B);
        const at = (c, r) => (r - site.by) * B + (c - site.bx);
        const inBox = (c, r) => c >= site.bx && c < site.bx + B && r >= site.by && r < site.by + B;
        const set = (c, r, l) => { if (inBox(c, r)) lvl[at(c, r)] = l; };
        // the walls, towers, yard and the cobbled way
        const own = (px, py) => plan.shape.has(px + ',' + py) || plan.towerAt.has(px + ',' + py) || plan.pathSet.has(px + ',' + py);
        for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
            const c = site.bx + x, r = site.by + y, px = c - ox, py = r - oy, i = y * B + x;
            if (!own(px, py)) continue;
            const pl = plan.level(px, py);
            lvl[i] = pl === F.WALL ? base + 1 : base;
            flag[i] |= F_CASTLE;
            if (pl === F.WALL) flag[i] |= F_FULL;
            if (pl === F.PATH) flag[i] |= F_PATH;
            if (plan.towerAt.has(px + ',' + py) || (py >= plan.h - F.THICK && py < plan.h && px >= plan.gate.col && px < plan.gate.col + plan.gate.w)) flag[i] |= F_COVER;   // (no battlements under a tower or the gatehouse)
        }
        // the apron: every cell within 2 to 5 cells (a slow wobble) of the walls, on the yard's level
        const wob = (c, r) => 2 + Math.round(3 * (0.5 + 0.5 * this.terrain.hillDetailNoise.get(c * 0.09 + 400, r * 0.09 + 400)));
        const dist = new Int16Array(B * B).fill(999), q = [];
        for (let i = 0; i < B * B; i++) if (flag[i] & F_CASTLE) { dist[i] = 0; q.push(i); }
        for (let h = 0; h < q.length; h++) {
            const i = q[h], x = i % B, y = (i / B) | 0;
            if (dist[i] >= 5) continue;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx, ny = y + dy, j = ny * B + nx;
                if (nx < 0 || ny < 0 || nx >= B || ny >= B || dist[j] <= dist[i] + 1) continue;
                dist[j] = dist[i] + 1; q.push(j);
            }
        }
        for (let i = 0; i < B * B; i++) if (lvl[i] === NONE && dist[i] <= wob(site.bx + (i % B), site.by + ((i / B) | 0))) lvl[i] = base;
        // the forecourt: a rounded spread of level ground before the gate (room for a camp), its edge swelling and drawing in
        const g = plan.gate, gx = ox + g.col + 2, fy = oy + plan.h + 7;
        for (let r = fy - 10; r <= fy + 10; r++) for (let c = gx - 14; c <= gx + 15; c++) {
            const d = Math.hypot((c - gx - 0.5) / 1.3, r - fy), ang = Math.atan2(r - fy, c - gx);
            if (d < 7 + 2 * this.terrain.hillDetailNoise.get(Math.cos(ang) * 1.5 + site.bx * 0.01, Math.sin(ang) * 1.5 + site.by * 0.01) && inBox(c, r) && lvl[at(c, r)] === NONE) set(c, r, base);
        }
        // the stairway down: from the forecourt's last row in the gate's columns, a flight and a landing a level lower, again, until the land below
        // is no lower than the landing (or the box ends)
        const stairs = plan.stairs.map((st) => ({ ...st, id: site.id + st.id, ox: ox + st.ox, oy: oy + st.oy, walk: [ox + st.walk[0], oy + st.walk[1], st.walk[2], st.walk[3]],
            carve: [ox + st.carve[0], oy + st.carve[1], st.carve[2], st.carve[3]] }));
        const sc = gx - 1;   // the flight's walkway: columns sc .. sc + 2
        let lip = fy;
        while (inBox(sc + 1, lip + 1) && lvl[at(sc + 1, lip + 1)] === base) lip++;
        let L = base;
        for (let step = 0; L > 2 && lip + 4 < site.by + B; step++) {
            let below = 99;
            for (let c = sc - 2; c <= sc + 4; c++) below = Math.min(below, this.terrain.land ? 2 : this.terrain.noiseLevelAt(c, lip + 3));
            if (below >= L) break;
            for (let r = lip - 1; r <= lip; r++) for (let c = sc - 2; c <= sc + 4; c++) set(c, r, L);   // (the edge straight where the flight is cut)
            stairs.push({ id: site.id + 's' + step, kind: 'S', ox: sc - 1, oy: lip - 1, w: 5, h: 3, walk: [sc, lip - 1, 3, 3], carve: [sc, lip, 3, 1],
                dirs: ['UP', 'DOWN'], mask: ['FWWWF', 'RWWWR', 'RWWWR'], style: Math.floor(hash(site.seed, step, 7, 7) * 2) });
            L--;
            for (let r = lip + 1; r <= lip + 3; r++) for (let c = sc - 2; c <= sc + 4; c++) set(c, r, L);
            lip += 3;
        }
        // round the gatehouse the walls' faces are plain (as a castle's)
        const plain = new Set();
        for (let y = g.row - F.THICK - 1; y <= g.row + 2; y++) for (let x = g.col - 1; x <= g.col + g.w; x++) plain.add((ox + x) + ',' + (oy + y));
        const stairCells = new Map();
        for (const st of stairs) for (let y = st.oy; y < st.oy + st.h; y++) for (let x = st.ox; x < st.ox + st.w; x++) stairCells.set(x + ',' + y, st);
        site.data = { plan, ox, oy, base, lvl, flag, plain, stairs, stairCells };
        site.building = false;
        return site.data;
    }
    /* the level the outpost's walls stand at (its yard one lower) */
    wallLevel(site) { return (site.base || OUTPOST_SITES.MIN_BASE) + 1; }
    _idx(col, row) {
        const site = this.siteAt(col, row);
        if (!site || site.building) return null;
        return { d: this._data(site), i: (row - site.by) * OUTPOST_SITES.BOX + (col - site.bx) };
    }
    levelAt(col, row) { const q = this._idx(col, row); return q ? q.d.lvl[q.i] : NONE; }
    levelPathAt(col, row) { const q = this._idx(col, row); return !!q && (q.d.flag[q.i] & F_PATH) !== 0; }
    fullFloorAt(col, row) { const q = this._idx(col, row); return !!q && (q.d.flag[q.i] & F_FULL) !== 0; }
    isCastleCell(col, row) { const q = this._idx(col, row); return !!q && (q.d.flag[q.i] & F_CASTLE) !== 0; }
    gateKindAt() { return null; }
    isGateCell() { return false; }
    plainWallAt(col, row) { const site = this.siteAt(col, row); return !!site && !site.building && this._data(site).plain.has(col + ',' + row); }
    coverAt(col, row) { const q = this._idx(col, row); return !!q && (q.d.flag[q.i] & F_COVER) !== 0; }
    stairAt(col, row) {
        const site = this.siteAt(col, row);
        if (!site || site.building) return null;
        return this._data(site).stairCells.get(col + ',' + row) || null;
    }
    /* the outpost's towers and gatehouse, in world cells (each at its object cell: the bottom-left of its footprint): OUTPOST_TOWER_n (n its
       frame: where the wall-walk runs on south from it), and the gatehouse's three pieces OUTPOST_GATE_L, _M (the gateway) and _R on the south
       wall's last row */
    objects(site) {
        const { plan, ox, oy } = this._data(site);
        const out = [];
        for (const t of plan.towers) out.push({ col: ox + t.col, row: oy + t.row + OUTPOST_SITES.TOWER - 1, id: 'OUTPOST_TOWER_' + t.frame });
        const g = plan.gate;
        ['OUTPOST_GATE_L', 'OUTPOST_GATE_M', 'OUTPOST_GATE_R'].forEach((id, i) => out.push({ col: ox + g.col + 2 * i, row: oy + g.row, id }));
        return out;
    }
}

/* The castles and the outposts together: what the terrain and the world ask of `terrain.castles`. A cell belongs to at most one of them (a castle's
   box is plains, an outpost's snowy mountains). */
export class SiteSet {
    constructor(terrain) {
        this.castles = new CastleSites(terrain);
        this.outposts = new OutpostSites(terrain);
        this.bridges = new BridgeSites(terrain);   // the two-tall mesas with natural bridges: levels and stairs only (nothing is built there)
        this.works = new BorderWorks(terrain);      // the walls at the crossings of the border river (borderWorks.js): levels and looks only, no site of their own
    }
    _of(site) { return site && site.kind === 'outpost' ? this.outposts : this.castles; }
    levelAt(c, r) { let l = this.castles.levelAt(c, r); if (l < 0) l = this.outposts.levelAt(c, r); if (l < 0) l = this.works.levelAt(c, r); return l >= 0 ? l : this.bridges.levelAt(c, r); }
    levelPathAt(c, r) { return this.castles.levelPathAt(c, r) || this.outposts.levelPathAt(c, r); }
    isCastleCell(c, r) { return this.castles.isCastleCell(c, r) || this.outposts.isCastleCell(c, r); }
    /* the biome a castle's or an outpost's own cells take, or null */
    groundsBiomeAt(c, r) { return this.castles.isCastleCell(c, r) ? 'CASTLE_GROUNDS' : this.outposts.isCastleCell(c, r) ? 'OUTPOST_GROUNDS' : this.works.groundsAt(c, r); }
    /* the biome the flat ground of a castle's plateau or an outpost's ground counts as, or null */
    baseBiomeAt(c, r) { return this.castles.levelAt(c, r) >= 0 ? 'CAPITAL_BLIGHT' : this.outposts.levelAt(c, r) >= 0 ? OUTPOST_SITES.BIOME : null; }   // (a castle's plateau: the capital's blight, biomeDefinitions.js)
    /* a wall-walk is flagstones right across: a castle's walls and raised wards, an outpost's walls */
    fullFloorAt(c, r) {
        const l = this.castles.levelAt(c, r);
        if (l >= 0) return l > CASTLE_SITES.BASE;
        return this.outposts.fullFloorAt(c, r) || this.works.levelAt(c, r) >= 0;
    }
    gateKindAt(c, r) { return this.castles.gateKindAt(c, r); }
    isGateCell(c, r) { return this.castles.isGateCell(c, r); }
    plainWallAt(c, r) { return this.castles.plainWallAt(c, r) || this.outposts.plainWallAt(c, r); }
    coverAt(c, r) { return this.castles.coverAt(c, r) || this.outposts.coverAt(c, r) || this.works.bareAt(c, r); }
    stairAt(c, r) { return this.castles.stairAt(c, r) || this.outposts.stairAt(c, r) || this.bridges.stairAt(c, r); }
    siteAt(c, r) { return this.castles.siteAt(c, r) || this.outposts.siteAt(c, r); }
    sitesIn(c0, r0, c1, r1) { return [...this.castles.sitesIn(c0, r0, c1, r1), ...this.outposts.sitesIn(c0, r0, c1, r1)]; }
    objects(site) { return this._of(site).objects(site); }
    // (the castles' own, for the tests and tools that read a castle's plan)
    _site(rx, ry) { return this.castles._site(rx, ry); }
    _data(site) { return this._of(site)._data(site); }
}
