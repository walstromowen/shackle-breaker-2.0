/* FORT SITES - where the snowy stone forts stand (structures.js SNOWY_FORT): small castles in the snowy mountains, their walls raised in the terrain
   as a ruined castle's are (castleSites.js), not drawn as map objects; but a soldiers' battlement fort, not a castle: its own rough fieldstone, its own
   squat towers and plain gatehouse.

   The world is cut into REGION x REGION squares. Each holds a fort with chance CHANCE, at a spot picked from the world seed (of TRIES) whose whole
   box is snowy mountains, away from the start of the world, with no older structure there. In its box the ground is made flat at the ground level
   (2) all through; the fort's outline (the spec's size and its notched corners, fortPlanner.fortShape) is walled round THICK cells deep at one level
   higher (3), the castle's way, with a squat tower (SNOW_FORT_TOWER_*, on a 4 x 4 footprint) at every outer corner and one along each long side,
   and the gatehouse (SNOW_FORT_GATEHOUSE, 6 wide, its gateway the middle two cells) in the middle of the south wall. The mountains about it step down to it on their own (the terrain's
   slope limit reads the box's level). Its cells are the SNOW_CASTLE_GROUNDS biome (the castle's tile set under snow), and a cobbled way runs from the
   crafting tent's door out through the gate.

   Nothing of the walls is stored: every player computes the same forts from the seed. What stands inside (the tents, the war machines, the watch:
   fortPlanner._fortLayout in its castle mode) and the towers and gatehouse are written into the world's changes once, the first time a chunk in the
   box has its turn at a structure (StructureSpawner._buildCastle), as a castle's are.

   It answers the same questions as CastleSites (levelAt, isCastleCell, coverAt, ...), and SiteSet below asks both.
*/
import { CASTLE_SITES, CastleSites } from './castleSites.js';
import { STRUCTURES } from './structures.js';
import { fortShape } from './fortPlanner.js';
import { gameState } from '../core/gameState.js';

export const FORT_SITES = {
    REGION: 150,
    CHANCE: 0.7,
    TRIES: 16,
    BOX: 64,             // the most a fort and the flat ground round it can take, cells square
    MARGIN: 8,           // flat ground round the fort's outline, at the least
    BIOME: 'SNOWY_MOUNTAINS',
    START_CLEAR: 120,
    GROUND: 2, WALL: 3, PATH: 1,
    THICK: 3,            // the walls' depth, as a castle's (castleLayout CASTLE.THICK)
    TOWER: 4,            // a tower's footprint (castleLayout CASTLE.TOWER)
    GATE_W: 6,           // the gatehouse's width (castleLayout CASTLE.GATE_W)
    TOWER_RUN: 26,       // a side at least this long has a tower along it
};
const NONE = -1, F_CASTLE = 2, F_COVER = 4;

