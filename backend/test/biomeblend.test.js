// backend/test/biomeblend.test.js: `npm test`. Where two biomes meet, the ground fades from the one into the other over the cells about the line. It is worked
// out from the tilesets alone, so a new biome with a blobTileset blends with every other without any extra work.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const ctx = () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, drawImage() {}, clearRect() {}, fillRect() {}, save() {}, restore() {} });
globalThis.document = globalThis.document || { createElement: () => ({ width: 0, height: 0, getContext: ctx }) };
const { BlobTerrainRenderer } = await import('../../frontend/src/screens/overworld/blobTerrainRenderer.js');
const { CONFIG } = await import('../../shared/core/constants.js');

const pack = (name, extra = {}) => ({ primaryFloor: `${name}Primary`, secondaryFloor: `${name}Secondary`, ...extra });
// a world of dirt split down column 0: biome A to the west, biome B from column 0 east
const world = (A, B) => ({
    getTileAt: () => CONFIG.TILE_TYPES.LAYER_1,
    getBiomeAt: (c) => ({ blobTileset: c < 0 ? A : B }),
    terrain: {},
});
const renderer = (wm) => { const r = new BlobTerrainRenderer({ get: () => null }, CONFIG); r._wm = wm; return r; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

test('both sides of a border fade, each into the other, and cells away from it are left alone', () => {
    const A = pack('a'), B = pack('b'), r = renderer(world(A, B));
    const share = (c) => { const w = r._weightsAt(c, 5); return w ? mean([...w.find((m) => m.pack === B).w]) : c < 0 ? 0 : 1; };
    const line = [-6, -3, -2, -1, 0, 1, 2, 6].map(share);
    assert.equal(line[0], 0);
    assert.equal(line[7], 1);
    assert.ok(line[3] > 0.02 && line[3] < 0.5 && line[4] > 0.5 && line[4] < 0.98, line.join());
    for (let i = 1; i < line.length; i++) assert.ok(line[i] >= line[i - 1] - 0.03, `B's share only grows eastward: ${line.join()}`);
});

test('the shares of a cell always make up the whole of it, and are the same every time', () => {
    const A = pack('a'), B = pack('b'), one = renderer(world(A, B))._weightsAt(-1, 9), two = renderer(world(A, B))._weightsAt(-1, 9);
    for (let i = 0; i < one[0].w.length; i++) {
        assert.ok(Math.abs(one[0].w[i] + one[1].w[i] - 1) < 0.02);
        assert.equal(one[0].w[i], two[0].w[i]);
    }
});

test('interiors (packs without water) never blend', () => {
    const r = renderer(world(pack('a', { water: false }), pack('b', { water: false })));
    assert.equal(r._weightsAt(-1, 5), null);
    assert.equal(r._weightsAt(0, 5), null);
});
