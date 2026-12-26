// backend/test/worldmap.test.js: `npm test`. The world map (world/worldMap.js): every world has the capital in its middle, snow in the north and the
// north-east, desert in the south and the south-west, the Sea of Glass in the south-east and an ocean in the north-west and the south-east.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const world = (seed) => quiet(() => { gameState.seed = seed; resetWorldForNewGame(); return new WorldManager(); });
const SEEDS = [777, 36, 5, 1234, 24757, 91];
/* the share of the cells about (x, y), from the capital, that are of the land */
const share = (T, x, y, id, r = 60) => { let n = 0, k = 0; const m = T.map.centre; for (let j = -r; j <= r; j += 12) for (let i = -r; i <= r; i += 12) { n++; if (T.getBiomeAt(m.x + x + i, m.y + y + j).id === id) k++; } return k / n; };

test('the lands lie the same way round in every world', () => {
    for (const seed of SEEDS) {
        const T = world(seed).terrain, m = T.map.centre;
        assert.deepEqual(T.castles.castles.sitesIn(-2500, -2500, 2500, 2500).map((s) => s.id), ['capital'], 'one capital');
        const c = T.castles.siteAt(m.x, m.y);
        assert.ok(c && c.id === 'capital', 'in the middle');
        for (const [x, y, id] of [[0, -750, 'SNOWY_MOUNTAINS'], [620, -700, 'SNOWY_MOUNTAINS'], [0, 750, 'DESERT'], [-650, 700, 'DESERT']]) assert.ok(share(T, x, y, id) > 0.6, `${seed}: ${id} at ${x},${y}`);
        assert.ok(share(T, T.map.glass.x - m.x, T.map.glass.y - m.y, 'SEA_OF_GLASS') > 0.95 && T.map.glass.x > m.x + 300 && T.map.glass.y > m.y + 300, `${seed}: the Sea of Glass in the south-east`);
        for (const [i, sx, sy] of [[0, -1, -1], [1, 1, 1]]) {
            const s = T.map.seas[i], x = s.x - m.x, y = s.y - m.y;
            assert.ok(x * sx > 500 && y * sy > 500 && share(T, x, y, 'OCEAN', 120) > 0.6, `${seed}: an ocean at ${x},${y}`);
        }
    }
});

test('nothing big stands in a river: no town, lake, summit or mesa of bridges', () => {
    let near = 0;
    for (const seed of SEEDS.slice(0, 3)) {
        const T = world(seed).terrain, R = T.ocean.rivers;
        for (let gy = -12; gy <= 12; gy++) for (let gx = -8; gx <= 18; gx++) {
            const n = T.land.node(gx, gy);
            if (!R.crosses(n.x - 20, n.y - 16, n.x + 20, n.y + 16)) continue;
            near++;
            assert.ok(!['TOWN', 'LAKE', 'SUMMIT', 'SPAN'].includes(n.kind), `${seed}: ${n.kind} at ${n.x},${n.y}`);
        }
    }
    assert.ok(near > 20, `${near} places by the rivers`);
});

test('no two worlds are drawn alike', () => {
    const [a, b] = [world(777).terrain, world(36).terrain];
    let differ = 0;
    for (let r = -1100; r < 1300; r += 40) for (let c = -900; c < 1700; c += 40) if (a._naturalBiomeAt(c, r).id !== b._naturalBiomeAt(c, r).id) differ++;
    assert.ok(differ > 150, `${differ} squares`);
});

test('a game begins in the plains, clear of the capital and the blight round it, and no river runs by the start, the capital or the Sea of Glass', () => {
    for (const seed of SEEDS) {
        const w = world(seed), T = w.terrain, m = T.map, sp = w.findSpawnPoint();
        assert.ok(Math.hypot(sp.col - m.centre.x, sp.row - m.centre.y) > 330, 'away from the capital');
        assert.equal(T.getBiomeAt(sp.col, sp.row).id, 'PLAINS');
        let cells = 0;
        for (let r = -1000; r < 1200; r += 5) for (let c = -800; c < 1600; c += 5) {
            if (!T.ocean.river(c, r)) continue;
            cells++;
            assert.ok(Math.hypot(c, r) > 120, `${seed}: ${c},${r} by the start`);
            assert.ok(Math.hypot(c - m.centre.x, r - m.centre.y) > 200, `${seed}: ${c},${r} by the capital`);
            assert.ok(!T.glass.has(c, r));
        }
        assert.ok(cells > 1200, `${seed}: ${cells} of river`);
    }
});

test('without the map, and in a world begun before the land was planned, the climate lays the lands out', () => {
    WORLD_MAP.ON = false;
    try { assert.equal(world(777).terrain.map, null); } finally { WORLD_MAP.ON = true; }
    gameState.world.guided = false;
    try { assert.equal(quiet(() => new WorldManager()).terrain.map, null); } finally { gameState.world.guided = true; }
});
