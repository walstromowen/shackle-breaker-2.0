/* Natural bridges (shared/world/bridgeSites.js) on the overworld. The terrain draws a bridge's deck and its two-tall south face as solid ground
   (BlobTerrainRenderer: its cells are the deck's level). This adds what makes it a bridge:
     drawOpenings   with the ground: the low ground seen under the deck, over the face the terrain drew
     decks / drawDeck   with the objects and characters (MapRenderer.renderSortedPass): the deck and the rock at its ends once more, over whoever is
                    beneath them, and its shade. Sorted behind all who stand on the deck or south of it (`y`, world px).
   The player beneath a deck is seen through it (GHOST). A piece is made once, from the terrain as drawn, and kept. */
import { BRIDGE_SITES } from '../../../../shared/world/bridgeSites.js';

const T = 32;
const GHOST = 0.35;           // how solid the deck over the player is
const TOP = 4;                // art px into the deck's last row where its rock begins (the cliff sheets' wall)
const FOOT = 26;              // where the face's foot ends in the row it hangs into (their ext)
const RIM = 10;               // how wide the rock along a cliff's side edge is
const CROWN = 20;             // rock over the middle of the arch
const ROUND = 26;             // the bend of the rock from the deck's edge down into the banks' own
const BAND = 20, REACH = 14;  // the cliffs' shadow: how wide it lies beside them, and how far into the row past a face's foot
const WORN_N = 13, WORN_S = 9; // how far the weather has eaten into the deck's far edge and its near one at the thinnest part
const BOW = 32, BOW_N = 22;   // how far the shadow before the bridge, and the one behind it, runs down along the banks: bowed like the arch, not square
const SHADE = 'rgba(18,12,2,0.306)';   // the flat shade of the cliffs' own shadows (their sheet's colour, read from it when it is there)
const INK = '#1d1216';

