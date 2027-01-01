// Two-tall cliffs and natural bridges in the caves (shared/world/generators/caveHeights.js), walked by the game's own rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const DIRS = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
const KINDS = ['CAVE', 'ICE_CAVE', 'DESERT_CAVE', 'FOREST_CAVE'];
gameState.seed = 777; gameState.world.changes = {}; gameState.world.terrainOverrides = {};
let wm = null;
const made = {};
for (const type of KINDS) made[type] = quiet(() => Array.from({ length: 10 }, (_, i) => InteriorFactory.create((i + 1) * 101, type, `${type}_${(i + 1) * 101}`)));

/* everywhere one gets to from the way in: "col,row,under" */
const walk = (cave) => {
    wm = new WorldManager();   // (one of its own: it remembers what stands where)
    wm.terrain = cave;
    const from = [cave.doorCol, cave.doorRow + 1, false], seen = new Set([from.join(',')]), queue = [from];
    while (queue.length) {
        const [a, b, u] = queue.shift();
        for (const [dir, [dc, dr]] of Object.entries(DIRS)) {
            const c = a + dc, r = b + dr;
            if (c < cave.bounds.minC || c > cave.bounds.maxC || r < cave.bounds.minR || r > cave.bounds.maxR || !wm.canMove(a, b, c, r, dir, u)) continue;
            const v = !!wm.underAfter(a, b, c, r, u), k = `${c},${r},${v}`;
            if (!seen.has(k)) { seen.add(k); queue.push([c, r, v]); }
        }
    }
    return seen;
};
const inside = (fn) => { const was = gameState.world.isInterior; gameState.world.isInterior = true; try { fn(); } finally { gameState.world.isInterior = was; } };

test('many caves of every kind have a natural bridge, and most have cliffs two levels tall', () => {
    for (const type of KINDS.filter((t) => t !== 'FOREST_CAVE')) {   // (laid out by hand round its stream: overgrownCaveGenerator.js)
        assert.ok(made[type].filter((c) => c.bridges.passes.length).length >= 3, `${type}: bridges`);
        assert.ok(made[type].filter((c) => c.tallCliffs).length >= 5, `${type}: tall cliffs`);
    }
});

test('a cave\'s bridge joins west to east two levels above the ground, open to the north and south, and is walked over and under', () => inside(() => {
    for (const type of KINDS) for (const cave of made[type].filter((c) => c.bridges.passes.length)) {
        const seen = walk(cave), lv = (c, r) => wm.getElevation(c, r);
        for (const p of cave.bridges.passes) {
            const mid = (p.c0 + p.c1) >> 1;
            for (let c = p.c0; c <= p.c1; c++) {
                assert.equal(lv(c, p.r0), 4, 'the deck'); assert.equal(lv(c, p.lip + 1), 3, 'the step its face runs down over');
                for (const r of [p.r0 - 2, p.r0 - 1, p.r1 + 1, p.r1 + 2]) assert.ok(lv(c, r) <= 2, `${p.id}: low ground at ${c},${r}`);
                for (let r = p.r0; r <= p.r1; r++) assert.ok(seen.has(`${c},${r},true`), `${p.id}: beneath it at ${c},${r}`);
                assert.ok(seen.has(`${c},${p.r0},false`) && seen.has(`${c},${p.r0 + 1},false`), `${p.id}: on it at column ${c}`);
            }
            for (const c of [p.c0 - 1, p.c1 + 1]) assert.equal(lv(c, p.r0 + 1), 4, 'solid ground at either end');
            assert.ok(seen.has(`${mid},${p.r0 - 1},false`) && seen.has(`${mid},${p.r1 + 1},false`), 'both sides of it');
        }
        for (const [key] of cave.objects) { const [c, r] = key.split(',').map(Number); assert.ok(!cave.bridges.passAt(c, r), `${type}: nothing stands on or under a bridge (${key})`); }
    }
}));

test('nothing in the cave is cut off by them, and a cave is the same every time', () => {
    for (const type of KINDS) for (const cave of made[type]) assert.equal(cave._reach.lost.length, 0, type);
    const again = quiet(() => InteriorFactory.create(202, 'CAVE', 'CAVE_202'));
    assert.deepEqual([...again.level], [...made.CAVE[1].level]);
    assert.deepEqual([...again.objects], [...made.CAVE[1].objects]);
});

test('the caves of a world begun before there were any stay as they were', () => {
    const was = gameState.world.tallTerrain;
    gameState.world.tallTerrain = false;
    try {
        const old = quiet(() => InteriorFactory.create(202, 'CAVE', 'CAVE_202'));
        assert.equal(old.bridges.passes.length, 0);
        assert.equal(old.tallCliffs, undefined);
    } finally { gameState.world.tallTerrain = was; }
});
