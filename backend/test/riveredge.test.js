// backend/test/riveredge.test.js: `npm test`. A river or a lake is the water of the land it lies in: each cell is planned with its own biome's sheets, and one near
// a border has the biomes about it to fade between, so a river between two lands is washed by each one's own water on its own bank.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const noop = () => {};
const makeCtx = () => new Proxy({ getTransform: () => ({ a: 1 }), createPattern: () => ({}), createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }, { get: (t, k) => (k in t ? t[k] : noop), set: () => true });
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; this._ctx = makeCtx(); } getContext() { return this._ctx; } };
globalThis.document = globalThis.document || { createElement: () => new OffscreenCanvas(32, 32) };

const { gameState } = await import('../../shared/core/gameState.js');
const { WorldManager } = await import('../../shared/world/worldManager.js');
const { CONFIG } = await import('../../shared/core/constants.js');
const { BlobTerrainRenderer } = await import('../../frontend/src/screens/overworld/blobTerrainRenderer.js');

const quiet = (fn) => { const log = console.log; console.log = noop; try { return fn(); } finally { console.log = log; } };

test('water is its own biome\'s, and fades into the other\'s across a border', () => {
    const { wm, r } = quiet(() => {
        Object.assign(gameState, { seed: 5 });
        Object.assign(gameState.world, { isInterior: false, changes: {}, terrainOverrides: {}, guided: false });   // (a world whose rivers are the borders' own: a planned one's are the sea's, rivers.js)
        const wm = new WorldManager(), r = new BlobTerrainRenderer({ get: () => ({}) }, CONFIG);
        r._sync(wm);
        return { wm, r };
    });
    let water = 0, border = 0;
    quiet(() => {
        for (let row = -300; row < 300 && (border < 60 || water < 100); row += 2) for (let col = -300; col < 300 && (border < 60 || water < 100); col += 2) {
            if (wm.getTileAt(col, row) !== CONFIG.TILE_TYPES.LAYER_0) continue;
            const own = wm.getBiomeAt(col, row);
            if (own.blobTileset.water === false || own.blobTileset.sea) continue;   // (the sea is drawn whole: seaRenderer.js)
            water++;
            assert.equal(r.plan(col, row).pack, own.blobTileset, `${col},${row}`);
            assert.ok(r.plan(col, row).water);
            const mix = r._weightsAt(col, row);
            if (!mix) continue;
            border++;
            assert.ok(mix.some((m) => m.pack === own.blobTileset) && mix.length > 1);
        }
    });
    assert.ok(water >= 100 && border >= 60, `${water} cells of water, ${border} of them on a border`);
});
