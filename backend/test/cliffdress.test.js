/* What hangs and grows on the natural cliffs (BlobTerrainRenderer._dressOf): every natural land's rock has its own, no wall that somebody built has any. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { BlobTerrainRenderer } from '../../frontend/src/screens/overworld/blobTerrainRenderer.js';

const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url));
const NATURAL = /^(plains|desert|snowyMountains|blight|glass|crater|wastes|swamp|caveInterior|iceCave|desertCave)CliffWall$/;

test('every natural cliff is dressed in its own land\'s growth; nothing built is', () => {
    const main = String(read('frontend/src/main.js')), sheets = new Map();
    for (const [id, b] of Object.entries(BIOME_DEFINITIONS)) {
        const t = b.blobTileset;
        if (!t || !t.cliffWall) continue;
        if (!NATURAL.test(t.cliffWall)) { assert.ok(!t.cliffDress, `${id}: a built wall stays bare`); continue; }
        assert.ok(t.cliffDress, `${id}: its cliffs have something on them`);
        const file = (main.match(new RegExp(`\\b${t.cliffDress.sheet}: '\\./([^']+)'`)) || [])[1];
        assert.ok(file, `${t.cliffDress.sheet} is registered`);
        const png = read(`frontend/src/${file}`);
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [512, 160], `${file}: laid out as _dressOf reads it`);
        if (sheets.has(t.cliffDress.sheet)) assert.equal(sheets.get(t.cliffDress.sheet), t.cliffWall, 'one rock, one sheet');
        sheets.set(t.cliffDress.sheet, t.cliffWall);
    }
    assert.equal(sheets.size, 11);
});

/* a cliff one or two levels tall, from column 0 to 59, its lip in row 0 */
function cliff(tall, stairAt = null) {
    const R = Object.create(BlobTerrainRenderer.prototype), pack = { cliffDress: { sheet: 'x', hang: 0.6, grow: 0.2 } };
    R._levels = 5;
    R.info = (c, r) => ({ lv: c < 0 || c > 59 ? 0 : r <= 0 ? (tall ? 2 : 1) : tall && r === 1 ? 1 : 0 });
    R._pack = () => pack;
    R._wm = { terrain: { getStairAt: (c, r) => (stairAt !== null && c === stairAt && r === 0 ? {} : null) } };
    return { R, at: (c, r = 0) => R._dressOf(c, r, pack) };
}
test('it hangs from the lip and stays on the rock, in stretches with bare rock between, the same every time', () => {
    for (const tall of [false, true]) {
        const { at } = cliff(tall);
        let n = 0;
        for (let c = -2; c < 62; c++) {
            const d = at(c);
            assert.deepEqual(at(c), d);
            if (c < 0 || c > 59) { assert.equal(d, null, 'none off the rock'); continue; }
            if (!d) continue;
            n++;
            for (const [sx, sy, w, h, dx, dy] of d) {
                assert.ok(c * 32 + dx >= 0 && c * 32 + dx + w <= 60 * 32, 'nothing past the end of the rock');
                if (!tall && h === 64) assert.ok(sx < (w === 64 ? 256 : 128), 'a short piece on a low face');
                if (h === 32) assert.ok(dy + 32 <= (tall ? 84 : 62), 'a growth stays on the face');
            }
        }
        assert.ok(n >= 8 && n <= 48, `some of it, not all (${n} of 60)`);
        assert.equal(at(10, 5), null, 'none on flat ground');
    }
    const low = cliff(true);
    for (let c = 0; c < 60; c++) for (const o of low.at(c, 1) || []) assert.equal(o[3], 32, 'nothing hangs out of the middle of a tall face');
});
test('the steps of a stair are kept clear', () => {
    const { at } = cliff(false, 20);
    for (const c of [19, 20, 21]) assert.equal(at(c), null);
});
