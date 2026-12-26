// backend/test/worldmap.test.js: `npm test`. The world map (world/worldMap.js): every world has the capital in its middle, and from there on without end
// snow to the north and the north-east, ocean to the east and the south-east, the Sea of Glass between it and the desert, desert to the south and the
// south-west, and plains to the west and the north-west, where a lesser ocean lies in them.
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

test('the lands lie the same way round in every world, and each goes on without end', () => {
    for (const seed of SEEDS) {
        const T = world(seed).terrain, m = T.map.centre;
        assert.deepEqual(T.castles.castles.sitesIn(-2500, -2500, 2500, 2500).map((s) => s.id), ['capital'], 'one capital');
        assert.equal(T.castles.siteAt(m.x, m.y).id, 'capital', 'in the middle');
        for (const [deg, id] of [[0, 'OCEAN'], [45, 'OCEAN'], [90, 'DESERT'], [135, 'DESERT'], [180, 'PLAINS'], [225, 'PLAINS'], [270, 'SNOWY_MOUNTAINS'], [315, 'SNOWY_MOUNTAINS']])
            for (const d of [deg === 225 ? 2000 : 1500, 2600, 5000, 20000]) {   // (the lesser ocean ends before the first)
                const x = Math.round(d * Math.cos(deg * Math.PI / 180)), y = Math.round(d * Math.sin(deg * Math.PI / 180)), n = share(T, x, y, id);
                assert.ok(n > (id === 'OCEAN' ? 0.5 : 0.8), `${seed}: ${id} ${d} cells out at ${deg} degrees: ${n}`);
            }
        // south of the capital, from the desert east: sand, glass, water, and nothing else
        for (const y of [900, 1600, 4000, 20000]) {
            const seen = [];
            for (let x = 0; x < y + 1200; x += 6) { const id = T.getBiomeAt(m.x + x, m.y + y).id; if (!seen.length || seen.at(-1)[0] !== id) seen.push([id, x]); }
            const first = (id) => (seen.find((q) => q[0] === id) || [])[1];
            assert.equal(seen[0][0], 'DESERT');
            assert.ok(first('SEA_OF_GLASS') < first('OCEAN') - 120, `${seed}: glass between the desert and the ocean at ${y}: ${JSON.stringify(seen.slice(0, 6))}`);
        }
        const q = T.map.seas[0];
        assert.ok(q.x < m.x - 500 && q.y < m.y - 500 && share(T, q.x - m.x, q.y - m.y, 'OCEAN', 120) > 0.6, `${seed}: an ocean in the north-west`);
    }
});

test('nothing big stands in a river: no town, lake, summit or mesa of bridges', () => {
    let near = 0;
    for (const seed of SEEDS.slice(0, 3)) {
        const T = world(seed).terrain, R = T.ocean.rivers;
        for (let gy = -12; gy <= 12; gy++) for (let gx = -8; gx <= 12; gx++) {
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
            assert.ok(T.getBiomeAt(c, r).id !== 'SEA_OF_GLASS', `${seed}: ${c},${r} in the Sea of Glass`);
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
