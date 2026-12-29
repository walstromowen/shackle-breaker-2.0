// The two kinds of water's edge in a planned world: a slope of dirt or sand, and a bluff, where the grass runs right up to the water and stops at a drop
// nobody crosses (LandPlan._bluffs, WorldManager.canMove, BlobTerrainRenderer._planBluff).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

WORLD_MAP.ON = false;   // (what is looked for here is where the climate alone puts it: worldmap.test.js has the fixed map)

const noop = () => {};
const makeCtx = () => new Proxy({ getTransform: () => ({ a: 1 }), createPattern: () => ({}), createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }, { get: (t, k) => (k in t ? t[k] : noop), set: () => true });
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; this._ctx = makeCtx(); } getContext() { return this._ctx; } };
globalThis.document = globalThis.document || { createElement: () => new OffscreenCanvas(32, 32) };

const { gameState, resetWorldForNewGame } = await import('../../shared/core/gameState.js');
const { WorldManager } = await import('../../shared/world/worldManager.js');
const { CONFIG } = await import('../../shared/core/constants.js');
const { BlobTerrainRenderer } = await import('../../frontend/src/screens/overworld/blobTerrainRenderer.js');

const quiet = (fn) => { const { log, warn } = console; console.log = console.warn = noop; try { return fn(); } finally { Object.assign(console, { log, warn }); } };
const W = quiet(() => { gameState.seed = 777; resetWorldForNewGame(); return new WorldManager(); }), T = W.terrain, { LAYER_0, LAYER_1, LAYER_2 } = W.TILES;
const wet = (c, r) => { const t = W.getTileAt(c, r); return t === LAYER_0 || (t === LAYER_1 && ((b) => b.id === 'OCEAN' || b.river)(T.getBiomeAt(c, r))); };
const D8 = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT'], [-1, -1], [1, -1], [-1, 1], [1, 1]], D4 = D8.slice(0, 4);
// the sea north-west of the start, a lake with land all about it, and a river
const BOXES = { sea: [-560, -420, -240, -210], lake: [-400, -319, -344, -263], river: [-60, -400, 30, -365] };
const each = ([x0, y0, x1, y1], fn) => quiet(() => { for (let r = y0; r < y1; r++) for (let c = x0; c < x1; c++) fn(c, r); });

test('the sea, the lakes and the rivers have both kinds of edge, each in stretches', () => {
    for (const [name, box] of Object.entries(BOXES)) {
        let bluff = 0, slope = 0, alone = 0;
        each(box, (c, r) => {
            if (wet(c, r) || !D8.some(([dc, dr]) => wet(c + dc, r + dr))) return;
            if (!T.bluffAt(c, r)) { slope++; return; }
            bluff++;
            assert.equal(W.getTileAt(c, r), LAYER_2, `grass at ${c},${r}`);
            if (!D8.some(([dc, dr]) => T.bluffAt(c + dc, r + dr))) alone++;
        });
        assert.ok(bluff > 12 && slope > 12, `${name}: ${bluff} of bluff, ${slope} of slope`);
        assert.equal(alone, 0, name);
    }
});

test('a bluff lies on the water only, off the paths, and never on the snow\'s frozen lakes', () => {
    each(BOXES.sea, (c, r) => {
        if (!T.bluffAt(c, r)) return;
        assert.ok(D8.some(([dc, dr]) => wet(c + dc, r + dr)), `no water at ${c},${r}`);
        assert.ok(!T.land.onPath(c, r), `on a path at ${c},${r}`);
        assert.notEqual(T.getBiomeAt(c, r).id, 'SNOWY_MOUNTAINS');
    });
});

test('nobody goes down a bluff or climbs one, not even over the shallows; a beach is still walked over', () => {
    let barred = 0, waded = 0;
    each(BOXES.sea, (c, r) => {
        for (const [dc, dr, dir] of D4) {
            const x = c + dc, y = r + dr;
            if (T.bluffAt(c, r) && wet(x, y)) { assert.equal(W.canMove(c, r, x, y, dir), false, `down at ${c},${r}`); if (W.getTileAt(x, y) === LAYER_1) barred++; }
            if (T.bluffAt(x, y) && wet(c, r)) assert.equal(W.canMove(c, r, x, y, dir), false, `up at ${c},${r}`);
            if (T.getBiomeAt(c, r).id === 'OCEAN' && W.getTileAt(c, r) === LAYER_2 && wet(x, y) && W.canMove(c, r, x, y, dir)) waded++;
        }
        if (T.land.bluffFace(c, r)) assert.ok(W.isCliffFace(c, r), `stood on its rock at ${c},${r}`);
    });
    assert.ok(barred > 5 && waded > 100, `${barred} over shallows, ${waded} off a beach`);
});

test('a bluff is drawn as rock over the water: no dirt on it, a face to the south, and its shadow on the water alone', () => {
    const R = quiet(() => { const r = new BlobTerrainRenderer({ get: () => ({}) }, CONFIG); r._sync(W); return r; });
    let faces = 0, shaded = 0;
    for (const box of [BOXES.lake, BOXES.river]) each(box, (c, r) => {
        const p = R.plan(c, r), i = R.info(c, r);
        assert.equal(!!i.bluff, T.bluffAt(c, r), `${c},${r}`);
        if (i.bluff) {
            assert.equal(i.dirt, false, `dirt at ${c},${r}`);
            if (wet(c, r + 1)) { faces++; assert.ok(p.bluff && p.bluff.face, `no face at ${c},${r}`); }
        } else assert.equal(p.bluff, undefined);
        if (p.bluffShadow) { shaded++; assert.ok(wet(c, r), `a shadow on dry land at ${c},${r}`); }
    });
    assert.ok(faces > 5 && shaded > 20, `${faces} faces, ${shaded} shaded`);
});

test('where a bluff ends at a beach or a bank its rock runs down to it and its shadow narrows; a bluff is never cells that touch only at a corner', () => {
    const R = quiet(() => { const r = new BlobTerrainRenderer({ get: () => ({}) }, CONFIG); r._sync(W); return r; });
    let ends = 0, narrowed = 0;
    for (const box of Object.values(BOXES)) each(box, (c, r) => {
        const p = R.plan(c, r);
        if (p.shadowOff && p.shadowOff.edges) { narrowed++; assert.ok(p.bluffShadow, `${c},${r}`); }
        if (!T.bluffAt(c, r)) return;
        assert.ok(D4.some(([dc, dr]) => T.bluffAt(c + dc, r + dr)), `alone at ${c},${r}`);
        for (const [dc, dr] of D4) {   // water on that side, and past the next cell along it dry land that is no bluff
            if (!wet(c + dc, r + dr)) continue;
            for (const s of [-1, 1]) {
                const x = c + (dc ? 0 : s), y = r + (dc ? s : 0);
                if (wet(x, y) || T.bluffAt(x, y) || !D8.some(([a, b]) => wet(x + a, y + b))) continue;
                ends++;
                assert.ok(p.bluff && p.bluff.cell.runs && p.bluff.cell.runs.some((q) => q[1] || q[2]), `cut off square at ${c},${r}`);
            }
        }
    });
    assert.ok(ends > 10 && narrowed > ends, `${ends} ends, ${narrowed} cells of narrowing shadow`);
});
