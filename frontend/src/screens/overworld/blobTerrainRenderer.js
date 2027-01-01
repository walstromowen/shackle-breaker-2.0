// BlobTerrainRenderer - draws the ground and cliff levels of a biome from the nine generated blob-47 tilesets.
//
// A biome opts in with `blobTileset` in its definition (see biomeDefinitions.js). Cells of biomes without one are not drawn here.
//
// Pack options besides the nine image keys:
//   levelDirt  { scale, threshold } | function | null   dirt patches on the cliff levels (visual only)
//   water      false for packs without water (interiors): LAYER_0 cells are filled with `voidColor` instead of water and no water
//              sheets are needed
//   voidColor  CSS colour of the void (default '#000')
//   levelTop   'void' for interiors: the top of a cliff level (the roof of a wall) is void instead of floor, so only the wall face
//              (wall + ext) is drawn on those cells
//   cliffVoid  an image key: that void cut to each wall tile (laid out like cliffWall), so the void fills only the hollow inside the wall's rim and
//              the floor under the wall shows past its ragged edge and rounded inner corners; without it a wall's cell is filled with void whole
//   cliffFront an image key: battlements (a castle's walls). Over every south face, a parapet piece FRONT_H px tall that rises FRONT_RISE px
//              above its cell, drawn not with the terrain but sorted with the map objects and characters (frontPieces / drawFront), so it
//              hides the legs of whoever walks the wall behind it and is hidden by whoever stands in front of the wall. Not over a stair's cells.
//   fullCliffFloor true: the cliff floor sheet has a tile for a cell walled in on every side (mask 255), used in place of the ground's tile
//   stackShadows true: for packs with walls two levels tall: a cell is shaded once, by all that stands higher than it, not by every level in turn
//   cliffExtStep: a sheet like cliffExt with no foot, used where a level's face hangs over a one-row step of the level beneath, so the two faces
//                    read as one taller wall
//   hashVariants true: the cliff sheets' variants are picked by a hash of the cell (not on a 4 x 2 beat), so rare variants (a castle's cracked
//                    stones) turn up anywhere along a wall
//   plainVariants n: with hashVariants, where terrain.plainWallAt(col, row) only the first n variants (the plain ones) are drawn
//   (terrain.coversFront(col, row), if the terrain has it: true where something stands over a wall's battlements, a castle's tower)
//   sea        { shallow, deep }: wave sheets. The pack's LAYER_1 and LAYER_0 are not tiles of dirt and water but a sea over its one ground (SeaRenderer)
//   sheer      { tex, gloom, top }: the pack's high ground is one wall, as high as the levels go, and where it faces south its last rows are its face
//              (terrain.sheerAt: which row from the top): drawn from `tex`, one picture 512 px round, a row for its lip, one for each of its own and one for its
//              foot. gloom: 'r,g,b' of the dark that lies about its foot; top: a colour laid over the ground on it
//   cliffDress { sheet, hang, grow }: what hangs and grows on the rock faces that look south (natural cliffs only): see _dressOf
//   stairRects { kind: [[x, y, w, h], ...] }: the pack's own stair pieces (a castle's stone flights, kind 'C'), in place of STAIR_RECTS
//   groundTex  { primary, secondary }: image keys of seamless world-space ground textures (512 x 512, stored before a lift of x 1.3 + 8:
//              tools/art/sources/*_rollout/ground.py). The floor tiles' own grass and dirt are drawn from them, each pixel from the place in the
//              world it covers, so the ground never repeats on the grid; the tiles' rims, edges and the cliffs stay as drawn (_texTile)
//
// How the game's terrain maps onto the tilesets
//   LAYER_0  water   ground water patch (animated; always sits on a ground of dirt, so the shore fringe tints dirt)
//   LAYER_1  dirt    ground secondary floor (ground next to water is treated as dirt too, see info())
//   LAYER_2  grass   ground primary floor
//   LAYER_3  cliff level 1     LAYER_4  cliff level 2     LAYER_5  cliff level 3     LAYER_6, LAYER_7 ... (as many as TILE_TYPES lists)      (nested: a cell on level 3 is also on 2 and 1)
//
// The rules below are a port of the Python compositor that made the tilesets (composite_levels in godot_blob47_gen.py), so the
// result is pixel-identical to the demo maps. Draw order:
//   ground: grass, dirt patches (blob-47, running on under cliffs), strip fix under hanging faces, water
//   each level 1..3: cliff shadow on the cells around it, then per cell wall + ext (the face hanging into the cell below) + floor
//   + secondary overlay, then the strip fix for the cells under the next level's hanging faces.
//
// Everything about a cell depends only on its neighbourhood, so it is planned once and cached; only water changes per frame.

import { SeaRenderer } from './seaRenderer.js';
import {
    BLOB_TILE_PX,
    BLOB_SHEET_COLS,
    OVERLAY_COLS,
    OVERLAY_TABLE,
    SHADOW_COLS,
    SHADOW_TABLE,
    SHADOW_SPILL_TABLE,
    SHADOW_WIN_TABLE,
    WATER_FRAMES,
    WATER_VARIANTS,
    WATER_FRAME_SECONDS,
    STAIR_RECTS,
} from './blobTerrainTables.js';

const WATER_STEPS = 4, WATER_PICS = WATER_FRAMES * WATER_STEPS;   // pictures shown for each frame of the water sheets (_smoothWater)
const N = 1,
    NE = 2,
    E = 4,
    SE = 8,
    S = 16,
    SW = 32,
    W = 64,
    NW = 128;
const OFFS8 = [
    [N, 0, -1],
    [NE, 1, -1],
    [E, 1, 0],
    [SE, 1, 1],
    [S, 0, 1],
    [SW, -1, 1],
    [W, -1, 0],
    [NW, -1, -1],
];
// (the number of cliff levels is read from the LAYER_3, LAYER_4 ... entries of TILE_TYPES: this._levels)
// The cast shadow a cliff throws on the ground around it (the cliff_blob47_shadow sheet): one flat translucent shade, no gradient.
// Set to false to switch it off. It wraps round the cliffs the stairs make (see _stairCarved).
const SHADOW_WIN = Object.keys(SHADOW_WIN_TABLE).length > 0;   // this tile set has the window shadow table (flat shadows)
const DRAW_CLIFF_SHADOWS = true;
// a pack's battlements (cliffFront): each piece is 32 x FRONT_H in its sheet (8 x 6 per variant, like the other cliff sheets), drawn FRONT_RISE px above its cell
export const FRONT_H = 40;
export const FRONT_RISE = 24;

// A corner only counts when both of its sides are set (Godot's own blob-47 reduction).
function reduce(bm) {
    if (!(bm & N && bm & E)) bm &= ~NE;
    if (!(bm & S && bm & E)) bm &= ~SE;
    if (!(bm & S && bm & W)) bm &= ~SW;
    if (!(bm & N && bm & W)) bm &= ~NW;
    return bm;
}
// The 47 reduced masks in ascending order; mask i sits at column i % 8, row i >> 3 of every blob sheet.
const SHEET_POS = new Array(256).fill(null);
{
    const masks = [...new Set(Array.from({ length: 256 }, (_, i) => reduce(i)))].sort((a, b) => a - b);
    masks.forEach((m, i) => {
        SHEET_POS[m] = [i % BLOB_SHEET_COLS, i >> 3];
    });
}
function neighbourMask(get, x, y) {
    let bm = 0;
    for (const [bit, dx, dy] of OFFS8) if (get(x + dx, y + dy)) bm |= bit;
    return reduce(bm);
}
// Blob-47 mask over the neighbours that are dirt; a neighbour missing from the level's own mask counts as dirt.
function dirtMask(levelBm, isDirt, x, y) {
    let raw = 0;
    for (const [bit, dx, dy] of OFFS8) if (isDirt(x + dx, y + dy)) raw |= bit;
    return reduce(raw | (~levelBm & 255));
}

// ---- hashing / noise -------------------------------------------------------------------------------------------------------------
// Same hash the Python generator uses to pick an interior water variant and start frame (BigInt: the products exceed 2^53).
function cellHash(x, y, salt) {
    const v = ((BigInt(x) * 73856093n) ^ (BigInt(y) * 19349663n) ^ (BigInt(salt) * 83492791n)) * 2654435761n;
    return Number(BigInt.asUintN(32, v));
}
function lattice(i, j, seed) {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function valueNoise(x, y, scale, seed) {
    x /= scale;
    y /= scale;
    const i = Math.floor(x),
        j = Math.floor(y);
    let u = x - i,
        v = y - j;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const a = lattice(i, j, seed) * (1 - u) + lattice(i + 1, j, seed) * u;
    const b = lattice(i, j + 1, seed) * (1 - u) + lattice(i + 1, j + 1, seed) * u;
    return a * (1 - v) + b * v;
}

// Secondary-floor (dirt) patches on the cliff levels. The game's terrain has no dirt up there, so this is purely visual and
// deterministic per world seed. `levelDirt` in the biome's blobTileset: { scale, threshold }, a function (col,row,level)->bool, or null.
function makeLevelDirt(cfg, seed) {
    if (!cfg) return () => false;
    if (typeof cfg === 'function') return cfg;
    const scale = cfg.scale ?? 6,
        thr = cfg.threshold ?? 0.64;
    return (x, y, li) => {
        const s = (seed | 0) + li * 7919;
        return 0.65 * valueNoise(x, y, scale, s) + 0.35 * valueNoise(x, y, scale / 2, s + 1) > thr;
    };
}

// How two grounds fade into each other. CELLS: how far a cell looks for another; REACH: how far a cell of one is felt, cells; WANDER: how far the line
// strays, cells; SHARP: higher, a narrower fade; GRAIN: how broken up it is; GRID: samples along a cell. FADE: at a biome border (_weightsAt).
const FADE = { CELLS: 3, REACH: 2.2, WANDER: 0.65, SHARP: 1.5, GRAIN: 2.4, GRID: 8 };
// SOFT_PATCHES: a biome's dirt fades into its grass (snow, sand, glass) as well, by PATCH_FADE (_patchShare); false: patches have the outlined edges of the
// sheets. Only for natural ground (a pack with groundTex): paving keeps its edge.
const SOFT_PATCHES = true;
const PATCH_FADE = { CELLS: 2, REACH: 1.45, WANDER: 0.5, SHARP: 1.8, GRAIN: 2.4, GRID: 8 };
// ICE_FADE: the edge of a frozen lake's ice, over the ground of its shore (_paintIce); ICE: its texture, the ice caves' floor
const ICE_FADE = { REACH: 1.15, WANDER: 0.3, SHARP: 3.2, GRAIN: 1.6, GRID: 8 };
const ICE_FROST = { REACH: 2.3, WANDER: 0.5, SHARP: 1.2, GRAIN: 1.2, GRID: 8 }, FROST = [226, 236, 244];   // the frost along its shore
const ICE = { groundTex: { primary: 'iceCaveMatIce', secondary: 'iceCaveMatIce' } };
const softPatches = (q) => SOFT_PATCHES && q.water !== false && !!q.groundTex;

// the grain of a fade: GRAIN_N x GRAIN_N px that repeat, exp(grain * noise), by salt
const GRAIN_N = 256, GRAINS = new Map();
function grainOf(salt, strength) {
    const key = salt + '|' + strength;
    let t = GRAINS.get(key);
    if (t) return t;
    t = new Float32Array(GRAIN_N * GRAIN_N);
    const S = 4, W = GRAIN_N / S, at = (i, j) => lattice(i % W, j % W, salt), ease = (v) => v * v * (3 - 2 * v);
    for (let y = 0; y < GRAIN_N; y++) for (let x = 0; x < GRAIN_N; x++) {
        const i = Math.floor(x / S), j = Math.floor(y / S), u = ease(x / S - i), v = ease(y / S - j);
        const soft = (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
        t[y * GRAIN_N + x] = Math.exp(strength * (0.6 * soft + 0.4 * lattice(x, y, salt + 1) - 0.5));
    }
    GRAINS.set(key, t);
    return t;
}
/* The shares of `n` grounds at every pixel of the cell (c, r): n arrays that add up to 1. near: [dx, dy, which, weight, ...], the middles of the cells about
   it. A ground's share is its cells about the pixel, the near ones counting most, looked up a little to one side or another (so the line does not follow the
   cells) and roughened by a grain. All of it depends on the place alone, so it runs on from cell to cell without a seam. */
function sharesOf(c, r, near, n, F, salts) {
    const T = BLOB_TILE_PX, G = F.GRID, R2 = F.REACH * F.REACH, grid = new Float32Array((G + 1) * (G + 1) * n);
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
        const u = i / G, v = j / G, x = c + u, y = r + v, at = (j * (G + 1) + i) * n;
        const wander = (s) => F.WANDER * (1.4 * valueNoise(x, y, 2.7, s) + 0.6 * valueNoise(x, y, 0.9, s + 1) - 1);
        const qx = u + wander(9101), qy = v + wander(9203);
        let sum = 0;
        for (let k = 0; k < near.length; k += 4) {
            const ex = near[k] - qx, ey = near[k + 1] - qy, f = 1 - (ex * ex + ey * ey) / R2;
            if (f > 0) { const w = f * f * near[k + 3]; grid[at + near[k + 2]] += w; sum += w; }
        }
        for (let k = 0; k < n; k++) grid[at + k] = sum ? grid[at + k] / sum : 1 / n;
    }
    const out = salts.map(() => new Float32Array(T * T)), grains = salts.map((s) => grainOf(s, F.GRAIN));
    const mod = (v) => ((v % GRAIN_N) + GRAIN_N) % GRAIN_N;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const gx = (x + 0.5) / T * G, gy = (y + 0.5) / T * G, i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
        const a = (j * (G + 1) + i) * n, b = a + (G + 1) * n, g = mod(r * T + y) * GRAIN_N + mod(c * T + x), at = y * T + x;
        let sum = 0;
        for (let k = 0; k < n; k++) {
            const m = (grid[a + k] * (1 - fx) + grid[a + n + k] * fx) * (1 - fy) + (grid[b + k] * (1 - fx) + grid[b + n + k] * fx) * fy;
            if (m > 0) sum += out[k][at] = Math.pow(m, F.SHARP) * grains[k][g];
        }
        for (let k = 0; k < n; k++) out[k][at] /= sum || 1;
    }
    return out;
}
// a canvas whose alpha is share(i), 0..1, at pixel i; null where it is nothing all over
function maskCanvas(share) {
    const T = BLOB_TILE_PX, cv = document.createElement('canvas');
    cv.width = cv.height = T;
    const g = cv.getContext('2d'), im = g.createImageData(T, T);
    let any = false;
    for (let i = 0; i < T * T; i++) {
        const a = im.data[i * 4 + 3] = Math.round(255 * share(i));
        if (a > 4) any = true;
    }
    if (!any) return null;
    g.putImageData(im, 0, 0);
    return cv;
}

// the cells about a cell, nearest first, as far as another biome's ground can show
const NEAREST = [];
for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (dx || dy) NEAREST.push([dx, dy]);
NEAREST.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]);

// Image slots of a pack, in the order the plan's ops refer to them.
// the stair sheet (and its ground) that _stairGround reads where a stair piece shows the ground; every biome's stair sheet has its layout
const STAIR_GROUND_REF = { stairs: 'plainsCliffStairs', floor: 'plainsPrimaryFloor' };
const SLOT = {
    void: -1,
    primary: 0,
    secondary: 1,
    onLevel: 2,
    cliffFloor: 3,
    cliffWall: 4,
    cliffExt: 5,
    cliffShadow: 6,
    waterAnim: 7,
    waterInterior: 8,
    cliffStairs: 9,
    cliffExtStep: 10,
    cliffVoid: 11,
};
const PACK_KEYS = [
    'primaryFloor',
    'secondaryFloor',
    'secondaryOnLevel',
    'cliffFloor',
    'cliffWall',
    'cliffExt',
    'cliffShadow',
    'waterAnim',
    'waterInterior',
    'cliffStairs',
    'cliffExtStep',
    'cliffVoid',
];

const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]], BANK = 7, NOTCH = 6, FOOT = 22, SHADE = 20;   // px: of a sloping shore's dirt in the cell of its water; of the corner a cliff's back edge has rounded off; of a face, in the cell below it; of a cliff's shadow, out from its rock
const WADE = 6;   // px of someone's legs hidden by the shallows of the sea