function hash(seed, a, b, salt) {
    let h = (seed | 0) ^ Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(salt | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

/* A snowy fort's plan, in its own cells (the ward's top-left corner at (0, 0)), pure and seeded:
     w, h           the ward's size (spec.sizes)
     shape          Set 'x,y' of the cells inside the outline (fortShape)
     isWall(x, y)   on the wall: inside, with a cell outside within THICK
     towers         [{ col, row, frame }] towers, each on a TOWER x TOWER footprint (top-left col, row), over the wall and a cell proud of it
     gate           { col, row, w }: the gatehouse, its foot on the south wall's last row; the way through its middle two columns
     level(x, y)    the cell's level (GROUND, WALL or PATH) */
export function planSnowFort(seed, spec = STRUCTURES.SNOWY_FORT) {
    const F = FORT_SITES, T = F.THICK, TS = F.TOWER;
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
    const way = (x, y) => y >= h - T && y <= h - 1 && x >= gx + 2 && x < gx + F.GATE_W - 2;   // the middle two cells, under the gatehouse's lintel
    // the towers: at each outer corner, over the corner and a cell out each way, and along each long side (a cell proud outward), all keeping their
    // distance; none either side of the gatehouse (a fort's, not a castle's)
    const towers = [];
    const near = (c, r) => towers.some((t) => Math.abs(t.col - c) < TS + 5 && Math.abs(t.row - r) < TS + 5);
    const onGate = (c, r) => c + TS - 1 >= gx && c <= gx + F.GATE_W - 1 && r + TS - 1 >= h - T && r <= h;
    const add = (c, r, force = false) => { if ((force || !near(c, r)) && !onGate(c, r)) towers.push({ col: c, row: r }); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!ins(x, y)) continue;
        const n = !ins(x, y - 1), s = !ins(x, y + 1), e = !ins(x + 1, y), wv = !ins(x - 1, y);
        if ((n || s) && (e || wv)) add(wv ? x - (TS - T) : x - T + 1, n ? y - (TS - T) : y - T + 1);
    }
    // the long sides: a straight run of outer wall at least TOWER_RUN long gets a tower at its middle (a north run's off the middle, where the
    // crafting tent stands below it)
    const runs = [];
    for (let y = 0; y < h; y++) {   // north and south faces
        for (const dir of ['N', 'S']) {
            let a = -1;
            for (let x = 0; x <= w; x++) {
                const ok = x < w && ins(x, y) && (dir === 'N' ? !ins(x, y - 1) : !ins(x, y + 1));
                if (ok && a < 0) a = x;
                if (!ok && a >= 0) { runs.push({ dir, y, a, b: x - 1 }); a = -1; }
            }
        }
    }
    for (let x = 0; x < w; x++) {
        for (const dir of ['W', 'E']) {
            let a = -1;
            for (let y = 0; y <= h; y++) {
                const ok = y < h && ins(x, y) && (dir === 'W' ? !ins(x - 1, y) : !ins(x + 1, y));
                if (ok && a < 0) a = y;
                if (!ok && a >= 0) { runs.push({ dir, x, a, b: y - 1 }); a = -1; }
            }
        }
    }
    for (const r of runs) {
        if (r.b - r.a + 1 < F.TOWER_RUN) continue;
        let i = (r.a + r.b) >> 1;
        if (r.dir === 'N') { if (Math.abs(i - mid) < 8) i = i < mid ? mid - 9 : mid + 8; add(i - 1, r.y - (TS - T)); }
        else if (r.dir === 'S') add(i - 1, r.y - T + 1);
        else if (r.dir === 'E') add(r.x - T + 1, i - 1);
        else add(r.x - (TS - T), i - 1);
    }
    const towerAt = new Set();
    for (const t of towers) for (let y = t.row; y < t.row + TS; y++) for (let x = t.col; x < t.col + TS; x++) towerAt.add(x + ',' + y);
    // the cobbled way: from the crafting tent's door (fortPlanner: its bottom row) down the middle through the gate and three rows out; never right
    // against the wall (a path cell is a step down from the ground: beside a wall's face it would show as a second step)
    const craftDoor = T + 1 + spec.craftTent.h;
    const pathSet = new Set();
    for (let y = craftDoor + 1; y <= h + 3; y++) for (let x = mid - 1; x <= mid; x++) pathSet.add(x + ',' + y);
    const level = (x, y) => {
        const key = x + ',' + y;
        if (towerAt.has(key)) return F.WALL;
        if (isWall(x, y) && !way(x, y)) return F.WALL;
        if (pathSet.has(key)) {
            if (y >= h - T - 1) return F.PATH;   // (through the gatehouse and out: cobbled wall to wall, as a castle's gate)
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                const k2 = (x + dx) + ',' + (y + dy);
                if (towerAt.has(k2) || (isWall(x + dx, y + dy) && !way(x + dx, y + dy))) return F.GROUND;
            }
            return F.PATH;
        }
        return F.GROUND;
    };
    // a tower's picture (castle_tower_obj.png): frame 0 a door where its south face looks into the yard, else 1 (none) or 2-4 (its foot stopping
    // where a wall runs south of it), as castleSites.objects picks them
    for (const t of towers) {
        const below = [];
        for (let k = 0; k < TS; k++) if (level(t.col + k, t.row + TS) === F.WALL) below.push(k);
        const yard = (k) => ins(t.col + k, t.row + TS) && level(t.col + k, t.row + TS) !== F.WALL;
        t.frame = yard(1) && yard(2) ? 0 : !below.length ? 1 : below.length >= 4 ? 4 : !below.includes(0) ? 2 : 3;
    }
    towers.sort((p, q) => p.row - q.row);
    return { w, h, shape, isWall, towers, gate, level, towerAt, pathSet, craftDoor };
}

