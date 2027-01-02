import { CONFIG } from '../core/constants.js';
import { gameState } from '../core/gameState.js';
import { biomeFactory } from './biomeFactory.js';
import { BIOME_DEFINITIONS, isPlateau } from './biomeDefinitions.js';
import { SiteSet } from './outpostSites.js';
import { GlassSites } from './glassSites.js';
import { FrozenLakes } from './frozenLakes.js';
import { Bluffs } from './bluffs.js';
import { RouteNetwork } from './routeNetwork.js';
import { LandPlan } from './landPlan.js';
import { Ocean } from './ocean.js';
import { WORLD_MAP, WorldMap } from './worldMap.js';
import { paludisPlan, inPaludis } from './paludis.js';
import { hillLevel } from './headhunter.js';
const STAIR_ROOM = { least: 3, enough: 4, good: 7, apart: 12, twins: 16 };   // open cells before a stair at both ends (_stairRoom): never fewer than `least`; fewer than `enough` only with no other way up so high within `apart` cells; `good` is as many as it would like
const POOL_LIGHT = { hasLight: true, radius: 6, color: '176, 206, 80', tint: 0.6, maxAlpha: 0.6, glow: 0.02, flickerSpeed: 0.02, flickerAmp: 0.6 };

export class TerrainGenerator {
    constructor(seed) {
        this.seed = seed;
        /* The ruined castles on the plains' great plateaus (castleSites.js): where one stands its plan sets the level of every cell exactly (the
           slope limit and the sliver clean-up leave them alone), and its stairs are the terrain's. */
        this.castles = new SiteSet(this);   // (and the Panzerian outposts: outpostSites.js)
        this.glass = new GlassSites(this);     // the Seas of Glass (glassSites.js): over desert and snow
        this.frozen = new FrozenLakes(this);   // the snowy mountains' frozen lakes (frozenLakes.js)
        this.bluffs = new Bluffs(this);   // the two-tall cliffs the caves are cut into (bluffs.js)
        this.tallTerrain = !(gameState.world && gameState.world.tallTerrain === false);
        /* places joined by routes (landPlan.js); null in a world begun before it, whose land is the noise's and the route network's */
        this.land = gameState.world && gameState.world.guided === false ? null : new LandPlan(this, STAIR_MASK);
        this.offsetX = (this.seed % 10000) * 13.7;
        this.offsetY = (this.seed % 10000) * 19.3;
        this.TILES = CONFIG.TILE_TYPES;
        this.GLOBAL_ELEVATION_MAP = [
            { threshold: -0.3, tile: this.TILES.LAYER_0 },
            { threshold: -0.15, tile: this.TILES.LAYER_1 },
            { threshold: 0.25, tile: this.TILES.LAYER_2 },
            { threshold: 0.5, tile: this.TILES.LAYER_3 },
            { threshold: 0.75, tile: this.TILES.LAYER_4 },
            { threshold: 1.0, tile: this.TILES.LAYER_5 },
            { threshold: 1.25, tile: this.TILES.LAYER_6 },
            { threshold: 1.5, tile: this.TILES.LAYER_7 },
        ];
        this._tileCache = new Map();
        this._levelCache = new Map();
        this._baseCache = new Map();
        this._smoothCache = new Map();
        this._biomeCache = new Map();
        this._meetCache = new Map();
        /* the plains run between desert and snow (biomeFactory.determineBiome's belt); not in a world begun before they did, whose land stays as it is */
        this.warBanks = !(gameState.world && gameState.world.warBanks === false);   // (the places beside the border river's battlements make room for them: LandPlan._byCrossing)
        this.meadowBelt = !(gameState.world && gameState.world.meadowBelt === false);
        this._rawElevCache = new Map();
        this._poolCache = new Map(); this._blightCache = new Map();
        this._riverCache = new Map();   // a river's cell -> its biome (_riverIn)
        this._rawNum = new Map(); // the same raw levels under a numeric key (col * 2^22 + row): the slope limit reads thousands of them per cell
        this.elevationNoise = new PerlinNoise(this.seed);
        /* Hill field: a second, much lower-frequency noise that decides where the big hills / plateaus stand. A biome reads it as the second
           argument of shapeElevation(noise, hill) and lifts the land by a smooth amount where it is high, so a hill is one broad shape (tens of
           cells across) instead of the small bumps the base elevation noise makes. */
        this.hillNoise = new PerlinNoise(this.seed + 777);
        this.hillDetailNoise = new PerlinNoise(this.seed + 4242);
        this.massifNoise = new PerlinNoise(this.seed + 5151);
        this.massifDetailNoise = new PerlinNoise(this.seed + 6262);
        /* Flow: every land-shaping noise is read at a warped position (the position pushed around by two slow noises), so shapes bend and
           swirl instead of looking like round blobs. The canyon field's zero contour is a winding line; the biome cuts a channel along it. */
        this.warpNoiseA = new PerlinNoise(this.seed + 31);
        this.warpNoiseB = new PerlinNoise(this.seed + 57);
        this.canyonNoise = new PerlinNoise(this.seed + 9001);
        /* The routes (routeNetwork.js): valleys and basins cut through high ground, so the land leads the player along them. */
        this.routeWidthNoise = new PerlinNoise(this.seed + 7373);
        this.clearingNoise = new PerlinNoise(this.seed + 7474);   // the low clearings (see openAt)
        this.HOME_CLEARING = 170;
        this.BLIGHT = 170; this.BLIGHT_RAG = 30;   // the capital's blight: how far it reaches from the middle of a castle's box, and how ragged its edge (see _blightAt)   // cells round the start of the world that are all clearing (fading out over the next 100)
        this.routes = new RouteNetwork(this);
        this.WARP_FREQ = 0.022; this.WARP_AMP = 11;
        this.CANYON_FREQ = 0.022;
        /* Mountain shapes added on top of the broad hill field (see getHillValue): winding ridge bands that bend back on themselves, and
           ring (donut) mountains - a wall of rock round a basin, with one gap in it. */
        this.ridgeNoise = new PerlinNoise(this.seed + 1313);
        this.ridgeMaskNoise = new PerlinNoise(this.seed + 2727);
        this.ridgeWarpA = new PerlinNoise(this.seed + 71);
        this.ridgeWarpB = new PerlinNoise(this.seed + 93);
        /* Crevices (see _crevice): narrow, twisting cracks through the plateaus, thinning out at their ends. */
        this.crevNoise = new PerlinNoise(this.seed + 8181);
        this.crevMaskNoise = new PerlinNoise(this.seed + 8282);
        this.crevWarpA = new PerlinNoise(this.seed + 8383);
        this.crevWarpB = new PerlinNoise(this.seed + 8484);
        /* Rivers: where two biomes meet the ground used to be a strip of dirt. Along some stretches of that border (where riverNoise is high) the strip
           is a river instead, wider where the noise is higher and tapering out to a dry bed at both ends; fords (small round patches where fordNoise
           is high) leave the dirt in place, so a river can always be crossed within a few dozen cells. */
        this.riverNoise = new PerlinNoise(this.seed + 6767);
        this.fordNoise = new PerlinNoise(this.seed + 6868);
        this.RIVER_FREQ = 0.011; this.RIVER_THRESHOLD = 0.16; this.FORD_FREQ = 0.05; this.FORD_THRESHOLD = 0.3;
        this.RIVER_DEPTH_NOISE = -0.5; // below the water threshold (-0.3) of the elevation map
        this.RIVER_BANK_NOISE = -0.25;  // dirt: the lowest the land beside a river goes
        this.RIDGE_FREQ = 0.017; this.RIDGE_WARP_FREQ = 0.012; this.RIDGE_WARP_AMP = 26;
        this.RING_CELL = 130; this.RING_CHANCE = 0.72;
        /* Stairs / ramps: rare places where a one-level step of a hill can be climbed (see getStairAt). The world is cut into STAIR_BLOCK x
           STAIR_BLOCK squares; each square gets a stair with chance STAIR_CHANCE, on one of the edges of a hill inside it that is straight
           enough for the piece (3 wide on a north / south edge, 2 tall on an east / west edge). */
        this.STAIR_BLOCK = 32; this.STAIR_CHANCE = 0.35; this.STAIR_MARGIN = 6;
        this._stairBlocks = new Map();
        this._stairDrafts = new Map();   // (each block's stairs before its neighbours are asked: _stairsOfBlock)
        /* Straight cliffs: the plateau levels (3 and up) are read from the elevation noise sampled on a jittered grid, so their outlines run in
           long straight, axis-aligned stretches (a plateau edge is at least STRAIGHT_COL_W - STRAIGHT_COL_A cells long, a jog at least
           STRAIGHT_ROW_W - STRAIGHT_ROW_A cells). Water and the ground levels keep their natural, curving outline. */
        this.straightCliffs = true;
        this.STRAIGHT_COL_W = 5; this.STRAIGHT_COL_A = 2;
        this.STRAIGHT_ROW_W = 4; this.STRAIGHT_ROW_A = 1;
        this._straightNoiseCache = new Map();
        this.temperatureNoise = new PerlinNoise(this.seed + 12345);
        this.moistureNoise = new PerlinNoise(this.seed + 54321);
        this.map = this.land && WORLD_MAP.ON ? new WorldMap(this, PerlinNoise) : null;   // (worldMap.js: which land lies where)
        if (this.map) [this.BLIGHT, this.BLIGHT_RAG] = WORLD_MAP.MARCH;
        this.ocean = this.land ? new Ocean(this, PerlinNoise) : null;   // (ocean.js: only where the land is planned, whose routes go on over it)
        this.plainsNoise = new PerlinNoise(this.seed + 31337);   // the third biome field (see getBiomeAt)
        /* Ragged biome borders: the position the three biome fields are read at is shaken by three layers of noise (see getBiomeAt): a slow layer
           that bends a border into wide bays and headlands, a middle one that cuts coves and spurs into those, and a quick one that breaks the edge
           into short sharp steps. amp = how far a cell can be moved, in cells (the layers add up). */
        this.biomeEdge = [
            { freq: 0.03, amp: 16, dx: 0 },
            { freq: 0.09, amp: 8, dx: 100 },
            { freq: 0.16, amp: 3, dx: 200 },
        ].map((l, i) => ({ ...l, nx: new PerlinNoise(this.seed + 2468 + i * 1111), ny: new PerlinNoise(this.seed + 3579 + i * 1111) }));
    }
    _s(col, row) {
        return `${col},${row}`;
    }
    /* What the land in the box (cells) is planned from, worked out in small steps before anything asks for it: the castles and outposts that reach into it, its places and
       ways, its ground (landPlan.js) */
    *warmSteps(c0, r0, c1, r1) {
        const { castles, outposts } = this.castles || {};
        if (castles && !castles.ready && castles.sitesIn(c0, r0, c1, r1).length) { castles.prepare(); yield; }
        if (this.land) yield* this.land.warmPlaces(c0, r0, c1, r1);
        if (outposts) for (let r = r0; r < r1 + 75; r += 75) for (let c = c0; c < c1 + 75; c += 75) {
            const site = outposts.siteAt(Math.min(c, c1), Math.min(r, r1));
            if (site && !site.data && !site.building) outposts._data(site);
            yield;
        }
        if (this.land) yield* this.land.warmSteps(c0, r0, c1, r1);
    }
    clearCacheForKeys(keys) {
        // (a whole square of cells, a chunk: every cell round it once, not once for each of its cells)
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        const at = keys.map((key) => { const i = key.indexOf(','), c = +key.slice(0, i), r = +key.slice(i + 1); if (c < x0) x0 = c; if (c > x1) x1 = c; if (r < y0) y0 = r; if (r > y1) y1 = r; return c * 4194304 + r; });
        if (keys.length > 60 && (x1 - x0 + 1) * (y1 - y0 + 1) === keys.length) {
            for (let c = x0 - 5; c <= x1 + 5; c++) for (let r = y0 - 7; r <= y1 + 5; r++) this._forgetTile(this._s(c, r));
            keys.forEach((key, i) => { this._biomeCache.delete(key); this._rawElevCache.delete(key); this._rawNum.delete(at[i]); });
            return;
        }
        for (const key of keys) {
            this._dropTile(key);
            this._biomeCache.delete(key);
            this._rawElevCache.delete(key);
            { const [kc, kr] = key.split(',').map(Number); this._rawNum.delete(kc * 4194304 + kr); }
        }
    }
    /* Forget the cached tile of a cell, and of the two cells above it (their tile depends on this one, see getTileAt). */
    _dropTile(key) {
        const [col, row] = key.split(',').map(Number);
        // a cell's level now also depends on the cells up to 4 away (the sliver clean-up, see _smoothLevel), and its tile on the 2 cells below it
        for (let dc = -5; dc <= 5; dc++) {
            for (let dr = -7; dr <= 5; dr++) {
                this._forgetTile(this._s(col + dc, row + dr));
            }
        }
    }
    _forgetTile(k) {
        this._tileCache.delete(k);
        this._levelCache.delete(k);
        this._baseCache.delete(k);
        if (this._smoothCache.size) for (let q = 1; q <= 4; q++) this._smoothCache.delete(q + ':' + k);
    }
    getBiomeAt(col, row) {
        // a castle's plateau and the ring round its foot are the capital's blight whatever lies beside them (castleSites.js picks mostly-plains ground for them)
        const base = this.castles && this.castles.baseBiomeAt(col, row);   // (a Panzerian outpost's flat ground: the snowy mountains)
        if (base) return biomeFactory.getBiome(base);
        const b = this._naturalBiomeAt(col, row);
        if (b.id === 'PLAINS' && (this._blightAt(col, row) || (this.map && this.map.marchAt(col, row)))) return biomeFactory.getBiome('CAPITAL_BLIGHT');
        if (b.id === 'CRATERS' && this._poolAt(col, row)) return biomeFactory.getBiome('CRATER_POOL');
        if (b.id === 'OCEAN') return this.ocean.river(col, row) ? this._riverIn(col, row) : b;
        if ((b.id !== 'PLAINS' || this._belt(col, row)) && this.glass.has(col, row)) return biomeFactory.getBiome('SEA_OF_GLASS');
        if (b.id === 'MARIONETTE_FOREST' && this.land && this.land.bogAt(col, row) && !inPaludis(col, row)) return biomeFactory.getBiome('MARIONETTE_BOG');
        if (b.id === 'NAMUH_WASTES' && this.land && this.land.ravineAt(col, row)) return biomeFactory.getBiome('NAMUH_RAVINE');
        return b;
    }
    /* a river's cell: the biome of the land it runs through */
    _riverIn(col, row) {
        const k = col * 4194304 + row;
        let b = this._riverCache.get(k);
        if (!b) {
            const land = this._climateAt(col, row).id;
            b = biomeFactory.getRiver(land === 'PLAINS' && (this._blightAt(col, row) || (this.map && this.map.marchAt(col, row))) ? 'CAPITAL_BLIGHT' : land);
            if (this._riverCache.size > 60000) this._riverCache.clear();
            this._riverCache.set(k, b);
        }
        return b;
    }
    /* one of the Craters' pools, or the cells right about it: its water is drawn as the sea is, not from tiles (SeaRenderer) */
    _poolAt(col, row) {
        const k = col * 4194304 + row;
        let v = this._poolCache.get(k);
        if (v === undefined) {
            v = false;
            if (this.land && this.land.nearLake(col, row) && this.land.levelAt(col, row) < 2) for (let dy = -1; dy <= 1 && !v; dy++) for (let dx = -1; dx <= 1; dx++) if (this.land.levelAt(col + dx, row + dy) === 0) { v = true; break; }
            if (this._poolCache.size > 60000) this._poolCache.clear();
            this._poolCache.set(k, v);
        }
        return v;
    }
    /* is the cell a Sea of Glass's? */
    _inGlass(col, row) {
        return this.glass.has(col, row) && this.getBiomeAt(col, row).id === 'SEA_OF_GLASS';
    }
    /* The blight round a capital (a ruined castle): its plains out to a ragged edge about BLIGHT cells from the castle box's middle (BLIGHT_RAG either way). */
    _blightAt(col, row) {
        const cs = this.castles && this.castles.castles;
        if (!cs) return false;
        const k = col * 4194304 + row;
        let v = this._blightCache.get(k);
        if (v === undefined) { v = this._blightOf(cs, col, row); this._blightCache.set(k, v); }
        return v;
    }
    _blightOf(cs, col, row) {
        const R = this.BLIGHT + this.BLIGHT_RAG;
        for (const site of cs.sitesIn(col - R - 270, row - R - 270, col + R, row + R)) {
            const B = site.box || 270;   // (CASTLE_SITES.BOX)
            const d = Math.hypot(col - (site.bx + B / 2), row - (site.by + B / 2));
            if (d > R) continue;
            const ang = Math.atan2(row - site.by - B / 2, col - site.bx - B / 2);
            const rag = this.hillDetailNoise.get(Math.cos(ang) * 2 + site.bx * 0.01 + 50, Math.sin(ang) * 2 + site.by * 0.01 + 50) + 0.5 * this.hillDetailNoise.get(col * 0.05 + 80, row * 0.05 + 80);
            if (d < this.BLIGHT + this.BLIGHT_RAG * rag) return true;
        }
        return false;
    }
    /* the biome a cell's land is shaped as. The blight is only a skin (`terrainAs`) over the plains, level for
       level, and the Sea of Glass (whose cells are flat ground, _inGlass) is desert or snow here, so no border strip or river runs where they begin */
    _landBiomeAt(col, row) {
        const base = this.castles && this.castles.baseBiomeAt(col, row);
        if (!base) return this._naturalBiomeAt(col, row);
        const d = BIOME_DEFINITIONS[base];
        return biomeFactory.getBiome((d && d.terrainAs) || base);
    }
    _naturalBiomeAt(col, row) {
        const key = this._s(col, row);
        if (this._biomeCache.has(key)) return this._biomeCache.get(key);
        if (this.ocean && this.ocean.has(col, row)) { const sea = biomeFactory.getBiome('OCEAN'); this._biomeCache.set(key, sea); return sea; }
        const biome = this._climateAt(col, row, key);
        this._biomeCache.set(key, biome);
        return biome;
    }
    /* the land the climate makes of a cell, whatever water lies there */
    _climateAt(col, row, key = null) {
        if (this.ocean && this.ocean.open(col, row) > 12) return biomeFactory.getBiome('PLAINS');   // (an island: none is nearer the shore)
        const BIOME_FREQ = 0.0028;   // biome regions are a few hundred cells across
        /* One smooth field per biome (cold = snowy mountains, dry = desert, plus plains); the biome of a cell is the field that is highest there.
           Cutting ONE field into thirds would make the middle biome a thin band that wraps around the other two (a ring); with a field each,
           every biome grows as its own broad region and borders whichever biome happens to be next to it. */
        const [px, py] = this._ragged(col, row);
        if (this.map) {
            const land = this.map.landAt(px, py);
            return biomeFactory.getBiome(land === 'SNOWY_MOUNTAINS' && this.ocean.thaws(col, row) ? 'PLAINS' : land);
        }
        const fx = px * BIOME_FREQ + this.offsetX, fy = py * BIOME_FREQ + this.offsetY;
        const snowy = this.temperatureNoise.get(fx, fy);
        const desert = this.moistureNoise.get(fx, fy);
        const plains = this.plainsNoise.get(fx, fy);
        let biome = biomeFactory.determineBiome(snowy, plains, desert, this.meadowBelt);
        if (biome.id === 'SNOWY_MOUNTAINS' && this.ocean && this.ocean.thaws(col, row)) biome = biomeFactory.getBiome('PLAINS');   // (no snow along a coast)
        else if (key && this.meadowBelt && biome.id === 'PLAINS') this._meetCache.set(key, biomeFactory.determineBiome(snowy, plains, desert));
        return biome;
    }
    /* the cell the ragged edge of the biomes takes one from */
    _ragged(col, row) {
        let px = col, py = row;
        for (const L of this.biomeEdge) {
            px += L.amp * L.nx.get(col * L.freq + this.offsetX + L.dx, row * L.freq + this.offsetY + L.dx);
            py += L.amp * L.ny.get(col * L.freq + this.offsetX + L.dx + 500, row * L.freq + this.offsetY + L.dx + 500);
        }
        return [px, py];
    }
    /* what a cell would be if nothing kept desert and snow apart: a Sea of Glass still lies where the two meet (GlassSites), over the plains between them */
    _wildBiomeAt(col, row) {
        const biome = this._naturalBiomeAt(col, row);
        return (biome.id === 'PLAINS' && this._meetCache.get(this._s(col, row))) || biome;
    }
    /* is the cell plains only because it lies between desert and snow? */
    _belt(col, row) {
        return this.meadowBelt && this._wildBiomeAt(col, row).id !== 'PLAINS' && this._naturalBiomeAt(col, row).id === 'PLAINS';
    }
    _warp(col, row) {
        const f = this.WARP_FREQ, A = this.WARP_AMP;
        return [
            col + A * this.warpNoiseA.get(col * f + this.offsetX, row * f + this.offsetY),
            row + A * this.warpNoiseB.get(col * f + this.offsetX + 100, row * f + this.offsetY + 100),
        ];
    }
    _hash(a, b, salt) {
        let h = Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul((salt + this.seed) | 0, 83492791);
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    /* Ring mountains: one candidate per RING_CELL x RING_CELL square. Height ~2.1 on the crest, falling off over ~T cells either side; the
       radius wobbles with the angle, and one gap (~40 degrees) lets the crest drop so the basin can be walked into. */
    _ringField(col, row, chance = this.RING_CHANCE) {
        const C = this.RING_CELL, gx0 = Math.floor(col / C), gy0 = Math.floor(row / C);
        let best = 0, clear = 0;
        for (let gy = gy0 - 1; gy <= gy0 + 1; gy++) {
            for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) {
                if (this._hash(gx, gy, 5) > chance) continue;
                const cx = gx * C + 40 + this._hash(gx, gy, 6) * (C - 80), cy = gy * C + 40 + this._hash(gx, gy, 7) * (C - 80);
                const R = 22 + this._hash(gx, gy, 8) * 16, T = 6 + this._hash(gx, gy, 9) * 3;
                const dx = col - cx, dy = row - cy;
                const d = Math.hypot(dx, dy);
                if (d > R * 1.5 + 3 * T) continue;
                const ang = Math.atan2(dy, dx);
                const wob = this.hillDetailNoise.get(Math.cos(ang) * 1.3 + cx * 0.013 + this.offsetX, Math.sin(ang) * 1.3 + cy * 0.013 + this.offsetY);
                const Rw = R * (1 + 0.45 * wob);
                const u = (d - Rw) / T;
                /* the basin inside the wall is levelled to plain ground (and may hold a pond) */
                const cl = 1 - Math.min(1, Math.max(0, (d - (Rw - 1.0 * T)) / (0.8 * T)));
                if (cl > clear) clear = cl;
                let h = Math.exp(-u * u);
                let da = Math.abs(ang - (this._hash(gx, gy, 10) * 2 - 1) * Math.PI);
                if (da > Math.PI) da = 2 * Math.PI - da;
                const gap = Math.min(1, Math.max(0, (da - 0.12) / 0.3));
                h *= 0.12 + 0.88 * gap * gap * (3 - 2 * gap);
                if (h > best) best = h;
            }
        }
        return [best * 2.1, clear];
    }
    /* ~[-1, 1] before the extras, mean ~0. Broad hills (one every ~80 cells), plus ridge bands and rings. */
    getHillValue(col, row) {
        const [x, y] = this._warp(col, row);
        const big = this.hillNoise.get(x * 0.012 + this.offsetX, y * 0.012 + this.offsetY);
        const detail = this.hillDetailNoise.get(x * 0.05 + this.offsetX, y * 0.05 + this.offsetY);
        const base = big * 1.35 + detail * 0.3;
        /* ridge bands: along the zero contour of a noise that is warped hard, so the band bends and doubles back; only where a slow mask is high */
        const fw = this.RIDGE_WARP_FREQ, aw = this.RIDGE_WARP_AMP;
        const rx = col + aw * this.ridgeWarpA.get(col * fw + this.offsetX + 50, row * fw + this.offsetY + 50);
        const ry = row + aw * this.ridgeWarpB.get(col * fw + this.offsetX + 150, row * fw + this.offsetY + 150);
        const r = Math.abs(this.ridgeNoise.get(rx * this.RIDGE_FREQ + this.offsetX, ry * this.RIDGE_FREQ + this.offsetY));
        const m = this.ridgeMaskNoise.get(col * 0.007 + this.offsetX, row * 0.007 + this.offsetY);
        const mask = Math.min(1, Math.max(0, (m + 0.12) / 0.3));
        const bt = Math.min(1, Math.max(0, (r - 0.08) / 0.17)), band = 1 - bt * bt * (3 - 2 * bt); /* flat crest, long slopes */
        const [ringAdd, basin] = this._ringField(col, row);
        const land = base * 0.75 + 1.6 * band * mask * mask * (3 - 2 * mask);
        return land * (1 - basin) - 0.25 * basin + ringAdd;
    }
    /* Winding ridge band, 0..1: 1 along the crest of a ridge that bends and doubles back (the zero contour of a hard-warped noise), 0 away from it;
       only where a slow mask is high. The same shape getHillValue adds to its hill field. */
    _ridgeBand(col, row) {
        const fw = this.RIDGE_WARP_FREQ, aw = this.RIDGE_WARP_AMP;
        const rx = col + aw * this.ridgeWarpA.get(col * fw + this.offsetX + 50, row * fw + this.offsetY + 50);
        const ry = row + aw * this.ridgeWarpB.get(col * fw + this.offsetX + 150, row * fw + this.offsetY + 150);
        const r = Math.abs(this.ridgeNoise.get(rx * this.RIDGE_FREQ + this.offsetX, ry * this.RIDGE_FREQ + this.offsetY));
        const m = this.ridgeMaskNoise.get(col * 0.007 + this.offsetX, row * 0.007 + this.offsetY);
        const mask = Math.min(1, Math.max(0, (m + 0.12) / 0.3));
        const bt = Math.min(1, Math.max(0, (r - 0.08) / 0.17));
        return (1 - bt * bt * (3 - 2 * bt)) * mask * mask * (3 - 2 * mask);
    }
    /* Crevice: true where a narrow crack runs. The crack follows the zero contour of a noise read at a strongly warped position (so it twists), is
       about `width` noise units either side (~0.03 per cell, so 0.045 is a crack 2-3 cells wide), and a slow mask thins it to nothing at its ends. */
    _crevice(col, row, f) {
        const m = this.crevMaskNoise.get(col * 0.011 + this.offsetX, row * 0.011 + this.offsetY);
        const t = Math.min(1, Math.max(0, (m - f.maskLow) / 0.18));
        if (t <= 0) return false;
        const A = f.warp, fw = 0.035;
        const x = col + A * this.crevWarpA.get(col * fw + this.offsetX + 20, row * fw + this.offsetY + 20);
        const y = row + A * this.crevWarpB.get(col * fw + this.offsetX + 220, row * fw + this.offsetY + 220);
        return Math.abs(this.crevNoise.get(x * f.freq + this.offsetX, y * f.freq + this.offsetY)) < f.width * t * t * (3 - 2 * t);
    }
    /* Landforms drawn cell by cell on top of the straight-edged plateaus (a biome opts in with `features`; each part is optional):
         rings:   { chance, wall }   donuts: a wall of rock (one level high) round a basin, with one gap in it; the basin is cut down to the ground,
                                     also out of a mesa it stands on. `chance` = share of ring sites used, `wall` = how high the ring field must be (0..2.1) for rock.
         ridge:   { wall }           winding ridges: rock where the ridge band (0..1) is above `wall`.
         crevice: { width, freq, warp, maskLow }   narrow cracks cut down to the ground through every plateau they cross.
       They are drawn per cell, so they keep their curving, twisting outline instead of the long straight cliffs. Nothing is ever raised out of a
       pond or a dirt patch, and the usual slope limit and sliver clean-up still apply (so a wall is 2+ cells thick and one level high). */
    _applyFeatures(col, row, level, natural, f) {
        if (natural < 2 && level < 3) return level;
        if (f.rings) {
            const [add, clear] = this._ringField(col, row, f.rings.chance);
            if (clear > 0.5 && level > 2) level = 2;
            else if (add >= f.rings.wall && level < 3) level = 3;
        }
        if (f.ridge && level < 3 && this._ridgeBand(col, row) >= f.ridge.wall) level = 3;
        if (f.crevice && level >= 3 && this._crevice(col, row, f.crevice)) level = 2;
        return level;
    }
    /* Distance to the winding canyon line, as a plain number (0 on the line); the biome turns it into walls and a floor. */
    getCanyonValue(col, row, stretch, rings = true) {
        const [x, y] = this._warp(col, row);
        const sx = stretch ? stretch[0] : 1, sy = stretch ? stretch[1] : 1;
        const c = Math.abs(this.canyonNoise.get(x * (this.CANYON_FREQ / sx) + this.offsetX, y * (this.CANYON_FREQ / sy) + this.offsetY));
        /* no canyon through a ring wall: it stays a closed donut except for its own gap */
        /* (ring walls only exist in the ridge-and-ring hill field, so a massif biome skips this) */
        return rings ? c + 0.5 * Math.min(1, this._ringField(col, row)[0] / 1.0) : c;
    }
    /* Massif field (a biome opts in with `hillField: 'massif'`): a few broad domes, 100+ cells across, with a little detail on the slopes. No narrow ridge
       bands and no rings, so a tall mountain climbs in wide, long terraces (room for stairs) instead of thin ledges. About [-1.3, 1.3]. */
    getMassifValue(col, row, stretch) {
        const [x, y] = this._warp(col, row);
        const sx = stretch ? stretch[0] : 1, sy = stretch ? stretch[1] : 1;
        const big = this.massifNoise.get(x * (0.006 / sx) + this.offsetX, y * (0.006 / sy) + this.offsetY);
        const mid = this.massifDetailNoise.get(x * (0.035 / sx) + this.offsetX, y * (0.035 / sy) + this.offsetY);
        return big * 3.0 + mid * 0.45;
    }
    getBlendedElevationNoise(col, row, noCanyon = false, noUplift = false) {
        const centerBiome = this._landBiomeAt(col, row);
        const cdef = BIOME_DEFINITIONS[centerBiome.id];
        const massif = !!(cdef && cdef.hillField === 'massif');
        const stretch = cdef && cdef.massifStretch;
        let hill = massif ? this.getMassifValue(col, row, stretch) : this.getHillValue(col, row);
        /* a biome with `routes` is high ground all over (the hill field is held up to routes.upHill), and the valleys are cut out of it cell by cell
           (_getRawElevationLevel); `noUplift` asks for the land as it would be without that, which is what the floor of a valley is made of */
        if (cdef && cdef.routes && !noUplift) {
            const open = this.openAt(col, row, cdef.routes);
            hill += (Math.max(hill, cdef.routes.upHill) - hill) * (1 - open);
            /* and on the high ground broad knolls rise a few terraces more (routes.rise: how far the hill field is lifted at most), so it is not one flat level */
            if (cdef.routes.rise) {
                const [kx, ky] = this._warp(col, row);
                hill += (1 - open) * cdef.routes.rise * Math.max(0, this.hillNoise.get(kx * 0.011 + this.offsetX + 300, ky * 0.011 + this.offsetY + 300));
            }
        }
        const canyon = noCanyon || (cdef && cdef.routes && this.openAt(col, row, cdef.routes) <= 0.5) ? 1 : this.getCanyonValue(col, row, massif ? stretch : undefined, !massif);   // (the routes are a biome's canyons on its high ground; its clearings keep their own ravines)
        const [wx, wy] = this._warp(col, row);
        const rawNoise = this.elevationNoise.get(wx * 0.03 + this.offsetX, wy * 0.03 + this.offsetY);
        const CHECK_RADIUS = 6;
        const DIRT_RADIUS = 3;
        const TARGET_DIRT_NOISE = -0.2;
        if (
            this._landBiomeAt(col, row - CHECK_RADIUS) === centerBiome &&
            this._landBiomeAt(col, row + CHECK_RADIUS) === centerBiome &&
            this._landBiomeAt(col - CHECK_RADIUS, row) === centerBiome &&
            this._landBiomeAt(col + CHECK_RADIUS, row) === centerBiome &&
            this._landBiomeAt(col - CHECK_RADIUS, row - CHECK_RADIUS) === centerBiome &&
            this._landBiomeAt(col + CHECK_RADIUS, row - CHECK_RADIUS) === centerBiome &&
            this._landBiomeAt(col - CHECK_RADIUS, row + CHECK_RADIUS) === centerBiome &&
            this._landBiomeAt(col + CHECK_RADIUS, row + CHECK_RADIUS) === centerBiome
        ) {
            return centerBiome.shapeElevation(rawNoise, hill, canyon);
        }
        let minDistanceToBorder = CHECK_RADIUS + 1;
        for (let d = 1; d <= CHECK_RADIUS; d++) {
            let foundBorder = false;
            for (let i = -d; i <= d; i++) {
                if (
                    this._landBiomeAt(col + i, row - d) !== centerBiome ||
                    this._landBiomeAt(col + i, row + d) !== centerBiome ||
                    this._landBiomeAt(col - d, row + i) !== centerBiome ||
                    this._landBiomeAt(col + d, row + i) !== centerBiome
                ) {
                    foundBorder = true;
                    break;
                }
            }
            if (foundBorder) {
                minDistanceToBorder = d;
                break;
            }
        }
        const naturalNoise = centerBiome.shapeElevation(rawNoise, hill, canyon);
        const riverHalf = this.getRiverHalfWidth(col, row);
        if (minDistanceToBorder <= riverHalf) return Math.min(naturalNoise, this.RIVER_DEPTH_NOISE);
        if (minDistanceToBorder <= DIRT_RADIUS) {
            // beside a river the bank is always dry: a lake of the biome never touches the river (a river keeps to its bed)
            return riverHalf > 0 ? Math.max(Math.min(naturalNoise, TARGET_DIRT_NOISE), this.RIVER_BANK_NOISE) : Math.min(naturalNoise, TARGET_DIRT_NOISE);
        } else if (minDistanceToBorder <= CHECK_RADIUS) {
            const t = (minDistanceToBorder - DIRT_RADIUS) / (CHECK_RADIUS - DIRT_RADIUS + 1);
            const dampenedNoise = TARGET_DIRT_NOISE + (naturalNoise - TARGET_DIRT_NOISE) * t;
            const v = Math.min(naturalNoise, dampenedNoise);
            return riverHalf > 0 ? Math.max(v, this.RIVER_BANK_NOISE) : v;
        }
        return naturalNoise;
    }
    /* How many cells either side of a biome border the river is wide here: 0 (no river: the border stays a strip of dirt), 1 (a stream, 2 cells), 2 or 3 (4 or 6 cells). */
    getRiverHalfWidth(col, row) {
        if (this.land) return 0;   // (a planned world's rivers: rivers.js)
        const m = this.riverNoise.get(col * this.RIVER_FREQ + this.offsetX, row * this.RIVER_FREQ + this.offsetY);
        if (m < this.RIVER_THRESHOLD) return 0;
        if (this.fordNoise.get(col * this.FORD_FREQ + this.offsetX, row * this.FORD_FREQ + this.offsetY) > this.FORD_THRESHOLD) return 0;
        return m > this.RIVER_THRESHOLD + 0.2 ? 3 : (m > this.RIVER_THRESHOLD + 0.08 ? 2 : 1);
    }
    /* Is this cell part of a river: water, within the river's half width of a biome border? */
    isRiverCell(col, row) {
        const half = this.getRiverHalfWidth(col, row);
        if (!half) return false;
        const centre = this._landBiomeAt(col, row);
        for (let d = 1; d <= half; d++) {
            for (let i = -d; i <= d; i++) {
                if (this._landBiomeAt(col + i, row - d) !== centre || this._landBiomeAt(col + i, row + d) !== centre
                    || this._landBiomeAt(col - d, row + i) !== centre || this._landBiomeAt(col + d, row + i) !== centre) {
                    return this.getTileAt(col, row) === this.TILES.LAYER_0;
                }
            }
        }
        return false;
    }
    _jitter(k, salt, amp) {
        let h = Math.imul(k | 0, 73856093) ^ Math.imul(salt, 19349663);
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) % (amp + 1);
    }
    /* Centre of the jittered-grid strip (width ~w, edges moved by 0..amp) that holds v. */
    _stripCentre(v, w, amp, salt) {
        const edge = (k) => k * w + this._jitter(k, salt + this.seed % 997, amp);
        let k = Math.floor(v / w);
        if (v >= edge(k + 1)) k++; else if (v < edge(k)) k--;
        return Math.floor((edge(k) + edge(k + 1) - 1) / 2);
    }
    /* The elevation noise of the jittered-grid strip that holds the cell. A plateau needs the strip AND its four side neighbours to be high
       (an erosion; the canyon is only read at the strip itself, so it keeps its width), so specks and one-strip slivers of plateau do not appear and every plateau is at least about three strips across. */
    /* The strip sizes of the cell's biome: [column width, column jitter, row height, row jitter]. A biome can set `straight: { colW, colA, rowW, rowA }`
       in its definition to get longer straight cliffs (and so more room for stairs) than the default. */
    _straightDims(col, row) {
        const b = this._landBiomeAt(col, row), d = b && BIOME_DEFINITIONS[b.id] && BIOME_DEFINITIONS[b.id].straight;
        return d ? [d.colW, d.colA, d.rowW, d.rowA] : [this.STRAIGHT_COL_W, this.STRAIGHT_COL_A, this.STRAIGHT_ROW_W, this.STRAIGHT_ROW_A];
    }
    _getStraightNoise(col, row) {
        const [dc, ca, dr, ra] = this._straightDims(col, row);
        const bd0 = BIOME_DEFINITIONS[this._landBiomeAt(col, row).id];
        const noCan = !!(bd0 && bd0.gorge !== undefined);
        const qc = this._stripCentre(col, dc, ca, 11);
        const qr = this._stripCentre(row, dr, ra, 29);
        const key = qc + ',' + qr + ',' + dc + ',' + dr;
        let n = this._straightNoiseCache.get(key);
        if (n === undefined) {
            n = Math.min(
                this.getBlendedElevationNoise(qc, qr, noCan),
                this.getBlendedElevationNoise(qc - dc, qr, true), this.getBlendedElevationNoise(qc + dc, qr, true),
                this.getBlendedElevationNoise(qc, qr - dr, true), this.getBlendedElevationNoise(qc, qr + dr, true));
            this._straightNoiseCache.set(key, n);
        }
        return n;
    }
    _getRawElevationLevel(col, row) {
        const key = this._s(col, row);
        { const cl = this.castles.levelAt(col, row); if (cl >= 0) return cl; }   // (a castle's or a Panzerian outpost's cells are its plan's, whatever was written there)
        const built = this.builtLevel(col, row, key);
        if (built !== undefined) return built;
        return this._seedLevel(col, row, key);
    }
    /* The level a cell was built to: written there (a village's or a fort's ground, world.terrainOverrides), part of Vicus Paludis (paludis.js), or the rock of the Nightmare's cave (headhunter.js); undefined where
       the land is as it was */
    builtLevel(col, row, key = this._s(col, row)) {
        const made = gameState.world.terrainOverrides[key];
        if (made !== undefined) return made;
        const town = paludisPlan();
        const level = town ? town.levelAt(col, row) : undefined;
        return level === undefined ? hillLevel(this, col, row) : level;
    }
    /* The level the seed alone gives the cell, whatever has been built or changed there (before the slope limit) */
    naturalLevelAt(col, row) {
        const cl = this.castles.levelAt(col, row);
        if (cl < 0 && this.land) return !this.map && this._inGlass(col, row) ? 2 : this.land.levelAt(col, row);   // (with a map it is the Glass Glacier: LandPlan)
        return cl >= 0 ? cl : this._seedLevel(col, row, this._s(col, row));
    }
    _seedLevel(col, row, key) {
        if (this._rawElevCache.has(key)) return this._rawElevCache.get(key);
        if (this._inGlass(col, row)) {   // flat, all of it: its mountains are objects (GlassSites.cragAt)
            this._rawElevCache.set(key, 2);
            return 2;
        }
        const finalNoise = this.getBlendedElevationNoise(col, row);
        let level = this.GLOBAL_ELEVATION_MAP.length - 1;
        for (let i = 0; i < this.GLOBAL_ELEVATION_MAP.length; i++) {
            if (finalNoise < this.GLOBAL_ELEVATION_MAP[i].threshold) {
                level = i;
                break;
            }
        }
        if (level === 2 && finalNoise < 0.0) {
            const WATER_THRESHOLD = -0.3;
            const offsets = [
                { c: -1, r: 0 },
                { c: 1, r: 0 },
                { c: 0, r: -1 },
                { c: 0, r: 1 },
                { c: -2, r: 0 },
                { c: 2, r: 0 },
                { c: 0, r: -2 },
                { c: 0, r: 2 },
                { c: -1, r: -1 },
                { c: 1, r: -1 },
                { c: -1, r: 1 },
                { c: 1, r: 1 },
            ];
            for (const off of offsets) {
                if (this.getBlendedElevationNoise(col + off.c, row + off.r) < WATER_THRESHOLD) {
                    level = 1;
                    break;
                }
            }
        }
        const natural = level;
        /* (a biome with routes keeps its own, curving outlines on its high ground: its cliffs follow the land, not a grid; the sliver clean-up still
           tidies them. Its clearings keep the straight cliffs, which is where its villages cut their stairs) */
        const rb = BIOME_DEFINITIONS[this._landBiomeAt(col, row).id];
        if (this.straightCliffs && !(rb && rb.routes && this.openAt(col, row, rb.routes) <= 0.5)) {
            const sn = this._getStraightNoise(col, row);
            let hi = this.GLOBAL_ELEVATION_MAP.length - 1;
            for (let i = 0; i < this.GLOBAL_ELEVATION_MAP.length; i++) {
                if (sn < this.GLOBAL_ELEVATION_MAP[i].threshold) { hi = i; break; }
            }
            level = hi >= 3 ? hi : Math.min(level, 2);
            /* Gorge: a biome with `gorge: d` has its canyon cut through the plateaus cell by cell (distance to the canyon line below d), down to the
               ground / dirt level the elevation noise itself gives there. Reading the canyon only at the strip centre (as the other biomes do) would
               leave gaps in it as soon as the strips are wider than the gorge. */
            const gb = BIOME_DEFINITIONS[this._landBiomeAt(col, row).id];
            if (gb && gb.gorge !== undefined && !(gb.routes && this.openAt(col, row, gb.routes) <= 0.5) && this.getCanyonValue(col, row, gb.massifStretch, gb.hillField !== 'massif') < gb.gorge
                && !(gb.features && gb.features.rings && this._ringField(col, row, gb.features.rings.chance)[0] > 0.8)) level = Math.min(natural, 2); /* (a donut's wall stays closed: no canyon through it) */
        }
        const fb = BIOME_DEFINITIONS[this._landBiomeAt(col, row).id];
        if (fb && fb.features) level = this._applyFeatures(col, row, level, natural, fb.features);
        if (fb && fb.routes) level = this._applyRoutes(col, row, level, fb.routes);
        this._rawElevCache.set(key, level);
        return level;
    }
    /* Routes (a biome opts in with `routes: { upHill, rise, trail, clearing, water }`): inside a valley or basin of the route network the land is what it would be
       without the high ground (its dirt patches, never above the ground level), but its water is the network's own lakes (a basin's lake, a
       valley's long one, both ragged) ringed with a dirt shore, and the rivers some valleys carry (forded where fordNoise is high); the noise's own
       ponds would only be slivers between the walls, so only a clearing (openAt) keeps them. A beaten path of dirt runs along the middle line of a
       valley with no river (`trail`, its half width in cells), and stops at a lake's shore. A land with `water: false` (the desert) has
       no water of its own: its lakes are dry beds and its rivers dry washes, of dirt. Outside, the high ground stands; the slope limit
       (_computeLevel) then steps it down to the valley floor in terraces, each plateauWidth cells wide. */
    _applyRoutes(col, row, level, rd) {
        const [m, centre, lake, river] = this.routes.at(col, row);
        if (m >= 0) return level;
        /* a clearing is the land's own: the valleys run into it and stop (no cut, no lake, river or path of the network's: its hills, ponds and
           ravines are its own) */
        if (this.openAt(col, row, rd) > 0.5) return level;
        const wet = rd.water !== false;   // (a dry land's lakes are dry beds of baked earth, its rivers dry washes)
        if (lake < 0) return wet ? 0 : 1;
        const ford = this.fordNoise.get(col * this.FORD_FREQ + this.offsetX + 50, row * this.FORD_FREQ + this.offsetY + 50) > this.FORD_THRESHOLD;
        if (river < 1.4 && !ford) return wet ? 0 : 1;
        const n = this.getBlendedElevationNoise(col, row, false, true);
        let low = this.GLOBAL_ELEVATION_MAP.length - 1;
        for (let i = 0; i < this.GLOBAL_ELEVATION_MAP.length; i++) if (n < this.GLOBAL_ELEVATION_MAP[i].threshold) { low = i; break; }
        low = Math.max(1, Math.min(low, 2));
        if (lake < 1.5 || river < 2.4 || (rd.trail && centre < rd.trail)) low = Math.min(low, 1);
        return Math.min(level, low);
    }
    /* The low clearings: broad stretches (a hundred cells and more across) where the high ground is not raised at all, so the land is its own
       there: open, low ground with its own ponds and hills, the valleys running on into it. 0 on the high ground, 1 in a clearing (routes.clearing:
       how high the clearing field must be; higher means fewer clearings). */
    openAt(col, row, rd) {
        const [x, y] = this._warp(col, row);
        const n = this.clearingNoise.get(x * 0.0065 + this.offsetX, y * 0.0065 + this.offsetY);
        let t = Math.min(1, Math.max(0, (n - (rd.clearing !== undefined ? rd.clearing : 0.1)) / 0.12));
        /* and the start of the world is a clearing: the party sets out from open, low ground, and the valleys lead off from it */
        const home = 1 - Math.min(1, Math.max(0, (Math.hypot(col, row) - this.HOME_CLEARING) / 100));
        t = Math.max(t, home);
        /* and a capital (a ruined castle) stands in a broad clearing of its own: its great plateau rises from low ground, not out of a pit */
        const cs = this.castles && this.castles.castles;
        if (cs && t < 1) {
            const z = this.map ? WORLD_MAP.CAPITAL_BOX / 270 : 1, far = 200 * z;
            for (const site of cs.sitesIn(col - far - 270, row - far - 270, col + far, row + far)) {
                const B = site.box || 270;   // (CASTLE_SITES.BOX)
                const d = Math.hypot(col - (site.bx + B / 2), row - (site.by + B / 2));
                t = Math.max(t, 1 - Math.min(1, Math.max(0, (d - 150 * z) / 60)));
            }
        }
        return t * t * (3 - 2 * t);
    }
    /* The level the land would have at a cell from its noise alone (the high ground, and the route network's valleys cut out of it), before the slope
       limit and the straight cliffs: what a site (an outpost) asks of the land before it is built, without reading the terrain it changes. */
    noiseLevelAt(col, row) {
        const n = this.getBlendedElevationNoise(col, row);
        let level = this.GLOBAL_ELEVATION_MAP.length - 1;
        for (let i = 0; i < this.GLOBAL_ELEVATION_MAP.length; i++) if (n < this.GLOBAL_ELEVATION_MAP[i].threshold) { level = i; break; }
        const b = BIOME_DEFINITIONS[this._landBiomeAt(col, row).id];
        if (b && b.routes && this.routes.at(col, row)[0] < 0) level = Math.min(level, 2);
        return level;
    }
    /* the light the Craters' pools give off (LightingRenderer): points over the open water, one to 4 x 4 cells at most, in a box of cells */
    lightsIn(c0, r0, c1, r1) {
        const out = [];
        if (!this.map || !this.map.cratersIn(c0, r0)) return out;
        if (!this._glows || this._glows.size > 4000) this._glows = new Map();
        for (let by = (r0 >> 2) - 2; by <= (r1 >> 2) + 2; by++) for (let bx = (c0 >> 2) - 2; bx <= (c1 >> 2) + 2; bx++) {
            const k = bx * 65536 + by;
            let g = this._glows.get(k);
            if (g === undefined) {
                const c = bx * 4 + 1 + Math.floor(this._hash(bx, by, 51) * 2), w = by * 4 + 1 + Math.floor(this._hash(bx, by, 52) * 2);
                let wet = 0;
                if (this._naturalBiomeAt(c, w).id === 'CRATERS' && this.land.levelAt(c, w) === 0) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.land.levelAt(c + dx, w + dy) === 0) wet++;
                this._glows.set(k, (g = wet >= 5 ? { x: c + 0.5, y: w + 0.5, light: POOL_LIGHT, fixed: true, level: 2 } : null));
            }
            if (g) out.push(g);
        }
        return out;
    }
    /* The tile of a cell: its plateau level, with one fix-up so no rock face is left without a grass top (see below). */
    getTileAt(col, row) {
        const key = this._s(col, row);
        if (this._tileCache.has(key)) return this._tileCache.get(key);
        let level = this._getLevel(col, row);
        /* A cliff level whose rock face has no grass above it: the cell is on a level, but the cell above it and the cell below it are
           not. The face is drawn as the cell itself (plus the row under it), so a ridge only one cell thick would be rock with no top.
           The cell above such a cell is raised onto the level, which gives the face a rim and a grass top. Structures keep their tiles. */
        const below = this._getLevel(col, row + 1);
        const wanted = level + 1;
        if (wanted >= 3 && below >= wanted && this._getLevel(col, row + 2) < wanted && this.castles.levelAt(col, row) < 0) {   // (a castle keeps its tiles)
            const overrides = gameState.world.terrainOverrides;
            if (overrides[key] === undefined && overrides[this._s(col, row + 1)] === undefined) level = wanted;
        }
        // (its low ground is glass, with a drift of sand here and there)
        if (level === 2 && this.glass.has(col, row) && this.getBiomeAt(col, row).id === 'SEA_OF_GLASS') level = this.glass.sand(col, row) ? 1 : 2;
        // (a frozen lake's ice is ground to stand on)
        if (level === 0 && this._frozenAt(col, row)) level = 1;
        const tile = this.GLOBAL_ELEVATION_MAP[level].tile;
        this._tileCache.set(key, tile);
        return tile;
    }
    /* the frozen lake that has the cell under its ice, or null (what has been written there since, or a castle's plan, is not its water) */
    _frozenAt(col, row) {
        return this.builtLevel(col, row) === undefined && this.castles.levelAt(col, row) < 0 ? this.frozen.lakeAt(col, row) : null;
    }
    /* Ice underfoot (WorldManager.isIce): a frozen lake */
    /* a bluff over water (LandPlan): its last cell of land. (Not where something was built since.) */
    /* the row of the Glass Glacier's south face a cell is, from the top; -1 where it is none (LandPlan) */
    sheerAt(col, row) { return this.land && this.map ? this.land.sheerAt(col, row) : -1; }
    /* could the glacier stand within five cells? (quick) */
    nearSheer(col, row) {
        return !!this.land && !!this.map && row > this.map.centre.y + 700 && [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5], [4, 4], [-4, 4], [4, -4], [-4, -4]].some(([x, y]) => this.glass.has(col + x, row + y));
    }
    bluffAt(col, row) { return !!this.land && this.land.bluffAt(col, row) && this.builtLevel(col, row) === undefined; }
    isIce(col, row) {
        return this.getTileAt(col, row) === this.TILES.LAYER_1 && this._getLevel(col, row) === 0 && !!this._frozenAt(col, row);
    }
    _getLevel(col, row) {
        const key = this._s(col, row);
        let level = this._levelCache.get(key);
        if (level === undefined && this.land) {   // (drawn cell by cell already: nothing to step down or tidy)
            const built = this.builtLevel(col, row, key), cl = this.castles.levelAt(col, row);
            level = cl >= 0 || built === undefined ? this.naturalLevelAt(col, row) : built;
            this._levelCache.set(key, level);
        }
        if (level === undefined) {
            level = this._smoothLevel(col, row, 4);
            // (what has been built stays as it was built)
            if (level >= 3 && this.tallTerrain && this.builtLevel(col, row, key) === undefined && this.castles.levelAt(col, row) < 0 && this.bluffs.raised(col, row, level)) level++;
            this._levelCache.set(key, level);
        }
        return level;
    }
    /* The level of a cell before the sliver clean-up (the slope-limited level). */
    _baseLevel(col, row) {
        if (this.land) return this._getLevel(col, row);
        const key = this._s(col, row);
        let level = this._baseCache.get(key);
        if (level === undefined) {
            level = this._computeLevel(col, row);
            this._baseCache.set(key, level);
        }
        return level;
    }
    /* Sliver clean-up. A cell whose two opposite neighbours (west/east, or north/south) are on the SAME level while it is on another is a strip one
       cell wide: a one-cell ridge on a plateau or a one-cell slit in it. Those draw as a thin tube of rock or a dark crack, so the cell joins its neighbours.
       Only where a cliff level (3+) is involved: water, dirt and ground keep their natural outline. One pass can leave a new 1-cell strip beside the fixed
       one, so it runs four times (each pass reads the pass before it, so the result does not depend on the order cells are asked for). */
    _smoothLevel(col, row, passes) {
        { const cl = this.castles.levelAt(col, row); if (cl >= 0) return cl; }   // a castle's cells are exactly what its plan says
        if (passes === 0) return this._baseLevel(col, row);
        const key = passes + ':' + this._s(col, row);
        let v = this._smoothCache.get(key);
        if (v !== undefined) return v;
        const f = (c, r) => this._smoothLevel(c, r, passes - 1);
        const m = f(col, row);
        v = m;
        const a = f(col - 1, row), b = f(col + 1, row);
        if (a === b && a !== m && Math.max(a, m) >= 3) v = a;
        else {
            const u = f(col, row - 1), d = f(col, row + 1);
            if (u === d && u !== m && Math.max(u, m) >= 3) v = u;
        }
        this._smoothCache.set(key, v);
        return v;
    }
    _computeLevel(col, row) {
        let finalLevel = this._getRawElevationLevel(col, row);
        const biome = this._landBiomeAt(col, row);
        if (finalLevel > 2) {
            /* how many cells wide each step of a hill is at least (the biome can ask for wider terraces with `plateauWidth`; wider means a slower climb) */
            const bdef = biome && BIOME_DEFINITIONS[biome.id];
            const PLATEAU_WIDTH = bdef && bdef.plateauWidth ? bdef.plateauWidth : 2;
            const MAX_SEARCH_RADIUS = (finalLevel - 2) * PLATEAU_WIDTH;
            const rawNum = this._rawNum;
            const raw = (c, r) => {
                const k = c * 4194304 + r;
                let v = rawNum.get(k);
                if (v === undefined) { v = this._getRawElevationLevel(c, r); rawNum.set(k, v); }
                return v;
            };
            for (let d = 1; d <= MAX_SEARCH_RADIUS; d++) {
                let minBaseLevelAtD = 999;
                for (let c = -d; c <= d; c++) {
                    minBaseLevelAtD = Math.min(minBaseLevelAtD, raw(col + c, row - d));
                    minBaseLevelAtD = Math.min(minBaseLevelAtD, raw(col + c, row + d));
                }
                for (let r = -d + 1; r < d; r++) {
                    minBaseLevelAtD = Math.min(minBaseLevelAtD, raw(col - d, row + r));
                    minBaseLevelAtD = Math.min(minBaseLevelAtD, raw(col + d, row + r));
                }
                const maxAllowedLevel = minBaseLevelAtD + Math.floor((d - 1) / PLATEAU_WIDTH) + 1;
                finalLevel = Math.min(finalLevel, maxAllowedLevel);
            }
        }
        return finalLevel;
    }
    /* ---- stairs ---------------------------------------------------------------------------------------------------------------
       getStairAt(col, row) -> null, or { id, kind, ox, oy, w, h, walk, carve, style, dirs } for a cell inside a stair piece (walk = [col,row,w,h]: the cells that can be walked; mask: one string per piece row, W walkway / F,G,T open ground / R rock, see STAIR_MASK; carve = [col,row,w,h]: the cells the renderer treats as NOT part of the plateau when it works out the cast shadow, so the shadow wraps round the cliff the stair makes).
         kind  'S' terraced stair cut into a south face and back into the plateau (5 x 3 cells, the 3 middle columns walkable, climb UP)   'N' stair cut into a north edge (5 x 2, 3 middle columns walkable, climb DOWN = going south)
               'E' side-view notch cut into an east edge, with its own south cliff wall (3 x 4, walk row only, climb LEFT)   'W' the same on a west edge (climb RIGHT)
         (ox, oy) top-left cell of the piece, w x h its size in cells, style 0 | 1 (the two looks on the sheet), dirs the moves it allows.
       A stair only goes where one level meets the next (the plateau is exactly one level above the ground in front of it) along a straight
       run of edge with room around it; nothing about the terrain is changed. */
    getStairAt(col, row) {
        const vs = this._villageStairAt(col, row);
        if (vs) return vs;
        const cs = this.castles.stairAt(col, row);
        if (cs) return cs;
        if (this.land) return (!this.map && this._inGlass(col, row)) || this.castles.levelAt(col, row) >= 0 ? null : this.land.stairAt(col, row);
        const B = this.STAIR_BLOCK;
        const bx = Math.floor(col / B), by = Math.floor(row / B);
        const key = bx + ',' + by;
        let list = this._stairBlocks.get(key);
        if (list === undefined) {
            list = this._stairsOfBlock(bx, by);
            this._stairBlocks.set(key, list);
        }
        for (const st of list) {
            if (col >= st.ox && col < st.ox + st.w && row >= st.oy && row < st.oy + st.h) return st;
        }
        return null;
    }
    /* ---- stairs a village builds ---------------------------------------------------------------------------------------------
       A village whose road meets a cliff cuts a stair into it (VillagePlanner._linkLevels): the same four pieces, drawn and walked exactly like the natural ones,
       but kept in a list of their own, gameState.world.villageStairs (saved with the world), because they are decided when the village is planned, not by the
       terrain. getStairAt looks at this list first, and a natural stair never overlaps one. */
    _villageStairList() {
        const w = gameState.world;
        return w.villageStairs || (w.villageStairs = []);
    }
    _villageStairAt(col, row) {
        const list = this._villageStairList();
        if (!list.length) return null;
        if (this._vsList !== list || this._vsLen !== list.length) {
            this._vsList = list; this._vsLen = list.length;
            this._vsCells = new Map();
            for (const st of list) for (let r = st.oy; r < st.oy + st.h; r++) for (let c = st.ox; c < st.ox + st.w; c++) this._vsCells.set(c + ',' + r, st);
        }
        return this._vsCells.get(col + ',' + row) || null;
    }
    _overlapsVillageStair(cd, pad) {
        for (const st of this._villageStairList()) {
            if (cd.ox < st.ox + st.w + pad && st.ox < cd.ox + cd.w + pad && cd.oy < st.oy + st.h + pad && st.oy < cd.oy + cd.h + pad) return true;
        }
        return false;
    }
    /* the pieces of kind `kind` whose anchor cell is (c, r), if the terrain there has the shape (see _stairShapesAt); null when it has not or the biome has no stair sheet */
    villageStairShape(c, r, kind) {
        const found = this._stairShapesAt(c, r, [], kind)[0];
        if (!found) return null;
        const biome = this.getBiomeAt(found.ox, found.oy);
        if (!biome || !biome.blobTileset || !biome.blobTileset.cliffStairs) return null;
        for (let rr = found.oy - 1; rr <= found.oy + found.h; rr++) for (let cc = found.ox - 1; cc <= found.ox + found.w; cc++) if (this.getBiomeAt(cc, rr) !== biome) return null;
        if (this._overlapsVillageStair(found, 3)) return null;
        return found;
    }
    addVillageStair(cd) {
        const st = { ...cd, village: true };
        st.style = Math.floor(this._hash(cd.ox, cd.oy, 47) * 2);
        st.mask = STAIR_MASK[cd.kind].slice();
        st.id = 'v' + cd.ox + ',' + cd.oy;
        this._villageStairList().push(st);
        this._dropStairBlocksNear(st.ox, st.oy, st.ox + st.w - 1, st.oy + st.h - 1);
        this.touch(st.ox, st.oy);
        this.touch(st.ox + st.w - 1, st.oy + st.h - 1);
        return st;
    }
    /* every stair piece whose anchor cell (c, r) is this one: the shape tests of the four kinds, shared by the natural stairs (_computeStairBlock) and
       the stairs a village builds (VillagePlanner). `only` limits it to one kind. Pieces are pushed onto `out`. */
    _stairShapesAt(c, r, out, only) {
        const T = (a, b) => this.getTileAt(a, b);
        const rowsEq = (cc, r0, r1, t) => { for (let rr = r0; rr <= r1; rr++) if (T(cc, rr) !== t) return false; return true; };
        const colsEq = (c0, c1, rr, t) => { for (let cc = c0; cc <= c1; cc++) if (T(cc, rr) !== t) return false; return true; };
        const cands = out;
        const h = T(c, r);
        if (!isPlateau(h)) return out;
        {
            const lo = h - 1;
            // All four stairs are cut INTO the plateau (the notch lies on plateau cells). walk = [col, row, w, h] is the part that can be walked.
            // S: the edge row r is a plateau row whose south side is one level lower. Piece rows r-1..r+1, 3 cells c..c+2, plateau also at r-2.
            if (colsEq(c - 2, c + 4, r, h) && colsEq(c - 2, c + 4, r - 1, h) && colsEq(c - 2, c + 4, r - 2, h) && colsEq(c - 2, c + 4, r + 1, lo) && colsEq(c - 2, c + 4, r + 2, lo) && colsEq(c - 2, c + 4, r + 3, lo))
                if (!only || only === 'S') cands.push({ kind: 'S', ox: c - 1, oy: r - 1, w: 5, h: 3, walk: [c, r - 1, 3, 3], carve: [c, r, 3, 1], dirs: ['UP', 'DOWN'] });
            // N: edge row r (plateau), ground rows above it r-1..r-3; the plateau continues south (rows r..r+3, so the cell the stair leads onto is not itself the lip of a south face). Piece rows r..r+1.
            if (colsEq(c - 2, c + 4, r, h) && colsEq(c - 2, c + 4, r + 1, h) && colsEq(c - 2, c + 4, r + 2, h) && colsEq(c - 2, c + 4, r + 3, h) && colsEq(c - 2, c + 4, r - 1, lo) && colsEq(c - 2, c + 4, r - 2, lo) && colsEq(c - 2, c + 4, r - 3, lo))
                if (!only || only === 'N') cands.push({ kind: 'N', ox: c - 1, oy: r, w: 5, h: 2, walk: [c, r, 3, 2], carve: [c, r, 3, 1], dirs: ['UP', 'DOWN'] });
            // E: the plateau's east edge column c (straight over rows r-3..r+2), ground east of it. The notch (walk row r) takes cols c-2..c; the cliff wall
            // of its north side is drawn in rows r-2, r-1 and the rim of its south side in row r+1, so the piece is 3 x 4 and only row r can be walked.
            if (rowsEq(c, r - 3, r + 2, h) && rowsEq(c - 1, r - 3, r + 2, h) && rowsEq(c - 2, r - 3, r + 2, h) && rowsEq(c - 3, r - 3, r + 2, h)
                && rowsEq(c + 1, r - 3, r + 2, lo) && rowsEq(c + 2, r - 3, r + 2, lo) && rowsEq(c + 3, r - 3, r + 2, lo))
                if (!only || only === 'E') cands.push({ kind: 'E', ox: c - 2, oy: r - 2, w: 3, h: 4, walk: [c - 2, r, 3, 1], carve: [c - 2, r - 1, 3, 2], dirs: ['LEFT', 'RIGHT'] });
            // W: the plateau's west edge column c, ground west of it; the notch takes cols c..c+2
            if (rowsEq(c, r - 3, r + 2, h) && rowsEq(c + 1, r - 3, r + 2, h) && rowsEq(c + 2, r - 3, r + 2, h) && rowsEq(c + 3, r - 3, r + 2, h)
                && rowsEq(c - 1, r - 3, r + 2, lo) && rowsEq(c - 2, r - 3, r + 2, lo) && rowsEq(c - 3, r - 3, r + 2, lo))
                if (!only || only === 'W') cands.push({ kind: 'W', ox: c, oy: r - 2, w: 3, h: 4, walk: [c, r, 3, 1], carve: [c, r - 1, 3, 2], dirs: ['LEFT', 'RIGHT'] });
        }
        return out;
    }
    /* Forget the natural stairs worked out for the blocks a change in cells c0..c1 x r0..r1 can reach. A block's stairs read the terrain a few cells
       beyond the block (the piece shapes, the tile fix-up two rows down) and a changed cell moves the slope-limited levels around it (up to
       (level - 2) * plateauWidth cells away), so blocks within STAIR_REACH cells are dropped. It used to drop every block in the world for each
       changed cell: a village paints a few thousand, so planning one rebuilt the same stairs thousands of times (most of its second or so). */
    _dropStairBlocksNear(c0, r0, c1, r1) {
        const B = this.STAIR_BLOCK, R = STAIR_REACH;
        const bx0 = Math.floor((c0 - R) / B), bx1 = Math.floor((c1 + R) / B);
        const by0 = Math.floor((r0 - R) / B), by1 = Math.floor((r1 + R) / B);
        for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) {
            this._stairDrafts.delete(bx + ',' + by);
            for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) this._stairBlocks.delete((bx + dx) + ',' + (by + dy));   // (those that ask this one, too)
        }
    }
    /* A block's stairs, without those that would stand beside one of the same kind on the same edge in the block west or north of it (within
       STAIR_ROOM.twins cells): two of a kind side by side look put there, not grown. */
    _stairsOfBlock(bx, by) {
        const draft = (x, y) => {
            const k = x + ',' + y;
            let v = this._stairDrafts.get(k);
            if (!v) this._stairDrafts.set(k, (v = this._computeStairBlock(x, y)));
            return v;
        };
        const own = draft(bx, by);
        if (!this.tallTerrain || !own.length) return own;
        return own.filter((s) => {
            const flat = s.kind === 'S' || s.kind === 'N';
            return !draft(flat ? bx - 1 : bx, flat ? by : by - 1).some((o) => o.kind === s.kind
                && (flat ? o.oy === s.oy && s.ox - o.ox < STAIR_ROOM.twins : o.ox === s.ox && s.oy - o.oy < STAIR_ROOM.twins));
        });
    }
    _computeStairBlock(bx, by) {
        const B = this.STAIR_BLOCK;
        // a biome can ask for more (or fewer) stairs with `stairChance` in its definition: the snowy mountains have five levels to climb
        const bd = this._landBiomeAt(bx * this.STAIR_BLOCK + (this.STAIR_BLOCK >> 1), by * this.STAIR_BLOCK + (this.STAIR_BLOCK >> 1));
        const chance = bd && BIOME_DEFINITIONS[bd.id] && BIOME_DEFINITIONS[bd.id].stairChance !== undefined ? BIOME_DEFINITIONS[bd.id].stairChance : this.STAIR_CHANCE;
        if (this._hash(bx, by, 41) >= chance) return [];
        const M = bd && BIOME_DEFINITIONS[bd.id] && BIOME_DEFINITIONS[bd.id].stairMargin !== undefined ? BIOME_DEFINITIONS[bd.id].stairMargin : this.STAIR_MARGIN;
        const perBlock = bd && BIOME_DEFINITIONS[bd.id] && BIOME_DEFINITIONS[bd.id].stairsPerBlock ? BIOME_DEFINITIONS[bd.id].stairsPerBlock : 1;
        const cands = [];
        const x0 = bx * B + M, x1 = bx * B + B - M, y0 = by * B + M, y1 = by * B + B - M;
        for (let r = y0; r < y1; r++) {
            for (let c = x0; c < x1; c++) this._stairShapesAt(c, r, cands);
        }
        if (!cands.length) return [];
        // one biome under the piece (a blob biome with a stair sheet), no structure tiles: the piece is drawn from the biome's own sheet
        const good = [];
        for (const cd of cands) {
            const biome = this.getBiomeAt(cd.ox, cd.oy);
            if (!biome || !biome.blobTileset || !biome.blobTileset.cliffStairs) continue;
            let ok = true;
            for (let r = cd.oy - 1; r <= cd.oy + cd.h && ok; r++)
                for (let c = cd.ox - 1; c <= cd.ox + cd.w && ok; c++) {
                    if (this.getBiomeAt(c, r) !== biome) ok = false;
                    if (gameState.world.terrainOverrides[this._s(c, r)] !== undefined) ok = false;
                    if (this.castles.levelAt(c, r) >= 0) ok = false;   // none on a castle's plateau or round its foot: its own stair is the way up
                }
            if (!ok || this._overlapsVillageStair(cd, 3)) continue;
            cd.score = this._hash(cd.ox, cd.oy, 43);
            if (this.tallTerrain) {   // (a world begun before this keeps its stairs)
                const room = this._stairRoom(cd);
                if (room < STAIR_ROOM.least) continue;
                if (room >= STAIR_ROOM.good) cd.score += 1;   // the ones that lead out into the open first
                else if (room < STAIR_ROOM.enough) { cd.tight = true; cd.score -= 1; }
            }
            good.push(cd);
        }
        if (!good.length) return [];
        good.sort((a, b) => b.score - a.score);
        if (bd && BIOME_DEFINITIONS[bd.id] && BIOME_DEFINITIONS[bd.id].routes) return this._routeStairs(bx, by, good, perBlock, BIOME_DEFINITIONS[bd.id]);
        // the best one, and (when the biome asks for `stairsPerBlock` > 1) more of them, none closer than 2 cells to another
        const out = [];
        for (const cd of good) {
            if (out.length >= perBlock) break;
            if (cd.tight && out.some((o) => Math.hypot(o.ox - cd.ox, o.oy - cd.oy) < STAIR_ROOM.apart && this._stairTop(o) === this._stairTop(cd))) continue;
            if (out.some((o) => this._stairsClash(o, cd))) continue;
            cd.style = Math.floor(this._hash(cd.ox, cd.oy, 47) * 2);
            cd.mask = STAIR_MASK[cd.kind];
            if (!cd.walk) cd.walk = [cd.ox, cd.oy, cd.w, cd.h];
            cd.id = cd.ox + ',' + cd.oy;
            out.push(cd);
        }
        return out;
    }
    /* How many cells lie open straight ahead of a stair, at its foot or at its head, whichever has fewer: up to the next cliff, a drop or water (counted
       up to STAIR_ROOM.good). A stair that climbs right up against another cliff's side, or comes down facing one, looks as if it led into the rock. */
    _stairRoom(cd) {
        const [wc, wr, ww, wh] = cd.walk || [cd.ox, cd.oy, cd.w, cd.h], up = cd.kind === 'S' || cd.kind === 'N', T = this.TILES;
        const level = (c, r) => { const t = this.getTileAt(c, r); return t === T.LAYER_1 ? T.LAYER_2 : t; };   // (dirt and grass are one ground)
        const ahead = (dc, dr) => {
            const c0 = dc > 0 ? wc + ww : dc < 0 ? wc - 1 : wc, r0 = dr > 0 ? wr + wh : dr < 0 ? wr - 1 : wr, lv = level(c0, r0);
            for (let n = 0; n < STAIR_ROOM.good; n++) for (let k = 0; k < (up ? ww : 1); k++) {
                const c = c0 + dc * n + (up ? k : 0), r = r0 + dr * n;
                // (nor under the face of a cliff to the north, nor on the lip of one to the south)
                if (level(c, r) !== lv || level(c, r - 1) > lv || (isPlateau(lv) && level(c, r + 1) < lv)) return n;
            }
            return STAIR_ROOM.good;
        };
        return up ? Math.min(ahead(0, -1), ahead(0, 1)) : Math.min(ahead(-1, 0), ahead(1, 0));
    }
    /* the level a stair climbs to */
    _stairTop(cd) {
        let top = 0;
        for (let r = cd.oy - 1; r <= cd.oy + cd.h; r++) for (let c = cd.ox - 1; c <= cd.ox + cd.w; c++) top = Math.max(top, this.getTileAt(c, r));
        return top;
    }
    /* two stairs that are not both wanted: on top of each other, or side by side along the one edge */
    _stairsClash(o, cd) {
        if (cd.ox < o.ox + o.w + 2 && o.ox < cd.ox + cd.w + 2 && cd.oy < o.oy + o.h + 2 && o.oy < cd.oy + cd.h + 2) return true;
        return this.tallTerrain && o.kind === cd.kind && (cd.kind === 'S' || cd.kind === 'N' ? o.oy === cd.oy : o.ox === cd.ox);
    }
    /* The stairs of a block in a biome with routes. The terraces that step down into a valley (within routes.wallZone cells of it) are its walls,
       and a wall is climbed only where the route network allows it: a block is a climb with chance routes.climb, and a climb is a switchback, one
       stair up every terrace (the best-placed one per level, so each is somewhere else along its ledge and the way up zigzags). Every other block
       keeps its stairs up on the high ground (from one level of the high ground to the next) and none on a wall. */
    _routeStairs(bx, by, good, perBlock, def) {
        const rd = def.routes, zone = rd.wallZone || 12;
        const onWall = (cd) => this.routes.at(cd.ox + (cd.w >> 1), cd.oy + (cd.h >> 1))[0] < zone && this.openAt(cd.ox, cd.oy, rd) <= 0.5;   // (a clearing's hills keep all their stairs)
        const isClimb = this._hash(bx, by, 51) < (rd.climb !== undefined ? rd.climb : 0.35);
        const out = [];
        const take = (cd) => {
            if (out.some((o) => this._stairsClash(o, cd))) return false;
            cd.style = Math.floor(this._hash(cd.ox, cd.oy, 47) * 2);
            cd.mask = STAIR_MASK[cd.kind];
            if (!cd.walk) cd.walk = [cd.ox, cd.oy, cd.w, cd.h];
            cd.id = cd.ox + ',' + cd.oy;
            out.push(cd);
            return true;
        };
        if (isClimb) {
            const levels = new Set();
            for (const cd of good) {
                if (!onWall(cd)) continue;
                const lv = this.getTileAt(cd.kind === 'S' ? cd.ox + 1 : cd.ox + (cd.kind === 'W' ? 0 : 2), cd.kind === 'S' ? cd.oy + 1 : cd.oy);
                if (levels.has(lv)) continue;
                if (take(cd)) levels.add(lv);
            }
        }
        for (const cd of good) {
            if (out.length >= perBlock) break;
            if (cd.tight && out.some((o) => Math.hypot(o.ox - cd.ox, o.oy - cd.oy) < STAIR_ROOM.apart && this._stairTop(o) === this._stairTop(cd))) continue;
            if (!onWall(cd)) take(cd);
        }
        return out;
    }
    /* The renderer asks this before it draws a castle's battlements over a cell (BlobTerrainRenderer.frontPieces): not where a tower, the keep, the
       gatehouse or the inner wall's step stands over them. */
    // a castle's walls and raised wards are flagstones all across (the pack's fullCliffFloor); on the plateau's own level (its yards, the cobbles
    // before its gates) the floor under the cobbles is the grass
    fullCliffFloorAt(col, row) {
        return this.castles.fullFloorAt(col, row);
    }
    // round a castle's gatehouses the walls' faces are plain (BlobTerrainRenderer: the pack's plainVariants only)
    plainWallAt(col, row) {
        return this.castles.plainWallAt(col, row);
    }
    coversFront(col, row) {
        return this.castles.coverAt(col, row);
    }
    invalidateTile(key) {
        { const [kc, kr] = key.split(',').map(Number); this._dropStairBlocksNear(kc, kr, kc, kr); }
        this._dropTile(key);
        this._rawElevCache.delete(key);
        { const [kc, kr] = key.split(',').map(Number); this._rawNum.delete(kc * 4194304 + kr); }
        const [c, r] = key.split(',').map(Number);
        this.touch(c, r);
    }
    /* Something at the cell has changed that is drawn from the terrain: overrideVersion counts up, and where it was is kept a while (changesSince) */
    touch(col, row) {
        this.overrideVersion = (this.overrideVersion || 0) + 1;
        const log = this._changeLog || (this._changeLog = []);
        log.push(this.overrideVersion, col, row);
        if (log.length > 60000) log.splice(0, 30000);
    }
    /* the box [c0, r0, c1, r1] round everything that has changed since a version, or null when that is not known */
    changesSince(version) {
        const log = this._changeLog, n = this.overrideVersion - version;
        if (!log || !(n > 0) || n * 3 > log.length || log[log.length - n * 3] !== version + 1) return null;
        let c0 = Infinity, r0 = Infinity, c1 = -Infinity, r1 = -Infinity;
        for (let i = log.length - n * 3; i < log.length; i += 3) {
            c0 = Math.min(c0, log[i + 1]); c1 = Math.max(c1, log[i + 1]);
            r0 = Math.min(r0, log[i + 2]); r1 = Math.max(r1, log[i + 2]);
        }
        return [c0, r0, c1, r1];
    }
}
/* What each cell of a stair piece is, by row (piece rows top to bottom, columns left to right):
   W  walkway: the stair itself (entered from outside only along its axis, any direction between W cells)
   F  open ground of the plateau inside the piece, connected to the walkway (the plateau grass beside a north/south notch)
   G  low ground inside a side-view notch (its upper row): reached from the walkway or from the ground in front of the notch, not from the plateau
   T  plateau ground inside the piece that is NOT connected to the walkway or to G: reached only from the plateau (the grass strip under a side-view notch)
   R  rock: solid. */