function noise(i, salt) {
    let h = Math.imul(i | 0, 374761393) ^ Math.imul(salt | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/* smooth noise, 0..1 */
function soft(x, y, salt) {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const n = (a, b) => noise(Math.imul(a, 7919) + b, salt);
    return (n(i, j) * (1 - u) + n(i + 1, j) * u) * (1 - v) + (n(i, j + 1) * (1 - u) + n(i + 1, j + 1) * u) * v;
}
const ease = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/* where the opening is highest, as a share of the gap's width: about the middle */
export const crownAt = (salt) => 0.46 + noise(salt, 51) * 0.08;
/* the open side: per column of pixels of the gap (w wide), the row the opening begins at, or -1. h: rows from its crown to the foot. Not a built arch but
   what the weather left: the edge is that of the blocks that have not come down yet, each hanging as low
   as it likes, with its lower corners worn round */
export function archProfile(w, h, salt) {
    const out = new Int16Array(w).fill(-1), top = w * crownAt(salt);
    const pow = [2.1 + noise(salt, 52) * 0.35, 2.1 + noise(salt, 53) * 0.35];   // (both sides come down much alike)
    for (let x = 1, k = 0; x < w - 1; k++) {
        const n = Math.min(w - 1 - x, 7 + Math.floor(noise(k, salt + 54) * 14)), hang = (noise(k, salt + 55) - 0.4) * 11;
        for (let i = 0; i < n; i++, x++) {
            const side = x < top ? 0 : 1, u = Math.min(1, side ? (x + 0.5 - top) / (w - 1 - top) : (top - x - 0.5) / (top - 1)), p = pow[side];
            const worn = Math.max(0, 2.5 - Math.min(i, n - 1 - i));   // (a block's corners)
            const y = h * (1 - Math.pow(1 - Math.pow(u, p), 1 / p)) + (hang - worn * 1.2) * Math.min(1, (1 - u) * 5) + (soft(x / 12, 0, salt + 56) - 0.45) * 8 * Math.min(1, (1 - u) * 5);
            out[x] = Math.max(0, Math.min(h - 1, Math.round(y)));
        }
    }
    return out;
}
/* how far the deck's two edges are worn in, per column of the gap: { north, south } px. Nothing at the banks, most over the thinnest part */
export function wornEdges(w, salt) {
    const north = new Int16Array(w), south = new Int16Array(w), mid = w * crownAt(salt);
    for (let x = 0; x < w; x++) {
        const t = x < mid ? x / mid : (w - 1 - x) / (w - 1 - mid), side = Math.min(x, w - 1 - x);
        const a = ease(t * 1.25), b = ease((side - 14) / 30);
        north[x] = Math.round(a * (WORN_N - 3) + Math.min(1, side / 14) * (soft(x / 15, 3, salt + 61) * 6 - 1.5));
        south[x] = Math.round(b * (WORN_S - 3 + (soft(x / 17, 5, salt + 62) - 0.3) * 7));
        if (north[x] < 0) north[x] = 0;
        if (south[x] < 0) south[x] = 0;
    }
    return { north, south };
}
/* how far a bowed shadow has come down at x (0 under the middle of the span, `mid`; `most` at the ends of the lit ground lit0..lit1) */
const bow = (x, lit0, lit1, mid, most) => {
    const u = Math.min(1, x < mid ? (mid - x - 0.5) / (mid - lit0) : (x + 0.5 - mid) / (lit1 - mid));
    return most * (1 - Math.sqrt(1 - u * u));
};

/* The bare back of a bridge: broad worn slabs, GX x GY px or so, with cracks between them, in the colours of its rock (`seen`, dark to light).
   (x, y, under turf's edge, beside the edge's stones) -> [colour, alpha] */
function slabbed(seen, salt, GX, GY) {
    const tone = (q, k = 1) => seen[Math.floor(q * (seen.length - 1))].map((v) => Math.min(255, v * k));
    const crack = tone(0.12), low = tone(0.5, 1.02), body = [tone(0.64, 1.08), tone(0.7, 1.08), tone(0.76, 1.09)], light = tone(0.88, 1.12);
    const near = (x, y) => {
        const ax = x + (soft(x / 12, y / 12, salt + 71) - 0.5) * 11, ay = y + (soft(x / 12, y / 12, salt + 72) - 0.5) * 9;
        const ci = Math.floor(ax / GX), cj = Math.floor(ay / GY);
        let f1 = 1e9, f2 = 1e9, id = 0;
        for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 2; i <= ci + 2; i++) {
            const k = Math.imul(i, 911) + j, px = (i + (j & 1) * 0.5 + 0.15 + noise(k, salt + 73) * 0.7) * GX, py = (j + 0.15 + noise(k, salt + 74) * 0.7) * GY;
            const q = Math.hypot((ax - px) * (GX > GY ? 0.7 : 1), (ay - py) * (GX > GY ? 1 : 0.7));
            if (q < f1) { f2 = f1; f1 = q; id = k; } else if (q < f2) f2 = q;
        }
        return { gap: f2 - f1, id };
    };
    const open = (x, y) => near(x, y).gap < 1.3 && soft(x / 12, y / 9, salt + 75) > 0.42;   // a crack (some have closed)
    return (x, y, turf, edge) => {
        const { id } = near(x, y);
        if (turf) return [crack, 0.7];    // (the turf's edge lies on it)
        if (open(x, y) || edge) return [crack, open(x, y) ? 0.8 : 1];   // (and a line where the edges' stones begin)
        const m = soft(x / 7, y / 4, salt + 78);
        if (open(x, y - 1) || open(x - 1, y)) return [light];
        if (open(x, y + 1)) return [low];
        return [m > 0.84 ? light : m < 0.18 ? low : body[Math.floor(noise(id, salt + 79) * 3)]];
    };
}
const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
/* Seen from above, a neck of rock from one cliff to another (a pass with dir 'NS'), `w` px wide and `h` long between the northern cliff's edge and the
   southern one's: how far inside its edge a pixel is (below 0 outside; x and y from the corner of the straight strip). It is worn to a waist, a little
   further on one side than on the other, and spreads where it runs into the cliffs */
const FLARE = 24, WAIST = 13;
export function neckAt(w, h, salt) {
    const mid = 0.42 + noise(salt, 81) * 0.16, most = [WAIST - 3 + noise(salt, 82) * 5, WAIST - 3 + noise(salt, 83) * 5];
    const worn = [0, 1].map((side) => Float32Array.from({ length: h }, (_, y) => {
        const t = (y + 0.5) / h, a = ease((t < mid ? t / mid : (1 - t) / (1 - mid)) * 1.15);
        return a * most[side] + Math.min(1, Math.min(y, h - y) / 26) * (soft(y / 13, 3, salt + 84 + side) - 0.5) * 9;
    }));
    const one = (k, y, side) => {   // k: px in from the strip's own edge
        const q = Math.max(0, Math.min(h - 1, y)), d = k - worn[side][q];
        const end = Math.min(y, h - 1 - y) + 0.5, R = FLARE + (soft(k / 9, y / 9, salt + 86) - 0.5) * 5;   // from the nearer cliff's edge
        return d <= -R ? -1e3 : end >= R ? d : Math.hypot(d + R, R - end) - R;
    };
    return (x, y) => Math.min(one(x + 0.5, y, 0), one(w - x - 0.5, y, 1));
}

export class BridgeRenderer {
    constructor(blobTerrain) {
        this.blob = blobTerrain;
        this._pieces = new Map();
    }
    _bridges(wm) { return (wm && wm._bridges && wm._bridges()) || null; }
    /* the pass an entity is walking beneath, or null (in the middle of a step: either end of it) */
    passOf(wm, e) {
        if (!(e.under || e.underNext) || !this._bridges(wm)) return null;
        const c = e.x / T, r = e.y / T;
        return wm.passAt(Math.floor(c), Math.floor(r)) || wm.passAt(Math.ceil(c), Math.ceil(r));
    }
    _canvas(w, h) {
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
        return [cv, g];
    }
    /* the colour of the cliffs' shadows in a pack's sheet (flat: one colour and alpha all over) */
    _shadeOf(pack) {
        this._shades = this._shades || new Map();
        let v = this._shades.get(pack.cliffShadow);
        if (v) return v;
        const img = this.blob.loader.get(pack.cliffShadow);
        if (!img || !img.width) return SHADE;
        const [, g] = this._canvas(img.width, img.height);
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, img.width, img.height).data;
        v = SHADE;
        for (let i = 3; i < d.length; i += 4) if (d[i]) { v = `rgba(${d[i - 3]},${d[i - 2]},${d[i - 1]},${(d[i] / 255).toFixed(3)})`; break; }
        this._shades.set(pack.cliffShadow, v);
        return v;
    }
    /* { deck, shade, col, row, ground }: the deck as it lies over a walker and the shade beneath it (their top-left cell), and the ground seen beneath, before
       and behind it ({ cv, col, row }), with its shadow there. Null while the pictures load. */
    _piece(wm, pass) { return pass.dir === 'NS' ? this._neckPiece(wm, pass) : this._spanPiece(wm, pass); }
    _kept(wm, pass) {
        const have = this._pieces.get(pass.id);
        return have && have.terrain === wm.terrain && have.version === (wm.terrain.overrideVersion || 0) ? have : null;
    }
    _keep(wm, pass, piece) {
        if (this._pieces.size > 60) this._pieces.clear();
        this._pieces.set(pass.id, Object.assign(piece, { terrain: wm.terrain, version: wm.terrain.overrideVersion || 0 }));
        return piece;
    }
    /* A bridge that runs north and south has no open side to look into: it is a neck of rock over the canyon, seen from above. The ground and the wall behind
       it are drawn as if it were not there, with its shadow either side, and over them the deck in its own shape (neckAt): the slabs of its back,
       and round its edge the same broken stones as along the cliffs'. */
    _neckPiece(wm, pass) {
        const have = this._kept(wm, pass);
        if (have) return have;
        const pack = this.blob._pack(pass.c0, pass.r0);
        if (!pack || !this.blob._images(pack)) return null;
        const col = pass.c0 - 2, row = pass.top - 2, cols = pass.c1 - pass.c0 + 5, rows = pass.r1 - row + 2, w = cols * T, h = rows * T;
        const salt = pass.c0 * 31 + pass.r0, tint = this._shadeOf(pack), x0 = 2 * T, pw = w - 2 * x0, y0 = T + TOP + RIM + 3, ph = (rows - 1) * T - y0, inside = neckAt(pw, ph, salt);
        const draw = (g, groundOnly) => this.blob.render(g, wm, { startCol: col - 2, endCol: col + cols + 2, startRow: row - 2, endRow: row + rows + 2 }, col * T, row * T, 1, 0, groundOnly);
        const pixels = (paint) => { const [cv, g] = this._canvas(w, h); paint(g); return [cv, g, g.getImageData(0, 0, w, h)]; };
        const [, , was] = pixels((g) => draw(g)), [, , turf] = pixels((g) => this.blob.atopBridges(col - 6, row - 6, col + cols + 6, row + rows + 6, () => draw(g, true), true));
        let floor;
        const [ground, gg, bare] = pixels((g) => this.blob.withoutBridge(pass, () => { draw(g); floor = pixels((f) => draw(f, true))[2].data; }));
        const [deck, dg] = this._canvas(w, h), [shade, sg] = this._canvas(w, h), out = dg.createImageData(w, h), D = was.data, O = out.data, B = bare.data;
        // the rock's colours, from the wall behind the bridge
        const seen = [];
        for (let y = 2 * T + 14; y < 3 * T + 20; y += 2) for (let x = x0; x < w - x0; x += 3) { const i = (y * w + x) * 4; seen.push([B[i], B[i + 1], B[i + 2]]); }
        seen.sort((a, b) => lum(a) - lum(b));
        const slabs = slabbed(seen, salt, 24, 34);
        const bank = (y) => Math.min(y - y0, h - T - y);
        const cover = (x, y) => 0.62 * ease((bank(y) + 24) / 52) - 0.46 + soft(x / 17, y / 17, salt + 76) * 0.78 + soft(x / 5, y / 5, salt + 77) * 0.22 - 0.62;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const k = inside(x - x0, y - y0), i = (y * w + x) * 4;
            if (k < 0) continue;
            const on = bank(y) < 0;
            if (on && k > RIM + 18 && (x < x0 || x >= w - x0)) continue;   // (well up on a cliff the cliff's own picture will do)
            let c = null, a = 1;
            if (k < RIM) {
                // the edge's stones: those of the straight strip's own edge, there
                const east = x > w / 2, sy = 3 * T + ((y + (on ? 7 : 0)) % ((rows - 5) * T)), s = (sy * w + (east ? w - x0 - 1 - Math.floor(k) : x0 + Math.floor(k))) * 4;
                c = [D[s], D[s + 1], D[s + 2]];
            } else if (cover(x, y) >= 0) [c, a = 1] = slabs(x, y, cover(x, y - 1) < 0, k < RIM + 1.2);
            for (let n = 0; n < 3; n++) O[i + n] = c ? turf.data[i + n] * (1 - a) + c[n] * a : turf.data[i + n];
            O[i + 3] = 255;
        }
        // (its northern end lies among those who walk there, not over them: with the ground)
        const [bankCv, bg] = this._canvas(w, h);
        bg.putImageData(out, 0, 0, 0, 0, w, T);
        dg.putImageData(out, 0, 0, 0, T, w, h - T);
        // its shadow: under it, and out to either side, less far out under the middle, where the rock is thinnest and highest. What lies in a cliff's shadow
        // already is no darker for it
        const tc = tint.match(/[\d.]+/g).map(Number), sh = sg.createImageData(w, h);
        for (let y = 2 * T; y < h - T; y++) {
            const u = Math.abs((y - y0) / ph - 0.5) * 2, reach = BAND * (0.42 + 0.58 * u * u);
            for (let x = 0; x < w; x++) {
                const k = inside(x - x0, y - y0), i = (y * w + x) * 4;
                if (k < -reach || y < 3 * T + FOOT) continue;
                if (k >= 0) { sh.data.set([tc[0], tc[1], tc[2], tc[3] * 255], i); continue; }
                if (Math.abs(B[i] - floor[i]) + Math.abs(B[i + 1] - floor[i + 1]) + Math.abs(B[i + 2] - floor[i + 2]) > 6) continue;
                for (let n = 0; n < 3; n++) B[i + n] = B[i + n] * (1 - tc[3]) + tc[n] * tc[3];
            }
        }
        sg.putImageData(sh, 0, 0);
        for (let i = 0; i < B.length; i += 4) { const y = Math.floor(i / 4 / w), x = (i / 4) % w; if (y < y0 || y >= h - T || x < T || x >= w - T) B[i + 3] = 0; }
        gg.putImageData(bare, 0, 0);
        return this._keep(wm, pass, { deck, bank: bankCv, shade, col, row, ground: { cv: ground, col, row } });
    }
    _spanPiece(wm, pass) {
        const have = this._kept(wm, pass);
        if (have) return have;
        const pack = this.blob._pack(pass.c0, pass.r0);
        if (!pack || !this.blob._images(pack)) return null;
        const col = pass.c0 - 1, row = pass.r0, cols = pass.c1 - pass.c0 + 3, rows = pass.r1 - pass.r0 + 1;   // (with a cell of the bank on either side)
        const w = cols * T, h = rows * T, x0 = T, x1 = w - T, pw = x1 - x0, lip = (pass.lip - row) * T, foot = lip + 2 * T + FOOT, crown = lip + TOP + CROWN;
        const salt = pass.c0 * 31 + pass.r0, arch = archProfile(pw, foot - crown, salt), tint = this._shadeOf(pack), worn = wornEdges(pw, salt);
        const draw = (g, r0, n, groundOnly) => this.blob.render(g, wm, { startCol: col - 2, endCol: col + cols + 2, startRow: r0 - 2, endRow: r0 + n + 2 }, col * T, r0 * T, 1, 0, groundOnly);
        const [deck, g] = this._canvas(w, h), [hole, hg] = this._canvas(w, h), [grass, eg] = this._canvas(w, h);
        this.blob.atopBridges(col - 6, row - 6, col + cols + 6, row + rows + 6, () => { draw(g, row, rows); draw(eg, row, rows, true); });
        // (a cave's depth shade, which the ground alone is drawn without)
        const deep = (gg, lv, n) => { const t = this.blob.depthTint(pack, lv); if (t) { gg.fillStyle = t; gg.fillRect(0, 0, w, n); } };
        deep(eg, this.blob.info(pass.c0, pass.r0).lv, h);
        this._bend(g, deck, grass, { x0, x1, lip, foot, salt });
        this._weather(g, deck, grass, { x0, x1, lip, foot, salt, worn });
        hg.fillStyle = '#000';
        for (let x = 0; x < pw; x++) if (arch[x] >= 0) hg.fillRect(x0 + x, crown + arch[x], 1, h - crown - arch[x]);
        for (let x = 0; x < pw; x++) hg.fillRect(x0 + x, 0, 1, worn.north[x]);   // (and what is gone of its far edge)
        g.globalCompositeOperation = 'destination-out'; g.drawImage(hole, 0, 0);
        g.globalCompositeOperation = 'source-over';
        // the rock turns away under the arch: darker along its edge, and a line round it
        for (let x = 0; x < pw; x++) {
            if (arch[x] < 0) continue;
            const l = x ? arch[x - 1] : -1, r = x < pw - 1 ? arch[x + 1] : -1, y = crown + arch[x], top = Math.min(foot, y + 1);
            const deep = 5 + Math.round(soft(x / 9, 1, salt + 57) * 7);
            g.fillStyle = 'rgba(20,8,10,0.26)'; g.fillRect(x0 + x, y - deep, 1, deep); g.fillRect(x0 + x, y - 3, 1, 3);
            g.fillStyle = INK;
            g.fillRect(x0 + x, y, 1, 1);
            for (const o of [l, r]) if (o > arch[x]) g.fillRect(x0 + x, y, 1, Math.min(foot - y, o - arch[x])); else if (o < 0) g.fillRect(x0 + x, y, 1, foot - top);
        }
        // the deck's shade on the ground and on whoever stands there: as flat and as light as the shadow the cliffs throw, which it runs on into
        // the ground: under the arch, and two rows before and behind the bridge, whose shadow is bowed there
        const up = 2, gh = h + 2 * up * T, [ground, fg] = this._canvas(w, gh), [keep, kg] = this._canvas(w, gh), [shade, sg] = this._canvas(w, gh);   // (one size, so that they are scaled alike and meet without a seam)
        sg.drawImage(hole, 0, up * T);
        sg.globalCompositeOperation = 'source-in'; sg.fillStyle = tint; sg.fillRect(0, 0, w, gh);
        draw(fg, row - up, rows + 2 * up, true); deep(fg, 0, gh);
        const lit0 = x0 + BAND, lit1 = x1 - BAND, mid = x0 + pw * crownAt(salt), south = up * T + h;
        // where the banks go no further than the deck does (a cave's step back from it), the shadow ends as theirs do: a band along the foot, drawn up a
        // little under the middle of the arch, and one along the far edge
        const high = (r) => [pass.c0 - 1, pass.c1 + 1].every((c) => this.blob.info(c, r).lv > 0), onN = high(row - 1), onS = high(pass.r1 + 1);
        const upN = onN ? up * T : BAND, upS = onS ? up * T : REACH;   // (and no more of the ground is drawn anew than it lies on: other cliffs' shadows are near)
        kg.drawImage(hole, 0, up * T); kg.fillRect(x0, up * T - upN, pw, upN); kg.fillRect(x0, south, pw, upS);
        fg.globalCompositeOperation = 'destination-in'; fg.drawImage(keep, 0, 0);
        fg.globalCompositeOperation = 'source-over'; fg.fillStyle = tint;
        for (let x = x0; x < x1; x++) {
            const side = x < lit0 || x >= lit1;
            const n = side ? 0 : Math.round(up * T - BAND - bow(x, lit0, lit1, mid, BOW_N)), s = side ? up * T : Math.round(REACH + bow(x, lit0, lit1, mid, BOW));
            const n1 = onN ? n : Math.round(up * T - BAND + 6 - bow(x, x0, x1, mid, 6)), s1 = onS ? s : Math.round(REACH - 7 + bow(x, x0, x1, mid, 7));
            fg.fillRect(x, n1, 1, up * T - n1); fg.fillRect(x, south, 1, s1);
        }
        return this._keep(wm, pass, { deck, shade, col, row, ground: { cv: ground, col, row: row - up } });   // (shade lies where the ground does)
    }
    /* Where the deck's edge meets a bank's, the cliff sheets put a square corner with a seam down it. Here the rock bends round it instead: the face runs on
       over the seam into the bank's own rim, and the grass comes round the corner in a curve. */
    _bend(g, deck, grass, { x0, x1, lip, foot, salt }) {
        const w = deck.width, h = deck.height, img = g.getImageData(0, 0, w, h), d = img.data, from = d.slice();
        const over = grass.getContext('2d').getImageData(0, 0, w, h).data;
        const put = (x, y, src, sx, sy, k = 1) => { const o = (y * w + x) * 4, i = (sy * w + sx) * 4; for (let n = 0; n < 3; n++) d[o + n] = src[i + n] * k; d[o + 3] = 255; };
        const rock = (x, y) => { const i = (y * w + x) * 4; return Math.abs(from[i] - over[i]) + Math.abs(from[i + 1] - over[i + 1]) + Math.abs(from[i + 2] - over[i + 2]) > 45; };
        for (const east of [false, true]) {
            const X = (k) => (east ? x1 - 1 - k : x0 + k);   // k: px into the gap from the bank's edge (below 0: into the bank)
            for (let y = lip + TOP + 14; y < foot - 2; y++) for (let k = 2 - RIM; k < 4; k++) put(X(k), y, from, X(k) + (east ? -T : T), y);
            const cx = ROUND - RIM, cy = lip + TOP + 4 + ROUND;   // (4: the stones along the edge are round-topped)
            for (let y = lip; y < cy; y++) for (let k = -RIM - 2; k < cx; k++) {
                const dist = Math.hypot(k + 0.5 - cx, y + 0.5 - cy), edge = ROUND + (noise(Math.round(Math.atan2(cy - y, cx - k) * 5), salt + (east ? 3 : 0)) - 0.5) * 2;
                if (dist > edge) put(X(k), y, over, X(k), y);
                else if (dist > edge - 1.2) { if (y > lip + TOP + 5 && (k < 4 || rock(X(k), y))) put(X(k), y, from, X(k), y, 0.25); }
                else if (y < lip + TOP + 14 && k < 4) put(X(k), y, from, X(k) + (east ? -T : T), Math.max(y, lip + TOP + 6));
            }
        }
        g.putImageData(img, 0, 0);
    }
    /* The deck itself: not the banks' turf carried across but the bare back of the rock, in the colours of the cliff below it: broad worn slabs with cracks
       between them, what grows on the banks (or lies there) creeping in from both ends and holding on in the hollows. Then its two edges are worn in. */
    _weather(g, deck, grass, { x0, x1, lip, foot, salt, worn }) {
        const w = deck.width, h = deck.height, img = g.getImageData(0, 0, w, h), d = img.data, from = d.slice();
        const over = grass.getContext('2d').getImageData(0, 0, w, h).data;
        // the rock's colours, dark to light, from the face
        const seen = [];
        for (let y = lip + TOP + 14; y < foot - 4; y += 2) for (let x = x0 + 8; x < x1 - 8; x += 3) { const i = (y * w + x) * 4; seen.push([from[i], from[i + 1], from[i + 2]]); }
        seen.sort((a, b) => lum(a) - lum(b));
        // which pixels are the edges' stones: those of the face's own colours. What is neither they nor plain ground is the turf the cliff sheets hang over
        // the stones (or a flower): it goes with the ground, or its line would be left round the bare rock
        const hue = (a, b, c) => { const l = a * 0.3 + b * 0.59 + c * 0.11 + 8; return [(a - b) / l, (c - b) / l]; };
        const mean = seen.reduce((m, c) => { const u = hue(...c); return [m[0] + u[0] / seen.length, m[1] + u[1] / seen.length]; }, [0, 0]), size = mean[0] ** 2 + mean[1] ** 2;
        const isRock = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) {
            const a = from[i * 4], b = from[i * 4 + 1], c = from[i * 4 + 2];
            if (Math.abs(a - over[i * 4]) + Math.abs(b - over[i * 4 + 1]) + Math.abs(c - over[i * 4 + 2]) <= 30) continue;
            const u = hue(a, b, c);   // (the darkest lines between the stones have no hue to speak of)
            isRock[i] = lum([a, b, c]) < 28 || (u[0] * mean[0] + u[1] * mean[1]) / size > 0.5 ? 1 : 0;
        }
        const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? isRock[y * w + x] : 0);
        const rock = (x, y) => at(x, y) && at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1) > 1;   // (no stray specks)
        const slabs = slabbed(seen, salt, 41, 24);   // (long the way the bridge runs)
        // how bare the rock is: below 0 it is still covered
        const bare = (x, y) => {
            const in_ = Math.min(x - x0, x1 - 1 - x), n = soft(x / 15, y / 10, salt + 76) * 0.72 + soft(x / 4, y / 4, salt + 77) * 0.28;
            return Math.min((in_ + 12) / 44, 0.21) + n - 0.62;
        };
        const set = (x, y, c, a = 1) => { const i = (y * w + x) * 4; for (let n = 0; n < 3; n++) d[i + n] = d[i + n] * (1 - a) + c[n] * a; };
        for (let y = 4; y < lip + TOP + 10; y++) for (let x = Math.max(0, x0 - T); x < Math.min(w, x1 + T); x++) {
            if (rock(x, y)) continue;   // (the stones along the edges)
            const b = bare(x, y);
            if (b < 0) {
                if (x >= x0 && x < x1) { const i = (y * w + x) * 4; for (let n = 0; n < 3; n++) d[i + n] = over[i + n]; }   // (plain ground right up to the stones)
                continue;
            }
            set(x, y, ...slabs(x, y, bare(x, y - 1) < 0, rock(x, y - 1) || rock(x, y + 1)));
        }
        // the edges: every column of the far rim moves in, and of the face up
        const now = d.slice();
        const copy = (x, y, sy) => { const o = (y * w + x) * 4, i = (sy * w + x) * 4; for (let n = 0; n < 4; n++) d[o + n] = now[i + n]; };
        for (let x = x0; x < x1; x++) {
            const n = worn.north[x - x0], s = worn.south[x - x0];
            for (let y = 0; y < RIM + 2; y++) if (y + n < h) copy(x, y + n, y);
            for (let y = lip + 2 - s; y < foot - s; y++) copy(x, y, y + s);
        }
        g.putImageData(img, 0, 0);
    }
    _put(ctx, cv, p, camX, camY, scale) {
        const x0 = Math.floor((p.col * T - camX) * scale), y0 = Math.floor((p.row * T - camY) * scale);
        const x1 = Math.floor((p.col * T + cv.width - camX) * scale), y1 = Math.floor((p.row * T + cv.height - camY) * scale);
        ctx.drawImage(cv, x0, y0, x1 - x0, y1 - y0);
    }
    /* the passes in view */
    visible(wm, bounds) {
        const b = this._bridges(wm);
        return b && BRIDGE_SITES.ON ? b.passesIn(bounds.startCol, bounds.startRow, bounds.endCol, bounds.endRow) : [];
    }
    drawOpenings(ctx, wm, passes, camX, camY, scale) {
        for (const pass of passes) {
            const p = this._piece(wm, pass);
            if (!p) continue;
            if (!pass.dir) this._put(ctx, p.deck, p, camX, camY, scale);   // (its bent corners, which must be there too when the deck over the player is seen through)
            this._put(ctx, p.ground.cv, p.ground, camX, camY, scale);
            if (p.bank) this._put(ctx, p.bank, p, camX, camY, scale);
        }
    }
    /* `player`: the player's entity: the deck over them turns to glass, and back */
    drawDeck(ctx, wm, pass, player, camX, camY, scale) {
        const p = this._piece(wm, pass);
        if (!p) return;
        const r = player ? player.y / T : 0;
        // (not while they stand in the open side, where they are seen anyway)
        const hidden = player && this.passOf(wm, player) === pass && r <= pass.lip + 0.5;
        const now = performance.now(), dt = Math.min(0.1, (now - (pass._seen || 0)) / 1000), want = hidden ? GHOST : 1;
        pass._seen = now;
        const a = pass._alpha === undefined ? 1 : pass._alpha;
        pass._alpha = a < want ? Math.min(want, a + dt * 2.5) : Math.max(want, a - dt * 2.5);
        this._put(ctx, p.shade, p.ground, camX, camY, scale);   // (the shade stays as it is)
        const prev = ctx.globalAlpha;
        ctx.globalAlpha = prev * pass._alpha;
        this._put(ctx, p.deck, p, camX, camY, scale);
        ctx.globalAlpha = prev;
    }
}
