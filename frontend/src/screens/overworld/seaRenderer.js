// SeaRenderer - the water of the ocean biome (shared/world/ocean.js), drawn over its sand by BlobTerrainRenderer for packs with `sea: { shallow, deep }`.
//
// Lakes and rivers are tiles; the sea is a field. Every cell is sand, shallow or deep; a pixel's place between them is those cells smoothed (a quadratic
// B-spline over the 3 x 3 about it) and roughened by a little noise, so shores and drop-offs are curves that follow the walkable cells closely and
// never show the grid. From it come the colour (turquoise over the sand, down to a cold blue, in dithered steps), the wash that runs up the beach and
// back, leaving it wet, the breakers behind it, and what moves on the water (the two wave sheets, tools/art/oceanTileset.py).
//
// A cell is a strip of FRAMES pictures, made one by one as they come to be shown and within BUDGET ms a frame; until its next is made it keeps its last.
const T = 32, FRAMES = 12, SECONDS = 0.17, SHEET = 256, BUDGET = 4, KEEP = 1400;
// the water's colour by depth, 0 at the shore to 1; its foam; whether waves roll in. `sea.look` names one: the sea's own, or the acid of the Craters' pools
const LOOKS = {
    sea: { ramp: [[0, 158, 198, 176], [0.14, 118, 182, 172], [0.34, 80, 158, 166], [0.54, 54, 126, 152], [0.76, 38, 94, 132], [1, 29, 72, 110]], foam: [232, 240, 232], rolls: true },
    acid: { ramp: [[0, 190, 188, 96], [0.14, 168, 176, 62], [0.34, 138, 156, 40], [0.54, 112, 134, 30], [0.76, 90, 112, 26], [1, 74, 94, 24]], foam: [214, 226, 138], rolls: false },
};
const STEPS = 11;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/* smooth noise at a pixel of the world, -1..1, features about `size` px */
function noise(x, y, size, salt) {
    const u = x / size, v = y / size, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
    return 2 * ((hash(i, j, salt) * (1 - a) + hash(i + 1, j, salt) * a) * (1 - b) + (hash(i, j + 1, salt) * (1 - a) + hash(i + 1, j + 1, salt) * a) * b) - 1;
}
// the B-spline's weights at each pixel of a cell, for the cell before it, itself and the one after
const SPLINE = Array.from({ length: T }, (_, i) => { const t = (i + 0.5) / T; return [0.5 * (1 - t) * (1 - t), 0.75 - (t - 0.5) * (t - 0.5), 0.5 * t * t]; });
for (const look of Object.values(LOOKS)) look.rgb = Array.from({ length: STEPS + 1 }, (_, i) => {
    const RAMP = look.ramp;
    const u = i / STEPS; let k = 1;
    while (RAMP[k][0] < u) k++;
    const a = RAMP[k - 1], b = RAMP[k], t = (u - a[0]) / (b[0] - a[0]);
    return [1, 2, 3].map((n) => a[n] + (b[n] - a[n]) * t);
});

export class SeaRenderer {
    /** @param depthOf  (col, row) -> 0 land or sand, 1 shallow, 2 deep   @param pixelsOf  (image) -> { w, h, d } */
    constructor(loader, depthOf, pixelsOf) {
        this.loader = loader;
        this.depthOf = depthOf;
        this.pixelsOf = pixelsOf;
        this.cells = new Map();   // cell -> { strip, made: bit per frame, last } or null where there is only dry sand
        this.open = new Map();    // open water, shallow or deep all about, is the same every SHEET px: those cells share theirs
    }
    forget(col = null, row) { if (col === null) this.cells.clear(); else this.cells.delete(col * 4194304 + row); }