export class BlobTerrainRenderer {
    /** @param loader  your AssetLoader (loader.get(key) -> image)   @param config  your CONFIG (needs TILE_TYPES) */
    constructor(loader, config) {
        this.loader = loader;
        this.config = config;
        this.TILES = config.TILE_TYPES;
        // plateau tile id -> how many cliff levels it is on (LAYER_3 = 1, LAYER_4 = 2, ... as many as TILE_TYPES lists)
        this._lvById = new Map();
        for (let n = 3; this.TILES['LAYER_' + n] !== undefined; n++) this._lvById.set(this.TILES['LAYER_' + n], n - 2);
        this._levels = this._lvById.size;
        this._wm = null;
        this._version = -1;
        this._plans = new Map();
        this._infos = new Map();
        this._members = new Map(); // cell -> the pack of its biome (biome borders: _member, _weightsAt)
        this._weights = new Map();
        this._bares = new Map();   // cell of the sea -> the pack of the land right against it (_bareLand)
        this._dirtAs = new Map(); // pack -> cell -> whether that biome's ground is dirt there (_groundDirtAs)
        this._patches = new Map(); // pack -> cell and level -> the dirt's share (_patchShare)
        this._shapes = new Map(); // what a cell and those about it are -> its biomes' shares, its patch of dirt or ice (_kept)
        this._ices = new Map(); // cell -> is it a frozen lake's ice (_isLakeIce)
        this._smooth = new WeakMap(); // a water sheet -> it with the pictures between its frames (_smoothWater)
        this._mixed = new WeakMap(); // an op, a cell's water, a stair -> its canvas with the biomes about it faded in
        this._imgCache = new Map(); // pack -> [9 images] once all are loaded
        this._gtCache = new Map();  // pack -> its ground textures, lifted (groundTex)
        this._sheetPx = new WeakMap(); // image -> its pixels
        this._texTiles = new Map();  // a floor tile with its ground drawn from a texture, by tile and place (_texTile)
        this._sea = new SeaRenderer(loader, (c, r) => {
            const i = this.info(c, r), sand = () => (i.sea ? [D4[1], D4[3]] : D4).some(([dx, dy]) => this.info(c + dx, r + dy).sea === 0);   // (a beach runs on in under the end of a bluff's rock)
            return i.sea ? (this.info(c, r - 1).bluff && sand() ? 0 : i.sea) : i.bluff && !sand() ? 2 : 0;
        }, (img) => this._pixelsOf(img), (c, r) => { const t = this._wm.terrain; return !!(t && t.land && t.land.spanAt(c, r)); });
        this._dirtFns = new Map(); // pack -> (col,row,level) -> bool, built from the pack's levelDirt settings and the world seed
    }

