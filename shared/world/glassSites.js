/* GLASS SITES - where the Seas of Glass lie (biome SEA_OF_GLASS): rare, ragged stretches of cold sand under a dry storm that never ends.

   The world is cut into REGION x REGION squares. Each may hold one, with chance CHANCE, at a spot picked from the world seed (of TRIES) where desert
   meets snow (enough of both, hardly any plains), away from the start of the world and clear of the castles and the Panzerian outposts. It reaches
   out about RADIUS cells, RAG either way, its edge wandering; plains cells inside it stay plains.

   It is only a skin (TerrainGenerator._landBiomeAt): the land keeps the shape of the desert and the snow it lies on, level for level, so nothing
   moves when one appears in a world. Only the low ground is different: every lake, river and dry strip in it is fused glass, but for a few
   drifts of sand (TerrainGenerator.getTileAt).

   Nothing is stored but which ones the party has come near (gameState.world.castlesBuilt['glass:rx,ry'] = 'x,y', StructureSpawner): a world saved
   before the Seas of Glass existed gets them only where nothing had been generated yet, and one that has been seen stays where it is. */
import { gameState } from '../core/gameState.js';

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
        // where desert meets snow: samples over the disc
        let n = 0, desert = 0, snow = 0, plains = 0;
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
            if (i * i + j * j > 17) continue;
            const b = this.terrain._naturalBiomeAt(x + Math.round(i * G.RADIUS / 4), y + Math.round(j * G.RADIUS / 4)).id;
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
        const R = GLASS_SITES.REGION, s = this._site(Math.floor(col / R), Math.floor(row / R));
        return s && Math.abs(col - s.x) <= REACH && Math.abs(row - s.y) <= REACH ? s : null;
    }
    /* is the cell inside a Sea of Glass? (the caller has already seen that it is desert or snow) */
    has(col, row) {
        const s = this.siteAt(col, row);
        if (!s) return false;
        const k = col * 4194304 + row;
        let v = this._cells.get(k);
        if (v === undefined) {
            if (this._cells.size > 400000) this._cells.clear();
            v = this._inside(s, col, row);
            this._cells.set(k, v);
        }
        return v;
    }
    _inside(s, col, row) {
        const G = GLASS_SITES, d = Math.hypot(col - s.x, row - s.y);
        if (d > REACH) return false;
        if (d < G.RADIUS - G.RAG) return true;
        const a = Math.atan2(row - s.y, col - s.x), N = this.terrain.hillDetailNoise;
        const rag = N.get(Math.cos(a) * 1.7 + s.x * 0.01 + 150, Math.sin(a) * 1.7 + s.y * 0.01 + 150) * 1.1 + 0.5 * N.get(col * 0.06 + 180, row * 0.06 + 180);
        return d < G.RADIUS + G.RAG * Math.max(-1, Math.min(1, rag));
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
