// MaterialTerrain - the ground and cliffs of a biome drawn from world-space materials (the plains, look 17).
//
// A biome opts in with `material` in its blobTileset: { grass, grassB, dirt, rock } (image keys of seamless textures; the desert's 'grass' is
// its sand), and may give its own colours for the rubble and dry tufts at a cliff's foot ({ stone, tuft }; tuft: false for none, underground) and its dirt's
// edge ({ dirtEdge: { jitter, rim } }: how many stray pixels it has, 0.12, and how dark its rim is, 0.6; the plains' quieter), and what hangs over a
// cliff's lip (lipStyle: 'grass' ragged tufts, the default; 'snow' a soft drift; 'rock' a plain rim). Instead of one tile per
// cell, every pixel takes its colour from a texture at its WORLD position (x mod size, y mod size), so there is no tile grid to see anywhere:
//   ground  two grasses mixed in slow clumps (macro variation), dirt where the terrain has dirt with a ragged, dark-rimmed edge (the cells'
//           dirt smoothed and broken up by noise), spreading a little over the border into a neighbouring biome's ground
//   cliffs  every level's outline is the cells' own, rounded and wavering a few px; a south edge's face hangs FACE_H px from FACE_TOP px into
//           the level's last row down to the bottom of the row below it (both rows are not walkable: WorldManager.isCliffFace / isBlockedByFace),
//           so a corner where the edge steps back leaves an angled face joining the two runs. The face is the rock texture, its strata
//           following the edge, lit under the lip and darker toward the foot; the level's grass hangs over the lip in places; rubble and dry
//           tufts lie along the foot and the face throws a flat shadow of uneven length on the ground. Stairs (TerrainGenerator.getStairAt) are
//           cut into the faces from the same stone: S (down the face), N (into the north edge), E and W (side notches).
//   water   (a material with `water: true`) the water cells' outline smoothed and wavering like the dirt's, still dark olive water as in
//           concept 17's pond: a pale mud lip and wet mud round it, a dark band under a north bank, a thin dark line along the others, reeds
//           in the shallows. Its slow ripples (light flecks drifting in two layers) are the only thing drawn fresh each frame: a ripple
//           pattern in world space, cut to the chunk's water by its mask (drawWater).
// It is all a function of the world position and the terrain, so it is baked once per chunk of CHUNK x CHUNK cells into canvases: the
// ground (drawn before the water), the water, its mask and reeds (drawWater), and the cliffs (after them).

import { STAIR_RECTS } from './blobTerrainTables.js';

export const FACE_H = 60;          // height of a cliff face (the player is 40)
export const FACE_TOP = 4;         // the face starts this far into the level's last row ...
const ERODE = 32 - FACE_TOP;       // ... so a level's floor ends ERODE px short of its last cell's bottom
const T = 32;
const CHUNK = 16, CPX = CHUNK * T;
const PADX = 24, PADT = FACE_H + 48, PADB = 24;     // margins baked round a chunk so faces and blurs that reach into it from outside are right
const BLUR = 8;                    // corner rounding of a level's outline (px): round corners on straight, grid-following edges
const LEVEL_SHIFT = [211, 97];     // each level samples the grass this much further on, so the level above does not line up with the one below
const MAX_CHUNKS = 48;
const SLICE_MS = 4;                // how long a frame spends baking ahead (a bake is cut in steps of a few ms: _bakeSteps)
const DIRTY_MARGIN = 8;            // cells round a changed box whose chunks are re-baked (faces, blurs and stairs reach this far)
const LIGHTEN = 1.3, LIGHTEN_ADD = 8;   // the whole terrain lifted by this (x * LIGHTEN + LIGHTEN_ADD)
const LEVEL_LIFT = 0.1;       // each level's floor this much lighter than the one below (the high ground reads at a glance)
const SHADOW_BLUR = 10, SHADOW_OFF = [8, 6], SHADOW_MAX = 0.55;   // a level's soft cast shadow round it
// the water (concept 17's pond, before LIGHTEN like the rest): still water, the band under a north bank, the line along a shore, the mud lip
const WATER = [34, 45, 52], WATER_DEEP = [28, 38, 46], BANK_SHADE = [21, 24, 29], SHORE_LINE = [26, 31, 37], MUD_LIP = [73, 56, 45];   // a cold slate, set off from the olive grass
const REED = [[73, 56, 45], [93, 72, 54], [41, 35, 33]];       // a reed's lit side, its tip, its dark side
const FLECK = [[44, 57, 64], [56, 70, 77], [70, 85, 90]];      // the ripples' flecks, darkest to lightest
const RIPPLE_TILE = 96;
// the cliff's rock (before LIGHTEN): warm brown stones against the olive grass. 0 the crevices and outline, then dark to light
const ROCK = [[28, 22, 20], [46, 36, 30], [60, 47, 38], [76, 60, 47], [94, 76, 58], [112, 92, 70]];
const STONE_W = 22, STONE_H = 15;    // the size of the stones the face is built of
// the three-quarter view's cliff (tools/art/sources/cliff_rollout/kit.py): the full height shows only on the south face; the west, east and
// north sides show an even stone edge SIDE_W px wide (walls seen edge-on, or facing away): SIDE_IN px of the level's own floor and SIDE_OUT
// px of the ground beyond it, the drawn face's stone turned to run along the edge. Nearly all of it is the level's own: the ground beside a
// level is walked right up to its side, so a wall standing out over it would have the hero walking into the rock. At each end of a face the side edge carries on down as
// its end column, the column's foot cut at 45 degrees
const SIDE_IN = 14, SIDE_OUT = 2, SIDE_W = SIDE_IN + SIDE_OUT, BACK_W = SIDE_W;
// the stairs in the old stair sheet's shape: a south or north stair's posts (the level's edge down its sides) POST px wide; an east or west
// stair a slope STAIR_SIDE_LEN px long from the notch's uphill end, the ground below past them
const POST = 10, STAIR_SIDE_LEN = 64, SLOPE_TOP = 14;
// a south stair's flight starts STAIR_S_TOP px back from the lip; a north one's runs STAIR_N_LEN px in from the level's edge
const STAIR_S_TOP = 20, STAIR_N_LEN = 50;
const TONE_W = 1.04, TONE_E = 0.7, TONE_N = 0.85;    // the edges' light at their outer side (the west toward the light, the east in shade,
                                                     // the back between), rounding off from the face's own light at their inner side
// an edge's light `a` px out from its inner side: the face's own (1) there, `tone` at its outer side, so every edge, its corner and the face's
// end column meet in the same light where they join
const edgeTone = (a, tone) => {
    const s = Math.max(0, Math.min(1, a / (SIDE_W - 1)));
    return 1 + (tone - 1) * s * s * (3 - 2 * s);
};

// ---- noise ---------------------------------------------------------------------------------------------------------------------------
// a generator run to its end: what it returns
function drain(g) {
    let r;
    do r = g.next();
    while (!r.done);
    return r.value;
}
const CHAMFER_FW = [-1, 0, 0, -1, -1, -1, 1, -1], CHAMFER_BW = [1, 0, 0, 1, 1, 1, -1, 1];   // the water's distance: a pass's neighbours (dx, dy)
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function lattice(i, j, seed) {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, scale, seed) {
    x /= scale;
    y /= scale;
    const i = Math.floor(x), j = Math.floor(y);
    let u = x - i, v = y - j;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const a = lattice(i, j, seed) * (1 - u) + lattice(i + 1, j, seed) * u;
    const b = lattice(i, j + 1, seed) * (1 - u) + lattice(i + 1, j + 1, seed) * u;
    return a * (1 - v) + b * v;
}

/* squared distance to the nearest pixel where m[i] === v, and that pixel's index (Felzenszwalb and Huttenlocher's exact transform: down each
   column, then the lower envelope of parabolas along each row) */
const _g = { n: 0 };
function edt(m, v, W, H, D, NI) {
    if (_g.n < W * H) {
        _g.n = W * H;
        _g.col = new Float32Array(W * H);
        _g.cy = new Int32Array(W * H);
    }
    const g = _g.col, gy = _g.cy, BIG = 1e5;
    for (let x = 0; x < W; x++) {
        let last = -1;
        for (let y = 0; y < H; y++) {
            const i = y * W + x;
            if (m[i] === v) last = y;
            g[i] = last < 0 ? BIG : y - last;
            gy[i] = last;
        }
        let next = -1;
        for (let y = H - 1; y >= 0; y--) {
            const i = y * W + x;
            if (m[i] === v) next = y;
            if (next >= 0 && next - y < g[i]) { g[i] = next - y; gy[i] = next; }
        }
    }
    const vv = new Int32Array(W), z = new Float32Array(W + 1);
    for (let y = 0; y < H; y++) {
        const row = y * W;
        const f = (q) => g[row + q] * g[row + q];
        let k = 0;
        vv[0] = 0;
        z[0] = -Infinity;
        z[1] = Infinity;
        for (let q = 1; q < W; q++) {
            let s;
            for (;;) {
                const p = vv[k];
                s = (f(q) + q * q - (f(p) + p * p)) / (2 * q - 2 * p);
                if (s <= z[k] && k > 0) k--;
                else break;
            }
            if (s <= z[k]) { vv[0] = q; z[0] = -Infinity; z[1] = Infinity; k = 0; continue; }
            k++;
            vv[k] = q;
            z[k] = s;
            z[k + 1] = Infinity;
        }
        k = 0;
        for (let q = 0; q < W; q++) {
            while (z[k + 1] < q) k++;
            const p = vv[k], i = row + q;
            D[i] = (q - p) * (q - p) + f(p);
            NI[i] = gy[row + p] * W + p;
        }
    }
}

export class MaterialTerrain {
    /** @param blob  the BlobTerrainRenderer (its info(), _pack(), loader and world) */
    constructor(blob) {
        this.blob = blob;
        this.chunks = new Map();
        this._tex = new Map();
    }
    clear() {
        this.chunks.clear();
        this._job = null;
    }
    /** The tiles changed (a structure was stamped): keep showing what is baked, re-bake the chunks a slice a frame (see draw). With `boxes`
        ([c0, r0, c1, r1] cells, TerrainGenerator.dirtySince), only the chunks near them. */
    stale(boxes) {
        const hit = (key) => {
            if (!boxes) return true;
            const cx = Math.floor(key / 65536 + 0.5), cy = key - cx * 65536;
            const a0 = cx * CHUNK - DIRTY_MARGIN, a1 = cx * CHUNK + CHUNK - 1 + DIRTY_MARGIN;
            const b0 = cy * CHUNK - DIRTY_MARGIN, b1 = cy * CHUNK + CHUNK - 1 + DIRTY_MARGIN;
            return boxes.some((b) => b[0] <= a1 && b[2] >= a0 && b[1] <= b1 && b[3] >= b0);
        };
        for (const [key, ch] of this.chunks) if (hit(key)) ch.stale = true;
        if (this._job && hit(this._job.key)) this._job.redo = true;
    }
    static is(pack) {
        return !!(pack && pack.material);
    }