    /* wet (0 sand .. 1 water) and deep (0 .. 1) at every pixel of a cell; null where it is dry all over */
    field(col, row) {
        const near = [];   // the 5 x 5 about it
        let any = 0;
        for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const d = this.depthOf(col + x, row + y); near.push(d); if (Math.abs(x) < 2 && Math.abs(y) < 2) any += d; }
        if (!any) return null;
        const W = [], D = [];   // of the 3 x 3: water or not; the depth about it
        for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) {
            W.push(near[y * 5 + x] ? 1 : 0);
            let s = 0;
            for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (near[(y + v) * 5 + x + u] === 2) s += (u ? 1 : 2) * (v ? 1 : 2);
            D.push(s / 16);
        }
        const wet = new Float32Array(T * T), deep = new Float32Array(T * T);
        const all = !W.includes(0) && (D.every((d) => d === 0) ? 'shallow' : D.every((d) => d === 1) ? 'deep' : null);
        if (all) return { wet: wet.fill(1), deep: deep.fill(all === 'deep' ? 1 : 0), all };
        for (let y = 0, i = 0; y < T; y++) for (let x = 0; x < T; x++, i++) {
            const a = SPLINE[x], b = SPLINE[y];
            let w = 0, d = 0;
            for (let v = 0, k = 0; v < 3; v++) for (let u = 0; u < 3; u++, k++) { const q = a[u] * b[v]; w += W[k] * q; d += D[k] * q; }
            const X = col * T + x, Y = row * T + y;
            const n = w < 1 || (d > 0 && d < 1) ? noise(X, Y, 44, 1) + 0.45 * noise(X, Y, 13, 2) : 0;   // (less and less towards where it is all one)
            wet[i] = w + 0.15 * n * Math.min(1, 5 * (1 - w), 5 * w);
            deep[i] = d + 0.13 * n * Math.min(1, 6 * d, 6 * (1 - d));
        }
        return { wet, deep };
    }

    /* frame f of a cell painted on its strip */
    _paint(cell, col, row, f, shallow, deepSheet) {
        const { wet, deep } = cell.field, { rgb, foam, rolls } = cell.look;
        const img = cell.g.createImageData(T, T), o = img.data;
        const sx = ((col * T) % SHEET + SHEET) % SHEET + f * SHEET, sy = ((row * T) % SHEET + SHEET) % SHEET;
        const turn = (f / FRAMES) * Math.PI * 2, in01 = f / FRAMES;
        for (let y = 0, i = 0; y < T; y++) for (let x = 0; x < T; x++, i++) {
            const w = wet[i];
            if (w < 0.3) continue;
            const X = col * T + x, Y = row * T + y, p = i * 4;
            const near = w < 0.98;
            const phase = near ? 2.4 * noise(X, Y, 150, 3) : 0;
            const edge = 0.5 + 0.05 * Math.sin(turn + phase);
            const e = w - edge;
            if (e < 0) {   // the beach, wet as far up as the wash comes, drying above it
                const damp = w - 0.45 + 0.05;
                if (damp > -0.07) { o[p] = 66; o[p + 1] = 52; o[p + 2] = 38; o[p + 3] = damp > 0 ? 84 : damp > -0.035 + 0.03 * BAYER[(y & 3) * 4 + (x & 3)] ? 46 : 0; }
                continue;
            }
            const d = deep[i], shore = Math.min(1, (w - 0.5) / 0.5), u = Math.max(0, Math.min(1, 0.32 * Math.max(0, shore) + 0.68 * d));
            const step = Math.max(0, Math.min(STEPS, Math.round(u * STEPS + 0.9 * BAYER[(y & 3) * 4 + (x & 3)])));
            let [r, g, b] = rgb[step];
            let a = 0.6 + 0.4 * Math.min(1, u * 2.2);   // (the sand shows through where it is shallowest)
            // what moves on it
            const kd = Math.max(0, Math.min(1, d * 2 - 0.5)), ks = 1 - Math.min(1, d * 1.7);
            for (const [q, k] of [[shallow, ks], [deepSheet, kd]]) {
                if (k <= 0) continue;
                const j = (sy + y) * q.w * 4 + (sx + x) * 4, m = (q.d[j + 3] / 255) * k;
                if (m) { r += (q.d[j] - r) * m; g += (q.d[j + 1] - g) * m; b += (q.d[j + 2] - b) * m; a += (1 - a) * m; }
            }
            if (near && w < 0.97) {
                // the wash's edge; a thinner line it has left behind; and a breaker rolling in, broken along its length
                const gap = noise(X + 40 * in01, Y, 7, 4);
                const wash = e < 0.055 + 0.02 * gap ? 0.92 : e < 0.095 && gap > 0.1 ? 0.45 : 0;
                const roll = 0.93 - 0.36 * ((in01 + phase / 6.283 + 2) % 1), br = rolls && Math.abs(w - roll) < 0.022 && noise(X, Y, 34, 5) + 0.35 * gap > 0.05 ? 0.62 * Math.min(1, (0.95 - roll) * 6) : 0;
                const m = Math.max(wash, br);
                if (m) { r += (foam[0] - r) * m; g += (foam[1] - g) * m; b += (foam[2] - b) * m; a += (1 - a) * m; }
            }
            o[p] = r; o[p + 1] = g; o[p + 2] = b; o[p + 3] = a * 255;
        }
        cell.g.putImageData(img, f * T, 0);
        cell.made |= 1 << f;
    }

    /** a cell's picture as it is shown now: [strip, x of its frame], or null */
    shown(c, r) { const v = this.cells.get(c * 4194304 + r); return v ? [v.strip, v.last * T] : null; }

    /** the sea of some cells ([c, r, plan, ...]: those whose pack has a sea, and the land right beside it, plan.shore: that sea), put on the screen by put(canvas, sx, c, r) */
    render(cells, totalTime, put) {
        const f = Math.floor(totalTime / SECONDS) % FRAMES, t0 = performance.now();
        for (let i = 0; i < cells.length; i += 3) {
            const sheets = cells[i + 2].pack.sea || cells[i + 2].shore;
            if (!sheets) continue;
            const c = cells[i], r = cells[i + 1], key = c * 4194304 + r;
            let cell = this.cells.get(key);
            if (cell === null) continue;
            const a = this.loader.get(sheets.shallow), b = this.loader.get(sheets.deep);
            if (!a || !b || !(a.naturalWidth || a.width) || !(b.naturalWidth || b.width)) continue;
            if (cell === undefined) {
                const field = this.field(c, r);
                if (!field) { this.cells.set(key, null); continue; }
                const same = field.all && `${sheets.look || ''}${field.all}${c & 7},${r & 7}`;
                cell = same && this.open.get(same);
                if (cell) this.cells.set(key, cell);
                else {
                    const strip = document.createElement('canvas');
                    strip.width = T * FRAMES; strip.height = T;
                    cell = { field, look: LOOKS[sheets.look || 'sea'], strip, g: strip.getContext('2d'), made: 0, last: 0 };
                    this.cells.set(key, cell);
                    if (same) this.open.set(same, cell);
                }
                if (this.cells.size > KEEP * 2) for (const k of this.cells.keys()) { this.cells.delete(k); if (this.cells.size <= KEEP) break; }
            }
            if (!(cell.made & (1 << f)) && (!cell.made || performance.now() - t0 < BUDGET)) this._paint(cell, c, r, f, this.pixelsOf(a), this.pixelsOf(b));
            if (cell.made & (1 << f)) cell.last = f;
            put(cell.strip, cell.last * T, c, r);
        }
    }
}