    // ---- what a cell is ----------------------------------------------------------------------------------------------------------
    // { lv: how many cliff levels the cell is on (0 = ground), dirt: ground secondary floor (dirt, and the bed under water), water }
    // Overridable, so tests can feed it a map that is not a worldManager.
    info(col, row) {
        const key = col * 4194304 + row;
        let i = this._infos.get(key);
        if (i) return i;
        // (a bridge that is not to be there: the canyon beside it runs on under it, withoutBridge)
        const gone = this._gone && col >= this._gone.c0 && col <= this._gone.c1 && row >= this._gone.top && row <= this._gone.r1;
        const T = this.TILES,
            id = !gone ? this._wm.getTileAt(col, row) : row >= this._gone.r0 && this._wm._bridges().dirtUnder(col, row) ? T.LAYER_1 : this._wm.getTileAt(this._gone.c0 - 1, row);
        const lv = this._lvById.get(id) || 0;
        if (lv === 0 && (this._pack(col, row) || {}).sea) {
            i = { lv, dirt: false, water: false, sea: id === T.LAYER_0 ? 2 : id === T.LAYER_1 ? 1 : 0 };
            this._infos.set(key, i);
            return i;
        }
        // Ground that meets water (any of the 8 neighbours) is always the secondary floor, whatever the terrain says.
        // (but where the grass runs out over it as a bluff: LandPlan)
        const bluff = lv === 0 && !gone && id === T.LAYER_2 && !!this._wm.terrain && !!this._wm.terrain.bluffAt && this._wm.terrain.bluffAt(col, row);
        let dirt = lv === 0 && !this._plain && (id === T.LAYER_0 || id === T.LAYER_1);
        if (lv === 0 && !dirt && !bluff && (this._pack(col, row) || {}).water !== false) {
            for (let dy = -1; dy <= 1 && !dirt; dy++)
                for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this._wm.getTileAt(col + dx, row + dy) === T.LAYER_0) dirt = true;
        }
        if (lv > 0) {   // (a cave's floor goes on beneath a bridge: caveHeights.js)
            const b = this._wm._bridges && this._wm._bridges();
            if (!this._atop && b && b.dirtUnder && b.dirtUnder(col, row)) dirt = true;
        }
        i = { lv, dirt, water: lv === 0 && id === T.LAYER_0, bluff };
        this._infos.set(key, i);
        return i;
    }
    // The pack of the biome a cell lies in, its water too: a lake or a river is the water of the land it lies in, and one on a border fades from the
    // one water into the other across it (drawOps, paint), so each bank is washed by its own.
    _pack(col, row) {
        const b = this._wm.getBiomeAt(col, row);
        return (b && b.blobTileset) || null;
    }
    /* Biome borders: the biomes fade into each other over the few cells about the line, along an edge that wanders and breaks up in grains, so there is
       no line to see. The shapes (dirt patches, shores, cliffs, stairs) know nothing of biomes: every pack's sheets have the same layout, so near a
       border each piece is drawn once in each biome's own look, one over the other, by how much of that biome there is at each pixel (_weightsAt).
       Nothing here is per biome: any outdoor pack fades into any other. What was built (a castle's or an outpost's walls: a pack with cliffFront) keeps its own
       look; only the ground about it fades. */
    /* the pack of the biome a cell lies in; null for none, and for interiors */
    _member(c, r) {
        const key = c * 4194304 + r;
        let q = this._members.get(key);
        if (q === undefined) {
            const b = this._wm.getBiomeAt(c, r);
            q = (b && b.blobTileset && b.blobTileset.water !== false && b.blobTileset) || null;
            if (q && q.sea && this.info(c, r).sea) q = null;   // (only its sand meets the land, not its water)
            this._members.set(key, q);
        }
        return q;
    }
    /* the pack of the land a cell of the sea lies right against, with no beach between; null for the rest of the sea and for land */
    _bareLand(c, r) {
        const key = c * 4194304 + r;
        let q = this._bares.get(key);
        if (q !== undefined) return q;
        q = null;
        if (this.info(c, r).sea) for (const [, dx, dy] of OFFS8) {
            const i = this.info(c + dx, r + dy);
            if (i.sea === undefined && i.lv === 0 && !i.bluff && (q = this._member(c + dx, r + dy))) break;
        }
        this._bares.set(key, q);
        return q;
    }
    /* How much of each biome there is at every pixel of a cell: [{ pack, w: Float32Array(T * T) }], adding up to 1; null where only one is near (sharesOf). */
    _weightsAt(c, r) {
        const key = c * 4194304 + r;
        const have = this._weights.get(key);
        if (have !== undefined) return have;
        const D = FADE.CELLS, packs = [], near = [];
        // (where a river's banks meet the sea's beach the one's ground fades into the other's, on under the water's edge: there its water counts too)
        const sea = this.info(c, r).sea, own = sea === undefined ? null : this._pack(c, r), bed = (a, b) => { const q = this.info(a, b).sea === undefined ? null : this._pack(a, b); return q && q.sea ? q : null; };
        let two = false;
        if (own) for (let dy = -D; dy <= D && !two; dy++) for (let dx = -D; dx <= D; dx++) { const q = bed(c + dx, r + dy); if (q && q !== own) { two = true; break; } }
        if (sea) {
            // (the sea's own floor is sand, but for where it comes right up to land with no beach: there it is that land's, and fades into the sand further out)
            let coast = false;
            for (let dy = -D; dy <= D && !coast; dy++) for (let dx = -D; dx <= D; dx++) if (this._bareLand(c + dx, r + dy)) { coast = true; break; }
            const bare = !!this._bareLand(c, r);
            if (!coast && !two) { this._weights.set(key, null); return null; }
            two = two && !bare;
            packs.push(own);
            near.push(0.5, 0.5, 0, 0);
        }
        for (let dy = -D; dy <= D; dy++) for (let dx = -D; dx <= D; dx++) {
            const q = sea && !two && this.info(c + dx, r + dy).sea ? this._bareLand(c + dx, r + dy) || own
                : (two && bed(c + dx, r + dy)) || (two && sea ? null : this._member(c + dx, r + dy));
            if (!q) continue;
            let k = packs.indexOf(q);
            if (k < 0) k = packs.push(q) - 1;
            near.push(dx + 0.5, dy + 0.5, k, 1);
        }
        let out = null;
        if (packs.length > 1) {
            const salts = packs.map((q) => { let h = 7; for (const ch of String(q.primaryFloor)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0; return h & 0xffff; });
            out = this._kept('biome' + salts, c, r, near, () => {
                const w = sharesOf(c, r, near, packs.length, FADE, salts);
                return packs.map((pack, k) => ({ pack, w: w[k] }));
            });
        }
        this._weights.set(key, out);
        return out;
    }
    /* What is laid over a cell drawn in the look of `own`: [{ pack, mask }], each a canvas whose alpha is that biome's share of what lies under it so far;
       null away from borders. */
    _fadesOf(c, r, own) {
        const ws = this._weightsAt(c, r);
        if (!ws || typeof document === 'undefined') return null;
        if (!ws.fades) ws.fades = new Map();
        let out = ws.fades.get(own);
        if (out !== undefined) return out;
        const T = BLOB_TILE_PX, mine = ws.find((q) => q.pack === own), under = mine ? Float32Array.from(mine.w) : new Float32Array(T * T);
        out = [];
        for (const { pack, w } of ws) {
            if (pack === own) continue;
            for (let i = 0; i < T * T; i++) under[i] += w[i];
            const mask = maskCanvas((i) => (under[i] > 0 ? w[i] / under[i] : 0));
            if (!mask) continue;
            out.push({ pack, mask });
        }
        if (!out.length) out = null;
        ws.fades.set(own, out);
        return out;
    }

    /** True when this renderer draws the terrain of the cell (so MapRenderer must not draw its own tiles / wall faces there). */
    coversCell(col, row) {
        const p = this._plans.get(col * 4194304 + row);
        return !!(p && p.pack);
    }

    /* The ground as the biome of `q` has it: in its own cells what is there, past its border what its nearest cell has, so its dirt and its grass run on
       under the fade instead of ending in an edge along the line. The ground round water is dirt in every biome. */
    _groundDirtAs(x, y, q) {
        const i = this.info(x, y);
        if (q.water === false) return i.dirt && !i.water;
        const own = this._member(x, y);
        if (own === q || (!own && !i.sea) || i.bluff) return i.dirt;
        let m = this._dirtAs.get(q);
        if (!m) this._dirtAs.set(q, (m = new Map()));
        const key = x * 4194304 + y;
        let v = m.get(key);
        if (v !== undefined) return v;
        v = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.info(x + dx, y + dy).water) v = true;
        if (!v) for (const [dx, dy] of NEAREST) {
            if (this._member(x + dx, y + dy) !== q) continue;
            const k = this.info(x + dx, y + dy);
            if (k.lv > 0) continue;
            v = k.dirt;
            break;
        }
        m.set(key, v);
        return v;
    }
    /* Where dirt meets grass (softPatches), as the biome of `q` has it: a canvas whose alpha is the dirt's share of the cell; true or false where it is all
       dirt or none. li: -1 the ground, or the cliff level whose floor it is (only that level's cells count; on the ground, those not under rock). */
    _patchShare(c, r, li, q) {
        let m = this._patches.get(q);
        if (!m) this._patches.set(q, (m = new Map()));
        const key = (c * 4194304 + r) * 16 + li + 1;
        let v = m.get(key);
        if (v !== undefined) return v;
        const D = PATCH_FADE.CELLS, near = [], own = li < 0 ? this._groundDirtAs(c, r, q) : this._levelDirt(c, r, li, q);
        let dirt = 0, all = 0;
        for (let dy = -D; dy <= D; dy++) for (let dx = -D; dx <= D; dx++) {
            const lv = this.info(c + dx, r + dy).lv;
            if (li < 0 ? lv > 0 : lv <= li) continue;
            const is = li < 0 ? this._groundDirtAs(c + dx, r + dy, q) : this._levelDirt(c + dx, r + dy, li, q);
            // (the shore is dirt up to the water: it counts for more, so the fade stays off it)
            near.push(dx + 0.5, dy + 0.5, is ? 1 : 0, li < 0 && is && this._byWater(c + dx, r + dy) ? 4 : 1);
            all++;
            if (is) dirt++;
        }
        if (!all || dirt === 0 || dirt === all) v = all ? dirt > 0 : own;
        else {
            v = this._kept('patch', c, r, near, () => {
                const w = sharesOf(c, r, near, 2, PATCH_FADE, [4001, 4003])[1];
                return maskCanvas((i) => w[i]) || false;
            });
        }
        m.set(key, v);
        return v;
    }
    _byWater(x, y) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.info(x + dx, y + dy).water) return true;
        return false;
    }
    /* the ground ops of a cell, as the biome of `q` has it */
    _groundAs(x, y, q) {
        if (!this._pack(x, y)) return null;
        const full = SHEET_POS[255], primary = [SLOT.primary, full[0], full[1], 0];
        if (q.water === false && this.info(x, y).water) return [[SLOT.void, 0, 0, 0]];
        const gd = (a, b) => this._groundDirtAs(a, b, q);
        const above0 = (a, b) => this.info(a, b).lv > 0;
        const cov0 = (a, b) => above0(a, b) || above0(a, b - 1);   // level 1's cells + the face hanging below them
        const ground = [primary];
        if (gd(x, y)) {
            const t = SHEET_POS[neighbourMask((a, b) => gd(a, b) || cov0(a, b), x, y)];   // dirt runs on under the rock
            ground.push([SLOT.secondary, t[0], t[1], 0]);
        }
        // The cell under a hanging face shows only its bottom rows; if its texture differs from the cell below it, take the
        // texture of the cell below (the whole cell: the rock's lower edge has notches).
        if (!above0(x, y) && above0(x, y - 1)) {
            const want = gd(x, y + 1);
            if (want !== gd(x, y)) {
                if (!want) return [primary];
                ground.push([SLOT.secondary, full[0], full[1], 0]);
            }
        }
        return ground;
    }
    /* what make() paints for a cell, kept by what it is made of (its place and the cells about it), so it outlives a change of the land that does not touch it:
       the plans are all made anew whenever a structure is built somewhere (_sync) */
    _kept(kind, c, r, near, make) {
        let key = kind + c + ',' + r + '|';
        for (let k = 0; k < near.length; k += 4) key += near[k + 2] + near[k + 3] * 2;
        if (near.length < 100) key += '|' + near.join();   // (some of the cells about it do not count: which ones)
        let v = this._shapes.get(key);
        if (v !== undefined) return v;
        if (this._shapes.size > 6000) this._shapes.clear();
        this._shapes.set(key, (v = make()));
        return v;
    }
    /* a frozen lake (TerrainGenerator.isIce) */
    _isLakeIce(c, r) {
        const t = this._wm.terrain, key = c * 4194304 + r;
        if (!t || !t.frozen) return false;
        let v = this._ices.get(key);
        if (v === undefined) this._ices.set(key, (v = !!t.isIce(c, r)));
        return v;
    }
    /* the cells about a cell for sharesOf, 1 ice and 0 shore, 2 cells each way; null where there is no ice */
    _iceNear(c, r) {
        const D = 2, near = [];
        let ice = 0;
        for (let dy = -D; dy <= D; dy++) for (let dx = -D; dx <= D; dx++) {
            const is = this._isLakeIce(c + dx, r + dy);
            if (is) ice++;
            near.push(dx + 0.5, dy + 0.5, is ? 1 : 0, 1);
        }
        return ice ? near : null;
    }
    /* a cell's ice as it is drawn over the ground: a canvas; null for none, undefined while its texture loads */
    _iceTile(c, r) {
        const near = this._iceNear(c, r);
        if (!near) return null;
        const gt = this._groundTex(ICE);
        return gt ? this._kept('ice', c, r, near, () => this._paintIce(c, r, near, gt)) : undefined;
    }
    _paintIce(c, r, near, gt) {
        const whole = near.every((v, k) => k % 4 !== 2 || v === 1), shares = (F) => (whole ? null : sharesOf(c, r, near, 2, F, [4001, 4007]));
        const edge = shares(ICE_FADE), share = edge && maskCanvas((i) => edge[1][i]);
        if (edge && !share) return null;
        const T = BLOB_TILE_PX, cv = document.createElement('canvas'), { w, h, d } = gt.p;
        cv.width = cv.height = T;
        const g = cv.getContext('2d'), im = g.createImageData(T, T), ox = ((c * T) % w + w) % w, oy = ((r * T) % h + h) % h;
        const frost = shares(ICE_FROST), shore = frost && frost[0], rime = grainOf(4031, 1.2);   // (its shore's share of the place)
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
            const s = (((oy + y) % h) * w + (ox + x) % w) * 4, o = (y * T + x) * 4;
            // frost: along the shore, and where the wind has left snow lying on it
            const px = c * T + x, py = r * T + y, grain = rime[(((py % GRAIN_N) + GRAIN_N) % GRAIN_N) * GRAIN_N + ((px % GRAIN_N) + GRAIN_N) % GRAIN_N];
            const lie = (valueNoise(px / T, py / T * 1.8, 3.4, 4021) * 0.7 + valueNoise(px / T, py / T * 1.8, 1.1, 4027) * 0.3 - 0.6) * 4;
            const f = Math.max(0, Math.min(0.9, 0.12 + 1.5 * Math.max(0, (shore ? shore[y * T + x] : 0) - 0.12) + Math.max(0, lie) + (grain - 1) * 0.35));
            for (let k = 0; k < 3; k++) im.data[o + k] = d[s + k] + (FROST[k] - d[s + k]) * (Math.round(f * 8) / 8);
            im.data[o + 3] = 255;
        }
        g.putImageData(im, 0, 0);
        if (share) { g.globalCompositeOperation = 'destination-in'; g.drawImage(share, 0, 0); }
        return cv;
    }
    /* a cliff level's dirt patches, as the biome of `q` has them: the patch op of a cell of the level (null: none), and the whole tile that fills the strip
       under the next level's hanging face */
    _levelDirt(a, b, li, q) {
        const get = (x, y) => this.info(x, y).lv > li;
        // the floor of a south-open cell shows only its top rows above the rock, so it copies the cell above it
        return this._dirtFn(q)(a, get(a, b) && !get(a, b + 1) && get(a, b - 1) ? b - 1 : b, li);
    }
    _patchAs(x, y, li, q, whole = false) {
        if (!whole && !this._levelDirt(x, y, li, q)) return null;
        const last = li + 1 >= this._levels;
        const next = (a, b) => !last && this.info(a, b).lv > li + 1;
        const bm = neighbourMask((a, b) => this.info(a, b).lv > li, x, y);
        const o = OVERLAY_TABLE[bm * 256 + dirtMask(bm, (a, b) => whole || this._levelDirt(a, b, li, q) || next(a, b) || next(a, b - 1), x, y)];
        return [SLOT.onLevel, o[0], o[1], 0];
    }
    _stripAs(x, y, li, q) {
        const o = OVERLAY_TABLE[255 * 256 + 255], full = SHEET_POS[255];
        return this._levelDirt(x, y + 1, li, q) ? [SLOT.onLevel, o[0], o[1], 0] : [SLOT.primary, full[0], full[1], 0];
    }

    // ---- planning -----------------------------------------------------------------------------------------------------------------
    // Op = [slot, sheetCol, sheetRow, rowOffset]; rowOffset 1 draws into the cell below (the cliff face "ext" tile).
    plan(col, row) {
        const key = col * 4194304 + row;
        let p = this._plans.get(key);
        if (p) return p;
        const pack = this._pack(col, row);
        p = { pack, ground: null, water: null, levels: null };
        this._plans.set(key, p);
        if (!pack) return p;

        const lv = (x, y) => this.info(x, y).lv;
        const inLevel = (li) => (x, y) => lv(x, y) > li;
        const noWater = pack.water === false;
        // levelTop 'void': every cliff level has a void top. voidFromLayer N: only LAYER_N and up do (a cave's rim, while its ledges keep their floor).
        const voidAt = (li) => pack.levelTop === 'void' || (pack.voidFromLayer !== undefined && li + 3 >= pack.voidFromLayer);
        const pos = (bm) => SHEET_POS[bm];
        const x = col,
            y = row;

        p.ground = this._groundAs(x, y, pack);

        // ---------- ground water (or void) ----------
        if (!noWater && this.info(x, y).water) {
            const bm = neighbourMask((a, b) => { const n = this.info(a, b); return n.water || n.bluff; }, x, y);   // (it runs on under a bluff's foot)
            // a pack whose water is one flowing field (the halls' lava, `waterField`): every cell shows the tile of the field its place asks for
            const wf = pack.waterField, n = wf && wf.tiles;
            const tile = wf ? (((x % n) + n) % n) + n * (((y % n) + n) % n) : 0;
            if (wf) p.water = bm === 255 ? { interior: true, field: tile } : { interior: false, pos: pos(bm), field: tile };
            else if (bm === 255)
                p.water = { interior: true, variant: cellHash(x, y, 1) % WATER_VARIANTS, start: cellHash(x, y, 2) % WATER_FRAMES };
            else p.water = { interior: false, pos: pos(bm) };
        }

        // ---------- cliff levels ----------
        if (lv(x, y) > 0 || this._nearLevel(x, y)) {
            const levels = [], top = this._levels - 1, sheer = pack.sheer && lv(x, y) >= top ? this._wm.terrain.sheerAt(x, y) : -1;
            for (let li = 0; li < this._levels; li++) {
                if (pack.sheer && lv(x, y) >= top && li !== (sheer < 0 ? top : top - 1)) { levels.push(null); continue; }   // (one wall: nothing to see of the levels in it)
                if (sheer >= 0) { levels.push({ shadow: null, cell: null, fix: null, strip: false, face: { row: sheer, west: !lv(x - 1, y), east: !lv(x + 1, y), foot: !lv(x, y + 1) } }); continue; }
                const voidTop = voidAt(li);
                const get = inLevel(li);
                const lp = { shadow: null, cell: null, fix: null, strip: false };
                let any = false;

                // shadow: raw (unreduced) neighbour mask + whether the cell itself is in the level. The cells a stair is cut out of count as NOT in
                // the level here, so the shadow wraps round the cliff the stair makes (its notch walls and the ends of the cliff beside it).
                // pack.stackShadows (walls two levels tall: a castle's, a bluff's, a mesa's): the ground at a cell is shaded once, by all that stands higher than it
                // together, whichever level that is on: a two-tall face and the step it runs down over throw one shadow, from the foot of the lower one, and a level
                // beside lower ground than the one it stands on none of its own there (two bands laid over each other, or one begun a row too low)
                const own = lv(x, y) - (this._stairCarved(x, y) ? 1 : 0);
                const shaded = !pack.stackShadows || li === own || li === own - 1;   // (own - 1: under the cell's own broken rim)
                const sh = (a, b) => get(a, b) && !this._stairCarved(a, b);
                // pack.shadowErode (a cave): the overworld's rock hangs a whole cell below its last row (wall + ext), a cave's rock is one row tall (cliff_height 1). So the shadow
                // is computed as if every level ended one row earlier: the sides and the south edge of the shadow then start right at the cave's rock, and the north side,
                // which does not depend on the last row, stays exactly where the overworld puts it
                const shE = pack.shadowErode ? (a, b) => sh(a, b) && sh(a, b + 1) : sh;
                let t;
                if (SHADOW_WIN) {
                    // flat shadows: one tile per cell, picked by which cells of the 3 x 4 window (columns -1..1, rows -2..+1) are in the level, so the rock of
                    // faces two rows up (which a wide shadow reaches past) and of stepped cliff ends is seen by every cell it shades
                    let k = 0, b = 0;
                    for (let dy = -2; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++, b++) if (shE(x + dx, y + dy)) k |= 1 << b;
                    t = SHADOW_WIN_TABLE[k];
                } else {
                    let m = 0;
                    for (const [bit, dx, dy] of OFFS8) if (sh(x + dx, y + dy)) m |= bit;
                    const inL = sh(x, y);
                    t = SHADOW_TABLE[m + (inL ? 256 : 0)];
                    if (!t && !inL && !sh(x, y - 1)) {
                        // a wide shadow under a south face reaches past the 6 px left in the cell under the rock: the cell above spills into this one
                        let mu = 0;
                        for (const [bit, dx, dy] of OFFS8) if (sh(x + dx, y - 1 + dy)) mu |= bit;
                        t = SHADOW_SPILL_TABLE[mu];
                    }
                }
                if (t && shaded && DRAW_CLIFF_SHADOWS && pack.shadows !== false) {
                    lp.shadow = [SLOT.cliffShadow, t[0], t[1], 0];
                    any = true;
                }

                const next = li + 1 < this._levels ? inLevel(li + 1) : null;

                if (get(x, y)) {
                    const bm = neighbourMask(get, x, y),
                        tp = pos(bm),
                        cell = [];
                    const open = bm !== 255;
                    if (open) {
                        cell.push([SLOT.cliffWall, tp[0], tp[1], 0]);
                        if (pack.sheer && li === top && !(bm & S)) cell[0].lip = true;
                        // the face hangs into the cell below; over a one-row step of the level beneath (pack.cliffExtStep), with no foot: it runs on down
                        // over the step's face, one taller wall
                        const onStep = pack.cliffExtStep && li > 0 && inLevel(li - 1)(x, y + 1) && !inLevel(li - 1)(x, y + 2);
                        if (!(bm & S) && !cell[0].lip) cell.push([onStep ? SLOT.cliffExtStep : SLOT.cliffExt, tp[0], tp[1], 1]);
                    }
                    if (pack.cliffFront && open && !(bm & S)) lp.front = tp;   // the battlements over this south face (frontPieces)
                    if (voidTop) cell.unshift(open && pack.cliffVoid ? [SLOT.cliffVoid, tp[0], tp[1], 0] : [SLOT.void, 0, 0, 0]);
                    // a cell with the level on every side shows the ground's own tile, unless the pack's cliff floor has a tile for it (fullCliffFloor:
                    // a castle's wall-walk is flagstones all the way across, not grass)
                    // (terrain.fullCliffFloorAt, if the terrain has it, narrows that: a castle's yards and the cobbles before its gates, on the plateau's
                    // level, stand on the grass, so where their cobbles end the grass shows, not flagstones)
                    else cell.push(open || (pack.fullCliffFloor && !(this._wm.terrain && this._wm.terrain.fullCliffFloorAt && !this._wm.terrain.fullCliffFloorAt(x, y))) ? [SLOT.cliffFloor, tp[0], tp[1], 0] : [SLOT.primary, tp[0], tp[1], 0]);
                    const patch = voidTop ? null : this._patchAs(x, y, li, pack);
                    if (patch) cell.push(patch);
                    lp.cell = cell;
                    any = true;
                }
                // strip fix for the cells under the NEXT level's hanging faces (this level's floor, snapped to the cell below)
                if (!voidTop && next && !next(x, y) && next(x, y - 1)) {
                    lp.strip = true;
                    if (this._levelDirt(x, y + 1, li, pack) !== this._levelDirt(x, y, li, pack)) lp.fix = this._stripAs(x, y, li, pack);
                    any = true;
                }
                levels.push(any ? lp : null);
            }
            if (levels.some(Boolean)) p.levels = levels;
        }
        if (!noWater) this._planBluff(x, y, p, pack);
        return p;
    }
    /* The grass's edge over water where it is a bluff: the rock of a cliff one level tall, with the water for its low ground. A cell of it (p.bluff) has the rock's rim
       where water is, and its face hanging over the water below; the water about it has the cliff's shadow, and foam where a face stands in it (p.lap). */
    _planBluff(x, y, p, pack) {
        const at = (a, b) => this.info(a, b), wet = (a, b) => { const i = at(a, b); return i.water || i.sea > 0; };
        const slope = (a, b) => { const i = at(a, b); return !i.bluff && !wet(a, b) && (i.sea === 0 || i.dirt) && OFFS8.some(([, dx, dy]) => wet(a + dx, b + dy)); };
        // Where the shore goes on as a slope of dirt or sand the rock runs down to it over its last cells. ends(a, b): of each side with water, how near that is, one way
        // along it and the other: [side, [cells to the end, cells it runs down over, whether the slope begins beside its foot, not beside its top] or null, ...]
        const down = (a, b, [ox, oy], dx, dy) => {
            for (let k = 0; k < 2; k++, a += dx, b += dy) {
                if (!at(a, b).bluff || !wet(a + ox, b + oy) || wet(a + dx, b + dy)) return null;
                if (slope(a + dx, b + dy) || slope(a + dx + ox, b + dy + oy)) return [k, at(a - dx, b - dy).bluff && wet(a - dx + ox, b - dy + oy) ? 2 : 1, !slope(a + dx, b + dy)];
            }
            return null;
        };
        const ends = (a, b) => D4.map((o, side) => (wet(a + o[0], b + o[1]) ? [side, down(a, b, o, -Math.abs(o[1]), -Math.abs(o[0])), down(a, b, o, Math.abs(o[1]), Math.abs(o[0]))] : null)).filter(Boolean);
        if (at(x, y).bluff) {
            // (a last cell with the water only off its corner, and the slope beside it, has no rock at all)
            const sides = ends(x, y);
            if (!sides.length && D4.some(([dx, dy]) => slope(x + dx, y + dy))) return;
            // (nor has a corner of one, off which the water lies, where a slope comes round it)
            const round = (a, b) => a !== x && b !== y && !wet(a, y) && !wet(x, b) && (slope(a, y) || slope(x, b));
            const bm = neighbourMask((a, b) => !wet(a, b) || round(a, b), x, y), t = SHEET_POS[bm];
            if (bm === 255) return;
            const cell = [[SLOT.cliffWall, t[0], t[1], 0], [SLOT.cliffFloor, t[0], t[1], 0]], face = bm & S ? null : [[SLOT.cliffExt, t[0], t[1], 1]];
            if (sides.some((q) => q[1] || q[2])) {
                cell.runs = sides;
                cell.corners = [[1, -1], [1, 1], [-1, 1], [-1, -1]].filter(([dx, dy]) => wet(x + dx, y + dy) && !wet(x + dx, y) && !wet(x, y + dy) && !round(x + dx, y + dy));
                if (face) {
                    face.runs = sides.filter((q) => q[0] === 2);
                    const [, one, two] = face.runs[0], low = one && one[2] && !one[0] ? -1 : two && two[2] && !two[0] ? 1 : 0;
                    if (low && !wet(x + low, y + 1)) face.beside = low;   // (the shore begins beside its foot: over the rock, there, is that shore's ground)
                }
            }
            p.bluff = { cell, face, back: wet(x, y - 1) ? [wet(x - 1, y), wet(x + 1, y)] : null };
            return;
        }
        if (!wet(x, y)) {   // (land with no beach before it: the edge of the sea wanders over it a little)
            const by = pack.sea ? null : OFFS8.find(([, dx, dy]) => at(x + dx, y + dy).sea > 0);
            if (by && at(x, y).lv === 0) p.shore = this._pack(x + by[1], y + by[2]).sea;
            return;
        }
        const above = at(x, y - 1).bluff && this.plan(x, y - 1).bluff;
        if (above && above.face && above.face.beside) p.beside = above.face.beside;   // (the end of a bluff: the shore beside it runs on in under the water here)
        // (none over the dirt of a slope beside it, and none where a beach runs in under the rock)
        if (at(x, y - 1).bluff && at(x - 1, y).sea !== 0 && at(x + 1, y).sea !== 0 && !down(x, y - 1, D4[2], -1, 0) && !down(x, y - 1, D4[2], 1, 0)) p.lap = [slope(x - 1, y) ? BANK + 1 : 0, slope(x + 1, y) ? BANK + 1 : 0];
        if (!SHADOW_WIN || pack.shadows === false) return;
        // (its rock and the grass right behind that throw the shadow, never the slope of a shore beside it)
        const high = (a, b) => { const i = at(a, b); return i.bluff || (!i.water && !(i.sea >= 0) && !i.dirt && D4.some(([dx, dy]) => at(a + dx, b + dy).bluff)); };
        let k = 0, b = 0;
        for (let dy = -2; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++, b++) if (high(x + dx, y + dy) && (dy > -2 || wet(x + dx, y - 1) || high(x + dx, y - 1))) k |= 1 << b;
        const s = k && SHADOW_WIN_TABLE[k];
        if (s && [-2, -1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => at(x + dx, y + dy).bluff))) {
            p.bluffShadow = [SLOT.cliffShadow, s[0], s[1], 0];
            // not all of that is shaded: not the strip of a sloping shore that lies in the water's cell (bank), nor what is about the ends of the rock, towards which its shadow
            // narrows. edges, near such an end: [side, the edge's cell from this one, its ends] of all the rock about
            const bank = at(x, y).water ? D4.map(([dx, dy]) => (slope(x + dx, y + dy) ? BANK : 0)) : [0, 0, 0, 0], edges = [];
            for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (at(x + a, y + b).bluff) for (const [side, one, two] of ends(x + a, y + b)) edges.push([side, a, b, one, two]);
            const near = edges.some((q) => q[3] || q[4]);
            if (near || bank.some(Boolean)) p.shadowOff = { bank, edges: near ? edges : null };
        }
    }
    // Cells within 1 of a level (shadows) or hanging faces (strip fix) - cheap pre-check so open ground does no level work.
    _nearLevel(x, y) {
        for (let dy = -2; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.info(x + dx, y + dy).lv > 0) return true;
        return false;
    }

    // ---- drawing --------------------------------------------------------------------------------------------------------------------
    /* A shore cell of a flowing field (`waterField`), on frame `f` of the shore and `ff` of the field: the shore's water and rim filled with the
       field's tile, then the rim alone over it. Made on one scratch canvas and drawn at once (both move, so there is nothing worth keeping). */
    _fieldShore(shore, field, rim, w, f, ff) {
        let cv = this._fieldScratch;
        if (!cv) {
            cv = this._fieldScratch = document.createElement('canvas');
            cv.width = cv.height = BLOB_TILE_PX;
        }
        const g = cv.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, BLOB_TILE_PX, BLOB_TILE_PX);
        const sx = (w.pos[0] + f * BLOB_SHEET_COLS) * BLOB_TILE_PX, sy = w.pos[1] * BLOB_TILE_PX;
        g.drawImage(shore, sx, sy, BLOB_TILE_PX, BLOB_TILE_PX, 0, 0, BLOB_TILE_PX, BLOB_TILE_PX);
        g.globalCompositeOperation = 'source-atop';
        g.drawImage(field, w.field * BLOB_TILE_PX, ff * BLOB_TILE_PX, BLOB_TILE_PX, BLOB_TILE_PX, 0, 0, BLOB_TILE_PX, BLOB_TILE_PX);
        g.globalCompositeOperation = 'source-over';
        if (rim) g.drawImage(rim, sx, sy, BLOB_TILE_PX, BLOB_TILE_PX, 0, 0, BLOB_TILE_PX, BLOB_TILE_PX);
        return cv;
    }

    /* an image's pixels (cached) */
    _pixelsOf(img) {
        let p = this._sheetPx.get(img);
        if (p) return p;
        const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const g = cv.getContext('2d');
        g.drawImage(img, 0, 0);
        p = { w, h, d: g.getImageData(0, 0, w, h).data };
        this._sheetPx.set(img, p);
        return p;
    }
    /* the pack's ground textures (groundTex), lifted as the terrain was (x 1.3 + 8); null until they are loaded */
    _groundTex(pack) {
        const have = this._gtCache.get(pack);
        if (have) return have;
        if (typeof document === 'undefined') return null;
        const a = this.loader.get(pack.groundTex.primary), b = this.loader.get(pack.groundTex.secondary);
        if (!a || !b || !(a.naturalWidth || a.width) || !(b.naturalWidth || b.width)) return null;
        const lift = (img) => {
            const p = this._pixelsOf(img), d = new Uint8ClampedArray(p.d.length);
            for (let i = 0; i < d.length; i += 4) {
                d[i] = p.d[i] * 1.3 + 8;
                d[i + 1] = p.d[i + 1] * 1.3 + 8;
                d[i + 2] = p.d[i + 2] * 1.3 + 8;
                d[i + 3] = 255;
            }
            return { w: p.w, h: p.h, d };
        };
        const t = { p: lift(a), s: lift(b), soft: pack.groundTex.softEdge || 0, pack };
        this._gtCache.set(pack, t);
        return t;
    }
    /* A floor tile (primary, secondary, on-level dirt, cliff floor) with its ground drawn from the pack's textures at the place it covers (cell
       c, r): a pixel of grass (one the tile has in common with the full grass tile, or every pixel of a grass tile) from the primary texture, one of
       dirt (in common with the full dirt tile) from the secondary; a dirt patch's rim the dirt texture in the rim's own light (lighter or darker
       than the dirt by as much as it was), so it keeps its shape in the new colours; every other pixel (a cliff top's lit edge) as drawn. Cached. */
    _texTile(imgs, op, sx, gt, c, r) {
        const T = BLOB_TILE_PX, img = imgs[op[0]], sy = op[2] * T;
        const ox = ((c * T) % gt.p.w + gt.p.w) % gt.p.w, oy = ((r * T) % gt.p.h + gt.p.h) % gt.p.h;
        const key = `${img.src || ''}|${op[0]}|${sx},${sy}|${ox},${oy}${op[4] ? '|whole' : ''}|${gt.pack.groundTex.primary}`;   // (op[4]: the whole tile, no soft edge)
        let cv = this._texTiles.get(key);
        if (cv) return cv;
        if (this._texTiles.size > 8000) this._texTiles.clear();
        const tp = this._pixelsOf(img), full = SHEET_POS[255];
        const grass = op[0] === SLOT.primary || op[0] === SLOT.cliffFloor;
        // the full tile its ground is compared with: the same block of a sheet of several (a cliff floor's variant k is drawn on the ground's
        // variant k), the first for the on-level dirt (its own layout)
        const refImg = grass ? imgs[SLOT.primary] : imgs[SLOT.secondary];
        const rw = refImg.naturalWidth || refImg.width;
        let block = op[0] === SLOT.onLevel ? 0 : sx - op[1] * T;
        if (block + BLOB_SHEET_COLS * T > rw) block = 0;
        const rp = this._pixelsOf(refImg), rx = block + full[0] * T, ry = full[1] * T;
        const tex = grass ? gt.p : gt.s;
        const lum = (a, i) => a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11;
        // the full grass and dirt tiles' mean colour (as shares of r, g, b) and light: an edge pixel is grass or dirt by which its hue is nearer
        const kinds = this._groundKinds(imgs);   // (both sheets are loaded: _images)
        if (gt.soft && op[0] === SLOT.secondary && !op[4]) return this._softTile(tp, sx, sy, rp, rx, ry, kinds, gt, ox, oy, c, r, img.src || '');
        cv = document.createElement('canvas');
        cv.width = cv.height = T;
        const g = cv.getContext('2d'), out = g.createImageData(T, T), d = out.data;
        let edgeTex = null;
        for (let y = 0; y < T; y++) {
            for (let x = 0; x < T; x++) {
                const s = ((sy + y) * tp.w + sx + x) * 4, o = (y * T + x) * 4;
                const a = tp.d[s + 3];
                d[o] = tp.d[s];
                d[o + 1] = tp.d[s + 1];
                d[o + 2] = tp.d[s + 2];
                d[o + 3] = a;
                if (a < 200) continue;
                let f = 1;
                if (op[0] !== SLOT.primary) {
                    const q = ((ry + y) * rp.w + rx + x) * 4;
                    if (Math.abs(rp.d[q] - tp.d[s]) + Math.abs(rp.d[q + 1] - tp.d[s + 1]) + Math.abs(rp.d[q + 2] - tp.d[s + 2]) > 6) {
                        // an edge pixel (a dirt patch's rim: the grass ring, its light edge, the dark line, the brown shade; a cliff top's lit
                        // edge): drawn from the texture of the ground its hue is, as much lighter or darker than that ground as it was
                        const sum = tp.d[s] + tp.d[s + 1] + tp.d[s + 2] || 1;
                        const near = (k) => Math.abs(tp.d[s] / sum - k.r) + Math.abs(tp.d[s + 1] / sum - k.g) + Math.abs(tp.d[s + 2] / sum - k.b);
                        const dp = near(kinds.p), isGrass = dp < near(kinds.s);
                        if (grass && (!isGrass || dp > 0.06)) continue;   // (a cliff top's rock stays as drawn)
                        const k = isGrass ? kinds.p : kinds.s;
                        edgeTex = isGrass ? gt.p : gt.s;
                        f = Math.max(0.45, Math.min(1.5, lum(tp.d, s) / k.l));
                        f = Math.round(f * 4) / 4;   // (in a few flat steps, as a sprite is shaded)
                    }
                }
                const tx = edgeTex || tex;
                edgeTex = null;
                const t = ((oy + y) * tx.w + ox + x) * 4;
                d[o] = tx.d[t] * f;
                d[o + 1] = tx.d[t + 1] * f;
                d[o + 2] = tx.d[t + 2] * f;
                d[o + 3] = a;
            }
        }
        g.putImageData(out, 0, 0);
        this._texTiles.set(key, cv);
        return cv;
    }
    /* A dirt patch's tile with a soft edge (groundTex.softEdge: a blur radius, px): no rim, the dirt fading into the ground about it over a
       few pixels. The patch's shape is the tile's dirt and its rim's dark inner bands (the rim's ground-coloured outer ring and the clear
       outside are the ground), read over this cell and the eight about it (their own dirt tiles, so the fade runs on across the tiles' edges
       without a seam; a cell of water or void carries this one's edge on), blurred twice; each pixel the two textures mixed by it, opaque
       wherever any dirt reaches (the ground texture there is the one under it, so it joins). Cached by the nine tiles and the place. */
    _softTile(tp, sx, sy, rp, rx, ry, kinds, gt, ox, oy, c, r, src = '') {
        const T = BLOB_TILE_PX, R = gt.soft, P = gt.p, S = gt.s, E = 2 * R, M = E + 2 * R, W = T + 2 * M;   // (E: the shrink, as far as the blur reaches)
        // the dirt tile of each of the nine cells: [sx, sy] on the sheet, 'g' for plain ground (no dirt), null for neither (water, void)
        const nine = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) { nine.push([sx, sy]); continue; }
            const g = this._groundAs(c + dx, r + dy, gt.pack) || [];
            const sec = g.find((o) => o[0] === SLOT.secondary);
            nine.push(sec ? [sec[1] * T, sec[2] * T] : g.some((o) => o[0] === SLOT.primary) ? 'g' : null);
        }
        const key = `soft|${src}|${nine.map((n) => (n ? n.join ? n.join(',') : n : '-')).join(';')}|${ox},${oy}`;
        const have = this._texTiles.get(key);
        if (have) return have;
        const masks = tp.softMasks || (tp.softMasks = new Map());   // (kept with the sheet's pixels)
        const lum = (a, i) => a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11;
        const maskOf = (tx, ty) => {   // a dirt tile's shape, 1 dirt, 0 ground (cached by place on the sheet)
            const k = tx + ',' + ty;
            let m = masks.get(k);
            if (m) return m;
            m = new Float32Array(T * T);
            for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
                const s = ((ty + y) * tp.w + tx + x) * 4, q = ((ry + y) * rp.w + rx + x) * 4;
                if (tp.d[s + 3] < 200) continue;
                if (Math.abs(rp.d[q] - tp.d[s]) + Math.abs(rp.d[q + 1] - tp.d[s + 1]) + Math.abs(rp.d[q + 2] - tp.d[s + 2]) <= 6) { m[y * T + x] = 1; continue; }
                const sum = tp.d[s] + tp.d[s + 1] + tp.d[s + 2] || 1;
                const near = (kk) => Math.abs(tp.d[s] / sum - kk.r) + Math.abs(tp.d[s + 1] / sum - kk.g) + Math.abs(tp.d[s + 2] / sum - kk.b);
                m[y * T + x] = near(kinds.p) < near(kinds.s) && lum(tp.d, s) >= kinds.p.l * 0.8 ? 0 : 1;
            }
            masks.set(k, m);
            return m;
        };
        const own = maskOf(sx, sy), cl = (v) => (v < 0 ? 0 : v >= T ? T - 1 : v);
        let m = new Float32Array(W * W);
        for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
            const gx = x - M, gy = y - M, dx = gx < 0 ? -1 : gx >= T ? 1 : 0, dy = gy < 0 ? -1 : gy >= T ? 1 : 0;
            const n = nine[(dy + 1) * 3 + dx + 1];
            m[y * W + x] = n === 'g' ? 0 : n === null ? own[cl(gy) * T + cl(gx)] : maskOf(n[0], n[1])[(gy - dy * T) * T + gx - dx * T];
        }
        const pass = (src, dx, dy) => {
            const out = new Float32Array(W * W), cw = (v) => (v < 0 ? 0 : v >= W ? W - 1 : v);
            for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
                let s = 0;
                for (let k = -R; k <= R; k++) s += src[cw(y + k * dy) * W + cw(x + k * dx)];
                out[y * W + x] = s / (2 * R + 1);
            }
            return out;
        };
        // shrunk first by as far as the blur reaches, so the fade ends at the patch's outline and never spills into a cell of plain ground
        // (which draws no fade, so it would end there in a step)
        const shrink = (src, dx, dy) => {
            const out = new Float32Array(W * W), cw = (v) => (v < 0 ? 0 : v >= W ? W - 1 : v);
            for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
                let s = 1;
                for (let k = -E; k <= E && s > 0; k++) s = Math.min(s, src[cw(y + k * dy) * W + cw(x + k * dx)]);
                out[y * W + x] = s;
            }
            return out;
        };
        m = shrink(shrink(m, 1, 0), 0, 1);
        m = pass(pass(pass(pass(m, 1, 0), 0, 1), 1, 0), 0, 1);
        const cv = document.createElement('canvas');
        cv.width = cv.height = T;
        const g = cv.getContext('2d'), out = g.createImageData(T, T), d = out.data;
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
            const w = m[(y + M) * W + x + M], o = (y * T + x) * 4;
            if (w < 0.02 && tp.d[((sy + y) * tp.w + sx + x) * 4 + 3] < 200) continue;
            const t = ((oy + y) * P.w + ox + x) * 4, u = ((oy + y) * S.w + ox + x) * 4;
            d[o] = P.d[t] + (S.d[u] - P.d[t]) * w;
            d[o + 1] = P.d[t + 1] + (S.d[u + 1] - P.d[t + 1]) * w;
            d[o + 2] = P.d[t + 2] + (S.d[u + 2] - P.d[t + 2]) * w;
            d[o + 3] = 255;
        }
        g.putImageData(out, 0, 0);
        if (this._texTiles.size > 8000) this._texTiles.clear();
        this._texTiles.set(key, cv);
        return cv;
    }
    /* The pack's two grounds as an edge pixel is told apart: the full grass tile's and the full dirt tile's mean colour as shares of r, g, b,
       and mean light. null until both sheets are loaded. Cached by sheet. */
    _groundKinds(imgs) {
        const a = imgs[SLOT.primary], b = imgs[SLOT.secondary];
        if (!a || !b) return null;
        const key = a.src + '|' + b.src;
        if (!this._kinds) this._kinds = new Map();
        let k = this._kinds.get(key);
        if (k) return k;
        const T = BLOB_TILE_PX, full = SHEET_POS[255];
        const of = (img) => {
            const p = this._pixelsOf(img);
            let r = 0, g = 0, bl = 0, l = 0, n = 0;
            for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
                const i = ((full[1] * T + y) * p.w + full[0] * T + x) * 4;
                if (p.d[i + 3] < 200) continue;
                r += p.d[i]; g += p.d[i + 1]; bl += p.d[i + 2]; l += p.d[i] * 0.3 + p.d[i + 1] * 0.59 + p.d[i + 2] * 0.11; n++;
            }
            const s = r + g + bl || 1;
            return { r: r / s, g: g / s, b: bl / s, l: l / Math.max(1, n) };
        };
        k = { p: of(a), s: of(b) };
        this._kinds.set(key, k);
        return k;
    }
    /* A shore tile's bank (its warm pixels in the first frame: the earth and the dark line along the water) drawn from the dirt texture at the
       place it covers, each pixel as much lighter or darker than the dirt as it was than the bank's own colour; see-through elsewhere, so
       the wash shows. Cached by shape and place. */
    _bankTile(sheet, pos, gt, c, r) {
        const T = BLOB_TILE_PX, tex = gt.s;
        const ox = ((c * T) % tex.w + tex.w) % tex.w, oy = ((r * T) % tex.h + tex.h) % tex.h;
        const key = `${sheet.src || ''}|${pos[0]},${pos[1]}|${ox},${oy}`;
        if (!this._bankTiles) this._bankTiles = new Map();
        let cv = this._bankTiles.get(key);
        if (cv !== undefined) return cv;
        if (this._bankTiles.size > 6000) this._bankTiles.clear();
        const sp = this._pixelsOf(sheet), warm = (i) => sp.d[i + 3] > 200 && sp.d[i] > sp.d[i + 2] + 10;
        const lum = (i) => sp.d[i] * 0.3 + sp.d[i + 1] * 0.59 + sp.d[i + 2] * 0.11;
        if (sp.bankL === undefined) {   // the bank's own colour: the commonest warm one in the sheet's first frame
            const n = new Map();
            for (let y = 0; y < sp.h; y++) for (let x = 0; x < Math.min(sp.w, BLOB_SHEET_COLS * T); x++) {
                const i = (y * sp.w + x) * 4;
                if (warm(i)) { const k = (sp.d[i] << 16) | (sp.d[i + 1] << 8) | sp.d[i + 2]; n.set(k, (n.get(k) || 0) + 1); }
            }
            let best = 0, bk = 0;
            for (const [k, v] of n) if (v > best) { best = v; bk = k; }
            sp.bankL = best ? ((bk >> 16) & 255) * 0.3 + ((bk >> 8) & 255) * 0.59 + (bk & 255) * 0.11 : 0;
        }
        cv = null;
        if (sp.bankL > 0) {
            cv = document.createElement('canvas');
            cv.width = cv.height = T;
            const g = cv.getContext('2d'), out = g.createImageData(T, T), d = out.data;
            for (let y = 0; y < T; y++) {
                for (let x = 0; x < T; x++) {
                    const i = ((pos[1] * T + y) * sp.w + pos[0] * T + x) * 4;
                    if (!warm(i)) continue;
                    const f = Math.round(Math.max(0.35, Math.min(1.4, lum(i) / sp.bankL)) * 4) / 4;   // (in a few flat steps)
                    const t = ((oy + y) * tex.w + ox + x) * 4, o = (y * T + x) * 4;
                    d[o] = tex.d[t] * f;
                    d[o + 1] = tex.d[t + 1] * f;
                    d[o + 2] = tex.d[t + 2] * f;
                    d[o + 3] = 255;
                }
            }
            g.putImageData(out, 0, 0);
        }
        this._bankTiles.set(key, cv);
        return cv;
    }
    /* Where a stair piece shows the ground (its landings, the earth between its steps, the shade under them), and how light: one map for
       every biome's stair sheet, as they share one layout (pixel for pixel); read from the plains sheet, whose grass is a colour nothing
       else there has. Per pixel 0 (the stair itself) or the ground's light, 1 where it is the flat ground, less in the shade. */
    _stairGround() {
        if (this._stairMap !== undefined) return this._stairMap;
        const sheet = this.loader.get(STAIR_GROUND_REF.stairs), floor = this.loader.get(STAIR_GROUND_REF.floor);
        if (!sheet || !floor || !sheet.width || !floor.width) return null;
        const sp = this._pixelsOf(sheet), fp = this._pixelsOf(floor), T = BLOB_TILE_PX, full = SHEET_POS[255];
        const lum = (a, i) => a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11;
        const flat = new Set();
        let mr = 0, mg = 0, mb = 0, ml = 0;
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
            const i = ((full[1] * T + y) * fp.w + full[0] * T + x) * 4;
            flat.add((fp.d[i] << 16) | (fp.d[i + 1] << 8) | fp.d[i + 2]);
            mr += fp.d[i]; mg += fp.d[i + 1]; mb += fp.d[i + 2]; ml += lum(fp.d, i);
        }
        const ms = mr + mg + mb;
        ml /= T * T;
        const f = new Float32Array(sp.w * sp.h);
        for (let k = 0; k < f.length; k++) {
            const i = k * 4, r = sp.d[i], g = sp.d[i + 1], b = sp.d[i + 2];
            if (sp.d[i + 3] < 200) continue;
            if (flat.has((r << 16) | (g << 8) | b)) { f[k] = 1; continue; }
            const s = r + g + b || 1;
            if (Math.abs(r / s - mr / ms) + Math.abs(g / s - mg / ms) + Math.abs(b / s - mb / ms) < 0.03)   // the grass in shade
                f[k] = Math.round(Math.max(0.45, Math.min(1.5, lum(sp.d, i) / ml)) * 4) / 4;
        }
        this._stairMap = { w: sp.w, h: sp.h, f };
        return this._stairMap;
    }
    /* A stair piece (rect of the pack's stair sheet) with the ground in it drawn from the ground texture at the place it covers (its top
       left at world px wx, wy), in the shade the piece gives it; the steps, rails and rock as drawn. Cached by piece and place.
       The high ground above and below the steps of a flight that climbs sideways (kinds E and W) is left out: what lies there shows, a path too. */
    _stairTile(sheet, rect, gt, wx, wy, kind) {
        const map = this._stairGround(), tex = gt.p;
        const sp = this._pixelsOf(sheet);
        if (!map || map.w !== sp.w || map.h !== sp.h) return null;
        const ox = (wx % tex.w + tex.w) % tex.w, oy = (wy % tex.h + tex.h) % tex.h;
        const key = `${sheet.src || ''}|${rect.join(',')}|${ox},${oy}`;
        if (!this._stairTiles) this._stairTiles = new Map();
        let cv = this._stairTiles.get(key);
        if (cv) return cv;
        if (this._stairTiles.size > 400) this._stairTiles.clear();
        cv = document.createElement('canvas');
        cv.width = rect[2];
        cv.height = rect[3];
        const g = cv.getContext('2d'), out = g.createImageData(rect[2], rect[3]), d = out.data;
        for (let y = 0; y < rect[3]; y++) {
            for (let x = 0; x < rect[2]; x++) {
                const k = (rect[1] + y) * sp.w + rect[0] + x, s = k * 4, o = (y * rect[2] + x) * 4, f = map.f[k];
                if (f > 0) {
                    const t = (((oy + y) % tex.h) * tex.w + (ox + x) % tex.w) * 4;
                    d[o] = tex.d[t] * f;
                    d[o + 1] = tex.d[t + 1] * f;
                    d[o + 2] = tex.d[t + 2] * f;
                } else {
                    d[o] = sp.d[s];
                    d[o + 1] = sp.d[s + 1];
                    d[o + 2] = sp.d[s + 2];
                }
                d[o + 3] = sp.d[s + 3];
            }
        }
        if (kind === 'E' || kind === 'W') {
            const W = rect[2], H = rect[3], RIM = 12, x0 = kind === 'W' ? RIM : 0, x1 = kind === 'W' ? W : W - RIM;   // (the cliff's rim at the foot's side stays)
            const flat = (x, y) => map.f[(rect[1] + y) * sp.w + rect[0] + x] > 0.97 && d[(y * W + x) * 4 + 3] > 0;
            const todo = [];
            for (let x = x0; x < x1; x++) todo.push([x, 0], [x, H - 1]);
            while (todo.length) {
                const [x, y] = todo.pop();
                if (x < x0 || x >= x1 || y < 0 || y >= H || !flat(x, y)) continue;
                d[(y * W + x) * 4 + 3] = 0;
                todo.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
            }
        }
        g.putImageData(out, 0, 0);
        this._stairTiles.set(key, cv);
        return cv;
    }
    _images(pack) {
        let imgs = this._imgCache.get(pack);
        if (imgs) return imgs;
        const need = pack.water === false ? 7 : 10; // packs without water need no water sheets (and cliffExtStep is optional)
        imgs = PACK_KEYS.map((k) => (pack[k] ? this.loader.get(pack[k]) : null));
        if (imgs.slice(0, need).some((im) => !im)) return null; // not loaded yet: draw nothing for this pack this frame
        if (pack.cliffExtStep && !imgs[SLOT.cliffExtStep]) return null;
        if (pack.cliffVoid && !imgs[SLOT.cliffVoid]) return null;
        if (pack.water !== false && !pack.waterField) for (const slot of [SLOT.waterAnim, SLOT.waterInterior]) imgs[slot] = this._smoothWater(imgs[slot]);
        this._imgCache.set(pack, imgs);
        return imgs;
    }
    /* A water sheet (WATER_FRAMES pictures side by side) with WATER_STEPS pictures for each: every one melts into the next instead of jumping to it. Picture s of
       frame f lies where the sheet has frame f, s sheets further down (shoreAt, openAt in render). */
    _smoothWater(img) {
        if (!img || !(img.naturalWidth || img.width)) return img;
        let cv = this._smooth.get(img);
        if (cv) return cv;
        const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, fw = w / WATER_FRAMES;
        cv = document.createElement('canvas');
        cv.width = w; cv.height = h * WATER_STEPS;
        const g = cv.getContext('2d');
        for (let s = 0; s < WATER_STEPS; s++) {
            const t = s / WATER_STEPS;
            g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - t;
            g.drawImage(img, 0, h * s);
            if (!t) continue;
            g.globalCompositeOperation = 'lighter'; g.globalAlpha = t;   // (the two added up: just so much of each, where they are see-through too)
            g.drawImage(img, fw, 0, w - fw, h, 0, h * s, w - fw, h);
            g.drawImage(img, 0, 0, fw, h, w - fw, h * s, fw, h);
        }
        this._smooth.set(img, cv);
        return cv;
    }

    /**
     * Draw the blob terrain for every visible cell of a blob biome.
     * @param ctx          2d context
     * @param worldManager your WorldManager (needs getTileAt, getBiomeAt, ensureChunkLoaded, seed)
     * @param bounds       MapRenderer's view bounds {startCol,endCol,startRow,endRow} (end exclusive)
     * @param camX, camY   camera in world pixels (renderCamera)
     * @param scale        GAME_SCALE * resScale
     * @param totalTime    seconds
     */
    render(ctx, worldManager, bounds, camX, camY, scale, totalTime, groundOnly = false) {
        this._sync(worldManager);
        const TILE = this.config.TILE_SIZE;
        const c0 = bounds.startCol,
            c1 = bounds.endCol,
            r0 = bounds.startRow,
            r1 = bounds.endRow;

        // Make sure every chunk that can still change terrain around the view (structures overwrite tiles) is generated before planning.
        if (worldManager.ensureChunkLoaded) {
            const step = worldManager.CHUNK_SIZE || 16;
            for (let cy = Math.floor((r0 - 3) / step); cy <= Math.floor((r1 + 2) / step); cy++) {
                for (let cx = Math.floor((c0 - 3) / step); cx <= Math.floor((c1 + 2) / step); cx++)
                    worldManager.ensureChunkLoaded(cx * step, cy * step);
            }
            this._sync(worldManager); // structures may have bumped the override version
        }

        const cells = [];
        for (let r = r0; r < r1; r++)
            for (let c = c0; c < c1; c++) {
                const p = this.plan(c, r);
                if (p.pack) cells.push(c, r, p);
            }
        if (!cells.length) return;

        // Tile edges: a tile spans px(c)..px(c + 1) (and py(r)..py(r + 1)), so neighbours share one edge exactly. Tiles are never drawn a pixel
        // larger to hide gaps: where translucent tiles (the cast shadow) overlapped, that left darker lines along the tile borders.
        const px = (c) => Math.floor((c * TILE - camX) * scale);
        const py = (r) => Math.floor((r * TILE - camY) * scale);
        const pw = (c) => px(c + 1) - px(c);
        const ph = (r) => py(r + 1) - py(r);
        // A map that mixes two looks (the catacombs: stone brick and natural rock) says which one each cell has; its sheets then hold both, side by side:
        // the cliff sheets 16 variants (8 brick, then 8 natural), the floor sheet two blob sets (brick, then natural).
        const styled = this._wm && this._wm.terrain;
        const wallStyle = styled && styled.getWallStyle ? (c, r) => styled.getWallStyle(c, r) : null;
        const floorStyle = styled && styled.getFloorStyle ? (c, r) => styled.getFloorStyle(c, r) : null;
        const plainWall = styled && styled.plainWallAt ? (c, r) => styled.plainWallAt(c, r) : null;
        // draw(imgs, op, c, r, pack) draws an op into its cell on the screen; `to` = [ctx, x, y, w, h] draws it somewhere else (a blend's own canvas)
        const draw = (imgs, op, c, r, pack, to = null) => {
            if (op[0] < 0) {
                const g = to ? to[0] : ctx;
                g.fillStyle = pack.voidColor || '#000';
                if (to) g.fillRect(to[1], to[2], to[3], to[4]);
                else g.fillRect(px(c), py(r), pw(c), ph(r));
                return;
            }
            const img = imgs[op[0]];
            let sx = op[1] * BLOB_TILE_PX;
            // Cliff sheets may hold 8 variants side by side (see "variants" in blob47_manifest.json): the variant is the part of the long rock
            // strip under the cell, (column & 3) + 4 * (row & 1), so a straight run of cliff never repeats on a one-tile beat. A sheet
            // that is only one variant wide (the older sets) is drawn as before.
            if (op[0] === SLOT.cliffFloor || op[0] === SLOT.cliffWall || op[0] === SLOT.cliffVoid || op[0] === SLOT.cliffExt || op[0] === SLOT.cliffExtStep || op[0] === SLOT.onLevel) {
                const baseW = (op[0] === SLOT.onLevel ? OVERLAY_COLS : BLOB_SHEET_COLS) * BLOB_TILE_PX;
                const nv = Math.round(img.width / baseW);
                if (pack && pack.hashVariants && nv > 1) {
                    const n = pack.plainVariants && plainWall && plainWall(c, r + op[3]) ? Math.min(nv, pack.plainVariants) : nv;   // round a gatehouse: plain stone only
                    sx += (((Math.imul(c, 73856093) ^ Math.imul(r + op[3], 19349663)) >>> 0) % n) * baseW;
                }   // (pack.hashVariants: a variant by the cell's place, so rare ones, the cracked, fall anywhere)
                else if (wallStyle && nv >= 16 && op[0] !== SLOT.onLevel) sx += (((c & 3) + 4 * ((r + op[3]) & 1)) % 8 + (wallStyle(c, r) === 'natural' ? 8 : 0)) * baseW;
                else if (nv > 1) sx += ((c & 3) + 4 * ((r + op[3]) & 1)) % nv * baseW;
            } else if ((op[0] === SLOT.primary || op[0] === SLOT.secondary) && img.width >= 2 * BLOB_SHEET_COLS * BLOB_TILE_PX) {
                // Floor variants: a floor sheet may hold several copies of its blob set side by side (the caves' and catacombs' do); a cell takes the one its
                // place picks, so the same tile is not repeated on a grid. On a map that mixes two looks (the catacombs: getFloorStyle) the primary sheet holds
                // both, [brick 0..n-1][natural 0..n-1].
                const block = BLOB_SHEET_COLS * BLOB_TILE_PX;
                const twoLooks = op[0] === SLOT.primary && floorStyle;
                const per = Math.max(1, Math.floor(img.width / block / (twoLooks ? 2 : 1)));
                const v = per > 1 ? (((Math.imul(c, 73856093) ^ Math.imul(r, 19349663)) >>> 0) % per) : 0;
                sx += ((twoLooks && floorStyle(c, r) === 'natural' ? per : 0) + v) * block;
            }
            const gt = op[0] <= SLOT.cliffFloor && pack && pack.groundTex ? this._groundTex(pack) : null;
            const tt = gt && this._texTile(imgs, op, sx, gt, c, r + op[3]);
            if (tt) {
                if (to) to[0].drawImage(tt, 0, 0, BLOB_TILE_PX, BLOB_TILE_PX, to[1], to[2], to[3], to[4]);
                else ctx.drawImage(tt, 0, 0, BLOB_TILE_PX, BLOB_TILE_PX, px(c), py(r + op[3]), pw(c), ph(r + op[3]));
                return;
            }
            if (op.lip) {   // (the rock under the lip of a sheer wall is the wall's own)
                const lip = this._sheerTile(pack, c, { row: -1 }, 0);
                if (lip) { if (to) to[0].drawImage(lip, to[1], to[2], to[3], to[4]); else put(lip, c, r); return; }
            }
            if (to) to[0].drawImage(img, sx, op[2] * BLOB_TILE_PX, BLOB_TILE_PX, BLOB_TILE_PX, to[1], to[2], to[3], to[4]);
            else ctx.drawImage(img, sx, op[2] * BLOB_TILE_PX, BLOB_TILE_PX, BLOB_TILE_PX, px(c), py(r + op[3]), pw(c), ph(r + op[3]));
        };
        // fade(key, w, h, own, c, r, paint): a canvas w x h cells, its top left at cell (c, r), painted by paint(g, pack) in the look of `own` and over it in that
        // of every biome near, each by its share of the place; null where no other is near, or while its pictures load. Kept by `key`.
        const ready = (q) => this._images(q) && (!q.groundTex || this._groundTex(q));
        const T = BLOB_TILE_PX;
        const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; return [cv, g]; };
        const fade = (key, w, h, own, c, r, paint, allowed = null) => {
            const have = this._mixed.get(key);
            if (have !== undefined) return have;
            const over = new Map();   // pack -> [[mask, x, y]]
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const f of this._fadesOf(c + x, r + y, own) || []) {
                if (allowed && !allowed(f.pack)) continue;
                if (!over.has(f.pack)) over.set(f.pack, []);
                over.get(f.pack).push([f.mask, x * T, y * T]);
            }
            if (!over.size) { this._mixed.set(key, null); return null; }
            if (!ready(own)) return null;
            for (const q of over.keys()) if (!ready(q)) return null;
            const [cv, g] = canvas(w * T, h * T);
            paint(g, own);
            for (const [q, masks] of over) {
                const [top, tg] = canvas(w * T, h * T), [mask, mg] = canvas(w * T, h * T);
                paint(tg, q);
                for (const [m, x, y] of masks) mg.drawImage(m, x, y);
                tg.globalCompositeOperation = 'destination-in';
                tg.drawImage(mask, 0, 0);
                g.drawImage(top, 0, 0);
            }
            this._mixed.set(key, cv);
            return cv;
        };
        // an op of a plan in its cell, the biomes about it faded in: the ground everywhere, the rock only between two biomes of natural land
        const natural = (q) => !q.cliffFront;
        const put = (cv, c, r) => ctx.drawImage(cv, 0, 0, T, T, px(c), py(r), pw(c), ph(r));
        // paintOps(g, q, ops, c, r, li): ops of one cell painted at (0, 0) in the look of q; a patch of dirt in them (the last op) fades out about its edge
        const isPatch = (op) => op[0] === SLOT.secondary || op[0] === SLOT.onLevel, F0 = SHEET_POS[255];
        const paintOps = (g, q, ops, c, r, li) => {
            const imgs = this._images(q), to = [g, 0, 0, T, T];
            if (!softPatches(q) || (li < 0 && ops[0][0] < 0)) { for (const op of ops) draw(imgs, op, c, r, q, to); return; }
            const share = this._patchShare(c, r, li, q);
            if (li < 0) draw(imgs, [SLOT.primary, F0[0], F0[1], 0], c, r, q, to);
            else for (const op of ops) if (!isPatch(op)) draw(imgs, op, c, r, q, to);
            if (!share) return;
            const whole = li < 0 ? [SLOT.secondary, F0[0], F0[1], 0, 1] : this._patchAs(c, r, li, q, true);
            if (share === true) { draw(imgs, whole, c, r, q, to); return; }
            if (!this._scratch) this._scratch = canvas(T, T);
            const [cv, sg] = this._scratch;
            sg.globalCompositeOperation = 'source-over';
            sg.clearRect(0, 0, T, T);
            draw(imgs, whole, c, r, q, [sg, 0, 0, T, T]);
            sg.globalCompositeOperation = 'destination-in';
            sg.drawImage(share, 0, 0);
            g.drawImage(cv, 0, 0);
        };
        // the cell at a bluff's edge: its rock, its floor, and on that the dirt beside it fading out
        const paintBluff = (g, q, cell, c, r) => {
            const [wall, floor] = cell, imgs = this._images(q), [m, mg] = canvas(T, T), share = softPatches(q) && this._patchShare(c, r, -1, q);
            draw(imgs, floor, c, r, q, [mg, 0, 0, T, T]);
            const top = cell.runs && mg.getImageData(0, 0, T, T).data;
            if (share) {
                const [d, dg] = canvas(T, T);
                draw(imgs, [SLOT.secondary, F0[0], F0[1], 0, 1], c, r, q, [dg, 0, 0, T, T]);
                if (share !== true) { dg.globalCompositeOperation = 'destination-in'; dg.drawImage(share, 0, 0); }
                mg.globalCompositeOperation = 'source-atop';
                mg.drawImage(d, 0, 0);
            }
            mg.globalCompositeOperation = 'destination-over';
            draw(imgs, wall, c, r, q, [mg, 0, 0, T, T]);
            if (cell.runs) this._runDown(mg, c, r, cell.runs, cell.corners, top);
            g.drawImage(m, 0, 0);
        };
        const groundTile = (c, r) => {   // a cell's ground as it is drawn
            const p = this.plan(c, r);
            if (!p.ground || !ready(p.pack)) return null;
            const as = (g, q) => paintOps(g, q, this._groundAs(c, r, q), c, r, -1), cv = fade(p.ground, 1, 1, p.pack, c, r, as);
            if (cv) return cv;
            const [m, g] = canvas(T, T);
            as(g, p.pack);
            return m;
        };
        const groundBeside = (c, r, dx) => {   // the ground of the cell beside one, turned about so that it goes on from there without a seam
            const ground = groundTile(c + dx, r);
            if (!ground) return null;
            const [o, g] = canvas(T, T);
            g.translate(T, 0);
            g.scale(-1, 1);
            g.drawImage(ground, 0, 0);
            g.setTransform(1, 0, 0, 1, 0, 0);
            return o;
        };
        const paintFace = (g, q, face, c, r) => {
            const [m, mg] = canvas(T, T);
            draw(this._images(q), face[0], c, r, q, [mg, 0, 0, T, T]);
            if (face.runs) this._runDown(mg, c, r, face.runs, null, null);
            const o = face.beside && groundBeside(c, r + 1, face.beside);
            if (o) {
                const og = o.getContext('2d');
                this._runDown(og, c, r, face.runs, null, null, true);
                g.drawImage(o, 0, 0);
            }
            g.drawImage(m, 0, 0);
        };
        // drawOps(key, imgs, ops, c, r, pack, li, as, allowed): ops of one cell (li: -1 the ground, or a cliff level), the biomes about it faded in;
        // as(q): the ops the biome of q has there instead
        const drawOps = (key, imgs, ops, c, r, pack, li, as, allowed = null) => {
            let cv = pack.water !== false && fade(key, 1, 1, pack, c, r + ops[0][3], (g, q) => paintOps(g, q, as(q), c, r, li), allowed);
            if (!cv && !ops[0][3] && softPatches(pack) && ops[0][0] >= 0 && ready(pack) && (cv = this._mixed.get(ops[0])) === undefined) {
                const share = this._patchShare(c, r, li, pack);
                cv = null;
                // (where it is one ground all over, and the plan says so too, the plain ops do)
                if (typeof share !== 'boolean' || share !== ops.some(isPatch) || (li < 0 && share && (ops[1][1] !== F0[0] || ops[1][2] !== F0[1]))) {
                    const [m, g] = canvas(T, T);
                    paintOps(g, pack, ops, c, r, li);
                    cv = m;
                }
                this._mixed.set(ops[0], cv);
            }
            if (cv) put(cv, c, r + ops[0][3]);
            else for (const op of ops) draw(imgs, op, c, r, pack);
        };
        const rocky = (pack) => (q) => natural(q) && natural(pack);
        // the water's picture now: `pic` of WATER_PICS, step pic % WATER_STEPS on the way from its frame to the next. shoreAt, openAt: where on their sheets
        const pic = Math.floor(totalTime / WATER_FRAME_SECONDS * WATER_STEPS) % WATER_PICS, frame = Math.floor(pic / WATER_STEPS);
        const shoreAt = (img, w) => [(w.pos[0] + frame * BLOB_SHEET_COLS) * T, w.pos[1] * T + (pic % WATER_STEPS) * (img.height / WATER_STEPS)];
        const openAt = (w) => [(w.variant + ((frame + w.start) % WATER_FRAMES) * WATER_VARIANTS) * T, (pic % WATER_STEPS) * T];
        let spare = 3;   // how many pictures of water between two biomes may be made in one frame of the game

        // ground (+ its water)
        for (let i = 0; i < cells.length; i += 3) {
            const c = cells[i],
                r = cells[i + 1],
                p = cells[i + 2],
                imgs = this._images(p.pack);
            if (!imgs) continue;
            drawOps(p.ground, imgs, p.ground, c, r, p.pack, -1, (q) => this._groundAs(c, r, q));
            if (p.beside) {
                let own = this._mixed.get(p);
                if (!own && (own = groundBeside(c, r, p.beside)) && ready(p.pack) && ready(this.plan(c + p.beside, r).pack)) this._mixed.set(p, own);
                if (own) put(own, c, r);
            }
            if (p.ice === undefined && p.pack.water !== false && this.info(c, r).lv === 0) p.ice = this._iceTile(c, r);
            if (p.ice) put(p.ice, c, r);
            const w = p.water;
            if (w && w.field !== undefined) {
                // the flowing field: the shore's own shape, filled with the field, its rim over it
                const wf = p.pack.waterField, sheet = this.loader.get(wf.sheet);
                const ff = Math.floor(totalTime / wf.seconds) % wf.frames;
                if (!sheet) continue;
                if (w.interior) ctx.drawImage(sheet, w.field * BLOB_TILE_PX, ff * BLOB_TILE_PX, BLOB_TILE_PX, BLOB_TILE_PX, px(c), py(r), pw(c), ph(r));
                else ctx.drawImage(this._fieldShore(imgs[SLOT.waterAnim], sheet, this.loader.get(wf.rim), w, frame, ff), 0, 0, BLOB_TILE_PX, BLOB_TILE_PX, px(c), py(r), pw(c), ph(r));
            } else if (w) {
                const paint = (g, q, x, y, tw, th) => {
                    const qi = this._images(q);
                    if (w.interior) {
                        // open water: hashed variant + hashed start frame, so it does not pulse in lockstep
                        g.drawImage(qi[SLOT.waterInterior], ...openAt(w), T, T, x, y, tw, th);
                        return;
                    }
                    // shore: every cell on the same frame so the wash lines up along the bank
                    const shore = qi[SLOT.waterAnim];
                    g.drawImage(shore, ...shoreAt(shore, w), T, T, x, y, tw, th);
                    // the bank in the ground's own dirt (groundTex), laid over every frame of the wash
                    const gt = q.groundTex ? this._groundTex(q) : null;
                    const bank = gt && this._bankTile(shore, w.pos, gt, c, r);
                    if (bank) g.drawImage(bank, 0, 0, T, T, x, y, tw, th);
                };
                // water over a border fades too, frame by frame
                let cv = null;
                if (p.pack.water !== false && this._weightsAt(c, r)) {
                    // (made as they come up, a few at a time: until its picture is made the cell shows the last it had)
                    const frames = w.frames || (w.frames = Array.from({ length: WATER_PICS }, () => ({})));
                    const made = this._mixed.get(frames[pic]);
                    if (made !== undefined || w.lastPic === undefined || spare > 0) {
                        if (made === undefined) spare--;
                        cv = fade(frames[pic], 1, 1, p.pack, c, r, (g, q) => paint(g, q, 0, 0, T, T));
                        if (cv) w.lastPic = pic;
                    } else cv = this._mixed.get(frames[w.lastPic]);
                }
                if (cv) ctx.drawImage(cv, 0, 0, T, T, px(c), py(r), pw(c), ph(r));
                else paint(ctx, p.pack, px(c), py(r), pw(c), ph(r));
            }
        }
        this._sea.render(cells, totalTime, (cv, sx, c, r) => ctx.drawImage(cv, sx, 0, T, T, px(c), py(r), pw(c), ph(r)));
        // underBack: the rock's back edge leaves a line open along the top of its cell, and its rounded corners a notch: the water behind it lies there, in its shadow
        const underBack = (c, r, [left, right], imgs, pack) => {
            const w = this.plan(c, r - 1).water, sea = !w && this._sea.shown(c, r - 1), kx = pw(c) / T, ky = ph(r) / T;
            const mix = w && w.frames && w.lastPic !== undefined && this._mixed.get(w.frames[w.lastPic]);
            const lay = (x, n, h) => {   // (the foot of the cell behind, once more)
                const to = [px(c) + x * kx, py(r), n * kx, h * ky];
                if (sea) ctx.drawImage(sea[0], sea[1] + x, T - h, n, h, ...to);
                else if (mix) ctx.drawImage(mix, x, T - h, n, h, ...to);
                else if (w && w.interior && w.field === undefined) { const [sx, sy] = openAt(w); ctx.drawImage(imgs[SLOT.waterInterior], sx + x, sy + T - h, n, h, ...to); }
                else if (w && w.pos && w.field === undefined) { const [sx, sy] = shoreAt(imgs[SLOT.waterAnim], w); ctx.drawImage(imgs[SLOT.waterAnim], sx + x, sy + T - h, n, h, ...to); }
                else return;
                if (this.plan(c, r - 1).bluffShadow) { ctx.fillStyle = this._shadeOf(pack); ctx.fillRect(...to); }
            };
            lay(left ? NOTCH : 0, T - (left ? NOTCH : 0) - (right ? NOTCH : 0), 1);
            if (left) lay(0, NOTCH, NOTCH);
            if (right) lay(T - NOTCH, NOTCH, NOTCH);
        };
        // the bluffs over water: their shadow on it, their rock, and what laps at it
        for (let i = 0; i < cells.length; i += 3) {
            const p = cells[i + 2], imgs = p.bluffShadow && this._images(p.pack);
            if (!imgs) continue;
            if (!p.shadowOff) { draw(imgs, p.bluffShadow, cells[i], cells[i + 1], p.pack); continue; }
            let own = this._mixed.get(p.bluffShadow);
            if (!own) {
                const [m, g] = canvas(T, T);
                draw(imgs, p.bluffShadow, cells[i], cells[i + 1], p.pack, [g, 0, 0, T, T]);
                this._shadeInk = this._shadeOf(p.pack, true);
                this._trimShadow(g, p.shadowOff);
                own = m;
                if (ready(p.pack)) this._mixed.set(p.bluffShadow, own);
            }
            put(own, cells[i], cells[i + 1]);
        }
        for (let i = 0; i < cells.length; i += 3) {
            const c = cells[i], r = cells[i + 1], p = cells[i + 2], imgs = p.bluff && this._images(p.pack);
            if (!imgs) continue;
            const { face, cell, back } = p.bluff;
            if (back) underBack(c, r, back, imgs, p.pack);
            if (face) {
                const cv = fade(face, 1, 1, p.pack, c, r + 1, (g, q) => paintFace(g, q, face, c, r), rocky(p.pack));
                if (cv) put(cv, c, r + 1);
                else if (!face.runs) draw(imgs, face[0], c, r, p.pack);
                else {
                    let own = this._mixed.get(face.runs);
                    if (!own) {
                        const [m, g] = canvas(T, T);
                        paintFace(g, p.pack, face, c, r);
                        own = m;
                        if (ready(p.pack)) this._mixed.set(face.runs, own);
                    }
                    put(own, c, r + 1);
                }
            }
            const cv = fade(cell, 1, 1, p.pack, c, r, (g, q) => paintBluff(g, q, cell, c, r), rocky(p.pack));
            if (cv) { put(cv, c, r); continue; }
            let own = this._mixed.get(cell);
            if (!own) {
                const [m, g] = canvas(T, T);
                paintBluff(g, p.pack, cell, c, r);
                own = m;
                if (ready(p.pack)) this._mixed.set(cell, own);
            }
            put(own, c, r);
        }
        for (let i = 0; i < cells.length; i += 3) if (cells[i + 2].lap) this._drawLap(ctx, cells[i], cells[i + 1], cells[i + 2].lap, totalTime, px, py, pw, ph);
        if (groundOnly) return;   // (the low ground beneath a natural bridge: bridgeRenderer.js)
        // the dark at the foot of a sheer wall
        for (let i = 0; i < cells.length; i += 3) {
            const c = cells[i], r = cells[i + 1], p = cells[i + 2], t = this._wm.terrain;
            if (p.gloom === undefined) p.gloom = !this.info(c, r).lv && t && t.nearSheer && t.nearSheer(c, r) ? this._gloomTile(c, r) : null;
            if (p.gloom) put(p.gloom, c, r);
        }
        // cliff levels, lowest first
        for (let li = 0; li < this._levels; li++) {
            for (let pass = 0; pass < 3; pass++) {
                // 0 shadows, 1 wall/ext/floor/overlay, 2 strip fix
                for (let i = 0; i < cells.length; i += 3) {
                    const p = cells[i + 2],
                        lp = p.levels && p.levels[li];
                    if (!lp) continue;
                    const imgs = this._images(p.pack);
                    if (!imgs) continue;
                    const c = cells[i],
                        r = cells[i + 1];
                    if (pass === 0) {
                        if (lp.shadow) draw(imgs, lp.shadow, c, r, p.pack);
                    } else if (pass === 1) {
                        if (lp.face) {
                            for (const down of lp.face.foot ? [1, 0] : [0]) { const t = this._sheerTile(p.pack, c, lp.face, down); if (t) put(t, c, r + down); }
                            continue;
                        }
                        if (!lp.cell) continue;
                        // the face hanging into the cell below, then the cell itself (rock, floor and the patch of dirt on it, as one)
                        const face = lp.cell.find((op) => op[3] === 1);
                        if (face) drawOps(face, imgs, [face], c, r, p.pack, li, () => [face], rocky(p.pack));
                        const base = lp.cell.filter((op) => op !== face && op[0] !== SLOT.onLevel);
                        drawOps(lp.cell, imgs, face ? lp.cell.filter((op) => op !== face) : lp.cell, c, r, p.pack, li, (q) => { const o = this._patchAs(c, r, li, q); return o ? [...base, o] : base; }, rocky(p.pack));
                    } else if (lp.strip && !softPatches(p.pack)) {
                        const cv = natural(p.pack) && p.pack.water !== false && fade(lp, 1, 1, p.pack, c, r, (g, q) => draw(this._images(q), this._stripAs(c, r, li, q), c, r, q, [g, 0, 0, T, T]), natural);
                        if (cv) put(cv, c, r);
                        else if (lp.fix) draw(imgs, lp.fix, c, r, p.pack);
                    }
                }
            }
        }

        // what hangs and grows on the rock (a pack's `cliffDress`)
        this._drawDress(ctx, c0 - 1, r0 - 2, c1 + 1, r1, px, py, T);   // (a piece hangs up to two rows below its own cell)

        // the light on the top of a sheer wall
        for (let i = 0; i < cells.length; i += 3) {
            const c = cells[i], r = cells[i + 1], s = cells[i + 2].pack.sheer;
            if (s && s.top && this.info(c, r).lv === this._levels) { ctx.fillStyle = s.top; ctx.fillRect(px(c), py(r), pw(c), ph(r)); }
        }

        // stairs / ramps: whole pieces (2-3 cells wide, 2 tall) drawn over the cliff tiles they are cut into. TerrainGenerator.getStairAt says where.
        const terrain = worldManager.terrain;
        if (terrain && terrain.getStairAt) {
            const seen = new Set();
            for (let r = r0 - 2; r < r1 + 2; r++)
                for (let c = c0 - 3; c < c1 + 3; c++) {
                    const st = terrain.getStairAt(c, r);
                    if (!st || seen.has(st.id)) continue;
                    seen.add(st.id);
                    const pack = this._pack(st.ox, st.oy);
                    const imgs = pack && this._images(pack);
                    const sheet = imgs && imgs[SLOT.cliffStairs];
                    const rects = (pack.stairRects || STAIR_RECTS)[st.kind];
                    const rect = rects && rects[st.style % rects.length];
                    if (!sheet || !rect) continue;
                    const paint = (g, q, x, y, w, h) => {
                        const gt = q.groundTex && this._groundTex(q), sh = this._images(q)[SLOT.cliffStairs];
                        const tile = gt && this._stairTile(sh, rect, gt, st.ox * T, st.oy * T, st.kind);
                        if (tile) g.drawImage(tile, 0, 0, rect[2], rect[3], x, y, w, h);
                        else g.drawImage(sh, rect[0], rect[1], rect[2], rect[3], x, y, w, h);
                    };
                    const x = px(st.ox), y = py(st.oy), w = px(st.ox + rect[2] / T) - x, h = py(st.oy + rect[3] / T) - y;
                    const cv = natural(pack) && !pack.stairRects && pack.water !== false
                        && fade(st, Math.ceil(rect[2] / T), Math.ceil(rect[3] / T), pack, st.ox, st.oy, (g, q) => paint(g, q, 0, 0, rect[2], rect[3]), (q) => natural(q) && !q.stairRects);
                    if (cv) ctx.drawImage(cv, 0, 0, rect[2], rect[3], x, y, w, h);
                    else paint(ctx, pack, x, y, w, h);
                }
        }

        // floor litter (a pack's `litter`): small pixel decals over whole, flat ground, picked by the cell's place so they never shift or shimmer
        this._drawLitter(ctx, cells, px, py, pw, ph);

        // depth shade (caves): a pack with `depthShade: { from: N, step: a, max: m, color: 'r,g,b' }` darkens a cell by `step` per layer below LAYER_N,
        // so the ledges of a cave get darker the deeper they are (the floor in the middle is the darkest)
        for (let i = 0; i < cells.length; i += 3) {
            const c = cells[i], r = cells[i + 1];
            const tint = cells[i + 2].pack.depthShade && this.depthTint(cells[i + 2].pack, this.info(c, r).lv);
            if (!tint) continue;
            ctx.fillStyle = tint;
            ctx.fillRect(px(c), py(r), pw(c), ph(r));
        }
    }

    /* a cell of a sheer wall's face (pack.sheer), or (down) of its foot, which hangs over the cell below: its ends are drawn with a dark line and a bright one */
    _sheerTile(pack, c, { row, west, east }, down) {
        const T = BLOB_TILE_PX, img = this.loader.get(pack.sheer.tex);
        if (!img || !img.width) return null;
        const n = img.width / T, at = ((c % n) + n) % n, key = pack.sheer.tex + at + ',' + (row + down) + (west ? 'w' : '') + (east ? 'e' : '');
        this._sheers = this._sheers || new Map();
        let cv = this._sheers.get(key);
        if (cv) return cv;
        cv = document.createElement('canvas');
        cv.width = cv.height = T;
        const g = cv.getContext('2d');
        g.drawImage(img, at * T, (row + down + 1) * T, T, T, 0, 0, T, T);
        g.globalCompositeOperation = 'source-atop';
        for (const [on, x, dir] of [[west, 0, 1], [east, T - 1, -1]]) if (on) {
            g.fillStyle = 'rgba(6,14,22,0.95)'; g.fillRect(x, 0, 1, T);
            g.fillStyle = dir > 0 ? 'rgba(190,232,230,0.55)' : 'rgba(6,14,22,0.45)'; g.fillRect(dir > 0 ? 1 : T - 4, 0, dir > 0 ? 2 : 3, T);
        }
        this._sheers.set(key, cv);
        return cv;
    }
    /* the dark about the foot of a sheer wall, over a cell of the low ground: deepest right beside it, gone FAR cells off. Null where there is none */
    _gloomTile(c, r) {
        const T = BLOB_TILE_PX, FAR = 4.5, N = 9, near = [];
        let gloom = null;
        for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const q = this._pack(c + x, r + y); if (q && q.sheer && this.info(c + x, r + y).lv) { near.push([x, y]); gloom = q.sheer.gloom; } }
        if (!near.length) return null;
        const v = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => {
            let d = FAR;
            for (const [a, b] of near) d = Math.min(d, Math.hypot(Math.max(a - x, x - a - 1, 0), Math.max(b - y, y - b - 1.8, 0)));
            return Math.round(N * Math.pow(1 - d / FAR, 1.4));
        });
        if (!v.some(Boolean)) return null;
        const key = v.join();
        this._glooms = this._glooms || new Map();
        let cv = this._glooms.get(key);
        if (cv) return cv;
        cv = document.createElement('canvas');
        cv.width = cv.height = T;
        const g = cv.getContext('2d'), img = g.createImageData(T, T), [R, G, B] = gloom.split(',').map(Number);
        for (let y = 0, k = 0; y < T; y++) for (let x = 0; x < T; x++, k += 4) {
            const u = (x + 0.5) / T, w = (y + 0.5) / T;
            img.data[k] = R; img.data[k + 1] = G; img.data[k + 2] = B;
            img.data[k + 3] = 150 / N * ((v[0] * (1 - u) + v[1] * u) * (1 - w) + (v[2] * (1 - u) + v[3] * u) * w);
        }
        g.putImageData(img, 0, 0);
        this._glooms.set(key, cv);
        return cv;
    }
    /* the colour of the cliffs' shadows in a pack's sheet (flat: one colour and alpha all over) */
    _shadeOf(pack, ink = false) {
        const img = this.loader.get(pack.cliffShadow);
        this._shades = this._shades || new Map();
        let v = this._shades.get(img);
        if (!v) {
            v = [0, 0, 0, 0];
            if (!img || !img.width) return ink ? v : 'rgba(0,0,0,0)';
            const cv = document.createElement('canvas');
            cv.width = img.width; cv.height = img.height;
            const g = cv.getContext('2d');
            g.drawImage(img, 0, 0);
            const d = g.getImageData(0, 0, img.width, img.height).data;
            for (let i = 3; i < d.length; i += 4) if (d[i]) { v = [d[i - 3], d[i - 2], d[i - 1], d[i]]; break; }
            this._shades.set(img, v);
        }
        return ink ? v : `rgba(${v[0]},${v[1]},${v[2]},${(v[3] / 255).toFixed(3)})`;
    }
    /* the shadow of a bluff over water, less what _planBluff says is not shaded: about the ends of the rock each pixel is shaded by how near that is and how high it stands there */
    _trimShadow(g, { bank, edges }) {
        const T = BLOB_TILE_PX, img = g.getImageData(0, 0, T, T), d = img.data, ink = edges && this._shadeInk;
        for (let y = 0, k = 0; y < T; y++) for (let x = 0; x < T; x++, k += 4) {
            let on = d[k + 3] > 0;
            if (edges) {
                let whole = 0, by = -1, shaded = false;
                for (const [side, a, b, one, two] of edges) {
                    const v = side & 1, along = (v ? y - b * T : x - a * T) + 0.5, q = Math.max(0, Math.min(T, along)), out = (v ? x : y) + 0.5 - ((v ? a : b) + (side === 1 || side === 2 ? 1 : 0)) * T;
                    const ua = one ? (one[0] * T + q) / (one[1] * T) : 1, ub = two ? (two[0] * T + T - q) / (two[1] * T) : 1, u = Math.min(1, ua, ub), low = u < 1 && (ua < ub ? one : two)[2];
                    let off = side === 0 || side === 3 ? -out : out;
                    if (off < -1) continue;   // (behind it)
                    if (side === 2) off = Math.max(0, off - (low ? FOOT : FOOT * Math.min(1, 2.6 * u)) - 4 * u);
                    const far = Math.hypot(along - q, off);
                    if (far <= SHADE * Math.pow(u, 0.6) && u > 0) shaded = true;
                    if (u === 1 && far <= 1.45 * SHADE && by !== side) { whole++; by = side; }
                }
                on = shaded || (on && whole > 1);   // (in the crook of two edges it is rounded off, as every cliff's is)
            }
            if (on && (y < bank[0] || x >= T - bank[1] || y >= T - bank[2] || x < bank[3])) on = false;
            if (!on) d[k + 3] = 0;
            else if (ink && !d[k + 3]) { d[k] = ink[0]; d[k + 1] = ink[1]; d[k + 2] = ink[2]; d[k + 3] = ink[3]; }
        }
        g.putImageData(img, 0, 0);
    }
    /* A bluff's rock where it runs down to a slope of shore: what stands over a line falling, roughly, from its full height to nothing is taken out of the tile on `g`, so
       the ground (or the water at its foot) shows. runs: _planBluff's ends, corners: the corners where only the rock's inner corner shows, floor: the pixels of the tile's
       grass, null for the face that hangs in the cell below; over: what is over the line there is kept, not what is under it. */
    _runDown(g, c, r, runs, corners, floor, over = false) {
        const T = BLOB_TILE_PX, img = g.getImageData(0, 0, T, T), d = img.data, keep = new Uint8Array(T * T);
        // of each side, for each px along it: from where to where the rock reaches, in px down from the top of the bluff's own cell for a face, in from the water for the rest
        const spans = runs.map(([side, a, b]) => Array.from({ length: T }, (_, i) => {
            const ua = a ? (a[0] * T + i + 0.5) / (a[1] * T) : 1, ub = b ? (b[0] * T + T - i - 0.5) / (b[1] * T) : 1, u = Math.min(ua, ub), low = u < 1 && (ua < ub ? a : b)[2];
            if (u >= 1) return side === 2 ? [7, 2 * T] : [0, 14];
            const at = (side & 1 ? r : c) * T + i, line = side & 1 ? c : r;
            // (stones: steps some 5 to 9 px long, each at a height of its own)
            const rough = (7 * (valueNoise(Math.floor(at / 6 + 0.6 * valueNoise(at, line, 9, 6173)), line, 1, 6101) - 0.5) + 2 * (valueNoise(at, line, 2.5, 6131) - 0.5)) * Math.min(1, 5 * u, 5 * (1 - u));
            if (side !== 2 && a && !a[0] && i < 9 && runs.some((q) => q[0] === 2)) return [0, 0];   // (no higher than its own face)
            if (side !== 2) return [0, u < 0.07 ? 0 : 14 * Math.pow(u, 0.6) + 0.5 * rough];
            // a face: its foot stays on the water, but where the shore it comes to lies a face's height further up it comes up to that at the very last
            const foot = low || u > 0.38 ? 2 * T : T + 2 + FOOT * 2.6 * u, top = low ? T + FOOT : T + 1;
            return [top - (top - 7) * Math.pow(u, 0.72) - rough, foot];
        }));
        for (let y = 0, k = 0; y < T; y++) for (let x = 0; x < T; x++, k++) {
            for (let n = 0; n < runs.length && !keep[k]; n++) {
                const side = runs[n][0], v = side === 0 ? y : side === 1 ? T - 1 - x : side === 2 ? (floor ? y : y + T) : x, [from, to] = spans[n][side & 1 ? y : x];
                if (over ? v < from + 1 : v >= from && v < to) keep[k] = 1;
            }
            if (corners) for (const [dx, dy] of corners) if ((dx > 0 ? T - 1 - x : x) < 14 && (dy > 0 ? T - 1 - y : y) < 14) keep[k] = 1;
        }
        for (let y = 0, k = 0; y < T; y++) for (let x = 0; x < T; x++, k++) {
            if (!keep[k]) { d[k * 4 + 3] = 0; continue; }
            if (over || (floor && floor[k * 4 + 3] > 128)) continue;
            // the rock's dark outline along the line
            if ((x && !keep[k - 1]) || (x < T - 1 && !keep[k + 1]) || (y && !keep[k - T]) || (y < T - 1 && !keep[k + T])) { d[k * 4] = 44; d[k * 4 + 1] = 20; d[k * 4 + 2] = 22; }
        }
        g.putImageData(img, 0, 0);
    }
    /* the water at the foot of a bluff's face: a soft line of foam under the rock, that swells and thins along it */
    _drawLap(ctx, c, r, [from, to], time, px, py, pw, ph) {
        const T = BLOB_TILE_PX, x0 = px(c), y0 = py(r), kx = pw(c) / T, ky = ph(r) / T, step = Math.floor(time / 0.04) * 0.055;
        for (let x = from; x < T - to; x += 4) {
            const v = valueNoise(c * T + x, step, 9, 5171);
            if (v < 0.4) continue;
            ctx.fillStyle = `rgba(214,234,236,${(0.15 + 0.5 * (v - 0.4)).toFixed(2)})`;
            const l = Math.round(x0 + x * kx), t = Math.round(y0 + 27 * ky);
            ctx.fillRect(l, t, Math.round(x0 + (x + 4) * kx) - l, Math.round(y0 + 28 * ky) - t);
        }
    }

    /** the depth shade over a cell of cliff level `lv` (0: the low ground), as a colour; null for none */
    depthTint(pack, lv) {
        const ds = pack.depthShade;
        if (!ds) return null;
        const a = Math.min(ds.max !== undefined ? ds.max : 0.6, (ds.from - (lv > 0 ? lv + 2 : 2)) * ds.step);
        return a > 0 ? 'rgba(' + (ds.color || '0,0,8') + ',' + a + ')' : null;
    }

    /** The battlements to draw in front of things (packs with cliffFront), for the cells of `bounds` (and a row past it each way):
     *  [{ c, r, pos: [sheetCol, sheetRow], pack }]. MapRenderer sorts them with the objects and characters by the bottom of their cell. */
    frontPieces(worldManager, bounds, out = []) {
        this._sync(worldManager);
        for (let r = bounds.startRow - 1; r < bounds.endRow + 1; r++)
            for (let c = bounds.startCol; c < bounds.endCol; c++) {
                const p = this.plan(c, r);
                if (!p.pack || !p.pack.cliffFront || !p.levels) continue;
                if (this._stairCarved(c, r)) continue;   // a stair goes up through the parapet
                const terrain = this._wm && this._wm.terrain;
                if (terrain && terrain.coversFront && terrain.coversFront(c, r)) continue;   // a tower stands there (castleLayout's towers)
                for (const lp of p.levels) if (lp && lp.front) out.push({ c, r, pos: lp.front, pack: p.pack });
            }
        return out;
    }
    /** One battlement piece (from frontPieces), on screen: FRONT_RISE px above its cell to FRONT_H - FRONT_RISE px into it. */
    drawFront(ctx, piece, camX, camY, scale) {
        const img = this.loader.get(piece.pack.cliffFront);
        if (!img || !img.width) return;
        const TILE = this.config.TILE_SIZE, base = BLOB_SHEET_COLS * BLOB_TILE_PX;
        const nv = Math.max(1, Math.round(img.width / base));
        const sx = piece.pos[0] * BLOB_TILE_PX + (((piece.c & 3) + 4 * (piece.r & 1)) % nv) * base;
        const sy = piece.pos[1] * FRONT_H;
        const x0 = Math.floor((piece.c * TILE - camX) * scale), x1 = Math.floor(((piece.c + 1) * TILE - camX) * scale);
        const y0 = Math.floor((piece.r * TILE - FRONT_RISE - camY) * scale), y1 = Math.floor((piece.r * TILE - FRONT_RISE + FRONT_H - camY) * scale);
        ctx.drawImage(img, sx, sy, BLOB_TILE_PX, FRONT_H, x0, y0, x1 - x0, y1 - y0);
    }

    // true for a cell the stair there cuts out of the plateau (see `carve` in TerrainGenerator.getStairAt): only the cast shadow looks at this
    /* ---- floor litter ---------------------------------------------------------------------------------------------------------------
       A pack's `litter: { sheet, grass, dirt, patches: { grass: [..], dirt: [..] }, chance, patchChance }` breaks up a field of one texture: on the
       sheet, row 0 holds `grass` decals of a tile each (tufts, clover, wild flowers, leaves, pebbles, twigs, dry grass), row 1 `dirt` decals (pebbles,
       cracks, ripples, boot prints, straw, sprouts, damp spots) and rows 2-3 big soft patches of two tiles (darker, lighter or drier ground). A cell
       gets a decal with `chance` (a number, or { grass, dirt }) and a patch under it with `patchChance`, each nudged a few pixels off the grid. Only whole ground has litter: a cell
       whose eight neighbours are on its level, of its ground (grass or dirt) and its biome, with no water and no stair (nothing hangs over an edge).
       Pure decoration: nothing here is solid, and it is drawn before every object and character. */
    _litterKind(c, r, pack, p) {
        if (p && p.litterKind !== undefined) return p.litterKind;
        const here = this.info(c, r);
        let kind = null;
        if (!here.water && !here.sea && !(here.lv > 0 && (pack.levelTop === 'void' || (pack.voidFromLayer !== undefined && here.lv + 2 >= pack.voidFromLayer)))) {
            const lv = here.lv;
            const dirtFn = lv > 0 ? this._dirtFn(pack) : null;
            const dirtAt = (x, y) => (lv === 0 ? this.info(x, y).dirt : dirtFn(x, y, lv - 1));
            const d = dirtAt(c, r);
            const terrain = this._wm.terrain;
            let whole = !(terrain && terrain.getStairAt && terrain.getStairAt(c, r));
            for (let dy = -1; dy <= 1 && whole; dy++) {
                for (let dx = -1; dx <= 1 && whole; dx++) {
                    if (!dx && !dy) continue;
                    const n = this.info(c + dx, r + dy);
                    if (n.water || n.sea || n.lv !== lv || this._pack(c + dx, r + dy) !== pack || dirtAt(c + dx, r + dy) !== d) whole = false;
                }
            }
            if (whole) kind = d ? 'dirt' : 'grass';
        }
        if (p) p.litterKind = kind;
        return kind;
    }
    _drawLitter(ctx, cells, px, py, pw, ph) {
        const T = BLOB_TILE_PX;
        const h = (c, r, s) => (Math.imul(c, 73856093) ^ Math.imul(r, 19349663) ^ Math.imul(s, 83492791)) >>> 0;
        // the patches first (under the decals), then the decals
        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < cells.length; i += 3) {
                const p = cells[i + 2], L = p.pack.litter;
                if (!L) continue;
                const img = this.loader.get(L.sheet);
                if (!img) continue;
                const c = cells[i], r = cells[i + 1];
                const kind = this._litterKind(c, r, p.pack, p);
                if (!kind) continue;
                const w = pw(c), k = w / T;
                if (pass === 0) {
                    const list = L.patches && L.patches[kind];
                    if (!list || !list.length || h(c, r, 5) % 1000 >= (L.patchChance || 0) * 1000) continue;
                    // a patch spans the cells round this one: they must be whole ground of the same kind too
                    let ok = true;
                    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1 && ok; dx++) if ((dx || dy) && this._litterKind(c + dx, r + dy, p.pack, this._plans.get((c + dx) * 4194304 + r + dy)) !== kind) ok = false;
                    if (!ok) continue;
                    const pi = list[h(c, r, 6) % list.length];
                    ctx.drawImage(img, pi * 2 * T, 2 * T, 2 * T, 2 * T, Math.round(px(c) - (T / 2) * k), Math.round(py(r) - (T / 2) * k), Math.round(2 * T * k), Math.round(2 * T * k));
                } else {
                    const n = L[kind];
                    const chance = typeof L.chance === 'object' ? (L.chance[kind] || 0) : (L.chance || 0);   // (per ground: a road has fewer whole cells)
                    if (!n || h(c, r, 1) % 1000 >= chance * 1000) continue;
                    const di = h(c, r, 2) % n;
                    const ox = ((h(c, r, 3) % 13) - 6) * k, oy = ((h(c, r, 4) % 13) - 6) * k;
                    ctx.drawImage(img, di * T, (kind === 'dirt' ? 1 : 0) * T, T, T, Math.round(px(c) + ox), Math.round(py(r) + oy), w, ph(r));
                }
            }
        }
    }

    /* ---- what hangs and grows on the rock -------------------------------------------------------------------------------------------
       A pack's `cliffDress: { sheet, hang, grow }`: grass and roots over the plains' cliffs, icicles in the snow, dripstone in a cave. The sheet
       (tools/art/cliffDress.py) has four narrow pieces that fit a face of one level, then four long ones for a face two levels tall (32 x 64 each), under them
       the same again a cell wider (64 x 64), and under those four small things that grow on the rock itself (32 x 32). Every piece hangs from the top of its cell.
       `hang` and `grow`: how many of the cells have one where it is thickest; it comes in stretches, with bare rock between them. Picked by the cell's place,
       so it never shifts; pure decoration, drawn before every object and character. */
    _faceAt(c, r, pack) {   // the south face whose lip is in this cell: its level, and whether it runs on down over a step; null: none, or one with a stair beside it. `under`: a taller face runs down over its lip
        const lv = this.info(c, r).lv, low = this.info(c, r + 1);
        if (!lv || low.lv >= lv || low.water || low.sea >= 0 || this._pack(c, r) !== pack || (pack.sheer && lv >= this._levels - 1)) return null;   // (one great wall has a picture of its own)
        const terrain = this._wm.terrain;
        if (terrain && terrain.getStairAt) for (let dy = 0; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) if (terrain.getStairAt(c + dx, r + dy)) return null;
        return { lv, under: this.info(c, r - 1).lv > lv, tall: low.lv > 0 && this.info(c, r + 2).lv < low.lv, bare: pack.levelTop === 'void' || (pack.voidFromLayer !== undefined && lv + 2 >= pack.voidFromLayer) };
    }
    _dressOf(c, r, pack) {
        const D = pack.cliffDress, face = this._faceAt(c, r, pack);
        if (!face) return null;
        const roll = (s) => cellHash(c, r, s) % 1000 / 1000, same = (x) => { const f = this._faceAt(x, r, pack); return !!f && f.lv === face.lv && f.tall === face.tall && f.under === face.under; };
        const thick = face.under ? 0 : Math.max(0, Math.min(1, (valueNoise(c, r, 5.5, 7103) - 0.3) * 2.4)), y = face.bare || face.under ? 2 : 11 + cellHash(c, r, 7109) % 4;
        // pairs of cells for the wide pieces, begun on another column in every row
        const pair = (c + cellHash(0, r, 7121)) & 1 ? c - 1 : c, wide = cellHash(pair, r, 7127) % 1000 / 1000 < 0.42 && same(pair) && same(pair + 1);
        const piece = (s) => cellHash(c, r, s) % 4 + (face.tall && roll(s + 1) < 0.75 ? 4 : 0);
        const out = [];
        if (wide) { if (pair === c && roll(7129) < D.hang * thick) out.push([piece(7151) * 2 * 32, 64, 64, 64, 0, y]); }
        else if (roll(7129) < D.hang * thick * 0.8) out.push([piece(7151) * 32, 0, 32, 64, (roll(7177) * 9 | 0) - 4, y]);
        if (!out.length && !(wide && pair !== c) && roll(7187) < D.grow) out.push([cellHash(c, r, 7193) % 4 * 32, 128, 32, 32, (roll(7207) * 11 | 0) - 5, y + 6 + cellHash(c, r, 7211) % (face.tall ? 30 : 11)]);
        // (nothing sticks out past the end of the rock)
        for (const o of out) if (o[2] === 32) { if (o[4] < 0 && !same(c - 1)) o[4] = 0; if (o[4] > 0 && !same(c + 1)) o[4] = 0; }
        return out.length ? out : null;
    }
    _drawDress(ctx, c0, r0, c1, r1, px, py, T) {
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
            const p = this.plan(c, r), D = p.pack && p.pack.cliffDress;
            if (!D || !p.levels) continue;
            if (p.dress === undefined) p.dress = this._dressOf(c, r, p.pack);
            const img = p.dress && this.loader.get(D.sheet);
            if (!img) continue;
            const x = px(c), y = py(r), k = (px(c + 4) - x) / (4 * T);
            for (const [sx, sy, w, h, dx, dy] of p.dress) ctx.drawImage(img, sx, sy, w, h, Math.round(x + dx * k), Math.round(y + dy * k), Math.round(w * k), Math.round(h * k));
        }
    }

    _stairCarved(x, y) {
        const terrain = this._wm && this._wm.terrain;
        if (!terrain || !terrain.getStairAt) return false;
        const st = terrain.getStairAt(x, y);
        const k = st && st.carve;
        return !!k && x >= k[0] && x < k[0] + k[2] && y >= k[1] && y < k[1] + k[3];
    }

    _dirtFn(pack) {
        let f = this._dirtFns.get(pack);
        if (!f) {
            const natural = makeLevelDirt(pack.levelDirt, this._wm.seed), wm = this._wm;
            // the streets a village lays on a cliff level (WorldManager.isLevelPath) are dirt too
            // (none about a natural bridge: its deck is bare rock and plain ground)
            const spans = wm._bridges && wm._bridges(), bare = (x, y) => !!spans && spans.passesIn(x - 2, y, x + 2, y).length > 0;
            f = (x, y, li) => (wm.isLevelPath && wm.isLevelPath(x, y)) || (natural(x, y, li) && !bare(x, y));
            this._dirtFns.set(pack, f);
        }
        return f;
    }

    /* what is known of these cells is worked out anew */
    _forget(c0, r0, c1, r1) {
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
            const key = c * 4194304 + r;
            this._sea.forget(c, r);
            for (const m of [this._plans, this._infos, this._members, this._weights, this._bares, this._ices, ...this._dirtAs.values()]) m.delete(key);
            for (const m of this._patches.values()) for (let li = 0; li <= this._levels; li++) m.delete(key * 16 + li);
        }
    }
    /* draw something as if there were nothing beneath the bridges near these cells: their decks' own ground (bridgeRenderer.js); `plain`: and no path either */
    atopBridges(c0, r0, c1, r1, draw, plain = false) {
        this._atop = true; this._plain = plain; this._forget(c0, r0, c1, r1);
        try { draw(); } finally { this._atop = this._plain = false; this._forget(c0, r0, c1, r1); }
    }

    /* draw something as if a bridge that runs north and south were not there */
    withoutBridge(pass, draw) {
        const box = [pass.c0 - 6, pass.top - 6, pass.c1 + 6, pass.r1 + 6];
        this._gone = pass; this._forget(...box);
        try { draw(); } finally { this._gone = null; this._forget(...box); }
    }

    /* how deep someone stands in the shallows of the sea whose tile's top left is at (x, y), in cells: 0 on dry land to WADE px; a step takes them in or out gradually */
    wading(x, y) {
        if (!this._wm) return 0;
        const c = Math.floor(x), r = Math.floor(y), u = x - c, v = y - r, at = (i, j) => (this.info(i, j).sea ? 1 : 0);
        const wet = (at(c, r) * (1 - u) + (u ? at(c + 1, r) * u : 0)) * (1 - v) + (v ? (at(c, r + 1) * (1 - u) + (u ? at(c + 1, r + 1) * u : 0)) * v : 0);
        return Math.round(WADE * Math.max(0, wet - 0.25) / 0.75);
    }

    // Drop cached plans when the world changes (new WorldManager / interior swap, or a structure rewrote tiles).
    _sync(worldManager) {
        const terrain = worldManager.terrain;
        const version = (terrain && terrain.overrideVersion) || 0;
        // a structure built somewhere near: only what is drawn from the cells about it is made anew
        const box = worldManager === this._wm && version !== this._version && terrain.changesSince ? terrain.changesSince(this._version) : null;
        if (box && (box[2] - box[0] + 17) * (box[3] - box[1] + 17) < 20000) {
            this._version = version;
            this._forget(box[0] - 8, box[1] - 8, box[2] + 8, box[3] + 8);
        }
        if (worldManager !== this._wm || version !== this._version || this._plans.size > 80000) {
            this._wm = worldManager;
            this._version = version;
            this._plans.clear();
            this._infos.clear();
            this._sea.forget();
            this._members.clear();
            this._weights.clear(); this._bares.clear();
            this._dirtAs.clear();
            this._patches.clear();
            this._ices.clear();
            this._mixed = new WeakMap();
            this._dirtFns.clear();
        }
    }
}
