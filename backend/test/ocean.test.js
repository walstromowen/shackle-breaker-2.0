// The ocean (shared/world/ocean.js): where it lies, what it is made of, and that it can be waded over but not swum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { OCEAN, DEPTH } from '../../shared/world/ocean.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { SpawnTableDefinitions } from '../../shared/battle/spawnTableDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';
import { SeaRenderer } from '../../frontend/src/screens/overworld/seaRenderer.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

WORLD_MAP.ON = false;   // (what is looked for here is where the climate alone puts it: worldmap.test.js has the fixed map)

const quiet = (fn) => { const { log, warn } = console; console.log = console.warn = () => {}; try { return fn(); } finally { Object.assign(console, { log, warn }); } };
const world = (seed) => quiet(() => { gameState.seed = seed; resetWorldForNewGame(); return new WorldManager(); });
const W = world(777), T = W.terrain, sea = T.ocean;
const each = (x0, y0, x1, y1, step, fn) => { for (let r = y0; r < y1; r += step) for (let c = x0; c < x1; c += step) fn(c, r); };
const BOX = [-660, -240, -220, 50];   // part of the sea west of this world's start

test('every world has a sea within reach of the start, never on it, and never against the snow', () => {
    for (const seed of [777, 36, 5, 22]) {
        const t = seed === 777 ? T : world(seed).terrain;
        let near = Infinity, n = 0, all = 0;
        each(-700, -700, 700, 700, 10, (c, r) => {
            all++;
            if (t._naturalBiomeAt(c, r).id !== 'OCEAN' || t.ocean.river(c, r)) return;   // (rivers go where they like: rivers.test.js)
            n++; near = Math.min(near, Math.hypot(c, r));
            for (const [dc, dr] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) assert.notEqual(t._naturalBiomeAt(c + dc, r + dr).id, 'SNOWY_MOUNTAINS', `${seed}: ${c},${r}`);
        });
        assert.ok(near > OCEAN.START_CLEAR - 30 && near < 500, `${seed}: ${near}`);
        assert.ok(n > all * 0.05 && n < all * 0.35, `${seed}: ${n} of ${all}`);
    }
});

test('the oceans are few and wide', () => {
    for (const seed of [777, 36, 5, 22]) {
        const o = (seed === 777 ? T : world(seed).terrain).ocean, R = 1800, S = 20, N = (2 * R) / S, seen = new Uint8Array(N * N), wide = [];
        for (let k = 0; k < N * N; k++) {
            const q = [k];
            let edge = false, n = 0;
            while (q.length) {
                const i = q.pop(), x = i % N, y = (i - x) / N;
                if (seen[i] || o.open(x * S - R, y * S - R) <= 0) continue;
                seen[i] = 1; n++;
                if (!x || !y || x === N - 1 || y === N - 1) edge = true;
                else q.push(i - 1, i + 1, i - N, i + N);
            }
            if (n && !edge) wide.push(n * S * S);
        }
        const big = wide.filter((a) => a > 150000).length, scraps = wide.filter((a) => a < 20000).length;   // (cells)
        assert.ok(big >= 1 && wide.length <= 8 && scraps <= 2, `${seed}: ${wide}`);
    }
});

test('it is sand along the shore, then shallows, then the deep; one wades the first and cannot enter the last', () => quiet(() => {
    const count = { 0: 0, 1: 0, 2: 0 }, D = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
    let waded = 0, way = 0;
    each(...BOX, 1, (c, r) => {
        if (T.getBiomeAt(c, r).id !== 'OCEAN') return;
        const lv = W.getElevation(c, r), tile = W.getTileAt(c, r), at = sea.at(c, r);
        const depth = tile === W.TILES.LAYER_0 ? DEPTH.DEEP : tile === W.TILES.LAYER_1 ? DEPTH.SHALLOW : tile === W.TILES.LAYER_2 ? DEPTH.SAND : -1;
        assert.ok(depth >= 0, `level ${lv} at ${c},${r}`);
        count[depth]++;
        if (at < 2) assert.equal(depth, DEPTH.SAND, `a beach at ${c},${r}`);
        if (depth === DEPTH.SHALLOW && T.land.byPath(c, r)) { way++; assert.equal(W.getSolidObjectAt(c, r), null, `in the way at ${c},${r}`); }
        for (const [dc, dr, dir] of D) {
            const n = W.getTileAt(c + dc, r + dr);
            if (n === W.TILES.LAYER_0) assert.equal(W.canMove(c, r, c + dc, r + dr, dir, false), false, 'nobody swims');
            else if (n === W.TILES.LAYER_1 && depth && !W.getSolidObjectAt(c + dc, r + dr) && !W.getSolidObjectAt(c, r)) { waded++; assert.equal(W.canMove(c, r, c + dc, r + dr, dir, false), true, `wading ${dir} at ${c},${r}`); }
        }
    });
    const n = count[0] + count[1] + count[2];
    assert.ok(waded > 1000 && way > 300, `${waded} ${way}`);
    assert.ok(count[0] > n * 0.35 && count[1] > n * 0.2 && count[2] > n * 0.05, JSON.stringify(count));
}));

