/* Natural bridges (shared/world/bridgeSites.js) on the overworld. The terrain draws a bridge's deck and its two-tall south face as solid ground
   (BlobTerrainRenderer: its cells are the deck's level). This adds what makes it a bridge:
     drawOpenings   with the ground: the low ground seen through the arch, over the face the terrain drew
     decks / drawDeck   with the objects and characters (MapRenderer.renderSortedPass): the deck and the face round the arch once more, over whoever is
                    beneath them, and the dark under the deck. Sorted behind all who stand on the deck or south of it (`y`, world px).
   The player beneath a deck is seen through it (GHOST). A piece is made once, from the terrain as drawn, and kept. */
import { BRIDGE_SITES } from '../../../../shared/world/bridgeSites.js';

const T = 32;
const GHOST = 0.5;            // how solid the deck over the player is
const LINTEL = 25;            // art px of the deck's last row that stay rock over the arch: its lip and what hangs under it
const FOOT = 26;              // where the face's foot ends in the row it hangs into (the cliff sheets' ext)
const SHADE = 0.3;            // the shade at the mouth, as dark as the shadow the face throws before it
const JAMB = 5;               // the arch springs this far in from the pass's edge
const INK = '#1d1216';

function noise(i, salt) {
    let h = Math.imul(i | 0, 374761393) ^ Math.imul(salt | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/* the arch's opening: per column of pixels of the pass (w wide), the row it begins at, or -1. h: rows from its crown to the foot */
export function archProfile(w, h, salt) {
    const out = new Int16Array(w).fill(-1), a = w / 2 - JAMB, n = w > 120 ? 3.4 : 2.7;
    for (let x = 0; x < w; x++) {
        const u = Math.abs(x + 0.5 - w / 2) / a;
        if (u >= 1) continue;
        // (broken edges: blocks of a few pixels, never higher than the crown)
        out[x] = Math.max(0, Math.round(h * (1 - Math.pow(1 - Math.pow(u, n), 1 / n)) + noise((x / 5) | 0, salt) * 3 + noise((x / 2) | 0, salt + 7) - 1));
    }
    return out;
}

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
    /* { deck, floor, dark, col, row }: the deck as it lies over a walker, the ground in the arch and the dark in it; their top-left cell. Null while the pictures load. */
    _piece(wm, pass) {
        const version = wm.terrain.overrideVersion || 0;
        const have = this._pieces.get(pass.id);
        if (have && have.wm === wm && have.version === version) return have;
        const pack = this.blob._pack(pass.c0, pass.top);
        if (!pack || !this.blob._images(pack)) return null;
        const ns = pass.axis === 'NS', side = ns ? 1 : 0;   // a cell of the rock on either side of an arch; a lane is open there
        const col = pass.c0 - side, row = pass.top, cols = pass.c1 - pass.c0 + 1 + side * 2, rows = pass.r1 - pass.top + 1;
        const w = cols * T, h = rows * T;
        const bounds = { startCol: col - 2, endCol: col + cols + 2, startRow: row - 2, endRow: row + rows + 2 };
        const [deck, g] = this._canvas(w, h);
        this.blob.render(g, wm, bounds, col * T, row * T, 1, 0);
        let floor = null, dark = null;
        if (ns) {
            let fg;
            [floor, fg] = this._canvas(w, h);
            this.blob.render(fg, wm, bounds, col * T, row * T, 1, 0, true);
            const x0 = side * T, pw = w - 2 * x0, top = (pass.lip - row) * T + LINTEL, foot = (pass.lip - row + 2) * T + FOOT;
            const arch = archProfile(pw, foot - top, pass.c0 * 31 + pass.r0);
            const [hole, hg] = this._canvas(w, h);
            hg.fillStyle = '#000';
            for (let x = 0; x < pw; x++) if (arch[x] >= 0) hg.fillRect(x0 + x, top + arch[x], 1, h - top - arch[x]);
            fg.globalCompositeOperation = 'destination-in'; fg.drawImage(hole, 0, 0);
            g.globalCompositeOperation = 'destination-out'; g.drawImage(hole, 0, 0);
            // the dark beneath the deck, deepest under the crown, let down over whoever is coming out of it
            let dg;
            [dark, dg] = this._canvas(w, h);
            for (let y = top; y < h; y++) {
                const k = Math.max(0, 1 - (y - top) / (h - 4 - top));
                dg.fillStyle = `rgba(8,6,12,${(SHADE + (0.95 - SHADE) * Math.pow(k, 0.9)).toFixed(3)})`;
                dg.fillRect(x0, y, pw, 1);
            }
            dg.globalCompositeOperation = 'destination-in'; dg.drawImage(hole, 0, 0);
            g.globalCompositeOperation = 'source-over';
            g.fillStyle = INK;   // the rock's edge round the opening
            for (let x = 0; x < pw; x++) {
                if (arch[x] < 0) continue;
                const l = x ? arch[x - 1] : -1, r = x < pw - 1 ? arch[x + 1] : -1;
                g.fillRect(x0 + x, top + arch[x], 1, 1);
                for (const o of [l, r]) if (o < 0) g.fillRect(x0 + x, top + arch[x], 1, foot - top - arch[x]); else if (o > arch[x]) g.fillRect(x0 + x, top + arch[x], 1, o - arch[x]);
            }
        }
        const piece = { wm, version, deck, floor, dark, col, row };
        if (this._pieces.size > 60) this._pieces.clear();
        this._pieces.set(pass.id, piece);
        return piece;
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
            if (p && p.floor) this._put(ctx, p.floor, p, camX, camY, scale);
        }
    }
    /* `player`: the player's entity: the deck over them turns to glass, and back */
    drawDeck(ctx, wm, pass, player, camX, camY, scale) {
        const p = this._piece(wm, pass);
        if (!p) return;
        const r = player ? player.y / T : 0;
        // (not while they stand in the open arch, where they are seen anyway)
        const hidden = player && this.passOf(wm, player) === pass && (pass.axis === 'EW' || r <= pass.lip + 0.5);
        const now = performance.now(), dt = Math.min(0.1, (now - (pass._seen || 0)) / 1000), want = hidden ? GHOST : 1;
        pass._seen = now;
        const a = pass._alpha === undefined ? 1 : pass._alpha;
        pass._alpha = a < want ? Math.min(want, a + dt * 2.5) : Math.max(want, a - dt * 2.5);
        if (p.dark) this._put(ctx, p.dark, p, camX, camY, scale);   // (the dark stays as it is)
        const prev = ctx.globalAlpha;
        ctx.globalAlpha = prev * pass._alpha;
        this._put(ctx, p.deck, p, camX, camY, scale);
        ctx.globalAlpha = prev;
    }
}