export class FortSites {
    constructor(terrain) {
        this.terrain = terrain;
        this.seed = terrain.seed;
        this._regions = new Map();
        this._last = null;
    }
    _site(rx, ry) {
        const key = rx * 65536 + ry;
        if (this._regions.has(key)) return this._regions.get(key);
        const F = FORT_SITES, s = this.seed ^ 0x5f0a7;
        let site = null;
        if (hash(s, rx, ry, 1) < F.CHANCE) {
            const room = F.REGION - F.BOX - 8;
            for (let k = 0; k < F.TRIES && !site; k++) {
                const bx = rx * F.REGION + 4 + Math.floor(hash(s, rx, ry, 10 + k * 2) * room);
                const by = ry * F.REGION + 4 + Math.floor(hash(s, rx, ry, 11 + k * 2) * room);
                const cand = { id: 'f' + rx + ',' + ry, kind: 'fort', seed: Math.floor(hash(s, rx, ry, 4) * 2147483646) + 1, bx, by, data: null };
                if (this._valid(cand)) site = cand;
            }
        }
        this._regions.set(key, site);
        return site;
    }
    /* kept when it was built already, or when its whole box is snowy mountains, away from the start, with no older structure in it */
    _valid(site) {
        const F = FORT_SITES, B = F.BOX;
        const built = gameState.world && gameState.world.castlesBuilt;
        if (built && built[site.id]) return built[site.id] === site.bx + ',' + site.by;
        const cx = site.bx + B / 2, cy = site.by + B / 2;
        if (Math.abs(cx) < F.START_CLEAR + B / 2 && Math.abs(cy) < F.START_CLEAR + B / 2) return false;
        for (let j = 0; j <= 6; j++) for (let i = 0; i <= 6; i++) {
            const b = this.terrain._naturalBiomeAt(site.bx + Math.round(i * (B - 1) / 6), site.by + Math.round(j * (B - 1) / 6));
            if (!b || b.id !== F.BIOME) return false;
        }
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
        const L = this._last, B = FORT_SITES.BOX;
        if (L && col >= L.bx && col < L.bx + B && row >= L.by && row < L.by + B) return L;
        const R = FORT_SITES.REGION;
        const site = this._site(Math.floor(col / R), Math.floor(row / R));
        if (!site || col < site.bx || col >= site.bx + B || row < site.by || row >= site.by + B) return null;
        this._last = site;
        return site;
    }
    sitesIn(c0, r0, c1, r1) {
        const R = FORT_SITES.REGION, B = FORT_SITES.BOX, out = [];
        for (let ry = Math.floor(r0 / R); ry <= Math.floor(r1 / R); ry++)
            for (let rx = Math.floor(c0 / R); rx <= Math.floor(c1 / R); rx++) {
                const s = this._site(rx, ry);
                if (s && s.bx <= c1 && s.bx + B > c0 && s.by <= r1 && s.by + B > r0) out.push(s);
            }
        return out;
    }
    _data(site) {
        if (site.data) return site.data;
        const F = FORT_SITES, B = F.BOX;
        const plan = planSnowFort(site.seed);
        // the ward's top-left in the world: in the middle of the box (a little north of it: the way out runs south)
        const ox = site.bx + ((B - plan.w) >> 1), oy = site.by + ((B - plan.h) >> 1) - 2;
        const lvl = new Int8Array(B * B).fill(F.GROUND), flag = new Uint8Array(B * B);
        for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
            const px = site.bx + x - ox, py = site.by + y - oy, i = y * B + x;
            lvl[i] = plan.level(px, py);
            if (plan.shape.has(px + ',' + py) || plan.towerAt.has(px + ',' + py) || plan.pathSet.has(px + ',' + py)) flag[i] |= F_CASTLE;
            if (plan.towerAt.has(px + ',' + py) || (py >= plan.h - F.THICK && py < plan.h && px >= plan.gate.col && px < plan.gate.col + plan.gate.w)) flag[i] |= F_COVER;   // (no battlements under a tower or the gatehouse)
        }
        // round the gatehouse the walls' faces are plain (as a castle's)
        const plain = new Set(), g = plan.gate;
        for (let y = g.row - F.THICK - 1; y <= g.row + 2; y++) for (let x = g.col - 1; x <= g.col + g.w; x++) plain.add((ox + x) + ',' + (oy + y));
        site.data = { plan, ox, oy, lvl, flag, plain };
        return site.data;
    }
    _idx(col, row) {
        const site = this.siteAt(col, row);
        if (!site) return null;
        return { d: this._data(site), i: (row - site.by) * FORT_SITES.BOX + (col - site.bx) };
    }
    levelAt(col, row) { const q = this._idx(col, row); return q ? q.d.lvl[q.i] : NONE; }
    levelPathAt() { return false; }
    isCastleCell(col, row) { const q = this._idx(col, row); return !!q && (q.d.flag[q.i] & F_CASTLE) !== 0; }
    gateKindAt() { return null; }
    isGateCell() { return false; }
    plainWallAt(col, row) { const site = this.siteAt(col, row); return !!site && this._data(site).plain.has(col + ',' + row); }
    coverAt(col, row) { const q = this._idx(col, row); return !!q && (q.d.flag[q.i] & F_COVER) !== 0; }
    stairAt() { return null; }
    /* the fort's towers and gatehouse, in world cells (each at its object cell, as castleSites.objects gives a castle's): SNOW_FORT_TOWER_n (n its frame) and SNOW_FORT_GATEHOUSE */
    objects(site) {
        const { plan, ox, oy } = this._data(site);
        const out = [];
        for (const t of plan.towers) out.push({ col: ox + t.col, row: oy + t.row + FORT_SITES.TOWER - 1, id: 'SNOW_FORT_TOWER_' + t.frame });
        out.push({ col: ox + plan.gate.col, row: oy + plan.gate.row, id: 'SNOW_FORT_GATEHOUSE' });
        return out;
    }
}

