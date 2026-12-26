// backend/test/landplan.test.js: `npm test`. The lay of the land (world/landPlan.js): places joined by routes. Every place is reached on foot from every
// other, along a path that is there all the way; what a place is for stands at it; no two places side by side are the same; nothing solid stands on a
// path; and a world begun before the land was planned keeps its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { LAND } from '../../shared/world/landPlan.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

WORLD_MAP.ON = false;   // (what is looked for here is where the climate alone puts it: worldmap.test.js has the fixed map)

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const world = (seed) => quiet(() => { gameState.seed = seed; resetWorldForNewGame(); return new WorldManager(); });
const SEED = 777, W = world(SEED), P = W.terrain.land;
const DIRS = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
const places = (n) => { const out = []; for (let y = -n; y < n; y++) for (let x = -n; x < n; x++) out.push(P.node(x, y)); return out; };
const routes = (n) => { const out = []; for (let y = -n; y < n; y++) for (let x = -n; x < n; x++) for (const d of [0, 1]) { const e = P.edge(x, y, d); if (e) out.push(e); } return out; };

test('every place and every side path is reached on foot from the start', () => quiet(() => {
    const sp = W.findSpawnPoint(), N = 520, x0 = sp.col - N / 2, y0 = sp.row - N / 2, at = (c, r, u) => ((r - y0) * N + c - x0) * 2 + u;
    const seen = new Uint8Array(N * N * 2), q = [[sp.col, sp.row, 0]];
    seen[at(sp.col, sp.row, 0)] = 1;
    while (q.length) {
        const [c, r, u] = q.pop();
        for (const [dx, dy, d] of DIRS) {
            const x = c + dx, y = r + dy;
            if (x < x0 || y < y0 || x >= x0 + N || y >= y0 + N || !W.canMove(c, r, x, y, d, !!u)) continue;
            const v = W.underAfter(c, r, x, y, !!u) ? 1 : 0;
            if (!seen[at(x, y, v)]) { seen[at(x, y, v)] = 1; q.push([x, y, v]); }
        }
    }
    const near = (n) => { const k = n.lake ? 28 : 5; for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x++) if (seen[at(n.x + x, n.y + y, 0)]) return true; return false; };
    const inside = (n) => Math.abs(n.x - sp.col) < N / 2 - 90 && Math.abs(n.y - sp.row) < N / 2 - 90;
    const all = [...places(6), ...routes(6).flatMap((e) => e.spurs.map((s) => s.n))].filter((n) => inside(n) && n.kind !== 'NONE');
    assert.ok(all.length > 25, `${all.length} places`);
    assert.deepEqual(all.filter((n) => !near(n)).map((n) => `${n.kind} ${n.x},${n.y}`), []);
}));

test('places side by side are never two of the big kinds alike, and there is something of everything', () => {
    const kinds = new Set();
    for (let y = -8; y < 8; y++) for (let x = -8; x < 8; x++) {
        const n = P.node(x, y);
        kinds.add(n.kind);
        if (['TOWN', 'LAKE', 'SUMMIT', 'SPAN', 'QUARRY'].includes(n.kind)) for (const m of [P.node(x + 1, y), P.node(x, y + 1)]) assert.notEqual(m.kind, n.kind, `${n.x},${n.y}`);
    }
    for (const k of ['TOWN', 'LAKE', 'SUMMIT', 'SPAN', 'HOLLOW', 'QUARRY', 'GROVE', 'GRAVE', 'FIELD', 'RUIN', 'BONES']) assert.ok(kinds.has(k), k);
    const ways = new Set(routes(8).map((e) => e.kind));
    for (const k of ['canyon', 'forest', 'pass']) assert.ok(ways.has(k), k);
    // every square is joined to one at least of the two after it: that alone joins them all. Only open sea that no way comes to has none
    let still = 0;
    for (let y = -20; y < 20; y++) for (let x = -20; x < 20; x++) {
        if (P.joined(x, y, 0) || P.joined(x, y, 1)) continue;
        still++;
        assert.ok(P.node(x, y).kind === 'SHOAL' && P._openSea(x, y) && !P.joined(x - 1, y, 0) && !P.joined(x, y - 1, 1), `${x},${y}`);
    }
    assert.ok(still > 10, `${still}`);
});

test('a path runs the whole of its way, and nothing solid stands on it', () => quiet(() => {
    let walked = 0, gaps = 0;
    for (const e of routes(5)) {
        if (e.from.kind === 'NONE' || e.to.kind === 'NONE' || (e.kind !== 'pass' && !['PLAINS', 'SNOWY_MOUNTAINS', 'DESERT'].includes(e.biome))) continue;
        const ends = [e.from, e.to].map((n) => (n.lake ? n.lake.a + 14 : n.r + 14) / e.len);
        for (let u = ends[0]; u < 1 - ends[1]; u += 1.5 / e.len) {
            const [x, y] = e.at(u).map(Math.round);
            if (W.terrain.castles.levelAt(x, y) >= 0 || W.passAt(x, y) || W._stairCell(x, y) || W.terrain.getBiomeAt(x, y).id === 'OCEAN') continue;   // (over the sea: ocean.test.js)
            walked++;
            if (W.getTileAt(x, y) !== W.TILES.LAYER_1 && W.getTileAt(x, y) !== W.TILES.LAYER_0 && !W.isLevelPath(x, y)) { gaps++; continue; }
            const o = gameState.world.changes[`${x},${y}`] === undefined && W.getSolidObjectAt(x, y);
            assert.ok(!o || o.patrol || gameState.world.changes[`${o.col},${o.row}`] || /NPC|PATROL/.test(o.id), `${o && o.id} on the path at ${x},${y}`);
        }
    }
    assert.ok(walked > 500 && gaps < walked * 0.04, `${gaps} gaps in ${walked} steps`);
}));