    // a texture's pixels, read once: { w, h, d } (d = RGBA bytes), or null while it loads
    _pixels(key) {
        let t = this._tex.get(key);
        if (t) return t;
        const img = this.blob.loader.get(key);
        if (!img || !(img.naturalWidth || img.width) || typeof document === 'undefined') return null;
        const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const g = cv.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0);
        t = { w, h, d: g.getImageData(0, 0, w, h).data };
        this._tex.set(key, t);
        return t;
    }
    /* the drawn face turned to run along a side wall (seen side-on): SIDE_W rows across (0: the wall's top), each a row of the face from
       its upper middle (the lip's pale top rows left out), darker toward the wall's foot */
    _sideTex(key, tc) {
        const k = key + ':side';
        let t = this._tex.get(k);
        if (t) return t;
        const w = tc.w, h = SIDE_W, d = new Uint8ClampedArray(w * h * 4), y0 = Math.min(10, Math.max(0, tc.h - h));
        for (let a = 0; a < h; a++) {
            const f = 1.06 - (0.34 * Math.min(3, Math.floor((a * 4) / h))) / 3;   // (in four flat bands, not a smooth ramp: crisp, as a sprite is shaded)
            for (let x = 0; x < w; x++) {
                const s = ((y0 + a) * w + x) * 4, o = (a * w + x) * 4;
                d[o] = tc.d[s] * f;
                d[o + 1] = tc.d[s + 1] * f;
                d[o + 2] = tc.d[s + 2] * f;
                d[o + 3] = 255;
            }
        }
        t = { w, h, d };
        this._tex.set(k, t);
        return t;
    }
    _ready(mat) {
        return ['grass', 'grassB', 'dirt', 'rock'].every((k) => this._pixels(mat[k])) && (!mat.cliff || !!this._pixels(mat.cliff));
    }

    /** Draw one layer ('ground' or 'cliffs') of every chunk the view touches. */
    draw(ctx, layer, bounds, camX, camY, scale) {
        const k0 = Math.floor(bounds.startCol / CHUNK), k1 = Math.floor((bounds.endCol - 1) / CHUNK);
        const j0 = Math.floor(bounds.startRow / CHUNK), j1 = Math.floor((bounds.endRow - 1) / CHUNK);
        for (let cy = j0; cy <= j1; cy++) {
            for (let cx = k0; cx <= k1; cx++) {
                const ch = this._chunk(cx, cy);
                const cv = ch && ch[layer];
                if (!cv) continue;
                const X0 = cx * CPX, Y0 = cy * CPX;
                const x0 = Math.floor((X0 - camX) * scale), x1 = Math.floor((X0 + CPX - camX) * scale);
                const y0 = Math.floor((Y0 - camY) * scale), y1 = Math.floor((Y0 + CPX - camY) * scale);
                ctx.drawImage(cv, 0, 0, CPX, CPX, x0, y0, x1 - x0, y1 - y0);
            }
        }
        if (layer === 'cliffs') this._work(k0, k1, j0, j1);
    }
    /* A few ms a frame of baking (SLICE_MS), one chunk at a time a step at a time: the stale chunks in view first (they show their old bake till
       then), then the ring just outside the view (so walking into it finds it baked), then the stale ones in that ring. */
    _work(k0, k1, j0, j1) {
        const end = now() + SLICE_MS;
        while (now() < end) {
            if (!this._job) {
                const key = this._nextJob(k0, k1, j0, j1);
                if (key === null) return;
                const cx = Math.floor(key / 65536 + 0.5), cy = key - cx * 65536;
                this._job = { key, gen: this._bakeAll(cx, cy), redo: false };
            }
            const job = this._job, r = job.gen.next();
            if (r.done) this._finish(job, r.value);
        }
    }
    _nextJob(k0, k1, j0, j1) {
        let ring = null, ringStale = null;
        for (let cy = j0 - 1; cy <= j1 + 1; cy++) {
            for (let cx = k0 - 1; cx <= k1 + 1; cx++) {
                const key = cx * 65536 + cy, ch = this.chunks.get(key), inView = cx >= k0 && cx <= k1 && cy >= j0 && cy <= j1;
                if (ch && ch.stale && inView) return key;
                if (inView) continue;
                if (!ch && ring === null && this._wants(cx, cy)) ring = key;
                else if (ch && ch.stale && ringStale === null) ringStale = key;
            }
        }
        return ring !== null ? ring : ringStale;
    }
    // a bake done: it takes the chunk's place (still stale if the tiles changed again while it was baking); null: textures still loading
    _finish(job, fresh) {
        if (this._job === job) this._job = null;
        if (!fresh) return null;
        if (job.redo) fresh.stale = true;
        this._put(job.key, fresh);
        return fresh;
    }
    _put(key, ch) {
        this.chunks.delete(key);
        this.chunks.set(key, ch);   // most recently used last
        if (this.chunks.size > MAX_CHUNKS) this.chunks.delete(this.chunks.keys().next().value);
    }
    /** The water of every chunk in view: its still water, the ripples drifting over it (cut to its mask), then its reeds. */
    drawWater(ctx, bounds, camX, camY, scale, totalTime) {
        const k0 = Math.floor(bounds.startCol / CHUNK), k1 = Math.floor((bounds.endCol - 1) / CHUNK);
        const j0 = Math.floor(bounds.startRow / CHUNK), j1 = Math.floor((bounds.endRow - 1) / CHUNK);
        for (let cy = j0; cy <= j1; cy++) {
            for (let cx = k0; cx <= k1; cx++) {
                const ch = this.chunks.get(cx * 65536 + cy);
                if (!ch || !ch.water) continue;
                const X0 = cx * CPX, Y0 = cy * CPX;
                const x0 = Math.floor((X0 - camX) * scale), x1 = Math.floor((X0 + CPX - camX) * scale);
                const y0 = Math.floor((Y0 - camY) * scale), y1 = Math.floor((Y0 + CPX - camY) * scale);
                ctx.drawImage(ch.water, 0, 0, CPX, CPX, x0, y0, x1 - x0, y1 - y0);
                const rip = this._ripples(X0, Y0, ch.waterMask, totalTime);
                if (rip) ctx.drawImage(rip, 0, 0, CPX, CPX, x0, y0, x1 - x0, y1 - y0);
                if (ch.reeds) ctx.drawImage(ch.reeds, 0, 0, CPX, CPX, x0, y0, x1 - x0, y1 - y0);
            }
        }
    }
    // two layers of flecks in world space, one drifting east and one west, each breathing in and out; cut to the chunk's water
    _ripples(X0, Y0, mask, t) {
        if (typeof document === 'undefined') return null;
        if (!this._rip) {
            const tile = (seed, dense) => {
                const cv = document.createElement('canvas');
                cv.width = cv.height = RIPPLE_TILE;
                const g = cv.getContext('2d');
                for (let y = 0; y < RIPPLE_TILE; y += 3) {
                    for (let x = 0; x < RIPPLE_TILE; x++) {
                        if (lattice(x, y, seed) > dense) continue;
                        const len = 2 + Math.floor(lattice(x, y, seed + 1) * 5), c = FLECK[Math.floor(lattice(x, y, seed + 2) * 3)];
                        g.fillStyle = `rgb(${c.map((v) => Math.round(v * LIGHTEN + LIGHTEN_ADD)).join(',')})`;
                        // (wrapped, so the tile repeats without a seam)
                        g.fillRect(x, y, Math.min(len, RIPPLE_TILE - x), 1);
                        if (x + len > RIPPLE_TILE) g.fillRect(0, y, x + len - RIPPLE_TILE, 1);
                        x += len + 3;
                    }
                }
                return cv;
            };
            const cv = document.createElement('canvas');
            cv.width = cv.height = CPX;
            this._rip = { a: tile(71, 0.035), b: tile(73, 0.03), cv, g: cv.getContext('2d') };
            this._rip.pa = this._rip.g.createPattern(this._rip.a, 'repeat');
            this._rip.pb = this._rip.g.createPattern(this._rip.b, 'repeat');
        }
        const R = this._rip, g = R.g, mod = (v) => ((v % RIPPLE_TILE) + RIPPLE_TILE) % RIPPLE_TILE;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, CPX, CPX);
        const layer = (pat, sx, sy, alpha) => {
            g.globalAlpha = alpha;
            g.setTransform(1, 0, 0, 1, mod(Math.floor(sx) - X0), mod(Math.floor(sy) - Y0));
            g.fillStyle = pat;
            g.fillRect(-RIPPLE_TILE, -RIPPLE_TILE, CPX + RIPPLE_TILE, CPX + RIPPLE_TILE);
        };
        layer(R.pa, t * 3, 0, 0.55 + 0.35 * Math.sin(t * 0.9));
        layer(R.pb, -t * 2, 40, 0.55 + 0.35 * Math.sin(t * 0.9 + Math.PI));
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(mask, 0, 0);
        g.globalCompositeOperation = 'source-over';
        return R.cv;
    }
    /** Does this material draw its own water (BlobTerrainRenderer then leaves the pack's water cells to drawWater)? */
    static ownsWater(pack) {
        return !!(pack && pack.material && pack.material.water);
    }
    // any material cell in the chunk (cheap: a sample of its cells)
    _wants(cx, cy) {
        const blob = this.blob;
        for (let r = 0; r < CHUNK; r += 3) for (let c = 0; c < CHUNK; c += 3) {
            if (MaterialTerrain.is(blob._pack(cx * CHUNK + c, cy * CHUNK + r))) return true;
        }
        return false;
    }
    _chunk(cx, cy) {
        const key = cx * 65536 + cy;
        const ch = this.chunks.get(key);
        if (ch) {
            this._put(key, ch);
            return ch;
        }
        // a chunk in view with no bake at all (the first frame, a warp): baked at once, finishing the one under way if it is this one
        const job = this._job && this._job.key === key ? this._job : { key, gen: this._bakeAll(cx, cy), redo: false };
        return this._finish(job, drain(job.gen));   // null: textures not loaded yet, try again next frame
    }

    // ---- baking -------------------------------------------------------------------------------------------------------------------------
    /* A chunk can hold two material biomes (the plains and the desert where they meet): the first one met is baked, then each other one over
       it, its ground spreading a little over the first one's edge as it does over a tiled biome's, so the border is ragged, not the cells' grid. */
    _bake(cx, cy) {
        return drain(this._bakeAll(cx, cy));
    }
    *_bakeAll(cx, cy) {
        const base = yield* this._bakeSteps(cx, cy, null);
        if (!base || !base.others || !base.others.size) return base;
        for (const p of base.others) {
            const top = yield* this._bakeSteps(cx, cy, p);
            if (!top) return null;   // its textures are still loading: try again next frame
            for (const k of ['ground', 'cliffs', 'water', 'waterMask', 'reeds']) {
                if (!top[k]) continue;
                if (!base[k]) base[k] = top[k];
                else base[k].getContext('2d').drawImage(top[k], 0, 0);
            }
        }
        return base;
    }
    /* one material pack's layers of a chunk: `want`'s (laid over another material's ground, so it spreads over that one's edge), or else the
       first material pack met in the chunk's cells (`others`: the other material packs there) */
    /* A chunk's bake run to its end at once (see _bakeSteps). */
    _bakeOne(cx, cy, want) {
        return drain(this._bakeSteps(cx, cy, want));
    }
    /* The bake, in steps: it yields between its passes (each a few ms), so a chunk is baked a slice a frame (draw) and walking never stalls. */
    *_bakeSteps(cx, cy, want) {
        const blob = this.blob, wm = blob._wm;
        const X0 = cx * CPX, Y0 = cy * CPX;
        const RX = X0 - PADX, RY = Y0 - PADT, RW = CPX + 2 * PADX, RH = CPX + PADT + PADB;
        // the cells under the region (and one more all round, for the bilinear fields)
        const c0 = Math.floor(RX / T) - 1, r0 = Math.floor(RY / T) - 1;
        const CW = Math.ceil(RW / T) + 3, CHh = Math.ceil(RH / T) + 3;
        const N = CW * CHh;
        const lv = new Int8Array(N), dirt = new Float32Array(N), wat = new Float32Array(N), mat = new Uint8Array(N), path = new Uint8Array(N), carve = new Int8Array(N);
        const cp = new Array(N).fill(null);   // the material pack of each cell (null: none)
        let pack = want;
        const others = new Set();
        for (let j = 0; j < CHh; j++) {
            for (let i = 0; i < CW; i++) {
                const c = c0 + i, r = r0 + j, k = j * CW + i;
                const p = blob._pack(c, r);
                const inf = blob.info(c, r);
                lv[k] = inf.lv;
                dirt[k] = inf.dirt ? 1 : 0;
                if (inf.water) wat[k] = 1;
                if (p && p.material) {
                    cp[k] = p;
                    if (!pack) pack = p;
                    if (p === pack) mat[k] = 1;
                    else {
                        others.add(p);
                        // another material's open ground: ours may take some of it (where two materials' grounds meet, each pixel is the
                        // one's whose share there is the greater: groundOwner, below)
                        if (inf.lv === 0 && !inf.water) mat[k] = 2;
                    }
                } else if (p && p.water !== false && inf.lv === 0 && !inf.water) mat[k] = 2;   // a neighbour's open ground: ours may spread over its edge
                if (wm && wm.isLevelPath && inf.lv > 0 && wm.isLevelPath(c, r)) path[k] = 1;
            }
        }
        if (!pack) return { ground: null, cliffs: null, water: null };
        yield;
        const M = pack.material;
        // an interior's packs (caves): `voidColor` where there is no ground (LAYER_0) and on the top of every level from `voidFromLayer` up
        // (the rock over a cave's walls), and `depthShade` darkening each level further down (see BlobTerrainRenderer)
        const noWater = pack.water === false;
        const voidLv = (l) => pack.levelTop === 'void' || (pack.voidFromLayer !== undefined && l + 2 >= pack.voidFromLayer);
        const VC = (() => {
            const h = (pack.voidColor || '#000').replace('#', '');
            return [0, 2, 4].map((i) => Math.max(0, (parseInt(h.slice(i, i + 2), 16) - LIGHTEN_ADD) / LIGHTEN));   // (before the lift, like every colour here)
        })();
        const DS = pack.depthShade, DSC = DS ? (DS.color || '0,0,8').split(',').map(Number) : null;
        const deep = (l, out, o) => {
            if (!DS) return;
            const a = Math.min(DS.max !== undefined ? DS.max : 0.6, (DS.from - (l > 0 ? l + 2 : 2)) * DS.step);
            if (a <= 0) return;
            for (let c = 0; c < 3; c++) out[o + c] = out[o + c] * (1 - a) + DSC[c] * a;
        };
        if (!this._ready(M)) return null;
        const tg = this._pixels(M.grass), tb = this._pixels(M.grassB), td = this._pixels(M.dirt), tr = this._pixels(M.rock);
        const tc = M.cliff ? this._pixels(M.cliff) : null;   // a drawn cliff face (cliff.py), when the biome has one; else stones of our own
        const seed = (wm && wm.seed) | 0;

        // the stairs round the chunk: their cells carved out of their level's outline
        const stairs = [];
        const terrain = wm && wm.terrain;
        if (terrain && terrain.getStairAt) {
            const seen = new Set();
            for (let j = 0; j < CHh; j++) {
                for (let i = 0; i < CW; i++) {
                    const st = terrain.getStairAt(c0 + i, r0 + j);
                    if (!st || seen.has(st.id)) continue;
                    seen.add(st.id);
                    const sp = blob._pack(st.ox, st.oy);
                    if (!sp || !sp.material) continue;
                    let top = 0;
                    for (let rr = st.oy; rr < st.oy + st.h; rr++) for (let cc = st.ox; cc < st.ox + st.w; cc++) top = Math.max(top, blob.info(cc, rr).lv);
                    stairs.push({ st, li: top });
                    const k = st.carve;
                    // a south stair's steps take the place of the face, and the other kinds are painted whole from the stair sheet
                    // (_stairFromTemplate): the outline runs straight on behind them. Only a pack without a sheet cuts the rest out
                    // an east / west notch is cut out of its level's outline (so neither the level's edge nor its side wall runs across it);
                    // a south or north stair is painted over the face or edge it is cut into
                    if (k && (st.kind === 'E' || st.kind === 'W' || (st.kind === 'N' && !sp.cliffStairs))) {
                        for (let rr = k[1]; rr < k[1] + k[3]; rr++) {
                            for (let cc = k[0]; cc < k[0] + k[2]; cc++) {
                                const ii = cc - c0, jj = rr - r0;
                                if (ii >= 0 && jj >= 0 && ii < CW && jj < CHh) carve[jj * CW + ii] = top;
                            }
                        }
                    }
                }
            }
        }

        yield;
        const cellAt = (x, y) => (Math.floor(y / T) - r0) * CW + (Math.floor(x / T) - c0);
        // a field over the cells sampled between their centres (bilinear), at world pixel (x, y)
        const bil = (arr, x, y) => {
            const u = (x - T / 2) / T - c0, v = (y - T / 2) / T - r0;
            const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
            const a = arr[j * CW + i] * (1 - fu) + arr[j * CW + i + 1] * fu;
            const b = arr[(j + 1) * CW + i] * (1 - fu) + arr[(j + 1) * CW + i + 1] * fu;
            return a * (1 - fv) + b * fv;
        };
        const texAt = (t, x, y, out, o) => {
            const tx = ((x % t.w) + t.w) % t.w, ty = ((y % t.h) + t.h) % t.h, s = (ty * t.w + tx) * 4;
            out[o] = t.d[s];
            out[o + 1] = t.d[s + 1];
            out[o + 2] = t.d[s + 2];
        };
        // the grass at a world pixel: two grasses in slow clumps that melt into each other over a wide band (mixed, not switched, so
        // neither one's blades are cut off where they meet); `sh` shifts the sample (a cliff level's own)
        const gA = [0, 0, 0], gB = [0, 0, 0];
        const grassAt = (x, y, sh, out, o) => {
            // (a second layer on turned axes, so no straight crease of the noise's grid shows through the soft blend)
            const v = 0.6 * noise(x, y, 160, seed + 3) + 0.4 * noise(x * 0.8 + y * 0.6, y * 0.8 - x * 0.6, 117, seed + 13)
                + (noise(x * 0.6 - y * 0.8, x * 0.8 + y * 0.6, 29, seed + 11) - 0.5) * 0.1;
            const t = Math.max(0, Math.min(1, (v - 0.47) / 0.16));
            if (t <= 0 || t >= 1) return texAt(t >= 1 ? tb : tg, x + sh[0], y + sh[1], out, o);
            const w = t * t * (3 - 2 * t);
            texAt(tg, x + sh[0], y + sh[1], gA, 0);
            texAt(tb, x + sh[0], y + sh[1], gB, 0);
            out[o] = gA[0] + (gB[0] - gA[0]) * w;
            out[o + 1] = gA[1] + (gB[1] - gA[1]) * w;
            out[o + 2] = gA[2] + (gB[2] - gA[2]) * w;
        };
        const matF = new Float32Array(N);
        for (let k = 0; k < N; k++) matF[k] = mat[k] === 1 ? 1 : 0;
        /* Where two materials' open grounds meet (two biomes side by side on the same level), each pixel goes to the one whose share is the
           greater there: its cells (1 its own, 0 not) blurred a cell's width (so a staircase of cells becomes a smooth line), sampled between
           the cells' centres, plus its own slow and fine noise (so the line meanders). Every material's pass works the same answer out, so
           what one leaves the other draws: no gap, no overlap, and the line is the same whichever chunk it falls in (it was each chunk's
           first material whole with the others spread a little over it, the cells' steps showing). */
        const packs = [pack, ...others];
        const share = new Map(), pseed = new Map(), mixed = new Uint8Array(N);
        for (const p of packs) {
            const f = new Float32Array(N), g = new Float32Array(N);
            for (let k = 0; k < N; k++) f[k] = cp[k] === p ? 1 : 0;
            for (let j = 0; j < CHh; j++) {
                for (let i = 0; i < CW; i++) {
                    let s = 0;
                    for (let dj = -1; dj <= 1; dj++) {
                        for (let di = -1; di <= 1; di++) {
                            const ii = Math.min(CW - 1, Math.max(0, i + di)), jj = Math.min(CHh - 1, Math.max(0, j + dj));
                            s += f[jj * CW + ii] * (di ? 1 : 2) * (dj ? 1 : 2);
                        }
                    }
                    g[j * CW + i] = s / 16;
                }
            }
            share.set(p, g);
            let h = 0;
            for (const ch of String(p.material.grass)) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
            pseed.set(p, h);
        }
        if (packs.length > 1) {
            for (let j = 0; j < CHh; j++) {
                for (let i = 0; i < CW; i++) {
                    const p = cp[j * CW + i];
                    for (let dj = -2; dj <= 2 && !mixed[j * CW + i]; dj++) {
                        for (let di = -2; di <= 2; di++) {
                            const ii = i + di, jj = j + dj;
                            if (ii >= 0 && jj >= 0 && ii < CW && jj < CHh && cp[jj * CW + ii] && cp[jj * CW + ii] !== p) { mixed[j * CW + i] = 1; break; }
                        }
                    }
                }
            }
        }
        const groundOwner = (x, y) => {
            const k = cellAt(x, y);
            if (!mixed[k]) return cp[k];
            let best = null, bv = -Infinity;
            for (const p of packs) {
                const s = pseed.get(p);
                const v = bil(share.get(p), x, y) + (noise(x, y, 44, s + seed) - 0.5) * 0.55 + (noise(x, y, 13, s + seed + 1) - 0.5) * 0.22;
                if (v > bv || (v === bv && s < pseed.get(best))) { bv = v; best = p; }
            }
            return best;
        };

        // ---------- ground ----------
        const G = new Uint8ClampedArray(CPX * CPX * 4);
        {
            yield;
            // the dirt mask a pixel wider than the chunk, for its rim
            const DW = CPX + 2;
            const dm = new Uint8Array(DW * DW);
            // the edge's ragged pixels and dark rim (a material's `dirtEdge`: { jitter, rim }; the plains' is quieter)
            const DE = M.dirtEdge || {}, jit = DE.jitter !== undefined ? DE.jitter : 0.12, rim = DE.rim !== undefined ? DE.rim : 0.6;
            for (let yy = 0; yy < DW; yy++) {
                const y = Y0 - 1 + yy;
                if ((yy & 127) === 127) yield;
                for (let xx = 0; xx < DW; xx++) {
                    const x = X0 - 1 + xx;
                    const v = bil(dirt, x, y) + (noise(x, y, 12, seed + 5) - 0.5) * 0.55 + (lattice(x, y, seed + 6) - 0.5) * jit;
                    dm[yy * DW + xx] = v > 0.5 ? 1 : 0;
                }
            }
            yield;
            for (let yy = 0; yy < CPX; yy++) {
                const y = Y0 + yy;
                if ((yy & 63) === 63) yield;
                for (let xx = 0; xx < CPX; xx++) {
                    const x = X0 + xx, o = (yy * CPX + xx) * 4;
                    const m = mat[cellAt(x, y)];
                    if (m === 0) continue;
                    if (noWater && m === 1 && wat[cellAt(x, y)]) {         // an interior's void (LAYER_0)
                        G[o] = VC[0];
                        G[o + 1] = VC[1];
                        G[o + 2] = VC[2];
                        G[o + 3] = 255;
                        continue;
                    }
                    const owner = cp[cellAt(x, y)];
                    if (owner && lv[cellAt(x, y)] === 0 && !wat[cellAt(x, y)]) {           // two materials' grounds: the one whose it is
                        if (groundOwner(x, y) !== pack) continue;
                    } else if (m === 2 && bil(matF, x, y) + (noise(x, y, 12, seed + 7) - 0.5) * 0.5 <= 0.5) continue;   // a neighbour's ground, past our edge
                    const di = (yy + 1) * DW + xx + 1;
                    if (dm[di]) {
                        texAt(td, x, y, G, o);
                        if (!(dm[di - 1] && dm[di + 1] && dm[di - DW] && dm[di + DW])) {
                            G[o] *= rim;
                            G[o + 1] *= rim;
                            G[o + 2] *= rim;
                        }
                    } else grassAt(x, y, [0, 0], G, o);
                    if (m === 1) deep(0, G, o);
                    G[o + 3] = 255;
                }
            }
        }

        yield;
        // ---------- cliff levels ----------
        const C = new Uint8ClampedArray(RW * RH * 4);
        const L = blob._levels;
        const V = new Uint8Array(RW * RH), F = new Uint8Array(RW * RH);   // the level's floor (2: its overhang) and its face
        const raw = new Float32Array(RW * RH), tmp = new Float32Array(RW * RH);
        const Wl = new Int8Array(RW * RH);   // a side edge's pixels: 1 + how far from its inner edge (on the floor), + on a west side, - on an east
        // the edges: Ba 1 + how far out from its inner side, Bw how far round from a side (0) to the back (1), Bs which side (+1 west, -1 east)
        const Ba = new Int8Array(RW * RH), Bw = new Float32Array(RW * RH), Bs = new Int8Array(RW * RH);
        const hang = new Float32Array(RW * RH);   // the grass hanging over an edge: how far out toward its tip (0 to 1)
        // the light on the floor's grass at an edge (v: 2 hanging over it, 3 the rows just before): the same grass, only a little lighter at
        // a tuft's root and falling into shade toward its tip, blade by blade (no pale band along the edge)
        // (a material's lipStyle: 'snow' a soft drift rounding over the lip, lit on top and shaded under; 'rock' a plain lit rim, no blades)
        const LS = M.lipStyle || 'grass';
        const lipLight = (v, t, x, y) => {
            if (v === 3) return 1.05;
            if (v !== 2) return 1;
            if (LS === 'snow') return t > 0.78 ? 0.84 : 1.1 - 0.12 * t;
            if (LS === 'rock') return 1.12;
            return (1.14 - 0.36 * t) * (0.93 + 0.17 * lattice(x, y >> 1, seed + 19));
        };
        // how far the floor of a level whose lip is not grass hangs over a lip or an edge at (x, y) (`s` a seed of its own): a soft drift of
        // snow rising and falling slowly, or a rim of rock one or two px (grass hangs in ragged tufts: see the face loop and the edges)
        const overhang = (x, y, sc, s) => (LS === 'snow' ? 1 + Math.round(noise(x, y, sc * 0.8, s) * 3) : 1 + (noise(x, y, sc, s) > 0.62 ? 1 : 0));
        const fb = new Uint8Array(RW * RH), ext = new Uint8Array(RW * RH), fm = new Uint8Array(RW * RH);
        const dO = new Float32Array(RW * RH), dI = new Float32Array(RW * RH), nO = new Int32Array(RW * RH), nI = new Int32Array(RW * RH);
        // a stair's cut out of its level's outline (world px), so the edge runs down its sides as its cheeks: the walk and SIDE_OUT px either
        // side for a south or north stair (the cheeks SIDE_W px outside the walk, as kit.py has them), the notch run out past the level's
        // side and SIDE_OUT px down for an east or west one (the level's edge on the far side of the steps)
        const stairCut = (st) => {
            const w = st.walk, x0 = w[0] * T, x1 = (w[0] + w[2]) * T;
            // (the edge's outer side runs under the steps: POST px of it show)
            if (st.kind === 'S') { const lipY = (w[1] + 1) * T + FACE_TOP; return [x0 - POST + SIDE_IN, lipY - STAIR_S_TOP, x1 + POST - SIDE_IN, (w[1] + 2) * T]; }
            if (st.kind === 'N') return [x0 - POST + SIDE_IN, w[1] * T - SIDE_W - 4, x1 + POST - SIDE_IN, w[1] * T + STAIR_N_LEN - SIDE_IN];
            if (st.kind === 'E') return [x0, (w[1] - 1) * T, x1 + SIDE_W + 4, (w[1] + 1) * T + SIDE_OUT];
            if (st.kind === 'W') return [x0 - SIDE_W - 4, (w[1] - 1) * T, x1, (w[1] + 1) * T + SIDE_OUT];
            return [0, 0, 0, 0];
        };
        const pA = [0, 0, 0, 0], pB = [0, 0, 0, 0];
        const ts = tc ? this._sideTex(M.cliff, tc) : null;
        // an edge's stone at `u` along it, `a` px out from its inner side (its texture row `ta`), in its light (into `out` at `o`)
        const wallPx = (u, a, tone, o, out = C, ta = a) => {
            const s = (((((u + (tone === TONE_W ? 0 : 89)) % ts.w) + ts.w) % ts.w) + Math.max(0, Math.min(ts.h - 1, ta)) * ts.w) * 4;
            const m = edgeTone(Math.min(SIDE_W - 1, (a & ~3) + 2), tone) * (a >= SIDE_W - 1 ? 0.55 : 1);   // (its light in 4 px bands)
            out[o] = ts.d[s] * m;
            out[o + 1] = ts.d[s + 1] * m;
            out[o + 2] = ts.d[s + 2] * m;
            out[o + 3] = 255;
        };
        const lastV = new Int32Array(RW);
        const CP = new Uint8ClampedArray(RW * RH * 4), JO = new Float32Array(RW * RH);
        // a cut-back side's outer px inward (see jagAt): its outline, then the stone rounding off toward it ([west, east]: the west catching
        // the light on its rim, the east falling into shade)
        const RIM = [[0.5, 0.45], [1.22, 0.72], [1.08, 0.84], [1, 0.93]];
        const dark = (o, f) => {
            C[o] *= f;
            C[o + 1] *= f;
            C[o + 2] *= f;
        };
        const SHD = M.shadow || null;   // a material's own shadow { col, k }: toward a colour of its own (a cool blue on snow), k as strong
        const shade = (o, f) => {
            // a shadow over whatever is under it: the ground (not in this canvas: a see-through shade) or a lower level (darkened)
            if (SHD) {
                const a = (1 - f) * SHD.k;
                if (C[o + 3] === 0) {
                    for (let c = 0; c < 3; c++) C[o + c] = SHD.col[c];
                    C[o + 3] = Math.round(a * 255);
                } else if (C[o + 3] < 255) C[o + 3] = Math.max(C[o + 3], Math.round(a * 255));   // (shadows do not stack)
                else for (let c = 0; c < 3; c++) C[o + c] = C[o + c] * (1 - a) + SHD.col[c] * a;
                return;
            }
            if (C[o + 3] === 0) {
                C[o] = 10;
                C[o + 1] = 12;
                C[o + 2] = 18;
                C[o + 3] = Math.round((1 - f) * 255);
            } else dark(o, f);
        };
        let anyLevel = false;
        for (let li = 1; li <= L; li++) {
            // the level's cells (ours, not carved out for a stair), its floor ending ERODE px short of a south edge
            let any = false;
            const inL = (k) => lv[k] >= li && mat[k] === 1 && carve[k] !== li;
            for (let k = 0; k < N && !any; k++) if (inL(k)) any = true;
            if (!any) continue;
            anyLevel = true;
            F.fill(0);
            for (let yy = 0; yy < RH; yy++) {
                const y = RY + yy;
                for (let xx = 0; xx < RW; xx++) {
                    const x = RX + xx;
                    raw[yy * RW + xx] = inL(cellAt(x, y)) && inL(cellAt(x, y + ERODE)) ? 1 : 0;
                }
            }
            yield;
            // rounded corners (a box blur both ways), a wavering outline (noise on the threshold)
            for (let yy = 0; yy < RH; yy++) {
                let s = 0;
                const row = yy * RW;
                for (let xx = -BLUR; xx <= BLUR; xx++) s += raw[row + Math.min(RW - 1, Math.max(0, xx))];
                for (let xx = 0; xx < RW; xx++) {
                    tmp[row + xx] = s / (2 * BLUR + 1);
                    s += raw[row + Math.min(RW - 1, xx + BLUR + 1)] - raw[row + Math.max(0, xx - BLUR)];
                }
            }
            yield;
            for (let xx = 0; xx < RW; xx++) {
                if ((xx & 127) === 127) yield;
                let s = 0;
                for (let yy = -BLUR; yy <= BLUR; yy++) s += tmp[Math.min(RH - 1, Math.max(0, yy)) * RW + xx];
                for (let yy = 0; yy < RH; yy++) {
                    const x = RX + xx, y = RY + yy;
                    const f = s / (2 * BLUR + 1) + (noise(x, y, 14, seed + 20 + li) - 0.5) * 0.12 + (noise(x, y, 3, seed + 40 + li) - 0.5) * 0.03;
                    V[yy * RW + xx] = f > 0.5 ? 1 : 0;
                    s += tmp[Math.min(RH - 1, yy + BLUR + 1) * RW + xx] - tmp[Math.max(0, yy - BLUR) * RW + xx];
                }
            }
            yield;
            // the edges: every pixel within SIDE_OUT px outside the level's outline (or SIDE_IN inside it) whose nearest point on the
            // outline is not above it (the south side is the face's), measured on the outline of the cells (raw: the grid's own straight
            // sides, not the wavering one, whose nicks would each start an edge) with the stairs' cuts taken out and its corners rounded.
            // So the edge runs on round every corner, outside and inside, the same width; how far round it is from the back (north) to a
            // side (west or east) blends the back's stone and light into the side's. V becomes the level's whole block, so the face hangs
            // under the side edges too and turns the corner with them (Wl: the side edges, for the face's end columns)
            Wl.fill(0);
            Ba.fill(0);
            // the outer side of a west or east edge (and of the face's end column under it) is not ruled straight: blocks of rock stand
            // out from it by different amounts, 0 to 6 px cut back, in runs of 5 to 14 px down it (so the stone turns the corner as rock)
            const jagAt = (u, sd) => {
                const s = Math.floor((u + Math.floor(lattice(Math.floor(u / 29), li, seed + 301 + sd) * 29)) / 9);
                return Math.floor(Math.pow(lattice(s, li, seed + 303 + sd), 1.2) * 6.6);
            };
            if (ts) {
                // the outline: the cells, less the stairs' cuts, run on EXT px down each column past its foot (so the rounding leaves the
                // bottom corners square: the face's end columns hang there), box-blurred and cut at a half (rounded corners), less that run-on
                const EXT = 12, RB = 6;
                fb.set(raw);
                const cutOut = (A) => {
                    for (const s of stairs) {
                        if (s.li !== li) continue;
                        const [x0, y0, x1, y1] = stairCut(s.st);
                        for (let yy = Math.max(0, y0 - RY); yy < Math.min(RH, y1 - RY); yy++) {
                            for (let xx = Math.max(0, x0 - RX); xx < Math.min(RW, x1 - RX); xx++) A[yy * RW + xx] = 0;
                        }
                    }
                };
                cutOut(fb);
                ext.fill(0);
                for (let xx = 0; xx < RW; xx++) {
                    let run = 0;
                    for (let yy = 0; yy < RH; yy++) {
                        const i = yy * RW + xx;
                        if (fb[i]) run = EXT;
                        else if (run > 0) { ext[i] = 1; run--; }
                    }
                }
                for (let yy = 0; yy < RH; yy++) {
                    const row = yy * RW;
                    let s = 0;
                    const at = (x) => (fb[row + Math.min(RW - 1, Math.max(0, x))] || ext[row + Math.min(RW - 1, Math.max(0, x))] ? 1 : 0);
                    for (let x = -RB; x <= RB; x++) s += at(x);
                    for (let xx = 0; xx < RW; xx++) {
                        tmp[row + xx] = s;
                        s += at(xx + RB + 1) - at(xx - RB);
                    }
                }
                yield;
                const k2 = 1 / ((2 * RB + 1) * (2 * RB + 1));
                for (let xx = 0; xx < RW; xx++) {
                    let s = 0;
                    const at = (y) => tmp[Math.min(RH - 1, Math.max(0, y)) * RW + xx];
                    for (let y = -RB; y <= RB; y++) s += at(y);
                    for (let yy = 0; yy < RH; yy++) {
                        const i = yy * RW + xx;
                        // (an outside corner rounded, an inside one kept square: rounded, the face under it would start a sliver of an
                        // end column in the corner, standing off the side wall beside it)
                        fm[i] = s * k2 > 0.5 && fb[i] ? 1 : 0;
                        s += at(yy + RB + 1) - at(yy - RB);
                    }
                }
                cutOut(fm);   // (a cut keeps its square corners: rounded, its back would show an edge in them)
                yield;
                // the nearest point of the outline from every pixel outside it, and the nearest point outside it from every pixel inside
                edt(fm, 1, RW, RH, dO, nO);
                yield;
                edt(fm, 0, RW, RH, dI, nI);
                yield;
                for (let i = 0; i < RW * RH; i++) {
                    const inside = fm[i] === 1, d2 = inside ? dI[i] : dO[i];
                    if (d2 > (inside ? SIDE_IN * SIDE_IN : (SIDE_OUT + 0.5) * (SIDE_OUT + 0.5))) continue;
                    const xx = i % RW, yy = (i - xx) / RW, q = inside ? nI[i] : nO[i], qx = q % RW, qy = (q - qx) / RW;
                    // v: outward, from the outline to the pixel (outside) or from the pixel to the ground beyond (inside)
                    const vx = inside ? qx - xx : xx - qx, vy = inside ? qy - yy : yy - qy;
                    if (vy > 0) continue;                                                   // the south side: the face's
                    const sd = inside ? -(Math.sqrt(d2) - 1) : Math.sqrt(d2);
                    const a = Math.max(0, Math.min(SIDE_W - 1, Math.round(SIDE_IN - 1 + sd)));
                    const t = -vy / (Math.abs(vx) - vy + 1e-6), u = Math.max(0, Math.min(1, (t - 0.25) / 0.5));
                    Ba[i] = a + 1;
                    Bw[i] = u * u * (3 - 2 * u);
                    Bs[i] = vx < 0 ? 1 : -1;
                    if (Bw[i] < 0.5) Wl[i] = Bs[i] * (a + 1);
                    V[i] = 1;
                }
                // in an east or west stair's notch only the edge's own stone stands: the floor's wavering outline would leave a sliver of
                // floor along the notch's far side, outside its edge (lit as a rim of its own, outlined, where the slope does not cover it)
                for (const s of stairs) {
                    if (s.li !== li || (s.st.kind !== 'E' && s.st.kind !== 'W')) continue;
                    const [x0, y0, x1, y1] = stairCut(s.st);
                    for (let yy = Math.max(0, y0 - RY); yy < Math.min(RH, y1 - RY); yy++) {
                        for (let xx = Math.max(0, x0 - RX); xx < Math.min(RW, x1 - RX); xx++) { const i = yy * RW + xx; if (!Ba[i]) V[i] = 0; }
                    }
                }
            }
            yield;
            CP.set(C);   // (what is there before the level's face: shown again where its sides are cut back)
            // down each column: the floor, the face hanging under each south edge, its shadow, and where its foot is (for the rubble)
            const feet = [];
            const lip = [];
            // (no foot shadow in front of a south stair's slope: the stair lays its own there, from its posts, none in its middle)
            const bare = [];
            for (const s of stairs) {
                if (s.li !== li || s.st.kind !== 'S') continue;
                const w = s.st.walk;
                bare.push(w[0] * T - POST - 2, (w[0] + w[2]) * T + POST + 2, (w[1] - 1) * T, (w[1] + w[3] + 1) * T + FACE_TOP + FACE_H + 24);
            }
            const isBare = (x, y) => {
                for (let n = 0; n < bare.length; n += 4) if (x >= bare[n] && x < bare[n + 1] && y >= bare[n + 2] && y < bare[n + 3]) return true;
                return false;
            };
            for (let xx = 0; xx < RW; xx++) {
                const x = RX + xx;
                const H0 = FACE_H + Math.round((noise(x, li * 31, 16, seed + 3) - 0.5) * 3);
                const Ls = 8 + Math.round(noise(x, li * 7, 30, seed + 4) * 6);
                // the grass hangs a little over the lip, all along it, in ragged tufts (a blade or two here and there hanging further)
                const oh0 = LS === 'grass'
                    ? 1 + Math.round(noise(x, li * 91, 12, seed + 5) * 2) + (lattice(x, li, seed + 17) < 0.4 ? 1 + Math.floor(lattice(x, li, seed + 18) * 3) : 0)
                    : overhang(x, li * 91, 12, seed + 5);
                let oh = oh0, H = H0, end = 0;
                let last = V[xx] ? 0 : -100000;
                for (let yy = 0; yy < RH; yy++) {
                    const i = yy * RW + xx, o = i * 4, y = RY + yy;
                    if (V[i]) {
                        last = yy;
                        // under a side edge: the face's end column, running straight on down from the edge (no grass over its lip), in
                        // the edge's light, the foot of its outer corner cut at 45 degrees
                        end = Wl[i];
                        oh = end ? 0 : oh0;
                        H = H0 - Math.max(0, Math.abs(end) - 12);   // (only its outer few px: cut further in, its foot stood up off the face's)
                        continue;
                    }
                    const d = yy - last;
                    if (d <= H) {
                        if (d === 1 && oh) {
                            lip.push(xx, yy + oh);
                            for (let b = 1; b <= 2; b++) if (yy - b >= 0 && V[i - b * RW] === 1) V[i - b * RW] = 3;   // the floor's last rows before the lip: the rim's softer light
                        }
                        if (d <= oh) {
                            V[i] = 2;   // the level's grass hanging over the lip
                            hang[i] = d / (oh + 0.5);
                            continue;
                        }
                        // the face: big rounded stones (laid along the edge: sampled down from it), each lit on its upper left, in a few
                        // flat browns; darker toward the foot; a dark line under the overhanging grass and a crease at the foot
                        const t = (d - oh - 1) / (H - oh);
                        if (tc && d > (end ? 0 : oh + 1) && d < H) {   // (an end column has no grass over it: no crease under its top)
                            // the drawn face: its strip across the edge (each level along it from its own place), down from the lip to the
                            // foot, one of its pixels to one of ours (stretched to each column's own height, the columns' rows would slip a
                            // pixel against each other and break its flat patches into grain); a dark line under the overhanging grass and a
                            // crease at the foot, as for the stones
                            const s = (((x + li * 97) % tc.w + tc.w) % tc.w + Math.min(tc.h - 1, d - 1) * tc.w) * 4;
                            const m = (d === oh + 2 && !end ? 0.55 : d === oh + 3 && !end && LS === 'snow' ? 0.8 : t > 0.9 ? 0.82 : 1)
                                * (end ? edgeTone(Math.abs(end) - 1, end > 0 ? TONE_W : TONE_E) : 1);
                            C[o] = tc.d[s] * m;
                            C[o + 1] = tc.d[s + 1] * m;
                            C[o + 2] = tc.d[s + 2] * m;
                            C[o + 3] = 255;
                            if (end && d < 10) {   // the side edge's stone running on into its end column, fading out over its first rows
                                wallPx(y + li * 61, Math.abs(end) - 1, end > 0 ? TONE_W : TONE_E, 0, pA);
                                const f = 1 - d / 10;
                                for (let c = 0; c < 3; c++) C[o + c] = C[o + c] * (1 - f) + pA[c] * f;
                            }
                            F[i] = 1;
                            continue;
                        }
                        let k = this._stone(x, d - 1 + li * 53, seed + li * 7);
                        if (k > 0) k = Math.max(1, Math.min(5, k + (t < 0.15 ? 1 : 0) - (t > 0.62 ? 1 : 0) - (t > 0.85 ? 1 : 0)));
                        if (k > 1 && k < 5) {                                     // pits and flecks in the stone
                            const sp = lattice(x, y, seed + 71);
                            if (sp < 0.035) k -= 1;
                            else if (sp > 0.97) k += 1;
                        }
                        if (d <= oh + 1 || d >= H) k = 0;
                        else if (d === oh + 2) k = Math.min(k, 1);
                        const rc = ROCK[k];
                        C[o] = rc[0];
                        C[o + 1] = rc[1];
                        C[o + 2] = rc[2];
                        C[o + 3] = 255;
                        if (end) dark(o, edgeTone(Math.abs(end) - 1, end > 0 ? TONE_W : TONE_E));
                        F[i] = 1;
                        if (d === H) feet.push(xx, yy);
                    } else if (d <= H + Ls && !(bare.length && isBare(x, y))) shade(o, d <= H + 2 ? 0.5 : 0.62);
                }
            }
            // the level's west and east sides (its side edges and the face's end columns under them) cut back by jagAt, row by row: past
            // the cut what was there before the level shows again, at it the outline. (Not beside a stair's cut, which joins the side)
            if (ts) {
                JO.fill(0);
                for (let yy = 0; yy < RH; yy++) {
                    const y = RY + yy, row = yy * RW;
                    let xx = 0;
                    while (xx < RW) {
                        if (!(V[row + xx] || F[row + xx] === 1)) { xx++; continue; }
                        let xe = xx;
                        while (xe < RW && (V[row + xe] || F[row + xe] === 1)) xe++;
                        if (xe - xx >= 14) {
                            for (const [sd, edgeX, dir] of [[0, xx, 1], [1, xe - 1, -1]]) {
                                if (edgeX <= 0 || edgeX >= RW - 1) continue;
                                const x = RX + edgeX;
                                let nearStair = false;
                                for (const s of stairs) {
                                    if (s.li !== li) continue;
                                    const r = stairCut(s.st);
                                    if (x >= r[0] - 6 && x < r[2] + 6 && y >= r[1] - 6 && y < r[3] + FACE_H) nearStair = true;
                                }
                                if (nearStair) continue;
                                // (a block's first and last rows cut one px further: its corners rounded)
                                const j0 = jagAt(y, sd), j = j0 + (jagAt(y - 1, sd) > j0 || jagAt(y + 1, sd) > j0 ? 1 : 0);
                                for (let k = 0; k < j + RIM.length; k++) {
                                    const i = row + edgeX + dir * k, o = i * 4;
                                    if (k >= j) {   // the new outer side: its outline, then the stone rounding off toward it (lit on the west)
                                        if (!(V[i] || F[i] === 1)) break;
                                        const f = RIM[k - j][sd];
                                        if (F[i] === 1) dark(o, f);
                                        else JO[i] = f;
                                        continue;
                                    }
                                    if (F[i] === 1) { F[i] = 0; for (let c = 0; c < 4; c++) C[o + c] = CP[o + c]; }
                                    V[i] = 0;
                                }
                            }
                        }
                        xx = xe;
                    }
                }
            }
            yield;
            // the level's floor (and its overhang): grass sampled one level further on; a village's street on the level is dirt
            const sh = [LEVEL_SHIFT[0] * li, LEVEL_SHIFT[1] * li], lift = 1 + LEVEL_LIFT * li, isVoid = voidLv(li);
            for (let yy = 0; yy < RH; yy++) {
                const y = RY + yy;
                if ((yy & 127) === 127) yield;
                for (let xx = 0; xx < RW; xx++) {
                    const i = yy * RW + xx;
                    if (!V[i]) continue;
                    const x = RX + xx, o = i * 4;
                    if (Ba[i]) {
                        // an edge: the floor's grass hangs over its inner side a little, unevenly; the back's stone (run along x) and a side's
                        // (run along y) blended by how far round it faces, each in its own light
                        const along = Bw[i] > 0.5 ? x : y;   // (its tufts, ragged along the edge)
                        const a = Ba[i] - 1, ov = LS === 'grass'
                            ? 1 + Math.round(noise(x, y, 9, seed + 8 + li) * 2) + (lattice(along, li, seed + 21) < 0.35 ? 1 + Math.floor(lattice(along, li, seed + 22) * 2.5) : 0)
                            : overhang(x, y, 9, seed + 8 + li);
                        const ta = a - (isVoid ? 0 : ov) + 2;
                        if (a >= ov || isVoid) {
                            const w = Bw[i];
                            if (w > 0.01) wallPx(x + li * 37, a, TONE_N, 0, pA, ta);
                            if (w < 0.99) wallPx(y + li * 61, a, Bs[i] > 0 ? TONE_W : TONE_E, 0, pB, ta);
                            const ol = JO[i] || 1;   // (the outline and the rounding along a side's cut-back outer side)
                            for (let c = 0; c < 3; c++) C[o + c] = (w >= 0.99 ? pA[c] : w <= 0.01 ? pB[c] : pA[c] * w + pB[c] * (1 - w)) * ol;
                            C[o + 3] = 255;
                            deep(li, C, o);
                            continue;
                        }
                        V[i] = 2;
                        hang[i] = (a + 1) / (ov + 0.5);
                    }
                    if (isVoid) {
                        C[o] = VC[0];
                        C[o + 1] = VC[1];
                        C[o + 2] = VC[2];
                        C[o + 3] = 255;
                        continue;
                    }
                    const onPath = path[cellAt(x, y)] && bil(path, x, y) + (noise(x, y, 12, seed + 50) - 0.5) * 0.5 > 0.5;
                    if (onPath) texAt(td, x + sh[0], y + sh[1], C, o);
                    else grassAt(x, y, sh, C, o);
                    const m = lift * lipLight(V[i], hang[i], x, y);
                    C[o] *= m;
                    C[o + 1] *= m;
                    C[o + 2] *= m;
                    deep(li, C, o);
                    C[o + 3] = 255;
                }
            }
            yield;
            // the other edges of the level (north, east, west: no face shows from the front): a dark line round the floor, its rim lit on
            // the north and west (toward the light), and a short shadow cast east onto what is beside it
            // the west and east sides show a wall of the same stone (SIDE_W wide, its stones set upright; the west one toward the light, the
            // east one in shade), outlined; so a level never seems to run on flat into the one below
            for (let yy = 1; yy < RH - 1; yy++) {
                for (let xx = SIDE_W; xx < RW - SIDE_W; xx++) {
                    const i = yy * RW + xx;
                    if (V[i] || F[i]) continue;
                    if (ts) break;   // (with a drawn face the edges are part of the level's block already: see Ba)
                    let fromW = 0, fromE = 0, fromN = 0;   // the floor is this far to the east (the level's west side), to the west, below (its back edge)
                    for (let s = 1; s <= SIDE_W && !fromW; s++) if (V[i + s]) fromW = s;
                    for (let s = 1; s <= SIDE_W && !fromE; s++) if (V[i - s]) fromE = s;
                    for (let s = 1; s <= BACK_W && !fromN && yy + s < RH; s++) if (V[i + s * RW]) fromN = s;
                    if (!fromW && !fromE && !fromN) continue;
                    const sideD = Math.min(fromW || 99, fromE || 99);
                    const back = fromN && fromN <= sideD;                                      // the back edge (a diagonal one too): a thinner, darker band
                    const west = !back && fromW && (!fromE || fromW <= fromE), dist = back ? fromN : west ? fromW : fromE, x = RX + xx, y = RY + yy;
                    let k = back ? this._stone(x + li * 41, dist * 3 + 90, seed + li * 13 + 6) : this._stone(y + li * 37, dist * 2.4 + (west ? 0 : 50), seed + li * 11 + 5);
                    if (k > 0) k = Math.max(1, Math.min(5, k + (back ? -1 : west ? 1 : -1)));
                    if (dist === (back ? BACK_W : SIDE_W) || dist === 1) k = 0;              // its outline, and the dark line under the grass
                    const rc = ROCK[k], o = i * 4;
                    if (tc && k) {                                                           // the drawn face's earth, turned to run along the side
                        const s = ((((back ? x : y) + li * 37) % tc.w + tc.w) % tc.w + Math.min(tc.h - 1, Math.floor((dist / (back ? BACK_W : SIDE_W)) * tc.h * 0.6)) * tc.w) * 4;
                        const m = back ? 0.7 : west ? 1.05 : 0.72;
                        C[o] = tc.d[s] * m;
                        C[o + 1] = tc.d[s + 1] * m;
                        C[o + 2] = tc.d[s + 2] * m;
                    } else {
                        C[o] = rc[0];
                        C[o + 1] = rc[1];
                        C[o + 2] = rc[2];
                    }
                    C[o + 3] = 255;
                    F[i] = 2;
                    if (dist === 1 && !isVoid) {                                             // the floor's edge beside it: the lit rim
                        const g = (back ? i + RW : west ? i + 1 : i - 1) * 4;
                        for (let c = 0; c < 3; c++) C[g + c] = Math.min(255, C[g + c] * (back ? 1.15 : 1.22));
                    }
                }
            }
            for (let yy = 1; yy < RH - 1; yy++) {
                for (let xx = 1; xx < RW - 1; xx++) {
                    const i = yy * RW + xx;
                    if (V[i] || F[i]) continue;
                    const n = V[i + RW], w = V[i + 1], e = V[i - 1];
                    if (n || w || e) {
                        shade(i * 4, 0.42);
                        if (isVoid) continue;
                        if (n && yy + 1 < RH && !Ba[i + RW]) {
                            const o = (i + RW) * 4;
                            C[o] = C[o] * 0.6 + 150 * 0.4;
                            C[o + 1] = C[o + 1] * 0.6 + 146 * 0.4;
                            C[o + 2] = C[o + 2] * 0.6 + 116 * 0.4;
                        }
                        if (w && !Ba[i + 1]) {
                            const o = (i + 1) * 4;
                            C[o] = C[o] * 0.75 + 150 * 0.25;
                            C[o + 1] = C[o + 1] * 0.75 + 146 * 0.25;
                            C[o + 2] = C[o + 2] * 0.75 + 116 * 0.25;
                        }
                    }
                }
            }
            yield;
            // the level's soft cast shadow on what is round it, down and to the east (the light is from the upper left): the floor's mask
            // blurred and moved SHADOW_OFF, darkening up to SHADOW_MAX
            {
                const R = SHADOW_BLUR, [sx, sy] = SHADOW_OFF;
                for (let yy = 0; yy < RH; yy++) {
                    let s = 0;
                    const row = yy * RW;
                    for (let xx = -R; xx <= R; xx++) s += V[row + Math.min(RW - 1, Math.max(0, xx - sx))] ? 1 : 0;
                    for (let xx = 0; xx < RW; xx++) {
                        tmp[row + xx] = s;
                        const a = xx + R + 1 - sx, b = xx - R - sx;
                        s += (V[row + Math.min(RW - 1, Math.max(0, a))] ? 1 : 0) - (V[row + Math.min(RW - 1, Math.max(0, b))] ? 1 : 0);
                    }
                }
                const k = 1 / ((2 * R + 1) * (2 * R + 1));
                for (let xx = 0; xx < RW; xx++) {
                    let s = 0;
                    for (let yy = -R; yy <= R; yy++) s += tmp[Math.min(RH - 1, Math.max(0, yy - sy)) * RW + xx];
                    for (let yy = 0; yy < RH; yy++) {
                        const i = yy * RW + xx;
                        if (!V[i] && !F[i] && s > 0) {
                            const f = 1 - SHADOW_MAX * Math.min(1, s * k * 1.6);
                            if (f < 0.985) shade(i * 4, f);
                        }
                        s += tmp[Math.min(RH - 1, Math.max(0, yy + R + 1 - sy)) * RW + xx] - tmp[Math.min(RH - 1, Math.max(0, yy - R - sy)) * RW + xx];
                    }
                }
            }
            yield;
            // rubble in heaps along the foot, and dry tufts against the foot and over the lip
            const STONE = M.stone || [[58, 55, 48], [72, 68, 58], [88, 83, 70], [104, 98, 82]];   // (a material may bring its own: the desert's sandstone)
            const TUFT = M.tuft || [[46, 44, 26], [62, 58, 32], [80, 74, 40]];
            const put = (xx, yy, c) => {
                if (xx < 0 || yy < 0 || xx >= RW || yy >= RH || V[yy * RW + xx]) return;
                const o = (yy * RW + xx) * 4;
                C[o] = c[0];
                C[o + 1] = c[1];
                C[o + 2] = c[2];
                C[o + 3] = 255;
            };
            for (let n = 0; n < feet.length; n += 2) {
                const xx = feet[n], yy = feet[n + 1], x = RX + xx;
                if (bare.length && isBare(x, RY + yy)) continue;   // (none across a south stair's foot: the slope comes down there)
                const heap = noise(x, li * 13, 40, seed + 12);
                if (lattice(x, li, seed + 13) < Math.pow(heap, 2.2) * 0.12) {
                    const big = lattice(x, li, seed + 14) < 0.15;
                    const w = big ? 6 + Math.floor(lattice(x, li, seed + 15) * 4) : 2 + Math.floor(lattice(x, li, seed + 15) * 4);
                    const h = Math.max(2, Math.round(w * (0.5 + lattice(x, li, seed + 16) * 0.25)));
                    const sy = yy + Math.floor(lattice(x, li, seed + 17) * (h + (big ? 3 : 5))) - h;
                    const col = STONE[Math.floor(lattice(x, li, seed + 18) * STONE.length)];
                    const ell = (ox, oy, c, ow, ohh) => {
                        for (let b = 0; b <= ohh; b++) for (let a = 0; a <= ow; a++) {
                            const u = (a - ow / 2) / (ow / 2 + 0.5), v = (b - ohh / 2) / (ohh / 2 + 0.5);
                            if (u * u + v * v <= 1) put(ox + a, oy + b, c);
                        }
                    };
                    ell(xx + 1, sy + 1, [14, 15, 18], w, h);                 // its shadow, down and to the right
                    ell(xx, sy, [22, 22, 24], w, h);                         // outline
                    ell(xx + 1, sy + 1, col, w - 2, h - 2);
                    if (w > 3) for (let a = 1; a <= w / 2; a++) put(xx + a, sy + 1, [Math.min(255, col[0] + 34), Math.min(255, col[1] + 34), Math.min(255, col[2] + 34)]);
                }
                if (M.tuft !== false && lattice(x, li, seed + 19) < 0.07) {
                    const hgt = 3 + Math.floor(lattice(x, li, seed + 20) * 4), c = TUFT[Math.floor(lattice(x, li, seed + 21) * 3)];
                    for (let b = 0; b < 3; b++) {
                        const dx = Math.floor(lattice(x + b, li, seed + 22) * 5) - 2;
                        for (let s = 0; s < hgt; s++) put(xx + Math.round((dx * s) / hgt), yy + 2 - s, c);
                    }
                }
            }
            for (let n = 0; n < lip.length && !isVoid && LS === 'grass'; n += 2) {   // (no grass over a lip of snow or rock)
                const xx = lip[n], yy = lip[n + 1], x = RX + xx;
                if (M.tuft !== false && lattice(x, li, seed + 27) < 0.035) {   // a root or a strand of grass hanging down the face from the lip
                    const len = 3 + Math.floor(lattice(x, li, seed + 28) * 6), c = lattice(x, li, seed + 29) < 0.5 ? [34, 32, 22] : [52, 47, 30];
                    for (let s = 0; s < len; s++) {
                        const ax = xx + (s > 2 && lattice(x + s, li, seed + 30) < 0.3 ? 1 : 0), ay = yy + s;
                        if (ax < RW && ay < RH && F[ay * RW + ax] === 1) {
                            const o = (ay * RW + ax) * 4;
                            C[o] = c[0];
                            C[o + 1] = c[1];
                            C[o + 2] = c[2];
                        }
                    }
                }
                if (M.tuft === false || lattice(x, li, seed + 23) >= 0.04) continue;
                const hgt = 3 + Math.floor(lattice(x, li, seed + 24) * 3), c = TUFT[Math.floor(lattice(x, li, seed + 25) * 3)];
                for (let b = 0; b < 2; b++) {
                    const dx = Math.floor(lattice(x + b, li, seed + 26) * 5) - 2;
                    for (let s = 0; s < hgt; s++) {
                        const ax = xx + Math.round((dx * s) / hgt), ay = yy + 1 - s;
                        if (ax >= 0 && ay >= 0 && ax < RW && ay < RH) {
                            const o = (ay * RW + ax) * 4;
                            C[o] = c[0];
                            C[o + 1] = c[1];
                            C[o + 2] = c[2];
                            C[o + 3] = 255;
                        }
                    }
                }
            }
            yield;
            // the stairs that climb onto this level
            // the floor under a stair's template pixel: the grass of whichever level the cell is on (a stair's carved cells are the level below)
            const floorPx = (x, y, o, f) => {
                const k = cellAt(x, y);
                const l = carve[k] === li ? li - 1 : Math.min(lv[k], li);
                grassAt(x, y, [LEVEL_SHIFT[0] * l, LEVEL_SHIFT[1] * l], C, o);
                const m = f * (1 + LEVEL_LIFT * l);
                C[o] *= m;
                C[o + 1] *= m;
                C[o + 2] *= m;
                C[o + 3] = 255;
            };
            // the level's own floor at a pixel (a side stair's top step runs on from it)
            // (v: 2 the grass hanging over a lip, 3 the rim before it, as on the face)
            const levelPx = (x, y, o, v = 1) => {
                grassAt(x, y, sh, C, o);
                const m = lift * lipLight(v, 0.5, x, y);
                for (let c = 0; c < 3; c++) C[o + c] *= m;
                deep(li, C, o);
                C[o + 3] = 255;
            };
            for (const s of stairs) {
                if (s.li !== li) continue;
                yield;
                if (ts && this._stairRock(s.st, li, C, RX, RY, RW, RH, tc, ts, seed, levelPx, F, { floorPx, SHD, SL: M.slope || {}, LS })) continue;
                if (this._stairFromTemplate(s.st, pack, li, C, RX, RY, RW, RH, tr, floorPx, seed)) continue;
                this._stair(s.st, li, C, RX, RY, RW, RH, tr, td, seed);
            }
        }

        yield;
        // ---------- water ----------
        let Wd = null, Wm = null, Rd = null, anyReed = false;
        if (M.water) {
            // the water of every material that draws its own (not only ours), so a lake running over into the next biome keeps one outline
            // and one shore; each material then draws the part of it in its own cells
            for (let k = 0; k < N; k++) if (!(cp[k] && cp[k].material.water)) wat[k] = 0;
            const lipC = M.bankLip || MUD_LIP, reeds = M.reeds !== false;
            let anyW = false;
            for (let k = 0; k < N && !anyW; k++) if (wat[k]) anyW = true;
            if (anyW) {
                // the water mask with a margin round the chunk (for the bands that look a few px across the shore)
                const P = 8, WW = CPX + 2 * P;
                const wv = (x, y) => bil(wat, x, y) + (noise(x, y, 14, seed + 50) - 0.5) * 0.36 + (noise(x, y, 4, seed + 51) - 0.5) * 0.08;
                const val = new Float32Array(WW * WW), inW = new Uint8Array(WW * WW);
                for (let yy = 0; yy < WW; yy++) for (let xx = 0; xx < WW; xx++) {
                    if (xx === 0 && (yy & 127) === 127) yield;
                    const v = wv(X0 - P + xx, Y0 - P + yy);
                    val[yy * WW + xx] = v;
                    inW[yy * WW + xx] = v > 0.5 ? 1 : 0;
                }
                yield;
                // how far each water pixel is from the land, up to 8 (chamfer), and how far below a bank (land straight up)
                const dist = new Uint8Array(WW * WW);
                for (let i = 0; i < WW * WW; i++) dist[i] = inW[i] ? 8 : 0;
                for (let pass = 0; pass < 2; pass++) {
                    const fw = pass === 0, nb = fw ? CHAMFER_FW : CHAMFER_BW;
                    if (pass) yield;
                    for (let n = 0; n < WW * WW; n++) {
                        const i = fw ? n : WW * WW - 1 - n;
                        if (!dist[i]) continue;
                        const xx = i % WW;
                        let d = dist[i];
                        for (let q = 0; q < 8; q += 2) {
                            const dx = nb[q], x2 = xx + dx, j = i + nb[q + 1] * WW + dx;
                            if (x2 < 0 || x2 >= WW || j < 0 || j >= WW * WW) continue;
                            if (dist[j] + 1 < d) d = dist[j] + 1;
                        }
                        dist[i] = d;
                    }
                }
                yield;
                Wd = new Uint8ClampedArray(CPX * CPX * 4);
                Wm = new Uint8ClampedArray(CPX * CPX * 4);
                Rd = new Uint8ClampedArray(CPX * CPX * 4);
                const put = (A, o, c, a = 255) => { A[o] = c[0]; A[o + 1] = c[1]; A[o + 2] = c[2]; A[o + 3] = a; };
                for (let yy = 0; yy < CPX; yy++) {
                    const y = Y0 + yy;
                    if ((yy & 127) === 127) yield;
                    for (let xx = 0; xx < CPX; xx++) {
                        const x = X0 + xx, i = (yy + P) * WW + xx + P, o = (yy * CPX + xx) * 4;
                        if (!inW[i]) {
                            // the bank: a pale mud lip on the water's edge, wet dark mud a little way up from it
                            const v = val[i];
                            if (v > 0.5 - 0.2 && G[o + 3]) {
                                let edge = false;
                                for (const j of [i - 1, i + 1, i - WW, i + WW]) if (inW[j]) edge = true;
                                if (edge && inW[i + WW]) put(G, o, lipC);
                                else {
                                    texAt(td, x, y, G, o);
                                    const f = 0.62 + (0.5 - v) * 1.2;
                                    G[o] *= f; G[o + 1] *= f; G[o + 2] *= f;
                                }
                            }
                            continue;
                        }
                        if (cp[cellAt(x, y)] !== pack) continue;   // (the next biome's water: drawn by it)
                        // the bank above throws its band of shade down onto the water; the other shores a thin dark line
                        let under = 0;
                        for (let d = 1; d <= 6; d++) if (!inW[i - d * WW]) { under = d; break; }
                        const d = dist[i];
                        let c = WATER;
                        if (under && under <= 3 + Math.round(noise(x, y, 6, seed + 52) * 3)) c = BANK_SHADE;
                        else if (d <= 1) c = SHORE_LINE;
                        else if (d >= 8 && noise(x, y, 40, seed + 53) > 0.55) c = WATER_DEEP;
                        put(Wd, o, c);
                        Wm[o + 3] = 255;
                        // reeds: clumps in the shallows, each a few stalks standing up from the water
                        if (reeds && d >= 2 && d <= 7 && lattice(x, y, seed + 60) < 0.012 && noise(x, y, 26, seed + 61) > 0.5) {
                            const n = 3 + Math.floor(lattice(x, y, seed + 62) * 4);
                            for (let s = 0; s < n; s++) {
                                const sx = xx + s * 2 - n + Math.round((lattice(x + s, y, seed + 63) - 0.5) * 2);
                                const hgt = 8 + Math.floor(lattice(x, y + s, seed + 64) * 10);
                                const lean = lattice(x - s, y, seed + 65) < 0.5 ? -1 : 1;
                                for (let t = 0; t < hgt; t++) {
                                    const px = sx + (t > hgt * 0.6 ? lean : 0), py = yy - t;
                                    if (px < 1 || px >= CPX - 1 || py < 0) continue;
                                    const q = (py * CPX + px) * 4;
                                    put(Rd, q, t >= hgt - 2 ? REED[1] : REED[0]);
                                    put(Rd, q + 4, REED[2]);
                                    if (!Rd[q - 1]) put(Rd, q - 4, REED[2]);   // (a dark edge each side, like the concept's outline)
                                    anyReed = true;
                                }
                            }
                        }
                    }
                }
            }
        }

        const toCanvas = (data, w, h, sx, sy) => {
            if (typeof document === 'undefined') return null;
            const cv = document.createElement('canvas');
            cv.width = CPX;
            cv.height = CPX;
            const g = cv.getContext('2d');
            const id = g.createImageData(CPX, CPX);
            if (w === CPX && sx === 0 && sy === 0) id.data.set(data);
            else for (let yy = 0; yy < CPX; yy++) id.data.set(data.subarray(((yy + sy) * w + sx) * 4, ((yy + sy) * w + sx + CPX) * 4), yy * CPX * 4);
            g.putImageData(id, 0, 0);
            return cv;
        };
        // lighter than the textures as painted: the game's daylight darkens the screen, and the terrain should stay readable under it
        const lighten = (data) => {
            for (let o = 0; o < data.length; o += 4) {
                if (data[o + 3] === 0) continue;
                if (data[o + 3] < 255 && data[o] < 40 && data[o + 1] < 40 && data[o + 2] < 40) continue;   // (a see-through shadow keeps its colour)
                data[o] = data[o] * LIGHTEN + LIGHTEN_ADD;
                data[o + 1] = data[o + 1] * LIGHTEN + LIGHTEN_ADD;
                data[o + 2] = data[o + 2] * LIGHTEN + LIGHTEN_ADD;
            }
        };
        yield;
        lighten(G);
        const out = { ground: toCanvas(G, CPX, CPX, 0, 0), cliffs: null, water: null, waterMask: null, reeds: null, others };
        if (anyLevel) {
            yield;
            lighten(C);
            out.cliffs = toCanvas(C, RW, RH, PADX, PADT);
        }
        if (Wd) {
            yield;
            lighten(Wd);
            out.water = toCanvas(Wd, CPX, CPX, 0, 0);
            out.waterMask = toCanvas(Wm, CPX, CPX, 0, 0);
        }
        if (anyReed) {
            yield;
            lighten(Rd);
            out.reeds = toCanvas(Rd, CPX, CPX, 0, 0);
        }
        return out;
    }

    /* A stair cut into the rock, drawn into the cliff layer C (region RX, RY, RW x RH). Dressed stone: each tread lit along its front edge
       (chipped here and there), worn to dirt down the middle; the risers are the rock's face, smoothed; the cut's side walls are rock too, the
       one away from the light dark (and shading the steps beside it), the one facing it lit. */
    /* The old stair sheet (the pack's cliffStairs) as the template for the north and side stairs: every pixel of the piece is repainted from
       the terrain, keeping the sheet's light and shade. Its grass becomes the grass of the level under it, its rock the cliff's rock and its
       outlines stay dark; a pixel's brightness against the sheet's plain grass (or rock) scales ours. Returns false when there is no sheet. */
    _stairTemplate(pack) {
        // (a material's `stairs`: another pack's stair sheet as the template, when its own is not green grass over red-brown rock, which is
        // how the template tells floor from rock: the caves' and the snow's take the plains')
        const key = (pack.material && pack.material.stairs) || pack.cliffStairs;
        if (!key) return null;
        let t = this._tpl && this._tpl.get(key);
        if (t) return t;
        const px = this._pixels(key);
        if (!px) return null;
        const n = px.w * px.h, cls = new Uint8Array(n), f = new Float32Array(n);
        const gl = [], rl = [];
        for (let i = 0; i < n; i++) {
            const r = px.d[i * 4], g = px.d[i * 4 + 1], b = px.d[i * 4 + 2], a = px.d[i * 4 + 3];
            if (a < 128) continue;
            const lum = (r + g + b) / 3;
            if (lum < 28) cls[i] = 3;              // outline
            else if (g >= r) { cls[i] = 1; gl.push(lum); }   // grass
            else { cls[i] = 2; rl.push(lum); }     // rock
            f[i] = lum;
        }
        const median = (a) => (a.sort((x, y) => x - y), a[a.length >> 1] || 1);
        const gb = median(gl), rb = median(rl);
        for (let i = 0; i < n; i++) {
            if (cls[i] === 1) f[i] = Math.max(0.35, Math.min(1.35, f[i] / gb));
            else if (cls[i] === 2) f[i] = Math.max(0.3, Math.min(1.7, f[i] / rb));
        }
        // solid rock (a pixel whose neighbourhood is nearly all rock or outline: the face of a block, not a thin lip) and the sheet's broad
        // light over it (its shade averaged, so its cobbles do not show through the cliff's own grain)
        const mass = new Uint8Array(n), fs = new Float32Array(n), R = 3;
        for (let y = 0; y < px.h; y++) {
            for (let x = 0; x < px.w; x++) {
                const i = y * px.w + x;
                if (cls[i] < 2) continue;
                let rock = 0, all = 0, sf = 0, sn = 0;
                for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
                    const xx = x + dx, yy = y + dy;
                    if (xx < 0 || yy < 0 || xx >= px.w || yy >= px.h) continue;
                    const j = yy * px.w + xx;
                    all++;
                    if (cls[j] >= 2) rock++;
                    if (cls[j] === 2) { sf += f[j]; sn++; }
                }
                if (rock / all > 0.86 && sn) { mass[i] = 1; fs[i] = sf / sn; }
            }
        }
        // the grass's shade softened (averaged over the grass round it), so the sheet's hard-edged shadows fade into the terrain's grass
        const fg = new Float32Array(n), G = 6;
        for (let y = 0; y < px.h; y++) {
            for (let x = 0; x < px.w; x++) {
                const i = y * px.w + x;
                if (cls[i] !== 1) continue;
                let s = 0, c = 0;
                for (let dy = -G; dy <= G; dy++) for (let dx = -G; dx <= G; dx++) {
                    const xx = x + dx, yy = y + dy;
                    if (xx < 0 || yy < 0 || xx >= px.w || yy >= px.h) continue;
                    const j = yy * px.w + xx;
                    if (cls[j] === 1) { s += f[j]; c++; }
                }
                fg[i] = 1 + ((c ? s / c : f[i]) - 1) * 0.75;
            }
        }
        t = { w: px.w, h: px.h, cls, f, mass, fs, fg };
        (this._tpl || (this._tpl = new Map())).set(key, t);
        return t;
    }
    // a texture's colours by brightness: at(lum) -> the colour of that brightness (the average of the texture's colours near it)
    /* the face's stones: a jittered brick of cells (STONE_W x STONE_H, every other row half a stone along), each pixel the nearest cell's;
       0 (a crevice) where two stones meet, else a brown 1..5: the stone's own tone, lighter on its upper left, darker on its lower right */
    _stone(u, v, seed) {
        const j0 = Math.floor(v / STONE_H);
        let d1 = 1e9, d2 = 1e9, best = 0, bx = 0, by = 0;
        for (let j = j0 - 1; j <= j0 + 1; j++) {
            const off = j & 1 ? STONE_W / 2 : 0, i0 = Math.floor((u - off) / STONE_W);
            for (let i = i0 - 1; i <= i0 + 1; i++) {
                const sx = i * STONE_W + off + (lattice(i, j, seed + 61) - 0.5) * STONE_W * 0.7;
                const sy = j * STONE_H + (lattice(i, j, seed + 62) - 0.5) * STONE_H * 0.6;
                const dx = (u - sx) / STONE_W, dy = (v - sy) / STONE_H, dd = dx * dx + dy * dy;
                if (dd < d1) { d2 = d1; d1 = dd; best = lattice(i, j, seed + 63); bx = dx; by = dy; }
                else if (dd < d2) d2 = dd;
            }
        }
        if (Math.sqrt(d2) - Math.sqrt(d1) < 0.07) return 0;
        const lit = -(bx + by);                      // toward the upper left of its own stone
        return Math.max(1, Math.min(5, 2 + Math.floor(best * 2.2) + (lit > 0.32 ? 1 : 0) - (lit < -0.3 ? 1 : 0)));
    }
    _ramp(tex) {
        if (tex._ramp) return tex._ramp;
        const N = 32, sum = new Float64Array(N * 4);
        let total = 0;
        for (let i = 0; i < tex.d.length; i += 4) total += (tex.d[i] + tex.d[i + 1] + tex.d[i + 2]) / 3;
        const mean = total / (tex.d.length / 4);
        for (let i = 0; i < tex.d.length; i += 4) {
            const l = (tex.d[i] + tex.d[i + 1] + tex.d[i + 2]) / 3, b = Math.min(N - 1, Math.floor((l / 256) * N)) * 4;
            sum[b] += tex.d[i];
            sum[b + 1] += tex.d[i + 1];
            sum[b + 2] += tex.d[i + 2];
            sum[b + 3]++;
        }
        // each bin's average hue, scaled to the bin's brightness; empty bins borrow the nearest filled one's hue
        const cols = [];
        let last = null;
        for (let b = 0; b < N; b++) if (sum[b * 4 + 3]) { last = [sum[b * 4] / sum[b * 4 + 3], sum[b * 4 + 1] / sum[b * 4 + 3], sum[b * 4 + 2] / sum[b * 4 + 3]]; break; }
        for (let b = 0; b < N; b++) {
            if (sum[b * 4 + 3]) last = [sum[b * 4] / sum[b * 4 + 3], sum[b * 4 + 1] / sum[b * 4 + 3], sum[b * 4 + 2] / sum[b * 4 + 3]];
            const l = (last[0] + last[1] + last[2]) / 3 || 1, want = ((b + 0.5) / N) * 256;
            cols.push([last[0] * want / l, last[1] * want / l, last[2] * want / l]);
        }
        // one hue (the texture's mid-tones'), at any brightness: highlights and shadows stay rock-coloured
        let hr = 0, hg = 0, hb = 0, hn = 0;
        for (let b = Math.floor((mean / 256) * N) - 2; b <= Math.floor((mean / 256) * N) + 2; b++) {
            if (b < 0 || b >= N || !sum[b * 4 + 3]) continue;
            hr += sum[b * 4]; hg += sum[b * 4 + 1]; hb += sum[b * 4 + 2]; hn += sum[b * 4 + 3];
        }
        const hl = (hr + hg + hb) / 3 / (hn || 1) || 1, hue = [hr / (hn || 1) / hl, hg / (hn || 1) / hl, hb / (hn || 1) / hl];
        void cols;
        tex._ramp = { mean, at: (lum) => [hue[0] * lum, hue[1] * lum, hue[2] * lum] };
        return tex._ramp;
    }
    _stairFromTemplate(st, pack, li, C, RX, RY, RW, RH, tr, floorPx, seed) {
        const t = this._stairTemplate(pack);
        const rects = (pack.stairRects || STAIR_RECTS)[st.kind];
        const rect = rects && rects[st.style % rects.length];
        if (!t || !rect) return false;
        const ramp = this._ramp(tr);
        const X0 = st.ox * T, Y0 = st.oy * T;
        // a south stair keeps to its flight and the posts beside it: past them the level's own face and floor run on (the sheet's
        // blocks there are a lower face than ours)
        const u0 = st.kind === 'S' ? T - 14 : 0, u1 = st.kind === 'S' ? rect[2] - T + 14 : rect[2];
        const FE = 9;   // the grass fades into what is round the piece over this many px
        // how far each pixel of the piece is from the nearest pixel not painted (outside the piece, or see-through in the sheet), up to FE
        const ek = rect.join(',') + ':' + u0 + ':' + u1;
        let edge = t.edges && t.edges.get(ek);
        if (!edge) {
            const W = rect[2], H = rect[3];
            edge = new Float32Array(W * H);
            for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
                const s = (rect[1] + v) * t.w + rect[0] + u;
                edge[v * W + u] = u < u0 || u >= u1 || !t.cls[s] ? 0 : Math.min(FE, u - u0 + 1, u1 - u, v + 1, H - v);
            }
            // two chamfer passes: the distance to the nearest unpainted pixel
            for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
                const i = v * W + u;
                if (u > 0) edge[i] = Math.min(edge[i], edge[i - 1] + 1);
                if (v > 0) edge[i] = Math.min(edge[i], edge[i - W] + 1);
                if (u > 0 && v > 0) edge[i] = Math.min(edge[i], edge[i - W - 1] + 1.41);
                if (u < W - 1 && v > 0) edge[i] = Math.min(edge[i], edge[i - W + 1] + 1.41);
            }
            for (let v = H - 1; v >= 0; v--) for (let u = W - 1; u >= 0; u--) {
                const i = v * W + u;
                if (u < W - 1) edge[i] = Math.min(edge[i], edge[i + 1] + 1);
                if (v < H - 1) edge[i] = Math.min(edge[i], edge[i + W] + 1);
                if (u < W - 1 && v < H - 1) edge[i] = Math.min(edge[i], edge[i + W + 1] + 1.41);
                if (u > 0 && v < H - 1) edge[i] = Math.min(edge[i], edge[i + W - 1] + 1.41);
            }
            (t.edges || (t.edges = new Map())).set(ek, edge);
        }
        for (let v = 0; v < rect[3]; v++) {
            const yy = Y0 + v - RY;
            if (yy < 0 || yy >= RH) continue;
            for (let u = u0; u < u1; u++) {
                const xx = X0 + u - RX;
                if (xx < 0 || xx >= RW) continue;
                const s = (rect[1] + v) * t.w + rect[0] + u, c = t.cls[s];
                if (!c) continue;
                const x = X0 + u, y = Y0 + v, o = (yy * RW + xx) * 4;
                if (c === 1) {
                    // grass: the softened shade, faded at the piece's edge into what is already there (the level's rim, its shadow, the ground)
                    const db = edge[v * rect[2] + u] - 1;
                    const fe = Math.max(0, Math.min(1, (db + (noise(x, y, 5, seed + 70) - 0.5) * 8) / FE));
                    if (fe <= 0) continue;
                    const r0 = C[o], g0 = C[o + 1], b0 = C[o + 2], a0 = C[o + 3];
                    floorPx(x, y, o, 1 + (t.fg[s] - 1) * fe);
                    if (fe < 1) {
                        if (a0 === 0) C[o + 3] = Math.round(255 * fe);
                        else {
                            C[o] = r0 * (1 - fe) + C[o] * fe;
                            C[o + 1] = g0 * (1 - fe) + C[o + 1] * fe;
                            C[o + 2] = b0 * (1 - fe) + C[o + 2] * fe;
                            C[o + 3] = a0 * (1 - fe) + 255 * fe;
                        }
                    }
                } else if (t.mass[s]) {
                    // solid rock: the cliff's own layered rock, lit as the sheet lights it broadly
                    const tx = ((x % tr.w) + tr.w) % tr.w, ty = (((y + li * 53) % tr.h) + tr.h) % tr.h, q = (ty * tr.w + tx) * 4;
                    const k = 0.7 + 0.35 * t.fs[s];
                    C[o] = tr.d[q] * k;
                    C[o + 1] = tr.d[q + 1] * k;
                    C[o + 2] = tr.d[q + 2] * k;
                    C[o + 3] = 255;
                } else if (c === 2) {
                    // the sheet's rock shade picked from the cliff rock's own colours (its ramp), a little of the rock's grain over it
                    const tx = ((x % tr.w) + tr.w) % tr.w, ty = (((y + li * 53) % tr.h) + tr.h) % tr.h, q = (ty * tr.w + tx) * 4;
                    const k = 1 + (t.f[s] - 1) * 1.35;
                    const rc = ramp.at(k * ramp.mean);
                    const grain = ((tr.d[q] + tr.d[q + 1] + tr.d[q + 2]) / 3 / ramp.mean - 1) * 0.25 + 1;
                    C[o] = rc[0] * grain;
                    C[o + 1] = rc[1] * grain;
                    C[o + 2] = rc[2] * grain;
                    C[o + 3] = 255;
                } else {
                    C[o] = 22;
                    C[o + 1] = 20;
                    C[o + 2] = 19;
                    C[o + 3] = 255;
                }
            }
        }
        return true;
    }

    /* A stair cut out of the level's own stone (a biome with a drawn face): its treads the tops of the face's blocks, its risers and the
       blocks of a side flight the face itself, its cheeks the side walls' stone; so a stair is the same rock as the cliff it is cut into.
         S  down the face toward the viewer, cut a little back into the level; cheeks either side, the west one in shade
         N  down into a north edge, away from the viewer: each tread, its lit nose, the drop to the next, darker as it goes down
         E/W a side flight in the notch cut out of the level (see _bakeOne's carve): blocks stepping down against the face of the level
             behind them, each block its tread and its front, which is the face's stone at the same height as the face beside it */
    _stairRock(st, li, C, RX, RY, RW, RH, tc, ts, seed, levelPx, F, ex = {}) {
        if (!'SNEW'.includes(st.kind)) return false;
        // ex: floorPx (the ground the slope comes down to), SHD (the material's own shadow colour: see shade), SL (how much of a slope's
        // detail it shows: { relief: its rises, path: the worn way's bare earth, stones: the stones sticking out of it }, each 0 to 1)
        const { floorPx, SHD } = ex, SL = ex.SL || {};
        const slRelief = SL.relief !== undefined ? SL.relief : 1, slPath = SL.path !== undefined ? SL.path : 1, slStones = SL.stones !== undefined ? SL.stones : 1;
        // darken a pixel by f as a shadow: toward the material's own shadow colour when it has one
        const shadowPx = (o, f) => {
            if (SHD && f < 1) {
                const a = (1 - f) * SHD.k;
                for (let c = 0; c < 3; c++) C[o + c] = C[o + c] * (1 - a) + SHD.col[c] * a;
            } else for (let c = 0; c < 3; c++) C[o + c] *= f;
        };
        const w = st.walk;
        const x0 = w[0] * T, x1 = (w[0] + w[2]) * T;
        const at = (x, y) => {
            const xx = x - RX, yy = y - RY;
            return xx < 0 || yy < 0 || xx >= RW || yy >= RH ? -1 : (yy * RW + xx) * 4;
        };
        // the face's stone at texture row ty (along it from x), times f
        const face = (x, y, tx, ty, f) => {
            const o = at(x, y);
            if (o < 0) return;
            const s = (((((tx + li * 97) % tc.w) + tc.w) % tc.w) + Math.max(0, Math.min(tc.h - 1, Math.floor(ty))) * tc.w) * 4;
            C[o] = tc.d[s] * f;
            C[o + 1] = tc.d[s + 1] * f;
            C[o + 2] = tc.d[s + 2] * f;
            C[o + 3] = 255;
        };
        // a tread: the same stone dressed smooth (half its grain taken out toward the face's own lit colour) and lighter, so the way up
        // reads at a glance against the rough face round it
        if (!tc.mean) {
            let r = 0, g = 0, b = 0, n = 0;
            for (let y = 2; y < Math.min(tc.h, 24); y++) for (let x = 0; x < tc.w; x++) { const s = (y * tc.w + x) * 4; r += tc.d[s]; g += tc.d[s + 1]; b += tc.d[s + 2]; n++; }
            tc.mean = [r / n, g / n, b / n];
        }
        const slab = (x, y, tx, ty, f) => {
            const o = at(x, y);
            if (o < 0) return;
            const s = (((((tx + li * 97) % tc.w) + tc.w) % tc.w) + Math.max(0, Math.min(tc.h - 1, Math.floor(ty))) * tc.w) * 4;
            // laid in blocks: a joint every 20 to 30 px, staggered from one step to the next (`tx` carries the step's own offset)
            const j = ((tx % 26) + 26) % 26 === 0 || lattice(Math.floor(tx / 26), Math.floor(ty / 40), seed + 91) < 0.15 && ((tx % 13) + 13) % 13 === 0 ? 0.62 : 1;
            for (let c = 0; c < 3; c++) C[o + c] = (tc.d[s + c] * 0.5 + tc.mean[c] * 0.5) * f * 1.18 * j;
            C[o + 3] = 255;
        };
        // an edge's stone (a cheek, a rim), `a` px from its inner edge, in the edge's light; `u` the coordinate it runs along
        const side = (x, y, a, f, u = y) => {
            const o = at(x, y);
            if (o < 0) return;
            const s = (((((u + li * 61) % ts.w) + ts.w) % ts.w) + Math.max(0, Math.min(ts.h - 1, a)) * ts.w) * 4;
            C[o] = ts.d[s] * f;
            C[o + 1] = ts.d[s + 1] * f;
            C[o + 2] = ts.d[s + 2] * f;
            C[o + 3] = 255;
        };
        const shadeAt = (x, y, f) => {
            const o = at(x, y);
            if (o < 0 || !C[o + 3]) return;
            shadowPx(o, f);
        };
        // the level's grass hanging over a flight's end (no ruled line where the steps meet the floor): `dir` +1 when the floor is above
        // (north of) yEdge and hangs down over the steps, -1 when it is below and hangs up; a soft shadow under it
        const grassLip = (xa, xb, yEdge, dir) => {
            for (let x = xa; x < xb; x++) {
                const dep = 1 + Math.floor(noise(x, yEdge, 3, seed + 211) * 3.5);
                for (let i = 0; i < dep; i++) {
                    const y = dir > 0 ? yEdge + i : yEdge - 1 - i, o = at(x, y);
                    if (o >= 0) levelPx(x, y, o, dir > 0 ? 2 : 1);
                }
                shadeAt(x, dir > 0 ? yEdge + dep : yEdge - 1 - dep, 0.62);
                shadeAt(x, dir > 0 ? yEdge + dep + 1 : yEdge - 2 - dep, 0.85);
            }
        };
        // a post's square corner rounded off into the floor: (cx, cy) the corner pixel, (sx, sy) the way into the post
        const roundCorner = (cx, cy, sx, sy, R) => {
            for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) {
                const dx = R - 0.5 - i, dy = R - 0.5 - j;
                if (dx * dx + dy * dy <= R * R) continue;
                const x = cx + sx * i, y = cy + sy * j, o = at(x, y);
                if (o >= 0) levelPx(x, y, o);
            }
        };
        // the nearest of a scatter of stones SZ px apart: its centre, the gap to the next nearest (a crack where it is small), its id
        const cellAt2 = (x, y, SZ, sd) => {
            const cx = Math.floor(x / SZ), cy = Math.floor(y / SZ);
            let d1 = 1e9, d2 = 1e9, fx = 0, fy = 0, id = 0;
            for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
                const px = (i + 0.1 + 0.8 * lattice(i, j, sd)) * SZ, py = (j + 0.1 + 0.8 * lattice(i, j, sd + 1)) * SZ;
                const dd = (x - px) * (x - px) + (y - py) * (y - py) * 1.4;
                if (dd < d1) { d2 = d1; d1 = dd; fx = px; fy = py; id = i * 131 + j; } else if (dd < d2) d2 = dd;
            }
            return [fx, fy, Math.sqrt(d2) - Math.sqrt(d1), id];
        };
        // a shadow on the ground, see-through in this canvas as the face's own foot shadow is: where one is already there the darker of the
        // two (shadows do not stack); what is painted over the ground (rubble, tufts) is left as it is
        const groundShade = (x, y, f) => {
            const o = at(x, y);
            if (o < 0 || f >= 1) return;
            const a = Math.round((1 - f) * 255 * (SHD ? SHD.k : 1)), sc = SHD ? SHD.col : [10, 12, 18];
            if (C[o + 3] === 0) { C[o] = sc[0]; C[o + 1] = sc[1]; C[o + 2] = sc[2]; C[o + 3] = a; }
            else if (C[o + 3] < 255) C[o + 3] = Math.max(C[o + 3], a);
        };
        const FOOT_SH = 0.62, FOOT_LEN = 11;   // the face's foot shadow on the ground (see the face loop: 0.62, 8 to 14 px long)
        // a natural slope of the level's grass at (x, y): `t` how far down it (0 at its top, 1 at its foot), `c` px along it (the way down),
        // `ac` across it and `pathAc` where the worn way up runs across it there; `dark` how much darker its foot is (how far it faces away
        // from the light), `sh` the shadow on it. It goes down in uneven soft rises (a lit brow over a shaded foot, wandering across it),
        // stones of the cliff's rock stick out of it (lit on their upper left, a shadow down and to the right of each) and the worn way up
        // shows bare earth.
        // (`relief` how strongly its rises show, `side` 0 to 1 how near one of its rock sides: more stones there, the slope breaking up
        // into the cliff's rock)
        const slope = (x, y, o, t, c, ac, pathAc, dark, sh, relief = 1, side = 0) => {
            relief *= slRelief;
            let m = (1 - dark * t) * sh;
            const cc = c + (noise(x, y, 14, seed + 253) - 0.5) * 12 + (noise(x, y, 5, seed + 254) - 0.5) * 3;
            const band = ((cc % 11) + 11) % 11;
            if (t > 0.06 && t < 0.97) m *= band < 1.5 ? 1 + 0.1 * relief : band < 4 ? 1 - (0.18 - 0.05 * (band - 1.5)) * relief : 1;
            const [fx, fy, , id] = cellAt2(x, y, 10, seed + 321);
            const big = lattice(id, 3, seed + 322), rad = 2.4 + big * 4, rock = big < (0.42 + 0.4 * side) * slStones && t > 0.05 && t < 0.97;
            if (rock && Math.hypot(x - fx, (y - fy) * 1.3) < rad) {
                const s = ((((x + li * 61) % ts.w + ts.w) % ts.w) + Math.min(ts.h - 1, 3 + ((y % 9) + 9) % 9) * ts.w) * 4;
                const lit = 1.3 - 0.08 * Math.max(-3, Math.min(5, (x - fx) + (y - fy)));
                const f = m * lit * edgeTone(6, TONE_N) * (0.9 + 0.2 * lattice(id, 4, seed + 323));
                for (let ch = 0; ch < 3; ch++) C[o + ch] = ts.d[s + ch] * f;
                C[o + 3] = 255;
                return;
            }
            if (rock && Math.hypot(x - fx - 1.5, (y - fy - 1.5) * 1.3) < rad + 0.5) m *= 0.7;   // the stone's shadow
            levelPx(x, y, o);
            // toward its foot the level's floor gives way to the ground it comes down to (its own grain and light, so no seam shows there)
            const wf = floorPx ? Math.max(0, Math.min(1, (t - 0.5) / 0.5)) : 0;
            if (wf > 0) {
                const up = [C[o], C[o + 1], C[o + 2]], s = wf * wf * (3 - 2 * wf);
                floorPx(x, y, o, 1);
                for (let ch = 0; ch < 3; ch++) C[o + ch] = up[ch] * (1 - s) + C[o + ch] * s;
            }
            const pd = Math.abs(ac - pathAc) - (5 + noise(x, y, 7, seed + 252) * 4) * (0.7 + 0.6 * noise(x, y, 4, seed + 255));
            if (pd < 0 && t > 0.03 && slPath > 0) {   // the worn way up: bare earth showing through, patchy at its sides
                const k = Math.min(1, -pd / 2) * 0.55 * Math.min(1, t * 8) * slPath;
                for (let ch = 0; ch < 3; ch++) C[o + ch] = C[o + ch] * (1 - k) + tc.mean[ch] * 0.85 * k;
            }
            if (m >= 1) for (let ch = 0; ch < 3; ch++) C[o + ch] *= m;
            else shadowPx(o, m);
        };
        // a wall's soft shadow `wsh` px wide on what is beside it (`ex` px from the wall): FOOT_SH inside, fading over 3 px
        const wallShadow = (ex, wsh) => (ex < wsh ? FOOT_SH + 0.08 : ex < wsh + 3 ? FOOT_SH + 0.08 + (0.92 - FOOT_SH) * (ex - wsh) / 3 : 1);
        if (st.kind === 'S') {
            const blob = this.blob;
            let edge = w[1] - 1;
            for (let rr = w[1] + w[3]; rr >= w[1] - 1; rr--) {
                if (blob.info(w[0] - 1, rr).lv >= li || blob.info(w[0] + w[2], rr).lv >= li) { edge = rr; break; }
            }
            // a slope cut back into the level and down through the face, between its posts (each an end of the face, its foot cut at 45
            // degrees, the slope spreading out under the cut). The faces' foot shadow either side comes in over it from each post: SW px
            // across at its foot, narrowing up it to nothing at its top, and none at all in the middle of its foot
            const lipY = edge * T + FACE_TOP, footY = lipY + FACE_H, top = lipY - STAIR_S_TOP;
            const CH = 6, SW = 16;   // how far it spreads under a post's cut foot; how far the shadow comes in over its foot
            const xm = (x0 + x1) / 2;
            // how much of the faces' foot shadow reaches `dist` px in from the slope's side at its foot (1 under the posts, 0 from SW on)
            const reachAt = (dist) => (dist <= 0 ? 1 : dist >= SW + 3 ? 0 : Math.pow(1 - dist / (SW + 3), 1.6));
            if (ex.LS === 'snow') {
                // under snow the posts do not stand up out of the level: its snow lies over them down to the lip, and the slope is cut
                // into it (laid first: the slope's ragged sides leave snow, not the posts' rock, where they fall short)
                for (let y = top - 2; y < lipY + 1; y++) {
                    for (const [xa, xb] of [[x0 - POST - 2, x0 + 3], [x1 - 3, x1 + POST + 2]]) {
                        for (let x = xa; x < xb; x++) { const o = at(x, y); if (o >= 0) levelPx(x, y, o, y >= lipY - 1 ? 2 : 1); }
                    }
                }
            }
            for (let y = top; y < footY; y++) {
                const t = (y - top) / (footY - top);
                const b = Math.max(0, y - (footY - CH));
                const jl = b ? 0 : Math.floor(noise(x0, y, 4, seed + 231) * 2.6), jr = b ? 0 : Math.floor(noise(x1, y, 4, seed + 232) * 2.6);
                const pathX = xm + (noise(xm, y, 18, seed + 251) - 0.5) * 22;
                for (let x = x0 - b + jl; x < x1 + b - jr; x++) {
                    const o = at(x, y);
                    if (o < 0) continue;
                    const side = Math.max(0, 1 - Math.min(x - (x0 - b), x1 + b - 1 - x) / 9);
                    const dist = Math.min(x - (x0 - b + jl), x1 + b - jr - 1 - x);
                    slope(x, y, o, t, y - top, x, pathX, 0.1, wallShadow(dist, 0.5 + (SW - 0.5) * Math.pow(t, 1.5)), 1.7, side);
                }
            }
            // the face's foot (its crease) where it shows under the slope's own: the slope carries on over it
            for (let y = footY; y < footY + 4; y++) {
                for (let x = x0 - CH; x < x1 + CH; x++) {
                    const o = at(x, y);
                    if (o >= 0 && F[o >> 2] === 1) slope(x, y, o, 1, y - top, x, xm, 0.1, 1, 1.7, 1);
                }
            }
            // the cliff's foot shadow on the ground runs on under its posts as dark and as long as the face's own (the same length along x
            // as the face loop gives it), joined to it; in front of the slope it shortens toward the middle, gone there. (The face loop
            // leaves this stretch to it, so it is laid once: over the ground below, see-through; over a lower level, darkening it)
            for (let x = x0 - POST - 2; x < x1 + POST + 2; x++) {
                const g = reachAt(Math.min(x - (x0 - CH), x1 + CH - 1 - x));
                if (g <= 0) continue;
                for (let y = footY - 1; y < footY + 1; y++) { const o = at(x, y); if (o >= 0 && F[o >> 2] !== 1 && C[o + 3] === 255) shadeAt(x, y, 1 - 0.25 * g); }   // its foot
                const len = Math.round((10 + Math.round(noise(x, li * 7, 30, seed + 4) * 6)) * g);
                for (let d = 0; d <= len; d++) {
                    const y = footY + d, o = at(x, y), f = d <= 2 && g > 0.6 ? 0.5 : FOOT_SH;
                    if (o < 0 || F[o >> 2] === 1) continue;
                    if (C[o + 3] === 255) shadeAt(x, y, f);
                    else groundShade(x, y, f);
                }
            }
            if (ex.LS !== 'snow') {
                roundCorner(x0 - POST, top, 1, 1, 5);   // the posts' tops rounded
                roundCorner(x1 + POST - 1, top, -1, 1, 5);
            }
            return true;
        }
        if (st.kind === 'N') {
            // down through the back edge, away from the viewer (and the light: darker the further down), between its posts
            const yS = w[1] * T + STAIR_N_LEN, yN = w[1] * T - SIDE_OUT - 4;   // (its ragged foot out on the ground, past the floor's lit edge)
            const xm = (x0 + x1) / 2;
            for (let y = yN; y < yS; y++) {
                const jl = Math.floor(noise(x0, y, 4, seed + 233) * 2.6), jr = Math.floor(noise(x1, y, 4, seed + 234) * 2.6);
                const t = (yS - y) / (yS - yN);
                const pathX = xm + (noise(xm, y, 18, seed + 251) - 0.5) * 22;
                for (let x = x0 + jl; x < x1 - jr; x++) {
                    if (y < yN + 3 && noise(x, y, 3, seed + 235) * 4 > y - yN + 1) continue;     // its foot ragged against the ground below
                    const o = at(x, y);
                    if (o < 0) continue;
                    const side = Math.max(0, 1 - Math.min(x - x0, x1 - 1 - x) / 7);
                    slope(x, y, o, t, yS - y, x, pathX, 0.3, wallShadow(x - x0 - jl, 1.5 + t * 7), 1, side * 0.7);
                }
            }
            roundCorner(x0 - POST, yS - 1, 1, -1, 5);   // the posts' feet rounded
            roundCorner(x1 + POST - 1, yS - 1, -1, -1, 5);
            return true;
        }
        // E / W: a slope down the notch from the level's side to the ground. Behind it the face of the level north of the notch stands
        // whole, its top level with the level, its foot running down with the slope (wandering); the face's shadow on the slope below it as
        // long as the face is tall there (little at the top, the face's own foot shadow at the bottom). Past it the ground below.
        const yW = w[1] * T, y1 = yW + T, lip = yW - FACE_H;
        const down = st.kind === 'E' ? 1 : -1, span = STAIR_SIDE_LEN;
        // the level's floor runs on to the slope's top (over the inner side of its edge down the notch's uphill end and its lit rim)
        for (let i = 1; i <= SIDE_IN + 3; i++) {
            const x = down > 0 ? x0 - i : x1 - 1 + i;
            for (let y = lip - 2; y < y1; y++) { const o = at(x, y); if (o >= 0) levelPx(x, y, o); }
        }
        for (let e = 0; e < span; e++) {
            const x = down > 0 ? x0 + e : x1 - 1 - e;
            const t = e / span;
            // the face's foot: level with the top for the slope's first SLOPE_TOP px, then falling ever faster to the ground, so the slope
            // opens out wide where it meets the level and narrows toward its foot
            const fall = Math.max(0, Math.min(1, (e - SLOPE_TOP) / (span - SLOPE_TOP)));
            const yb = lip + Math.round(FACE_H * Math.pow(fall, 1.7) + (noise(x, 0, 9, seed + 83) - 0.5) * 5 * fall);
            const sLen = 1 + ((yb - lip) / FACE_H) * FOOT_LEN;
            const pathY = (yb + y1) / 2 + (noise(x, yW, 18, seed + 251) - 0.5) * 10;
            // where the face has not begun yet (or is a px or two tall) the level's floor runs straight on into the slope: no rim, no
            // overhang, no line along its lip, and no shadow at the slope's top (it comes in as the face grows)
            const hgt = yb - lip, fk = Math.min(1, hgt / 8);
            if (hgt < 3) for (let y = lip - 4; y < lip; y++) { const o = at(x, y); if (o >= 0 && F[o >> 2] !== 1) levelPx(x, y, o); }
            for (let y = Math.max(yb, lip); y < y1; y++) {   // (the face's grass lip runs on over the slope's top; its dark line under it does not)
                const o = at(x, y);
                if (o < 0 || (hgt >= 3 && y < lip + 3 && F[o >> 2] !== 1)) continue;
                const d = y - yb;
                const ws = d < sLen ? FOOT_SH : d < sLen + 4 ? FOOT_SH + (1 - FOOT_SH) * (d - sLen) / 4 : 1;
                const side = Math.max(0, (1 - d / 7) * fk, 1 - (y1 - 1 - y) / 7);   // (along the face's foot and the south edge)
                slope(x, y, o, t, e, y, pathY, down > 0 ? 0.25 : 0.05, 1 - (1 - Math.min(ws, d < 1 ? 0.55 : d < 2 ? 0.75 : 1)) * fk, 1.3, side * 0.7);
            }
        }
        // (the notch's south side faces away, north: the level's own edge, run along it by the cut, see stairCut)
        return true;
    }

    _stair(st, li, C, RX, RY, RW, RH, tr, td, seed) {
        const w = st.walk;
        const x0 = w[0] * T, x1 = (w[0] + w[2]) * T;
        const put = (x, y, r, g, b) => {
            const xx = x - RX, yy = y - RY;
            if (xx < 0 || yy < 0 || xx >= RW || yy >= RH) return;
            const o = (yy * RW + xx) * 4;
            C[o] = r;
            C[o + 1] = g;
            C[o + 2] = b;
            C[o + 3] = 255;
        };
        const get = (x, y) => {
            const xx = x - RX, yy = y - RY;
            if (xx < 0 || yy < 0 || xx >= RW || yy >= RH) return -1;
            return (yy * RW + xx) * 4;
        };
        const rock = (x, y) => {
            const tx = ((x % tr.w) + tr.w) % tr.w, ty = ((y % tr.h) + tr.h) % tr.h, s = (ty * tr.w + tx) * 4;
            return [tr.d[s], tr.d[s + 1], tr.d[s + 2]];
        };
        const dirtPx = (x, y) => {
            const tx = ((x % td.w) + td.w) % td.w, ty = ((y % td.h) + td.h) % td.h, s = (ty * td.w + tx) * 4;
            return [td.d[s], td.d[s + 1], td.d[s + 2]];
        };
        // dressed stone from the rock itself (its grain, greyed and lifted), worn to dirt down the middle; `f` its light
        // (warm grey blocks, mottled and speckled, a joint here and there; `step` staggers the joints)
        const STONE = [86, 80, 66];
        const stone = (x, y, across, f, step = 0) => {
            const worn = Math.exp(-(((across - 0.5) / 0.28) ** 2)) * 0.45;
            const d = dirtPx(x, y);
            const mot = (noise(x, y, 5, seed + 65) - 0.5) * 22 + (lattice(x, y, seed + 66) - 0.5) * 8;
            const joint = (x + step * 13 + Math.floor(lattice(step, 0, seed + 67) * 9)) % 23 === 0;
            const j = joint ? 0.55 : 1;
            const c = (k) => ((STONE[k] + mot) * (1 - worn) + d[k] * worn) * f * j;
            put(x, y, c(0), c(1), c(2));
        };
        const shadeAt = (x, y, f) => {
            const o = get(x, y);
            if (o < 0) return;
            C[o] *= f;
            C[o + 1] *= f;
            C[o + 2] *= f;
        };
        if (st.kind === 'S') {
            // down the face toward the viewer. The steps fill only the face (from its lip to its foot, as beside the stair); above the lip the
            // path runs on into the level, worn to dirt; the cut's cheeks are rock, the west one in shadow (shading the steps), the east one lit
            const blob = this.blob;
            let edge = w[1] - 1;
            for (let rr = w[1] + w[3]; rr >= w[1] - 1; rr--) {
                if (blob.info(w[0] - 1, rr).lv >= li || blob.info(w[0] + w[2], rr).lv >= li) { edge = rr; break; }
            }
            const lipY = edge * T + FACE_TOP, footY = lipY + FACE_H;
            const n = Math.round(FACE_H / 10), pitch = FACE_H / n;
            const CH = 5;   // cheek width
            // the path above: dirt with a ragged edge, fading into the grass
            const top = lipY - 40;
            for (let y = top; y < lipY; y++) {
                const t = (y - top) / (lipY - top);   // 0 at the far end of the path, 1 at the lip
                for (let x = x0 + 2; x < x1 - 2; x++) {
                    const half = 0.5 - Math.abs((x - x0) / (x1 - x0) - 0.5);   // 0 at the cheeks, 0.5 down the middle
                    const v = half * 2.2 * (0.45 + 0.55 * t) + t * 0.5 + (noise(x, y, 6, seed + 62) - 0.5) * 0.6;
                    if (v < 0.75) continue;
                    const d = dirtPx(x, y);
                    const rim = v < 0.82 ? 0.7 : 1;
                    put(x, y, d[0] * rim, d[1] * rim, d[2] * rim);
                }
            }
            for (let y = lipY; y < footY + 2; y++) {
                const k = Math.min(n - 1, Math.floor((y - lipY) / pitch)), r = y - lipY - k * pitch;
                for (let x = x0 + CH; x < x1 - CH; x++) {
                    const across = (x - x0) / (x1 - x0);
                    if (y >= footY) stone(x, y, across, 0.8 - (y - footY) * 0.15, n);
                    else if (r < 1) stone(x, y, across, 1.45, k);           // the lit nose
                    else if (r < 4.5) stone(x, y, across, 1.12, k);         // the tread
                    else if (r >= pitch - 1) stone(x, y, across, 0.38, k);  // the crease
                    else stone(x, y, across, 0.72, k);                      // the riser
                    if (lattice(x, y, seed + 63) < 0.025) shadeAt(x, y, 0.7);
                }
                // the cheeks: rock, the west in shadow, the east lit, each with a dark seam toward the steps
                for (let x = x0; x < x0 + CH; x++) { const rr = rock(x, y + li * 53); put(x, y, rr[0] * 0.55, rr[1] * 0.55, rr[2] * 0.55); }
                for (let x = x1 - CH; x < x1; x++) { const rr = rock(x, y + li * 53); put(x, y, rr[0] * 1.05 + 10, rr[1] * 1.05 + 10, rr[2] * 1.05 + 8); }
                put(x0 + CH, y, 26, 25, 24);
                put(x1 - CH - 1, y, 30, 29, 27);
                for (let x = x0 + CH + 1; x < x0 + CH + 6; x++) shadeAt(x, y, 0.6 + (x - x0 - CH) * 0.07);
            }
            // the cheeks' caps at the lip, and a dirt apron spilling from the foot onto the ground
            for (let x = x0; x < x1; x++) {
                if (x < x0 + CH || x >= x1 - CH) { put(x, lipY - 1, 150, 146, 118); put(x, lipY - 2, 34, 32, 30); }
            }
            for (let y = footY + 2; y < footY + 12; y++) {
                const t = (y - footY - 2) / 10;
                for (let x = x0 + 2; x < x1 - 2; x++) {
                    const across = (x - x0) / (x1 - x0);
                    const half = 0.5 - Math.abs(across - 0.5);
                    if (half * 2 + (lattice(x, y, seed + 64) - 0.5) * 0.5 < t * 1.4 + 0.1) continue;
                    const d = dirtPx(x, y);
                    put(x, y, d[0] * 0.92, d[1] * 0.92, d[2] * 0.92);
                }
            }
            return;
        }
        if (st.kind === 'N') {
            // down into the north edge, away from the viewer: the risers face away, so each step is its tread and lit nose, then the drop
            // (dark) to the next, getting darker as it goes down; dark walls either side
            const y0 = w[1] * T, y1 = (w[1] + w[3]) * T, STEP = 10;
            for (let y = y0; y < y1; y++) {
                const k = Math.floor((y - y0) / STEP), r = (y - y0) % STEP, deep = 1 - k * 0.06;
                for (let x = x0 + 4; x < x1 - 4; x++) {
                    const across = (x - x0) / (x1 - x0);
                    if (r < 2) stone(x, y, across, 0.4 * deep);
                    else if (r === 2) stone(x, y, across, 1.3 * deep);
                    else stone(x, y, across, 1.0 * deep);
                }
                for (let x = x0; x < x0 + 4; x++) { const rr = rock(x, y); put(x, y, rr[0] * 0.5, rr[1] * 0.5, rr[2] * 0.5); }
                for (let x = x1 - 4; x < x1; x++) { const rr = rock(x, y); put(x, y, rr[0] * 0.8, rr[1] * 0.8, rr[2] * 0.8); }
            }
            return;
        }
        // E / W: a side notch, the walk row going down to the east (E) or the west (W): the stair seen from its side, a run of stone blocks
        // stepping down against the back of the notch (the face of the level north of it). Each block shows its lit tread on top and its front
        // (facing the viewer) below; above the blocks the notch is in shadow
        const y0 = w[1] * T, y1 = y0 + T;
        const down = st.kind === 'E' ? 1 : -1;
        const n = Math.max(3, Math.round((x1 - x0) / 16)), wStep = (x1 - x0) / n;
        const hiTop = y1 - FACE_H + 4, loTop = y1 - 10;   // the top step's top (west for E) and the bottom step's
        // the notch behind the steps: dark under the face's foot
        for (let x = x0; x < x1; x++) for (let y = y0 - 6; y < y1; y++) shadeAt(x, y, 0.5 + Math.max(0, y - y0) * 0.008);
        for (let k = 0; k < n; k++) {
            const top = Math.round(hiTop + ((loTop - hiTop) * k) / (n - 1));
            const xa = down > 0 ? Math.round(x0 + k * wStep) : Math.round(x1 - (k + 1) * wStep);
            const xb = down > 0 ? Math.round(x0 + (k + 1) * wStep) : Math.round(x1 - k * wStep);
            for (let x = xa; x < xb; x++) {
                const across = (x - xa) / (xb - xa);
                for (let y = top; y < y1; y++) {
                    const d = y - top;
                    if (d === 0) stone(x, y, 0, 1.5, k);                       // the nose
                    else if (d < 5) stone(x, y, across, 1.15, k);              // the tread
                    else if (d === 5) stone(x, y, 0, 0.45, k);                 // its front edge's shadow
                    else stone(x, y, 0, 0.78 - (d / (y1 - top)) * 0.18, k + 7); // the block's front, darker to its foot
                }
            }
            // the block's downhill side: a dark seam, and its shadow on the next (lower) block
            const xs = down > 0 ? xb : xa - 1;
            for (let y = top; y < y1; y++) put(xs, y, 26, 25, 24);
            for (let s = 1; s <= 3; s++) for (let y = top + 1; y < y1; y++) shadeAt(xs + down * s, y, 0.7 + s * 0.08);
        }
        // the foot of the run: a dark line where it meets the ground
        for (let x = x0; x < x1; x++) put(x, y1 - 1, 24, 23, 22);
    }
}
