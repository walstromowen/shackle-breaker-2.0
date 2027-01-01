// SeaRenderer - the water of the ocean biome (shared/world/ocean.js), drawn over its sand by BlobTerrainRenderer for packs with `sea: { shallow, deep }`.
//
// Lakes and rivers are tiles; the sea is a field. Every cell is sand, shallow or deep; a pixel's place between them is those cells smoothed (a quadratic
// B-spline over the 3 x 3 about it) and roughened by a little noise, so shores and drop-offs are curves that follow the walkable cells closely and
// never show the grid. From it come the colour (turquoise over the sand, down to a cold blue, in dithered steps), the wash that runs up the beach and
// back, leaving it wet, the breakers behind it, and what moves on the water (the two wave sheets, tools/art/oceanTileset.py).
//
// A ravine (`look: 'chasm'`, the Namuh Wastes) has the same curved edge and no water: under its far brink the rock goes down, ever darker, into nothing
// (_paintChasm). It is one still picture a cell.
//
// A cell is a strip of FRAMES pictures, made one by one as they come to be shown and within BUDGET ms a frame. Each melts into the next in MELT steps (_melt), so
// the water flows instead of jumping from one to the other. All the cells in view show the same moment: the water's clock waits until the next picture of every
// one of them is made (_tick), so it may run slow for a second in new country, but no cell is ever left behind the ones beside it.
const T = 32, FRAMES = 12, SECONDS = 0.24, MELT = 6, SHEET = 256, BUDGET = 4, KEEP = 1400;
// the water's colour by depth, 0 at the shore to 1; its foam; whether waves roll in. `sea.look` names one: the sea's own, the acid of the Craters' pools,
// or the still brown water of the Marionette Forest's bogs
const LOOKS = {
    sea: { ramp: [[0, 158, 198, 176], [0.14, 118, 182, 172], [0.34, 80, 158, 166], [0.54, 54, 126, 152], [0.76, 38, 94, 132], [1, 29, 72, 110]], foam: [232, 240, 232], rolls: true },
    acid: { ramp: [[0, 190, 188, 96], [0.14, 168, 176, 62], [0.34, 138, 156, 40], [0.54, 112, 134, 30], [0.76, 90, 112, 26], [1, 74, 94, 24]], foam: [214, 226, 138], rolls: false },
    bog: { ramp: [[0, 74, 66, 48], [0.14, 64, 60, 43], [0.34, 53, 53, 38], [0.54, 43, 46, 34], [0.76, 34, 38, 29], [1, 26, 30, 24]], foam: [112, 112, 80], rolls: false },
    spring: { ramp: [[0, 92, 118, 92], [0.14, 72, 112, 96], [0.34, 50, 98, 92], [0.54, 34, 80, 82], [0.76, 22, 60, 68], [1, 14, 42, 52]], foam: [176, 214, 190], rolls: false },   // (the overgrown cave's)
    chasm: { ramp: [[0, 8, 6, 14], [1, 8, 6, 14]], foam: [0, 0, 0], rolls: false, still: true },
};
// how far down, in px, the rock of a ravine is seen; how thick a natural bridge over one is, at its ends and in its middle; what is at the bottom, and
// the mist that hangs there
const CHASM = { DOWN: 190, SPAN: [44, 17], DARK: [9, 7, 15], MIST: [58, 48, 86], LIP: [150, 140, 176], ROWS: 6 };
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
    /** @param depthOf  (col, row) -> 0 land or sand, 1 shallow, 2 deep   @param pixelsOf  (image) -> { w, h, d }   @param spanAt  (col, row) -> is it a natural bridge over a ravine? */
    constructor(loader, depthOf, pixelsOf, spanAt = () => false) {
        this.loader = loader;
        this.depthOf = depthOf;
        this.pixelsOf = pixelsOf;
        this.spanAt = spanAt;
        this.edges = new Map();   // a ravine's cell -> how much of it has fallen away, by pixel (null: none), while pictures are made
        this.cells = new Map();   // cell -> { strip, made: bit per frame, last } or null where there is only dry sand
        this.clock = { at: 0, seen: 0, ready: false };   // where the water is in its loop (in pictures), when that was, and whether every cell can go on
        this.open = new Map();    // open water, shallow or deep all about, is the same every SHEET px: those cells share theirs
    }
    forget(col = null, row) { this.edges.clear(); if (col === null) this.cells.clear(); else this.cells.delete(col * 4194304 + row); }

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

    /* A ravine's cell. Each column of pixels looks up for the brink it hangs under: below that the wall, by how far down it is, till it is lost in the dark. Under a
       natural bridge it is only as thick as the bridge, thinnest over the middle of the gap, with nothing beneath. */
    _paintChasm(cell, col, row, wall) {
        const at = (c, r) => {
            const k = c * 4194304 + r;
            let v = this.edges.get(k);
            if (v === undefined) { const f = this.field(c, r); if (this.edges.size > 3000) this.edges.clear(); this.edges.set(k, (v = f ? f.wet : null)); }
            return v;
        };
        const { DOWN, SPAN, DARK, MIST, LIP, ROWS } = CHASM, up = [], img = cell.g.createImageData(T, T), o = img.data, wet = cell.field.wet;
        for (let k = ROWS; k >= 1; k--) up.push(at(col, row - k));
        const left = at(col - 1, row), right = at(col + 1, row), open = (x, y) => (x < 0 ? !!left && left[y * T + x + T] >= 0.5 : x >= T ? !!right && right[y * T + x - T] >= 0.5 : wet[y * T + x] >= 0.5);
        // (the mist by blocks of 4 x 4 px: it is far too soft to tell)
        const haze = new Float32Array(64);
        for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const X = col * T + i * 4 + 2, Y = row * T + j * 4 + 2; haze[j * 8 + i] = 3 * Math.max(0, Math.min(1, 0.5 + 0.9 * noise(X, Y * 1.6, 150, 11) + 0.4 * noise(X, Y * 1.8, 52, 12))); }
        const sides = !(cell.field.all && left && right && !left.some((v) => v < 0.5) && !right.some((v) => v < 0.5));
        for (let x = 0; x < T; x++) {
            let brink = null;   // the row the column last fell away at, from this cell's top
            for (let y = -ROWS * T; y < T; y++) {
                const f = y < 0 ? up[Math.floor(y / T) + ROWS] : wet, w = f ? f[(((y % T) + T) % T) * T + x] : 0, p = (y * T + x) * 4;
                if (w < 0.5) {
                    brink = null;
                    if (y >= 0 && w > 0.4) { const lit = w > 0.455; o[p] = lit ? LIP[0] : 16; o[p + 1] = lit ? LIP[1] : 13; o[p + 2] = lit ? LIP[2] : 24; o[p + 3] = lit ? 105 : 70; }   // (the ground's edge: worn pale, a dark line behind it)
                    continue;
                }
                if (brink === null) brink = y;
                if (y < 0) continue;
                const X = col * T + x, down = y - brink, far = brink === -ROWS * T;   // (no brink near: all dark)
                let see = far ? 0 : 1 - down / DOWN;
                if (see > 0) {
                    const under = row + Math.floor((brink - 2) / T), span = this._span(col, under);
                    if (span) {
                        // (at its ends it stands on the ravine's own walls)
                        const a = X + 0.5 - span[0] * T, wide = (span[1] - span[0] + 1) * T, u = a / wide, mid = 4 * u * (1 - u), foot = Math.max(0, 1 - Math.min(a, wide - a) / Math.min(76, wide * 0.4));
                        const thick = SPAN[0] + (SPAN[1] - SPAN[0]) * mid + 150 * Math.pow(foot, 2.4) + 4 * noise(X, 0, 19, 8) + 2.5 * noise(X, 0, 5, 9);
                        see = down < thick ? Math.min(see, 0.35 + (thick - down) / 22) : 0;
                    }
                }
                const m = Math.max(0, Math.floor(haze[(y >> 2) * 8 + (x >> 2)] * 2 + 0.5 + 0.9 * BAYER[(y & 3) * 4 + (x & 3)])) / 12;
                let r = DARK[0] + (MIST[0] - DARK[0]) * m, g = DARK[1] + (MIST[1] - DARK[1]) * m, b = DARK[2] + (MIST[2] - DARK[2]) * m;
                if (see > 0) {
                    const q = Math.floor((Math.pow(see, 1.5) + 0.05 * BAYER[(y & 3) * 4 + (x & 3)]) * 14 + 0.5) / 14, sy = Math.min(down, wall.h - 1), j = (sy * wall.w + (((X % wall.w) + wall.w) % wall.w)) * 4, k = Math.max(0, Math.min(1, q));
                    r += (wall.d[j] - r) * k; g += (wall.d[j + 1] - g) * k; b += (wall.d[j + 2] - b) * k;
                    if (down < 2) { r += 26; g += 24; b += 32; }
                }
                // (the brinks at its sides and in front of it: a few px of their rock, seen from above)
                const rim = !sides ? 0 : !open(x - 2, y) || !open(x + 2, y) ? 0.55 : !open(x - 5, y) || !open(x + 5, y) ? 0.26 : 0;
                if (rim && down > 2) { r += (74 - r) * rim; g += (66 - g) * rim; b += (94 - b) * rim; }
                o[p] = r; o[p + 1] = g; o[p + 2] = b; o[p + 3] = 255;
            }
        }
        cell.g.putImageData(img, 0, 0);
        cell.made = -1;
    }
    /* the natural bridge a cell is of: its first and last column there, or null */
    _span(c, r) {
        // (one there: with the ravine behind it too. r is the row its near edge is in, more or less)
        const over = (x, y) => { let k = y; while (k > y - 12 && this.spanAt(x, k)) k--; return k < y && this.depthOf(x, k) > 0; }, near = (x, y) => (over(x, y) ? y : over(x, y - 1) ? y - 1 : over(x, y + 1) ? y + 1 : null);
        let a = c, b = c;
        const y0 = near(c, r);
        if (y0 === null) return null;
        for (let y = y0; a > c - 60; a--) { y = near(a - 1, y); if (y === null) break; }
        for (let y = y0; b < c + 60; b++) { y = near(b + 1, y); if (y === null) break; }
        return [a, b];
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
                const gap = noise(X + 5 * Math.sin(turn), Y + 5 * Math.cos(turn), 7, 4);
                const wash = e < 0.055 + 0.02 * gap ? 0.92 : e < 0.095 && gap > 0.1 ? 0.45 : 0;
                const roll = 0.93 - 0.36 * ((in01 + phase / 6.283 + 2) % 1), br = rolls && Math.abs(w - roll) < 0.022 && noise(X, Y, 34, 5) + 0.35 * gap > 0.05 ? 0.62 * Math.min(1, (0.95 - roll) * 6, (roll - 0.56) * 12) : 0;
                const m = Math.max(wash, br);
                if (m) { r += (foam[0] - r) * m; g += (foam[1] - g) * m; b += (foam[2] - b) * m; a += (1 - a) * m; }
            }
            o[p] = r; o[p + 1] = g; o[p + 2] = b; o[p + 3] = a * 255;
        }
        cell.g.putImageData(img, f * T, 0);
        cell.made |= 1 << f;
    }

    /* picture `f` of a cell, `step` of MELT on its way to the next: the two added up, just so much of each (where they are see-through too) */
    _melt(cell, f, step) {
        const at = f * MELT + step;
        if (cell.at === at) return;
        cell.at = at;
        if (!cell.mix) { const cv = document.createElement('canvas'); cv.width = cv.height = T; cell.mix = cv; cell.mg = cv.getContext('2d'); }
        const g = cell.mg, t = step / MELT;
        g.globalCompositeOperation = 'copy'; g.globalAlpha = 1 - t;
        g.drawImage(cell.strip, f * T, 0, T, T, 0, 0, T, T);
        if (!t) return;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = t;
        g.drawImage(cell.strip, ((f + 1) % FRAMES) * T, 0, T, T, 0, 0, T, T);
    }

    /** a cell's picture as it is shown now: [strip, x of its frame], or null */
    shown(c, r) { const v = this.cells.get(c * 4194304 + r); return v ? (v.at >= 0 ? [v.mix, 0] : [v.strip, v.last * T]) : null; }

    /* the water's own time, in pictures: with the game's as long as every cell in view has its next picture, and never past the start of one that is not there yet */
    _tick(totalTime) {
        const k = this.clock, dt = Math.max(0, Math.min(0.1, totalTime - k.seen));
        k.seen = totalTime;
        if (!k.ready || !dt) return k.at;
        const to = k.at + dt / SECONDS;
        k.at = (Math.floor(to) > Math.floor(k.at) ? Math.floor(to) : to) % FRAMES;
        return k.at;
    }

    /** the sea of some cells ([c, r, plan, ...]: those whose pack has a sea, and the land right beside it, plan.shore: that sea), put on the screen by put(canvas, sx, c, r) */
    render(cells, totalTime, put) {
        const at = Math.floor(this._tick(totalTime) * MELT), f = Math.floor(at / MELT), next = (f + 1) % FRAMES, t0 = performance.now();
        let ready = true;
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
                const still = LOOKS[sheets.look || 'sea'].still, same = !still && field.all && `${sheets.look || ''}${field.all}${c & 7},${r & 7}`;
                cell = same && this.open.get(same);
                if (cell) this.cells.set(key, cell);
                else {
                    const strip = document.createElement('canvas');
                    strip.width = still ? T : T * FRAMES; strip.height = T;
                    cell = { field, look: LOOKS[sheets.look || 'sea'], strip, g: strip.getContext('2d'), made: 0, last: 0 };
                    this.cells.set(key, cell);
                    if (same) this.open.set(same, cell);
                }
                if (this.cells.size > KEEP * 2) for (const k of this.cells.keys()) { this.cells.delete(k); if (this.cells.size <= KEEP) break; }
            }
            if (cell.look.still) { if (!cell.made) this._paintChasm(cell, c, r, this.pixelsOf(a)); put(cell.strip, 0, c, r); continue; }
            if (!(cell.made & (1 << f)) && (!cell.made || performance.now() - t0 < BUDGET)) this._paint(cell, c, r, f, this.pixelsOf(a), this.pixelsOf(b));
            if (cell.made & (1 << f) && !(cell.made & (1 << next)) && performance.now() - t0 < BUDGET) this._paint(cell, c, r, next, this.pixelsOf(a), this.pixelsOf(b));
            if (!(cell.made & (1 << next))) ready = false;
            if (cell.made & (1 << f)) {
                cell.last = f;
                if (cell.made & (1 << next)) { this._melt(cell, f, at % MELT); put(cell.mix, 0, c, r); continue; }
            }
            cell.at = -1;
            put(cell.strip, cell.last * T, c, r);
        }
        this.clock.ready = ready;
    }
}
