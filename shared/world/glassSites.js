/* GLASS SITES - where the Seas of Glass lie (biome SEA_OF_GLASS): rare, ragged stretches of cold sand under a dry storm that never ends.

   The world is cut into REGION x REGION squares. Each may hold one, with chance CHANCE, at a spot picked from the world seed (of TRIES) where desert
   meets snow (enough of both, hardly any plains), away from the start of the world and clear of the castles and the Panzerian outposts. It reaches
   out about RADIUS cells, RAG either way, its edge wandering; plains cells inside it stay plains (but for the belt of them that keeps the desert and
   the snow apart: there it is the glass that lies between the two).

   Its land is its own: one flat sheet of fused glass, over the hills, lakes and rivers of the desert and the snow it took the place of (their cliffs step
   down to it at its edge), with a few drifts of sand (TerrainGenerator.getTileAt). Out of it stand its mountains (cragAt): few and far between, jagged
   clusters of broken spires. They are map objects, not cliffs, so their outline can be as sharp as they are. (One with a cave mouth
   is drawn and works, but none is placed for now: CAVE.)

   On the world map (worldMap.js) there is one instead, without end: the Glass Glacier, a sheer wall (landPlan.js GLACIER). Its mountains stand on top of it.

   Nothing is stored but which ones the party has come near (gameState.world.castlesBuilt['glass:rx,ry'] = 'x,y', StructureSpawner): a world saved
   before the Seas of Glass existed gets them only where nothing had been generated yet, and one that has been seen stays where it is. */
import { GLACIER } from './landPlan.js';
import { gameState } from '../core/gameState.js';
import { MAP_OBJECTS_DEFINITIONS } from './mapObjectDefinitions.js';

export const GLASS_SITES = {
    REGION: 640,
    CHANCE: 0.9,
    TRIES: 60,
    RADIUS: 80,
    RAG: 26,
    START_CLEAR: 260,    // none reaches within this many cells of the start of the world
    MIN_SHARE: 0.2,      // of the samples inside it: at least this much desert, and this much snow
    MAX_PLAINS: 0.08,
    SAND: 0.5,           // how high the noise must be for a drift of sand on the low ground
    // its mountains: at most one in a square of SPACING cells, with chance CRAG_CHANCE, one of CRAGS CLEAR cells
    // inside its edge. CAVE of them would be CAVE_CRAG, with a cave mouth: 0, no caves in the Sea of Glass for now (0.2 brings back one in five)
    SPACING: 26, CRAG_CHANCE: 0.62, CLEAR: 4, CAVE: 0,
    CRAGS: ['GLASS_CRAG_1', 'GLASS_CRAG_2', 'GLASS_CRAG_3', 'GLASS_CRAG_4'], CAVE_CRAG: 'GLASS_CRAG_CAVE',
};
const REACH = GLASS_SITES.RADIUS + GLASS_SITES.RAG;   // the farthest it can reach from its middle

