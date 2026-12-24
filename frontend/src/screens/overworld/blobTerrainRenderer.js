// BlobTerrainRenderer - draws the ground and cliff levels of a biome from the nine generated blob-47 tilesets.
//
// A biome opts in with `blobTileset` in its definition (see biomeDefinitions.js). Cells of biomes without one are not drawn here.
//
// Pack options besides the nine image keys:
//   levelDirt  { scale, threshold } | function | null   dirt patches on the cliff levels (visual only)
//   water      false for packs without water (interiors): LAYER_0 cells are filled with `voidColor` instead of water and no water
//              sheets are needed
//   voidColor  CSS colour of the void (default '#000')
//   blendPriority  number (default 0): at a border between two biomes, the one with the higher number spreads its ground over the line with a
//              wavy edge (ties go by sheet name). Every outdoor biome blends with every other on its own; this only picks the side (see _planBlend).
//   levelTop   'void' for interiors: the top of a cliff level (the roof of a wall) is void instead of floor, so only the wall face
//              (wall + ext) is drawn on those cells
//   cliffVoid  an image key: that void cut to each wall tile (laid out like cliffWall), so the void fills only the hollow inside the wall's rim and
//              the floor under the wall shows past its ragged edge and rounded inner corners; without it a wall's cell is filled with void whole
//   cliffFront an image key: battlements (a castle's walls). Over every south face, a parapet piece FRONT_H px tall that rises FRONT_RISE px
//              above its cell, drawn not with the terrain but sorted with the map objects and characters (frontPieces / drawFront), so it
//              hides the legs of whoever walks the wall behind it and is hidden by whoever stands in front of the wall. Not over a stair's cells.
//   fullCliffFloor true: the cliff floor sheet has a tile for a cell walled in on every side (mask 255), used in place of the ground's tile
//   stackShadows true: a level that stands on the last row of the level under it (a two-tall wall over its step) casts its shadow past that row
//                    onto the ground, so the shadow is as long as the face is tall
//   cliffExtStep: a sheet like cliffExt with no foot, used where a level's face hangs over a one-row step of the level beneath, so the two faces
//                    read as one taller wall
//   hashVariants true: the cliff sheets' variants are picked by a hash of the cell (not on a 4 x 2 beat), so rare variants (a castle's cracked
//                    stones) turn up anywhere along a wall
//   plainVariants n: with hashVariants, where terrain.plainWallAt(col, row) only the first n variants (the plain ones) are drawn
//   (terrain.coversFront(col, row), if the terrain has it: true where something stands over a wall's battlements, a castle's tower)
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
        this._imgCache = new Map(); // pack -> [9 images] once all are loaded
        this._gtCache = new Map();  // pack -> its ground textures, lifted (groundTex)
        this._sheetPx = new WeakMap(); // image -> its pixels
        this._texTiles = new Map();  // a floor tile with its ground drawn from a texture, by tile and place (_texTile)
        this._dirtFns = new Map(); // pack -> (col,row,level) -> bool, built from the pack's levelDirt settings and the world seed
    }

    // ---- what a cell is ----------------------------------------------------------------------------------------------------------
    // { lv: how many cliff levels the cell is on (0 = ground), dirt: ground secondary floor (dirt, and the bed under water), water }
    // Overridable, so tests can feed it a map that is not a worldManager.
    info(col, row) {
        const key = col * 4194304 + row;
        let i = this._infos.get(key);
        if (i) return i;
        const id = this._wm.getTileAt(col, row),
            T = this.TILES;
        const lv = this._lvById.get(id) || 0;
        // Ground that meets water (any of the 8 neighbours) is always the secondary floor, whatever the terrain says.
        let dirt = lv === 0 && (id === T.LAYER_0 || id === T.LAYER_1);
        if (lv === 0 && !dirt && (this._pack(col, row) || {}).water !== false) {
            for (let dy = -1; dy <= 1 && !dirt; dy++)
                for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this._wm.getTileAt(col + dx, row + dy) === T.LAYER_0) dirt = true;
        }
        i = { lv, dirt, water: lv === 0 && id === T.LAYER_0 };
        this._infos.set(key, i);
        return i;
    }
    _isRiverWater(col, row) {
        const terrain = this._wm.terrain;
        return !!(terrain && terrain.isRiverCell && this._wm.getTileAt(col, row) === this.TILES.LAYER_0 && terrain.isRiverCell(col, row));
    }
    _pack(col, row) {
        let b = this._wm.getBiomeAt(col, row);
        // a river runs between two biomes: all of its water is drawn in one style, instead of changing colour down the middle at the border
        if (b && this._isRiverWater(col, row)) b = this._wm.terrain.getRiverBiome();
        return (b && b.blobTileset) || null;
    }
    // The pack whose ground a river cell lies on: the bank beside it. The water is one style all along the river, but the bed that shows
    // under the shore wash (the fringe along the bank) is the dirt of the biome the bank belongs to, so the edge matches the land it
    // borders and not the biome on the far side of the river. Open water (no bank within a cell) hides its bed, so it keeps the river's own pack.
    _bankPack(col, row) {
        const T = this.TILES;
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            if (this._wm.getTileAt(col + dx, row + dy) === T.LAYER_0) continue;
            const b = this._wm.getBiomeAt(col + dx, row + dy);
            if (b && b.blobTileset && b.blobTileset.water !== false) return b.blobTileset;
        }
        return null;
    }

    /* Biome borders: where two biomes' ground meets, the edge is wavy like the dirt / grass edge inside a biome instead of a straight cut along the cells.
       One side of the border (the biome that ranks lower, see _blendRank) lays the neighbouring biome's ground under its border cells and cuts its own
       ground to the blob-47 shape of the cells around it that are its own biome. The shape is the alpha of the pack's own secondary-floor sheet: the
       same wave its dirt patches have. Nothing here is per biome: any biome with a blobTileset (and water, i.e. an outdoor one) blends with any other.
       A biome can set `blendPriority` in its blobTileset to choose which side's ground spreads over the line (higher spreads into lower). */
    _blendRank(pack) {
        return [pack.blendPriority ?? 0, String(pack.primaryFloor || '')];
    }
    _outranks(a, b) {
        const ra = this._blendRank(a), rb = this._blendRank(b);
        return ra[0] !== rb[0] ? ra[0] > rb[0] : ra[1] > rb[1];
    }
    _planBlend(x, y, pack) {
        const counts = new Map();
        const same = (a, b) => {
            if (this.info(a, b).water) return true;   // water keeps its own shore; it is not a biome edge
            const q = this._pack(a, b);
            if (!q || q === pack || q.water === false) return true;
            counts.set(q, (counts.get(q) || 0) + 1);
            return false;
        };
        const bm = neighbourMask(same, x, y);
        if (bm === 255 && counts.size === 0) return null;
        // the neighbouring biome with most cells around this one (a tie goes to the higher rank)
        let under = null, best = -1;
        for (const [q, n] of counts) if (n > best || (n === best && this._outranks(q, under))) { under = q; best = n; }
        if (!under || !this._outranks(under, pack)) return null;
        // its ground as it lies beside this cell: dirt if most of its cells next to this one are dirt
        let dirt = 0, all = 0;
        for (const [, dx, dy] of OFFS8) {
            if (this._pack(x + dx, y + dy) !== under || this.info(x + dx, y + dy).water) continue;
            all++;
            if (this.info(x + dx, y + dy).dirt) dirt++;
        }
        const full = SHEET_POS[255];
        return { under, underOp: [dirt * 2 > all ? SLOT.secondary : SLOT.primary, full[0], full[1], 0], mask: SHEET_POS[bm], canvas: null };
    }

    /** True when this renderer draws the terrain of the cell (so MapRenderer must not draw its own tiles / wall faces there). */
    coversCell(col, row) {
        const p = this._plans.get(col * 4194304 + row);
        return !!(p && p.pack);
    }

    // ---- planning -----------------------------------------------------------------------------------------------------------------
    // Op = [slot, sheetCol, sheetRow, rowOffset]; rowOffset 1 draws into the cell below (the cliff face "ext" tile).
    plan(col, row) {
        const key = col * 4194304 + row;
        let p = this._plans.get(key);
        if (p) return p;
        const pack = this._pack(col, row);
        p = { pack, groundPack: null, ground: null, water: null, levels: null };
        this._plans.set(key, p);
        if (!pack) return p;
        if (this._isRiverWater(col, row)) p.groundPack = this._bankPack(col, row);

        const lv = (x, y) => this.info(x, y).lv;
        const inLevel = (li) => (x, y) => lv(x, y) > li;
        const noWater = pack.water === false;
        // levelTop 'void': every cliff level has a void top. voidFromLayer N: only LAYER_N and up do (a cave's rim, while its ledges keep their floor).
        const voidAt = (li) => pack.levelTop === 'void' || (pack.voidFromLayer !== undefined && li + 3 >= pack.voidFromLayer);
        const gd = noWater
            ? (x, y) => {
                  const i = this.info(x, y);
                  return i.dirt && !i.water;
              }
            : (x, y) => this.info(x, y).dirt;
        const pos = (bm) => SHEET_POS[bm];
        const x = col,
            y = row;

        // ---------- ground ----------
        const above0 = inLevel(0);
        const cov0 = (a, b) => above0(a, b) || (above0(a, b - 1) && !above0(a, b)); // level 1's cells + the face hanging below them
        const groundEff = (a, b) => gd(a, b) || cov0(a, b); // dirt runs on under the rock
        const full = pos(255);
        const ground = [[SLOT.primary, full[0], full[1], 0]];
        if (gd(x, y)) {
            // at a biome border the patch runs on to the line, where the two grounds are blended (_planBlend), with no rim of its own ground between
            const beyond = (a, b) => { if (noWater) return false; const q = this._pack(a, b); return !!q && q !== pack && q.water !== false && !this.info(a, b).water; };
            const t = pos(neighbourMask((a, b) => groundEff(a, b) || beyond(a, b), x, y));
            ground.push([SLOT.secondary, t[0], t[1], 0]);
        }
        // The cell under a hanging face shows only its bottom rows; if its texture differs from the cell below it, take the
        // texture of the cell below (the whole cell: the rock's lower edge has notches).
        if (!above0(x, y) && above0(x, y - 1)) {
            const want = gd(x, y + 1);
            if (want !== gd(x, y)) {
                if (want) ground.push([SLOT.secondary, full[0], full[1], 0]);
                else {
                    ground.length = 0;
                    ground.push([SLOT.primary, full[0], full[1], 0]);
                }
            }
        }
        p.ground = ground;

        // ---------- ground water (or void) ----------
        if (noWater) {
            if (this.info(x, y).water) p.ground = [[SLOT.void, 0, 0, 0]];
        } else if (this.info(x, y).water) {
            const bm = neighbourMask((a, b) => this.info(a, b).water, x, y);
            // a pack whose water is one flowing field (the halls' lava, `waterField`): every cell shows the tile of the field its place asks for
            const wf = pack.waterField, n = wf && wf.tiles;
            const tile = wf ? (((x % n) + n) % n) + n * (((y % n) + n) % n) : 0;
            if (wf) p.water = bm === 255 ? { interior: true, field: tile } : { interior: false, pos: pos(bm), field: tile };
            else if (bm === 255)
                p.water = { interior: true, variant: cellHash(x, y, 1) % WATER_VARIANTS, start: cellHash(x, y, 2) % WATER_FRAMES };
            else p.water = { interior: false, pos: pos(bm) };
        }

        // ---------- biome border blend ----------
        if (!noWater && !p.water && !above0(x, y)) p.blend = this._planBlend(x, y, pack);

        // ---------- cliff levels ----------
        if (lv(x, y) > 0 || this._nearLevel(x, y)) {
            const levels = [];
            for (let li = 0; li < this._levels; li++) {
                const voidTop = voidAt(li);
                const get = inLevel(li);
                const lp = { shadow: null, cell: null, fix: null };
                let any = false;

                // shadow: raw (unreduced) neighbour mask + whether the cell itself is in the level. The cells a stair is cut out of count as NOT in
                // the level here, so the shadow wraps round the cliff the stair makes (its notch walls and the ends of the cliff beside it).
                // pack.stackShadows (a castle's walls, two levels tall over a narrow step): the step (a cell of a level beside the level above it) casts no
                // shadow of its own; it is counted in the level above, so the two-tall face (its face running on down over the step's) throws one shadow,
                // starting where the step's face ends on the ground, as a one-tall wall's starts under its own face (and no doubled bands beside it)
                const stack = pack.stackShadows;
                const above = stack && li + 1 < this._levels ? inLevel(li + 1) : null, lower = stack && li > 0 ? inLevel(li - 1) : null;
                const near8 = (f, a, b) => f(a - 1, b - 1) || f(a, b - 1) || f(a + 1, b - 1) || f(a - 1, b) || f(a + 1, b) || f(a - 1, b + 1) || f(a, b + 1) || f(a + 1, b + 1);
                // a step: a cell between the level above it and lower ground, both within a cell (the ledge at a wall's foot, not a yard beside it)
                const notGet = (a, b) => !get(a, b), notLower = (a, b) => !lower(a, b);
                const ownStep = (a, b) => above && !above(a, b) && near8(above, a, b) && near8(notGet, a, b);                // a step of this level
                const lowerStep = (a, b) => lower && lower(a, b) && !get(a, b) && near8(get, a, b) && near8(notLower, a, b);   // a step of the level below
                // (and a cell of the level above casts the shadow there, not this level too: one shadow on the ground, not two laid over each other)
                const sh = (a, b) => !this._stairCarved(a, b) && ((get(a, b) && !ownStep(a, b) && !(above && above(a, b))) || lowerStep(a, b));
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
                if (t && DRAW_CLIFF_SHADOWS && pack.shadows !== false) {
                    lp.shadow = [SLOT.cliffShadow, t[0], t[1], 0];
                    any = true;
                }

                const dirt0 = this._dirtFn(pack);
                // the floor of a south-open cell shows only its top rows above the rock, so it copies the cell above it
                const isDirt = (a, b) => (get(a, b) && !get(a, b + 1) && get(a, b - 1) ? dirt0(a, b - 1, li) : dirt0(a, b, li));
                const next = li + 1 < this._levels ? inLevel(li + 1) : null;
                const cov = next ? (a, b) => next(a, b) || (next(a, b - 1) && !next(a, b)) : () => false;
                const dirtEff = (a, b) => isDirt(a, b) || cov(a, b);

                if (get(x, y)) {
                    const bm = neighbourMask(get, x, y),
                        tp = pos(bm),
                        cell = [];
                    const open = bm !== 255;
                    if (open) {
                        cell.push([SLOT.cliffWall, tp[0], tp[1], 0]);
                        // the face hangs into the cell below; over a one-row step of the level beneath (pack.cliffExtStep), with no foot: it runs on down
                        // over the step's face, one taller wall
                        const onStep = pack.cliffExtStep && li > 0 && inLevel(li - 1)(x, y + 1) && !inLevel(li - 1)(x, y + 2);
                        if (!(bm & S)) cell.push([onStep ? SLOT.cliffExtStep : SLOT.cliffExt, tp[0], tp[1], 1]);
                    }
                    if (pack.cliffFront && open && !(bm & S)) lp.front = tp;   // the battlements over this south face (frontPieces)
                    if (voidTop) cell.unshift(open && pack.cliffVoid ? [SLOT.cliffVoid, tp[0], tp[1], 0] : [SLOT.void, 0, 0, 0]);
                    // a cell with the level on every side shows the ground's own tile, unless the pack's cliff floor has a tile for it (fullCliffFloor:
                    // a castle's wall-walk is flagstones all the way across, not grass)
                    // (terrain.fullCliffFloorAt, if the terrain has it, narrows that: a castle's yards and the cobbles before its gates, on the plateau's
                    // level, stand on the grass, so where their cobbles end the grass shows, not flagstones)
                    else cell.push(open || (pack.fullCliffFloor && !(this._wm.terrain && this._wm.terrain.fullCliffFloorAt && !this._wm.terrain.fullCliffFloorAt(x, y))) ? [SLOT.cliffFloor, tp[0], tp[1], 0] : [SLOT.primary, tp[0], tp[1], 0]);
                    if (!voidTop && isDirt(x, y)) {
                        const o = OVERLAY_TABLE[bm * 256 + dirtMask(bm, dirtEff, x, y)];
                        cell.push([SLOT.onLevel, o[0], o[1], 0]);
                    }
                    lp.cell = cell;
                    any = true;
                }
                // strip fix for the cells under the NEXT level's hanging faces (this level's floor, snapped to the cell below)
                if (!voidTop && next && !next(x, y) && next(x, y - 1)) {
                    const want = isDirt(x, y + 1);
                    if (want !== isDirt(x, y)) {
                        const o = OVERLAY_TABLE[255 * 256 + 255];
                        lp.fix = want ? [SLOT.onLevel, o[0], o[1], 0] : [SLOT.primary, full[0], full[1], 0];
                        any = true;
                    }
                }
                levels.push(any ? lp : null);
            }
            if (levels.some(Boolean)) p.levels = levels;
        }
        return p;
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
        const key = `${img.src || ''}|${op[0]}|${sx},${sy}|${ox},${oy}`;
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
        if (gt.soft && op[0] === SLOT.secondary) return this._softTile(tp, sx, sy, rp, rx, ry, kinds, gt, ox, oy, c, r, img.src || '');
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
            const np = this.plan(c + dx, r + dy), g = np.ground || [];
            if (np.pack !== gt.pack) { nine.push(null); continue; }   // (over a biome border the patch runs on to the line)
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
       left at world px wx, wy), in the shade the piece gives it; the steps, rails and rock as drawn. Cached by piece and place. */
    _stairTile(sheet, rect, gt, wx, wy) {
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
        this._imgCache.set(pack, imgs);
        return imgs;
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
    render(ctx, worldManager, bounds, camX, camY, scale, totalTime) {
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
            if (to) to[0].drawImage(img, sx, op[2] * BLOB_TILE_PX, BLOB_TILE_PX, BLOB_TILE_PX, to[1], to[2], to[3], to[4]);
            else ctx.drawImage(img, sx, op[2] * BLOB_TILE_PX, BLOB_TILE_PX, BLOB_TILE_PX, px(c), py(r + op[3]), pw(c), ph(r + op[3]));
        };
        // A border cell's own ground cut to its wavy shape, made once (both packs' sheets loaded) and kept with the cell's plan
        const blendCanvas = (b, imgs, ops, c, r, pack) => {
            if (b.canvas) return b.canvas;
            if (typeof document === 'undefined') return null;
            const cv = document.createElement('canvas');
            cv.width = cv.height = BLOB_TILE_PX;
            const g = cv.getContext('2d');
            g.imageSmoothingEnabled = false;
            for (const op of ops) draw(imgs, op, c, r, pack, [g, 0, 0, BLOB_TILE_PX, BLOB_TILE_PX]);
            const mx = b.mask[0] * BLOB_TILE_PX, my = b.mask[1] * BLOB_TILE_PX;
            g.globalCompositeOperation = 'destination-in';
            g.drawImage(imgs[SLOT.secondary], mx, my, BLOB_TILE_PX, BLOB_TILE_PX, 0, 0, BLOB_TILE_PX, BLOB_TILE_PX);
            // a thin dark rim just outside the wave, like the edge of a dirt patch inside a biome: the shape a pixel out each way, darkened, under the ground
            const rim = document.createElement('canvas');
            rim.width = rim.height = BLOB_TILE_PX;
            const rg = rim.getContext('2d');
            for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) rg.drawImage(imgs[SLOT.secondary], mx, my, BLOB_TILE_PX, BLOB_TILE_PX, ox, oy, BLOB_TILE_PX, BLOB_TILE_PX);
            rg.globalCompositeOperation = 'source-in';
            rg.fillStyle = 'rgba(20, 14, 10, 0.38)';
            rg.fillRect(0, 0, BLOB_TILE_PX, BLOB_TILE_PX);
            g.globalCompositeOperation = 'destination-over';
            g.drawImage(rim, 0, 0);
            b.canvas = cv;
            return cv;
        };
        const frame = Math.floor(totalTime / WATER_FRAME_SECONDS) % WATER_FRAMES;

        // ground (+ its water)
        for (let i = 0; i < cells.length; i += 3) {
            const c = cells[i],
                r = cells[i + 1],
                p = cells[i + 2],
                imgs = this._images(p.pack);
            if (!imgs) continue;
            const gp = p.groundPack, gimgs = (gp && this._images(gp)) || imgs;
            const b = p.blend, bimgs = b && this._images(b.under);
            const cut = b && bimgs && blendCanvas(b, gimgs, p.ground, c, r, gp || p.pack);
            if (cut) {
                // the neighbouring biome's ground underneath, this cell's own ground over it with a wavy edge
                draw(bimgs, b.underOp, c, r, b.under);
                ctx.drawImage(cut, 0, 0, BLOB_TILE_PX, BLOB_TILE_PX, px(c), py(r), pw(c), ph(r));
            } else for (const op of p.ground) draw(gimgs, op, c, r, gp || p.pack);
            const w = p.water;
            if (w && w.field !== undefined) {
                // the flowing field: the shore's own shape, filled with the field, its rim over it
                const wf = p.pack.waterField, sheet = this.loader.get(wf.sheet);
                const ff = Math.floor(totalTime / wf.seconds) % wf.frames;
                if (!sheet) continue;
                if (w.interior) ctx.drawImage(sheet, w.field * BLOB_TILE_PX, ff * BLOB_TILE_PX, BLOB_TILE_PX, BLOB_TILE_PX, px(c), py(r), pw(c), ph(r));
                else ctx.drawImage(this._fieldShore(imgs[SLOT.waterAnim], sheet, this.loader.get(wf.rim), w, frame, ff), 0, 0, BLOB_TILE_PX, BLOB_TILE_PX, px(c), py(r), pw(c), ph(r));
            } else if (w) {
                if (w.interior) {
                    // open water: hashed variant + hashed start frame, so it does not pulse in lockstep
                    const f = (frame + w.start) % WATER_FRAMES;
                    ctx.drawImage(
                        imgs[SLOT.waterInterior],
                        (w.variant + f * WATER_VARIANTS) * BLOB_TILE_PX,
                        0,
                        BLOB_TILE_PX,
                        BLOB_TILE_PX,
                        px(c),
                        py(r),
                        pw(c),
                        ph(r),
                    );
                } else {
                    // shore: every cell on the same frame so the wash lines up along the bank. A river's shore wears the bank's colours (riverShoreAnim)
                    const shore = (gp && gp.riverShoreAnim && this.loader.get(gp.riverShoreAnim)) || imgs[SLOT.waterAnim];
                    ctx.drawImage(
                        shore,
                        (w.pos[0] + frame * BLOB_SHEET_COLS) * BLOB_TILE_PX,
                        w.pos[1] * BLOB_TILE_PX,
                        BLOB_TILE_PX,
                        BLOB_TILE_PX,
                        px(c),
                        py(r),
                        pw(c),
                        ph(r),
                    );
                    // the bank in the ground's own dirt (groundTex), laid over every frame of the wash
                    const gt = p.pack.groundTex ? this._groundTex(p.pack) : null;
                    const bank = gt && this._bankTile(shore, w.pos, gt, c, r);
                    if (bank) ctx.drawImage(bank, 0, 0, BLOB_TILE_PX, BLOB_TILE_PX, px(c), py(r), pw(c), ph(r));
                }
            }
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
                        if (lp.cell) for (const op of lp.cell) draw(imgs, op, c, r, p.pack);
                    } else if (lp.fix) draw(imgs, lp.fix, c, r, p.pack);
                }
            }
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
                    const gt = pack.groundTex && this._groundTex(pack);
                    const tile = gt && this._stairTile(sheet, rect, gt, st.ox * BLOB_TILE_PX, st.oy * BLOB_TILE_PX);
                    if (tile) ctx.drawImage(tile, 0, 0, rect[2], rect[3], px(st.ox), py(st.oy), px(st.ox + rect[2] / BLOB_TILE_PX) - px(st.ox), py(st.oy + rect[3] / BLOB_TILE_PX) - py(st.oy));
                    else ctx.drawImage(sheet, rect[0], rect[1], rect[2], rect[3], px(st.ox), py(st.oy), px(st.ox + rect[2] / BLOB_TILE_PX) - px(st.ox), py(st.oy + rect[3] / BLOB_TILE_PX) - py(st.oy));
                }
        }

        // floor litter (a pack's `litter`): small pixel decals over whole, flat ground, picked by the cell's place so they never shift or shimmer
        this._drawLitter(ctx, cells, px, py, pw, ph);

        // depth shade (caves): a pack with `depthShade: { from: N, step: a, max: m, color: 'r,g,b' }` darkens a cell by `step` per layer below LAYER_N,
        // so the ledges of a cave get darker the deeper they are (the floor in the middle is the darkest)
        for (let i = 0; i < cells.length; i += 3) {
            const ds = cells[i + 2].pack.depthShade;
            if (!ds) continue;
            const c = cells[i], r = cells[i + 1];
            const lv = this.info(c, r).lv;
            const a = Math.min(ds.max !== undefined ? ds.max : 0.6, (ds.from - (lv > 0 ? lv + 2 : 2)) * ds.step);
            if (a <= 0) continue;
            ctx.fillStyle = 'rgba(' + (ds.color || '0,0,8') + ',' + a + ')';
            ctx.fillRect(px(c), py(r), pw(c), ph(r));
        }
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
        if (!here.water && !(here.lv > 0 && (pack.levelTop === 'void' || (pack.voidFromLayer !== undefined && here.lv + 2 >= pack.voidFromLayer)))) {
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
                    if (n.water || n.lv !== lv || this._pack(c + dx, r + dy) !== pack || dirtAt(c + dx, r + dy) !== d) whole = false;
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
            f = (x, y, li) => (wm.isLevelPath && wm.isLevelPath(x, y)) || natural(x, y, li);
            this._dirtFns.set(pack, f);
        }
        return f;
    }

    // Drop cached plans when the world changes (new WorldManager / interior swap, or a structure rewrote tiles).
    _sync(worldManager) {
        const terrain = worldManager.terrain;
        const version = (terrain && terrain.overrideVersion) || 0;
        if (worldManager !== this._wm || version !== this._version || this._plans.size > 80000) {
            this._wm = worldManager;
            this._version = version;
            this._plans.clear();
            this._infos.clear();
            this._dirtFns.clear();
        }
    }
}