// how far (cells) a change of terrain can move a natural stair: the slope reach of the tallest levels plus the size of a piece (_dropStairBlocksNear)
const STAIR_REACH = 24;

const STAIR_MASK = {
    S: ['FWWWF', 'RWWWR', 'RWWWR'],
    N: ['FWWWF', 'FWWWF'],
    E: ['TRR', 'GGG', 'WWW', 'TTT'],
    W: ['RRT', 'GGG', 'WWW', 'TTT'],
};
class PerlinNoise {
    constructor(seed) {
        this.p = new Uint8Array(512);
        this.perm = new Uint8Array(256);
        for (let i = 0; i < 256; i++) this.perm[i] = i;
        let s = seed;
        const rand = () => {
            s = (s * 9301 + 49297) % 233280;
            return s / 233280;
        };
        for (let i = 0; i < 256; i++) {
            const r = rand();
            const j = Math.floor(r * 256);
            [this.perm[i], this.perm[j]] = [this.perm[j], this.perm[i]];
        }
        for (let i = 0; i < 512; i++) this.p[i] = this.perm[i & 255];
    }
    fade(t) {
        return t * t * t * (t * (t * 6 - 15) + 10);
    }
    lerp(t, a, b) {
        return a + t * (b - a);
    }
    grad(hash, x, y) {
        const h = hash & 15;
        const u = h < 8 ? x : y;
        const v = h < 4 ? y : h === 12 || h === 14 ? x : 0;
        return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
    }
    get(x, y) {
        const X = Math.floor(x) & 255;
        const Y = Math.floor(y) & 255;
        x -= Math.floor(x);
        y -= Math.floor(y);
        const u = this.fade(x);
        const v = this.fade(y);
        const A = this.p[X] + Y;
        const B = this.p[X + 1] + Y;
        return this.lerp(
            v,
            this.lerp(u, this.grad(this.p[A], x, y), this.grad(this.p[B], x - 1, y)),
            this.lerp(u, this.grad(this.p[A + 1], x, y - 1), this.grad(this.p[B + 1], x - 1, y - 1)),
        );
    }
    invalidateTile(key) {}
}