function hash(seed, a, b, salt) {
    let h = (seed | 0) ^ Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(salt | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

export class GlassSites {
    constructor(terrain) {
        this.terrain = terrain;
        this.seed = terrain.seed;
        this._regions = new Map();
        this._cells = new Map();
        this._crags = new Map();
    }
    /* the site of region (rx, ry): { id, x, y } (its middle), or null */
    _site(rx, ry) {
        const k = rx + ',' + ry;
        if (this._regions.has(k)) return this._regions.get(k);
        const G = GLASS_SITES, s = this.seed, id = 'glass:' + k;
        let site = null;
        const built = gameState.world && gameState.world.castlesBuilt && gameState.world.castlesBuilt[id];
        if (typeof built === 'string') {
            const [x, y] = built.split(',').map(Number);
            site = { id, x, y };
        } else if (hash(s, rx, ry, 61) < G.CHANCE) {
            // the whole of it inside its region, a chunk's width clear of the edge
            const pad = REACH + 20, room = G.REGION - 2 * pad;
            for (let t = 0; t < G.TRIES && !site; t++) {
                const x = rx * G.REGION + pad + Math.floor(hash(s, rx, ry, 70 + t * 2) * room);
                const y = ry * G.REGION + pad + Math.floor(hash(s, rx, ry, 71 + t * 2) * room);
                if (this._valid(x, y)) site = { id, x, y };
            }
        }
        this._regions.set(k, site);
        return site;
    }
    _valid(x, y) {
        const G = GLASS_SITES;
        if (Math.hypot(x, y) < G.START_CLEAR + REACH) return false;
        if (this.terrain.ocean && this.terrain.ocean.open(x, y) > -REACH - 20) return false;   // (nor does the sea reach into one)
        if (this.terrain.ocean && this.terrain.ocean.rivers.crosses(x - REACH, y - REACH, x + REACH, y + REACH)) return false;
        // where desert meets snow: samples over the disc
        let n = 0, desert = 0, snow = 0, plains = 0;
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
            if (i * i + j * j > 17) continue;
            const b = this.terrain._wildBiomeAt(x + Math.round(i * G.RADIUS / 4), y + Math.round(j * G.RADIUS / 4)).id;
            n++;
            if (b === 'DESERT') desert++; else if (b === 'SNOWY_MOUNTAINS') snow++; else plains++;
        }
        if (desert < n * G.MIN_SHARE || snow < n * G.MIN_SHARE || plains > n * G.MAX_PLAINS) return false;
        // clear of the castles and the outposts, box to box
        const castles = this.terrain.castles;
        if (castles && castles.sitesIn(x - REACH, y - REACH, x + REACH, y + REACH).length) return false;
        // a saved world that has generated anything here keeps it as it is
        const rec = gameState.world && gameState.world.structureChunks;
        if (rec && rec.chunks) {
            const CS = 16;
            for (let cy = Math.floor((y - REACH) / CS); cy <= Math.floor((y + REACH) / CS); cy++)
                for (let cx = Math.floor((x - REACH) / CS); cx <= Math.floor((x + REACH) / CS); cx++)
                    if (rec.chunks[cx + ',' + cy]) return false;
        }
        return true;
    }
    /* the site whose reach holds the cell, or null (each lies wholly inside its own region) */
    siteAt(col, row) {
        const map = this.terrain.map;
        if (map) return null;   // (one without end, and always in the same place: has)
        const R = GLASS_SITES.REGION, s = this._site(Math.floor(col / R), Math.floor(row / R));
        return s && Math.abs(col - s.x) <= REACH && Math.abs(row - s.y) <= REACH ? s : null;
    }
    /* is the cell inside a Sea of Glass? (the caller has already seen that it is desert or snow) */
    has(col, row) {
        const map = this.terrain.map, s = map ? null : this.siteAt(col, row);
        if (!s && !map) return false;
        const k = col * 4194304 + row;
        let v = this._cells.get(k);
        if (v === undefined) {
            if (this._cells.size > 400000) this._cells.clear();
            v = map ? this._ofMap(col, row) : this._inside(s, col, row);
            this._cells.set(k, v);
        }
        return v;
    }
    /* (its edge is ragged, but no cell inside it is left out, and it has no notches a few cells wide) */
    _ofMap(col, row) {
        if (row < this.terrain.map.desert - 200) return false;   // (it lies in the south alone)
        const T = this.terrain, raw = (c, r) => T.map.glassAt(...T._ragged(c, r)) > 0;
        const v = raw(col, row) || [2, 3, 4].some((d) => (raw(col - d, row) && raw(col + d, row)) || (raw(col, row - d) && raw(col, row + d)));
        return v && T.ocean.open(col, row) <= 12 && T.ocean.rivers.at(col, row) < -12 && !T.ocean.has(col, row);   // (down to the beach, or to the edge of a bluff)
    }
    _inside(s, col, row) {
        const G = GLASS_SITES, d = Math.hypot(col - s.x, row - s.y);
        if (d > REACH) return false;
        if (d < G.RADIUS - G.RAG) return true;
        const a = Math.atan2(row - s.y, col - s.x), N = this.terrain.hillDetailNoise;
        const rag = N.get(Math.cos(a) * 1.7 + s.x * 0.01 + 150, Math.sin(a) * 1.7 + s.y * 0.01 + 150) * 1.1 + 0.5 * N.get(col * 0.06 + 180, row * 0.06 + 180);
        return d < G.RADIUS + G.RAG * Math.max(-1, Math.min(1, rag));
    }
    /* the crag of the square (gx, gy): { id, x, y } (its anchor, the left cell of its last row), or null */
    _cragOf(gx, gy) {
        const key = gx * 4194304 + gy;
        let p = this._crags.get(key);
        if (p !== undefined) return p;
        const G = GLASS_SITES, h = (salt) => hash(this.seed, gx, gy, salt);
        p = null;
        if (h(201) < G.CRAG_CHANCE) {
            const id = h(205) < G.CAVE ? G.CAVE_CRAG : G.CRAGS[Math.floor(h(202) * G.CRAGS.length)], def = MAP_OBJECTS_DEFINITIONS[id], cl = def.clearance;
            // its whole ground inside its square and the Sea of Glass, CLEAR cells from the edge
            const x = gx * G.SPACING + cl.left + Math.floor(h(203) * (G.SPACING - cl.left - cl.right)), y = gy * G.SPACING + cl.up + Math.floor(h(204) * (G.SPACING - cl.up - cl.down));
            const inside = [-cl.left - G.CLEAR, cl.right + G.CLEAR].every((dx) => [-cl.up - G.CLEAR, 0, cl.down + G.CLEAR].every((dy) => this.has(x + dx, y + dy)));
            if (inside && this._stands(x - cl.left, y - cl.up, x + cl.right, y + cl.down)) p = { id, x, y };
        }
        this._crags.set(key, p);
        return p;
    }
    /* (on the Glass Glacier only up on its top, not at its foot and not over its edge) */
    _stands(x0, y0, x1, y1) {
        const land = this.terrain.map && this.terrain.land;
        if (land) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (land.levelAt(x, y) !== GLACIER.TOP) return false;
        return true;
    }
    /* what a crag has to say about a cell of the Sea of Glass: its object's id on its anchor, its cave mouth's on that cell, null on the rest of the ground
       it keeps clear; undefined where there is none (WorldManager._clearedSiteAt) */
    cragAt(col, row) {
        const S = GLASS_SITES.SPACING, p = this._cragOf(Math.floor(col / S), Math.floor(row / S));
        if (!p) return undefined;
        const def = MAP_OBJECTS_DEFINITIONS[p.id], cl = def.clearance, dx = col - p.x, dy = row - p.y;
        if (dx < -cl.left || dx > cl.right || dy < -cl.up || dy > cl.down) return undefined;
        if (!dx && !dy) return p.id;
        const mouth = (def.companions || []).find((c) => c.dx === dx && c.dy === dy);
        return mouth ? mouth.id : null;
    }
    /* a drift of sand on its low ground, which is glass otherwise (TerrainGenerator.getTileAt) */
    sand(col, row) {
        const N = this.terrain.hillDetailNoise;
        return N.get(col * 0.09 + 320, row * 0.09 + 320) + 0.35 * N.get(col * 0.23 + 350, row * 0.23 + 350) > GLASS_SITES.SAND;
    }
    /* notes the site a chunk lies in as part of this world, so it stays where it is (StructureSpawner, before the chunk's record is written) */
    settle(col, row) {
        const s = this.siteAt(col, row), w = gameState.world;
        if (!s || !w) return;
        if (!w.castlesBuilt) w.castlesBuilt = {};
        w.castlesBuilt[s.id] = s.x + ',' + s.y;
    }
}