test('a town has its village, a fort its walls, a cave its mouth; the plan is the same however it is asked', () => quiet(() => {
    const w = world(SEED), p = w.terrain.land, C = w.CHUNK_SIZE;
    let towns = 0, caves = 0, wanted = 0;
    for (let y = -3; y < 3; y++) for (let x = -3; x < 3; x++) {
        const n = p.node(x, y);
        assert.deepEqual([n.kind, n.x, n.y], [P.node(x, y).kind, P.node(x, y).x, P.node(x, y).y]);
        if (n.cave) { wanted++; if (w._isCaveMouth(n.cave.a, n.cave.r)) caves++; }
        for (const d of [0, 1]) for (const s of (p.edge(x, y, d) || { spurs: [] }).spurs) if (s.n.cave) { wanted++; if (w._isCaveMouth(s.n.cave.a, s.n.cave.r)) caves++; }
        if (n.kind !== 'TOWN') continue;
        towns++;
        const before = Object.keys(gameState.world.changes).length;
        w._ensureStructuresSpawned(Math.floor(n.x / C), Math.floor(n.y / C));
        assert.ok(Object.keys(gameState.world.changes).length > before + 20, `the town at ${n.x},${n.y} is built`);
    }
    assert.ok(towns >= 3 && caves >= 3 && caves >= wanted * 0.6, `${towns} towns, ${caves} of ${wanted} caves`);
    // the same land whichever cell is asked first
    const a = world(4242).terrain, b = world(4242).terrain, cells = [];
    for (let i = 0; i < 1500; i++) cells.push([((i * 7919) % 400) - 200, ((i * 104729) % 400) - 200]);
    const first = cells.map(([c, r]) => a.getTileAt(c, r));
    assert.deepEqual([...cells].reverse().map(([c, r]) => b.getTileAt(c, r)).reverse(), first);
}));

test('the plains\' woods are open: walked into anywhere, fewer trees than ground', () => quiet(() => {
    let wood = 0, trees = 0, shut = 0;
    for (let r = -300; r < 100; r += 3) for (let c = -200; c < 200; c += 3) {
        if (W.terrain.getBiomeAt(c, r).id !== 'PLAINS' || W.getTileAt(c, r) !== W.TILES.LAYER_2 || !P.woodAt(c, r)) continue;
        wood++;
        if (/TREE/.test(W._getRawProceduralId(c, r) || '')) trees++;
        if (P.boughAt(c, r)) shut++;
    }
    assert.ok(wood > 1000, `${wood}`);
    assert.equal(shut, 0);
    assert.ok(trees > wood * 0.02 && trees < wood * 0.12, `${trees} trees on ${wood} cells`);
}));

test('a world begun before the land was planned keeps its own, and new games get the plan', () => {
    const was = gameState.world.guided;
    try {
        gameState.world.guided = false;
        assert.equal(new WorldManager().terrain.land, null);
        resetWorldForNewGame();
        assert.equal(gameState.world.guided, true);
        assert.ok(new WorldManager().terrain.land && LAND.CELL > 0);
    } finally { gameState.world.guided = was; }
});

test('the snow\'s woods are not ruled: trees stand off their row and column now and then, and never one on another', () => quiet(() => {
    const row = [0, 0], col = [0, 0], own = new Map();
    for (let r = -200; r < 200; r++) for (let c = -260; c < -20; c++) {
        if (W.terrain.getBiomeAt(c, r).id !== 'SNOWY_MOUNTAINS' || P.thingAt(c, r, 'SNOWY_MOUNTAINS') !== 'SNOWY_PINE_TREE') continue;
        row[r & 1]++; col[(c + (r >> 1)) & 1]++;
        for (const x of [c, c + 1]) { assert.ok(!own.has(`${x},${r}`), `two trees at ${x},${r}`); own.set(`${x},${r}`, c); }
        assert.deepEqual(P.boughAt(c, r), [c, r], 'and each is where the wood says it is');
    }
    const n = row[0] + row[1];
    assert.ok(n > 500, `${n} trees`);
    assert.ok(row[1] > n * 0.12 && row[1] < n * 0.35, `${row[1]} of ${n} stand back from their row`);
    assert.ok(Math.min(...col) > n * 0.3, `${col} on either column`);
}));

test('sticks and small rocks lie about between the trees of the woods, now and then', () => quiet(() => {
    const seen = { PLAINS: [0, 0, 0], SNOWY_MOUNTAINS: [0, 0, 0] };
    for (let r = -300; r < 200; r += 2) for (let c = -300; c < 200; c += 2) {
        const b = W.terrain.getBiomeAt(c, r).id;
        if (!seen[b] || W.getTileAt(c, r) !== W.TILES.LAYER_2 || !P.woodAt(c, r)) continue;
        const id = P.thingAt(c, r, b);
        seen[b][0]++;
        if (id === 'STICK') seen[b][1]++;
        if (/^SMALL_ROCKS_[123]$/.test(id || '')) seen[b][2]++;
    }
    for (const [b, [n, sticks, rocks]] of Object.entries(seen)) {
        assert.ok(n > 1500, `${b}: ${n} cells of wood`);
        for (const k of [sticks, rocks]) assert.ok(k > n * 0.005 && k < n * 0.045, `${b}: ${sticks} sticks and ${rocks} rocks on ${n} cells`);
    }
}));
