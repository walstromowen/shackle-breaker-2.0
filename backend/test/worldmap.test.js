// backend/test/worldmap.test.js: `npm test`. The world map (world/worldMap.js): every world has the capital in its middle, and from there on without end
// snow to the north and the north-east, the Craters to the north-west, ocean to the east and the south-east, the Sea of Glass between it and the desert, desert to the south and the
// south-west, and plains to the west. One river loops from the ocean round the west of the capital and back to it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const world = (seed) => quiet(() => { gameState.seed = seed; resetWorldForNewGame(); return new WorldManager(); });
const SEEDS = [777, 36, 5, 1234, 24757, 91];
/* the share of the cells about (x, y), from the capital, that are of the land */
const share = (T, x, y, id, r = 60) => { let n = 0, k = 0; const m = T.map.centre; for (let j = -r; j <= r; j += 12) for (let i = -r; i <= r; i += 12) { n++; const b = T.getBiomeAt(m.x + x + i, m.y + y + j).id; if (b === id || (b === 'CRATER_POOL' && id === 'CRATERS') || (b === 'RIVER' && id !== 'OCEAN')) k++; } return k / n; };

test('the lands lie the same way round in every world, and each goes on without end', () => {
    for (const seed of SEEDS) {
        const T = world(seed).terrain, m = T.map.centre;
        assert.deepEqual(T.castles.castles.sitesIn(-2500, -2500, 2500, 2500).map((s) => s.id), ['capital'], 'one capital');
        assert.equal(T.castles.siteAt(m.x, m.y).id, 'capital', 'in the middle');
        for (const [deg, id] of [[0, 'OCEAN'], [45, 'OCEAN'], [90, 'DESERT'], [135, 'DESERT'], [180, 'PLAINS'], [225, 'CRATERS'], [270, 'SNOWY_MOUNTAINS'], [315, 'SNOWY_MOUNTAINS']])
            for (const d of [1700, 2600, 5000, 20000]) {
                if (deg === 225 && d === 1700) continue;   // (the mountains or the Craters: where they meet is not far off)
                const x = Math.round(d * Math.cos(deg * Math.PI / 180)), y = Math.round(d * Math.sin(deg * Math.PI / 180)), n = share(T, x, y, id);
                assert.ok(n > (id === 'OCEAN' ? 0.5 : 0.8), `${seed}: ${id} ${d} cells out at ${deg} degrees: ${n}`);
            }
        // south of the capital, from the desert east: sand, the Namuh Wastes (wastes.test.js), water, and nothing else
        for (const y of [1500, 2200, 4000, 20000]) {
            const seen = [];
            for (let x = 0; x < y + 1200; x += 6) { const id = T.getBiomeAt(m.x + x, m.y + y).id; if (!seen.length || seen.at(-1)[0] !== id) seen.push([id, x]); }
            const first = (id) => (seen.find((q) => q[0] === id) || [])[1];
            assert.equal(seen[0][0], 'DESERT');
            assert.ok(first('NAMUH_WASTES') < first('OCEAN') - 120, `${seed}: the Wastes between the desert and the ocean at ${y}: ${JSON.stringify(seen.slice(0, 6))}`);
        }
        // the capital between the mountains and the ocean, the Blighted March all round it, and far more of the plains to the south than to the north
        const next = (dx, dy, id) => { for (let d = 0; ; d += 4) if (T.getBiomeAt(m.x + dx * d, m.y + dy * d).id === id) return d; };
        const [snow, sea, sand] = [next(0, -1, 'SNOWY_MOUNTAINS'), next(1, 0, 'OCEAN'), next(0, 1, 'DESERT')];
        assert.ok(snow >= 500 && snow < 780 && sea >= 520 && sea < 900 && sand > snow + 120, `${seed}: snow ${snow}, sea ${sea}, desert ${sand}`);
        for (let a = 0; a < 16; a++) {
            const d = [360, 515].map((k) => T.getBiomeAt(m.x + Math.round(k * Math.cos(a * Math.PI / 8)), m.y + Math.round(k * Math.sin(a * Math.PI / 8))).id);
            assert.equal(d[0], 'CAPITAL_BLIGHT', `${seed}: the March`);
            if (a !== 4) assert.ok(d[1] === 'PLAINS' || (a > 0 && a < 8 && /^MARIONETTE_/.test(d[1])), `${seed}: its end: ${d[1]}`);
            else assert.ok(/^MARIONETTE_/.test(d[1]), `${seed}: the Marionette Forest to the south of it (marionette.test.js): ${d[1]}`);
        }
    }
});

test('the capital is a castle on a far greater scale: a town of a thousand houses, a citadel, and a way in to the keep from the country outside', () => {
    for (const seed of [777, 5]) {
        const w = world(seed), T = w.terrain, site = T.castles.siteAt(T.map.centre.x, T.map.centre.y), d = T.castles._data(site), p = d.plan;
        assert.ok(p.w > 300 && p.h > 270 && p.w <= 354 && p.h <= 354, `${p.w} x ${p.h}`);
        assert.ok(p.buildings.length > 800 && p.towers.length > 70 && p.gates.length >= 3 && p.keep, `${p.buildings.length} houses, ${p.towers.length} towers`);
        // on foot, by the levels and the stairs alone, from below the great stair to the keep's door
        const st = d.stairs.at(-1), door = [d.ox + p.keep.col + 10, d.oy + p.keep.row + p.keep.h], x0 = site.bx, y0 = site.by, B = site.box, seen = new Uint8Array(B * B), q = [[st.walk[0] + 1, st.walk[1] + 3]];
        seen[(q[0][1] - y0) * B + q[0][0] - x0] = 1;
        while (q.length) {
            const [c, r] = q.pop();
            for (const [dx, dy, dir] of [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']]) {
                const x = c + dx, y = r + dy, i = (y - y0) * B + x - x0;
                if (x < x0 || y < y0 || x >= x0 + B || y >= y0 + B || seen[i] || T.castles.levelAt(x, y) < 0 || !w.canMove(c, r, x, y, dir)) continue;
                seen[i] = 1; q.push([x, y]);
            }
        }
        assert.ok(seen[(door[1] - y0) * B + door[0] - x0], `${seed}: to the keep's door`);
        assert.equal(world(seed).terrain.castles._data(T.castles.siteAt(site.bx + 200, site.by + 200)), d, 'planned once');
    }
});

test('nothing big stands in a river: no town, lake, summit or mesa of bridges', () => {
    let near = 0;
    for (const seed of SEEDS.slice(0, 3)) {
        const T = world(seed).terrain, R = T.ocean.rivers;
        for (let gy = -14; gy <= 11; gy++) for (let gx = -10; gx <= 18; gx++) {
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
        assert.ok(Math.hypot(sp.col - m.centre.x, sp.row - m.centre.y) > 640, 'away from the capital');
        assert.equal(T.getBiomeAt(sp.col, sp.row).id, 'PLAINS');
        let cells = 0;
        for (let r = -1200; r < 1000; r += 5) for (let c = -900; c < 1800; c += 5) {
            if (!T.ocean.river(c, r)) continue;
            cells++;
            assert.ok(Math.hypot(c, r) > 120, `${seed}: ${c},${r} by the start`);
            assert.ok(Math.hypot(c - m.centre.x, r - m.centre.y) > 500, `${seed}: ${c},${r} by the capital`);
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
