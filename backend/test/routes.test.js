// backend/test/routes.test.js: `npm test`. The route network (world/routeNetwork.js, TerrainGenerator._applyRoutes): the plains, the desert and
// the snowy mountains are high ground cut by a web of valleys and basins, so the land leads the player along them; the high ground is climbed only
// where a wall has a switchback (a stair up every terrace), and the lakes are the network's own: round ones in the basins, long ones in the valleys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { BIOME_DEFINITIONS, layerIndex } from '../../shared/world/biomeDefinitions.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const world = (seed) => quiet(() => {
    Object.assign(gameState.world, { isInterior: false, changes: {}, terrainOverrides: {}, levelPaths: {}, villageStairs: [], structureChunks: null, castlesBuilt: {} });
    gameState.seed = seed;
    return new WorldManager();
});
gameState.world.guided = false;   // (the land as it was before landPlan.js, which a world begun then keeps)
const W = world(1000);
const T = W.terrain;

test('the three lands of the open world are cut by the route network', () => {
    for (const id of ['PLAINS', 'DESERT', 'SNOWY_MOUNTAINS']) {
        const r = BIOME_DEFINITIONS[id].routes;
        assert.ok(r && r.upHill !== undefined && r.trail > 0, `${id} has routes`);
    }
});

test('out past the home clearing the valleys lead on and on without a stair, and the high ground beside them is climbed', () => {
    // a free cell on a valley floor out past the home clearing
    let sp = null;
    for (let d = 0; d < 200 && !sp; d++) for (let k = -d; k <= d && !sp; k++) for (const [c, r] of [[340 + k, d], [340 + k, -d], [340 + d, k], [340 - d, k]]) {
        const def = BIOME_DEFINITIONS[T.getBiomeAt(c, r).id];
        if (def && def.routes && T.openAt(c, r, def.routes) === 0 && T.routes.at(c, r)[0] < -3 && W.isTileFree(c, r) && T.getTileAt(c, r) !== T.TILES.LAYER_0) { sp = { col: c, row: r }; break; }
    }
    assert.ok(sp, 'a valley floor');
    const N = 240, x0 = sp.col - N / 2, y0 = sp.row - N / 2;
    const DIRS = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
    const bfs = (noStairs) => {
        const seen = new Uint8Array(N * N), q = [(sp.row - y0) * N + (sp.col - x0)];
        seen[q[0]] = 1;
        while (q.length) {
            const i = q.pop(), c = (i % N) + x0, r = ((i / N) | 0) + y0;
            for (const [dx, dy, d] of DIRS) {
                const nx = c + dx - x0, ny = r + dy - y0;
                if (nx < 0 || ny < 0 || nx >= N || ny >= N || seen[ny * N + nx]) continue;
                if (noStairs && (T.getStairAt(c, r) || T.getStairAt(c + dx, r + dy))) continue;
                if (!W.canMove(c, r, c + dx, r + dy, d)) continue;
                seen[ny * N + nx] = 1; q.push(ny * N + nx);
            }
        }
        return seen.reduce((a, v) => a + v, 0);
    };
    const flat = bfs(true), all = bfs(false);
    assert.ok(flat > N * N * 0.2, `the valleys reach far without a stair (${(flat / N / N * 100).toFixed(0)}% of the ground)`);
    assert.ok(all > flat * 1.2, `and the climbs open up the high ground (${(all / N / N * 100).toFixed(0)}%)`);
});

test('a valley wall has stairs only where it is a climb, and a climb is a switchback: a stair up each terrace', () => {
    let wall = 0, climbs = 0, full = 0;
    for (let by = -6; by < 6; by++) for (let bx = 9; bx < 21; bx++) {   // (out past the home clearing)
        const c0 = bx * 32 + 16, r0 = by * 32 + 16;
        const def = BIOME_DEFINITIONS[T.getBiomeAt(c0, r0).id];
        if (!def || !def.routes) continue;
        T.getStairAt(c0, r0);
        const list = T._stairBlocks.get(bx + ',' + by) || [];
        const onWall = list.filter((st) => T.routes.at(st.ox + (st.w >> 1), st.oy + (st.h >> 1))[0] < (def.routes.wallZone || 12) && T.openAt(st.ox, st.oy, def.routes) <= 0.5);
        if (!onWall.length) continue;
        wall += onWall.length;
        assert.ok(T._hash(bx, by, 51) < (def.routes.climb !== undefined ? def.routes.climb : 0.35), `block ${bx},${by}: wall stairs only in a climb`);
        climbs++;
        const levels = new Set(onWall.map((st) => layerIndex(T.getTileAt(st.walk[0] + 1, st.walk[1]))));
        if (levels.size === onWall.length) full++;
    }
    assert.ok(climbs >= 5, `climbs up the valley walls (${climbs}, ${wall} stairs)`);
    assert.equal(full, climbs, 'each stair of a climb on a terrace of its own');
});

test('a valley floor holds no water but the network\'s lakes, ringed with shore; and there are lakes', () => {
    let lakeCells = 0;
    for (let r = -200; r < 200; r += 2) for (let c = 200; c < 600; c += 2) {
        const def = BIOME_DEFINITIONS[T.getBiomeAt(c, r).id];
        if (!def || !def.routes || T.castles.levelAt(c, r) >= 0 || T.openAt(c, r, def.routes) > 0) continue;   // (a clearing keeps its own ponds)
        const [m, , lake, river] = T.routes.at(c, r);
        if (m >= 0 || river < 2.5) continue;   // (and the rivers some valleys carry)
        const water = T.getTileAt(c, r) === T.TILES.LAYER_0;
        if (lake < -0.5) { assert.ok(water, `${c},${r} is in the lake`); lakeCells++; }
        else if (lake > 1.5 && !T.isRiverCell(c, r)) assert.ok(!water, `${c},${r}: no stray pond on the valley floor (${T.getBiomeAt(c, r).id} lake ${lake.toFixed(1)} open ${T.openAt(c, r, def.routes).toFixed(2)})`);
    }
    assert.ok(lakeCells > 400, `lakes in the basins and valleys (${lakeCells} sampled cells)`);
});

test('the high ground climbs in terraces above its first levels: the plains and the desert reach LAYER_5 and more', () => {
    const top = { PLAINS: 0, DESERT: 0 };
    for (let r = -1500; r < 1500; r += 6) for (let c = -1500; c < 1500; c += 6) {
        const id = T.getBiomeAt(c, r).id;
        if (top[id] === undefined) continue;
        top[id] = Math.max(top[id], T.noiseLevelAt(c, r));
    }
    assert.ok(top.PLAINS >= 6, `the plains up to LAYER_${top.PLAINS}`);
    assert.ok(top.DESERT >= 5, `the desert up to LAYER_${top.DESERT}`);
});
