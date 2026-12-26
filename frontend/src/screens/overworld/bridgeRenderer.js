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
const BOW = 32, BOW_N = 22;   // how far the shadow before the bridge, and the one behind it, runs down along the banks: bowed like the arch, not square
const SHADE = 'rgba(18,12,2,0.306)';   // the flat shade of the cliffs' own shadows (their sheet's colour, read from it when it is there)
const INK = '#1d1216';

function noise(i, salt) {
    let h = Math.imul(i | 0, 374761393) ^ Math.imul(salt | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/* the open side: per column of pixels of the gap (w wide), the row the opening begins at, or -1. h: rows from its crown to the foot. One round arch that
   springs from the foot of the two banks, its edge broken a little */
export function archProfile(w, h, salt) {
    const out = new Int16Array(w).fill(-1), a = w / 2 - 1;
    for (let x = 0; x < w; x++) {
        const u = Math.abs(x + 0.5 - w / 2) / a;
        if (u >= 1) continue;
        const y = h * (1 - Math.pow(1 - Math.pow(u, 2.15), 1 / 2.15));
        out[x] = Math.max(0, Math.min(h - 1, Math.round(y + noise((x / 6) | 0, salt) * 2 + noise((x / 3) | 0, salt + 7) - 1)));
    }
    return out;
}
/* how far a bowed shadow has come down at x (0 in the middle of the lit ground lit0..lit1, `most` at its ends) */
const bow = (x, lit0, lit1, most) => {
    const u = Math.min(1, Math.abs(x + 0.5 - (lit0 + lit1) / 2) / ((lit1 - lit0) / 2));
    return most * (1 - Math.sqrt(1 - u * u));
};

export class BridgeRenderer {
    constructor(blobTerrain) {
        this.blob = blobTerrain;
        this._pieces = new Map();
    }
    _bridges(wm) { return (wm && wm.terrain && wm.terrain.castles && wm.terrain.castles.bridges) || null; }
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
    _piece(wm, pass) {
        const version = wm.terrain.overrideVersion || 0;
        const have = this._pieces.get(pass.id);
        if (have && have.wm === wm && have.version === version) return have;
        const pack = this.blob._pack(pass.c0, pass.r0);
        if (!pack || !this.blob._images(pack)) return null;
        const col = pass.c0 - 1, row = pass.r0, cols = pass.c1 - pass.c0 + 3, rows = pass.r1 - pass.r0 + 1;   // (with a cell of the bank on either side)
        const w = cols * T, h = rows * T, x0 = T, x1 = w - T, pw = x1 - x0, lip = (pass.lip - row) * T, foot = lip + 2 * T + FOOT, crown = lip + TOP + CROWN;
        const salt = pass.c0 * 31 + pass.r0, arch = archProfile(pw, foot - crown, salt), tint = this._shadeOf(pack);
        const draw = (g, r0, n, groundOnly) => this.blob.render(g, wm, { startCol: col - 2, endCol: col + cols + 2, startRow: r0 - 2, endRow: r0 + n + 2 }, col * T, r0 * T, 1, 0, groundOnly);
        const [deck, g] = this._canvas(w, h), [hole, hg] = this._canvas(w, h), [grass, eg] = this._canvas(w, h);
        draw(g, row, rows); draw(eg, row, rows, true);
        this._bend(g, deck, grass, { x0, x1, lip, foot, salt });
        hg.fillStyle = '#000';
        for (let x = 0; x < pw; x++) if (arch[x] >= 0) hg.fillRect(x0 + x, crown + arch[x], 1, h - crown - arch[x]);
        g.globalCompositeOperation = 'destination-out'; g.drawImage(hole, 0, 0);
        g.globalCompositeOperation = 'source-over';
        // the rock turns away under the arch: darker along its edge, and a line round it
        for (let x = 0; x < pw; x++) {
            if (arch[x] < 0) continue;
            const l = x ? arch[x - 1] : -1, r = x < pw - 1 ? arch[x + 1] : -1, y = crown + arch[x], top = Math.min(foot, y + 1);
            g.fillStyle = 'rgba(20,8,10,0.34)'; g.fillRect(x0 + x, y - 3, 1, 3);
            g.fillStyle = INK;
            g.fillRect(x0 + x, y, 1, 1);
            for (const o of [l, r]) if (o > arch[x]) g.fillRect(x0 + x, y, 1, Math.min(foot - y, o - arch[x])); else if (o < 0) g.fillRect(x0 + x, y, 1, foot - top);
        }
        // the deck's shade on the ground and on whoever stands there: as flat and as light as the shadow the cliffs throw, which it runs on into
        // the ground: under the arch, and two rows before and behind the bridge, whose shadow is bowed there
        const up = 2, gh = h + 2 * up * T, [ground, fg] = this._canvas(w, gh), [keep, kg] = this._canvas(w, gh), [shade, sg] = this._canvas(w, gh);   // (one size, so that they are scaled alike and meet without a seam)
        sg.drawImage(hole, 0, up * T);
        sg.globalCompositeOperation = 'source-in'; sg.fillStyle = tint; sg.fillRect(0, 0, w, gh);
        draw(fg, row - up, rows + 2 * up, true);
        kg.drawImage(hole, 0, up * T); kg.fillRect(x0, 0, pw, up * T); kg.fillRect(x0, up * T + h, pw, up * T);
        fg.globalCompositeOperation = 'destination-in'; fg.drawImage(keep, 0, 0);
        fg.globalCompositeOperation = 'source-over'; fg.fillStyle = tint;
        const lit0 = x0 + BAND, lit1 = x1 - BAND, south = up * T + h;
        for (let x = x0; x < x1; x++) {
            const side = x < lit0 || x >= lit1;
            const n = side ? 0 : Math.round(up * T - BAND - bow(x, lit0, lit1, BOW_N)), s = side ? up * T : Math.round(REACH + bow(x, lit0, lit1, BOW));
            fg.fillRect(x, n, 1, up * T - n); fg.fillRect(x, south, 1, s);
        }
        const piece = { wm, version, deck, shade, col, row, ground: { cv: ground, col, row: row - up } };   // (shade lies where the ground does)
        if (this._pieces.size > 60) this._pieces.clear();
        this._pieces.set(pass.id, piece);
        return piece;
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
            this._put(ctx, p.deck, p, camX, camY, scale);   // (its bent corners, which must be there too when the deck over the player is seen through)
            this._put(ctx, p.ground.cv, p.ground, camX, camY, scale);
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