/* The castles and the forts together: what the terrain and the world ask of `terrain.castles`. A cell belongs to at most one of them (a castle's box
   is plains, a fort's snowy mountains). */
export class SiteSet {
    constructor(terrain) {
        this.castles = new CastleSites(terrain);
        this.forts = new FortSites(terrain);
    }
    _of(site) { return site && site.kind === 'fort' ? this.forts : this.castles; }
    levelAt(c, r) { const l = this.castles.levelAt(c, r); return l >= 0 ? l : this.forts.levelAt(c, r); }
    levelPathAt(c, r) { return this.castles.levelPathAt(c, r); }
    isCastleCell(c, r) { return this.castles.isCastleCell(c, r) || this.forts.isCastleCell(c, r); }
    /* the biome a castle's or a fort's own cells take, or null */
    groundsBiomeAt(c, r) { return this.castles.isCastleCell(c, r) ? 'CASTLE_GROUNDS' : this.forts.isCastleCell(c, r) ? 'SNOW_CASTLE_GROUNDS' : null; }
    /* the biome the flat ground of a castle's plateau or a fort's box counts as, or null */
    baseBiomeAt(c, r) { return this.castles.levelAt(c, r) >= 0 ? 'PLAINS' : this.forts.levelAt(c, r) >= 0 ? FORT_SITES.BIOME : null; }
    /* a wall-walk is flagstones right across: a castle's walls and raised wards, a fort's walls */
    fullFloorAt(c, r) {
        const l = this.castles.levelAt(c, r);
        if (l >= 0) return l > CASTLE_SITES.BASE;
        return this.forts.levelAt(c, r) === FORT_SITES.WALL;
    }
    gateKindAt(c, r) { return this.castles.gateKindAt(c, r); }
    isGateCell(c, r) { return this.castles.isGateCell(c, r); }
    plainWallAt(c, r) { return this.castles.plainWallAt(c, r) || this.forts.plainWallAt(c, r); }
    coverAt(c, r) { return this.castles.coverAt(c, r) || this.forts.coverAt(c, r); }
    stairAt(c, r) { return this.castles.stairAt(c, r); }
    siteAt(c, r) { return this.castles.siteAt(c, r) || this.forts.siteAt(c, r); }
    sitesIn(c0, r0, c1, r1) { return [...this.castles.sitesIn(c0, r0, c1, r1), ...this.forts.sitesIn(c0, r0, c1, r1)]; }
    objects(site) { return this._of(site).objects(site); }
    // (the castles' own, for the tests and tools that read a castle's plan)
    _site(rx, ry) { return this.castles._site(rx, ry); }
    _data(site) { return this._of(site)._data(site); }
}