test('it has islands with land of their own, and sandbars far from any shore', () => quiet(() => {
    let isles = 0, squares = 0, bars = 0;
    for (let y = -14; y < 14; y++) for (let x = -14; x < 14; x++) {
        if (sea.square(x, y)) squares++;
        const i = sea.isle(x, y);
        if (!i) continue;
        isles++;
        assert.notEqual(T.getBiomeAt(i.x, i.y).id, 'OCEAN');
        assert.equal(T.land.node(x, y).kind, 'ISLE');
        assert.ok(sea.open(i.x, i.y) > i.r + OCEAN.OFFSHORE);
    }
    assert.ok(isles >= 5 && isles < squares * 0.6, `${isles} islands in ${squares} squares of sea`);
    each(...BOX, 1, (c, r) => { if (sea.at(c, r) > OCEAN.BEACH + 6 && W.getTileAt(c, r) === W.TILES.LAYER_2) bars++; });
    assert.ok(bars > 200, `${bars} cells of sandbar`);
}));

test('a world begun before the land was planned has no sea', () => {
    gameState.world.guided = false;
    try {
        const t = quiet(() => new WorldManager()).terrain;
        assert.equal(t.ocean, null);
        each(...BOX, 9, (c, r) => assert.notEqual(t.getBiomeAt(c, r).id, 'OCEAN'));
    } finally { gameState.world.guided = true; }
});

test('everything it is made of exists: objects, pictures, music, fights', () => {
    const def = BIOME_DEFINITIONS.OCEAN, main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const file = (key) => {
        const m = main.match(new RegExp(`\\b${key}:\\s*'([^']+)'`));
        assert.ok(m, `${key} is registered`);
        assert.ok(fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), m[1]);
    };
    const { groundTex, sea: waves, ...sheets } = def.blobTileset;
    for (const key of [groundTex.primary, waves.shallow, waves.deep, ...Object.values(sheets).filter((v) => typeof v === 'string'), ...Object.values(def.battleBackgrounds), ...Object.values(def.music)]) file(key);
    for (const rule of Object.values(def.mapObjects).flat()) for (const id of rule.pool || [rule.id]) assert.ok(MAP_OBJECTS_DEFINITIONS[id], id);
    for (const id of new Set(Object.values(def.battles.tables))) {
        assert.ok(SpawnTableDefinitions[id], id);
        for (const p of SpawnTableDefinitions[id].pools) for (const m of p.members) assert.ok(ENTITY_DEFINITIONS[m.id], m.id);
    }
});

test('its water is drawn over the cells that are water, seamlessly from cell to cell', () => {
    // a shore with a drop-off: sand up to column 3, deep from column 8
    const s = new SeaRenderer(null, (c, r) => (c + (r > 5 ? 1 : 0) < 4 ? 0 : c < 8 ? 1 : 2), null);
    assert.equal(s.field(0, 0), null, 'dry sand has none');
    const mid = 16 * 32 + 16;
    assert.ok(s.field(5, 0).wet[mid] > 0.9 && s.field(5, 0).deep[mid] < 0.1);
    assert.ok(s.field(11, 0).deep[mid] > 0.95);
    for (let c = 2; c < 10; c++) for (let r = 3; r < 8; r++) {
        const a = s.field(c, r), b = s.field(c + 1, r);
        if (a && b) for (let y = 0; y < 32; y++) for (const k of ['wet', 'deep']) assert.ok(Math.abs(a[k][y * 32 + 31] - b[k][y * 32]) < 0.09, `${k} between ${c} and ${c + 1}`);
        if (a) assert.equal(a.wet[mid] > 0.5, c + (r > 5 ? 1 : 0) >= 4, `the middle of ${c},${r}`);
    }
});
