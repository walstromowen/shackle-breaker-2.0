// backend/test/terraindirty.test.js: `npm test`. Walking the overworld never stalls on the terrain: a structure stamped ahead of the player
// says which cells it changed (TerrainGenerator.markDirty), so the renderers re-draw only what is near it, not the whole view; and the material
// terrain bakes its chunks a slice a frame (MaterialTerrain._work), finishing a bake at once only for a chunk in view that has none.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { gameState, resetWorldForNewGame } = await import('../../shared/core/gameState.js');
const { WorldManager } = await import('../../shared/world/worldManager.js');
const { TerrainGenerator } = await import('../../shared/world/terrainGenerator.js');
const { MaterialTerrain } = await import('../../frontend/src/screens/overworld/materialTerrain.js');
const { mergeBoxes } = await import('../../frontend/src/screens/overworld/blobTerrainRenderer.js');

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };

test('the terrain logs the box of each change, and says when it cannot tell', () => {
    const t = Object.create(TerrainGenerator.prototype);
    t.markDirty(1, 2, 3, 4);
    const v = t.overrideVersion;
    t.markDirty(10, 10, 10, 10);
    t.markDirty(-5, 0, -4, 1);
    assert.deepEqual(t.dirtySince(v), [[10, 10, 10, 10], [-5, 0, -4, 1]]);
    assert.deepEqual(t.dirtySince(t.overrideVersion), []);
    // a change with no box, or a bump made without markDirty: everything is to be re-drawn
    t.markDirty();
    assert.equal(t.dirtySince(v), null);
    const w = t.overrideVersion;
    t.overrideVersion++;
    assert.equal(t.dirtySince(w), null);
});

test('a world planning its villages ahead of the player says where each change was', () => {
    quiet(() => {
        gameState.seed = 16;
        resetWorldForNewGame();
        const wm = new WorldManager();
        const v0 = wm.terrain.overrideVersion || 0;
        for (let i = 0; i < 4000 && wm._nextChunkAhead(0, 0); i++) wm.prepareAhead(0, 0, 5);
        assert.ok((wm.terrain.overrideVersion || 0) > v0, 'something was stamped');
        const boxes = wm.terrain.dirtySince(v0);
        assert.ok(boxes && boxes.length, 'every change logged its box');
        for (const b of boxes) assert.ok(b[0] <= b[2] && b[1] <= b[3], `a box is [c0, r0, c1, r1]: ${b}`);
    });
});

test('boxes near each other merge into one', () => {
    const m = mergeBoxes([[0, 0, 0, 0], [1, 0, 1, 0], [50, 50, 52, 52], [3, 3, 3, 3]], 2);
    assert.deepEqual(m.map((b) => b.join(',')).sort(), ['0,0,3,3', '50,50,52,52']);
    assert.deepEqual(mergeBoxes([], 2), []);
});

test('a change re-bakes only the material chunks near it', () => {
    const mt = new MaterialTerrain({});
    const key = (cx, cy) => cx * 65536 + cy;
    for (let cy = -3; cy <= 3; cy++) for (let cx = -3; cx <= 3; cx++) mt.chunks.set(key(cx, cy), { stale: false });
    mt.stale([[0, 0, 0, 0]]);   // the cell (0, 0): its chunk and, within the margin, the chunks west and north of it
    const hit = [...mt.chunks].filter(([, ch]) => ch.stale).map(([k]) => k).sort((a, b) => a - b);
    assert.deepEqual(hit, [key(-1, -1), key(-1, 0), key(0, -1), key(0, 0)].sort((a, b) => a - b));
    mt.stale();
    assert.ok([...mt.chunks.values()].every((ch) => ch.stale), 'with no boxes, every chunk');
});

test('bakes run a slice a frame, and a chunk in view with none is baked at once', () => {
    const mt = new MaterialTerrain({});
    let steps = 0;
    // a fake bake: many short steps
    mt._bakeAll = function* (cx, cy) {
        for (let i = 0; i < 400; i++) {
            const end = performance.now() + 0.05;
            while (performance.now() < end);
            steps++;
            yield;
        }
        return { ground: `${cx},${cy}`, cliffs: null };
    };
    mt._wants = () => true;
    // the view is chunk (0, 0), baked; the ring round it is not
    mt.chunks.set(0, { ground: 'old' });
    const t0 = performance.now();
    mt._work(0, 0, 0, 0);
    assert.ok(performance.now() - t0 < 12, 'one frame spends a few ms');
    assert.ok(mt._job && steps > 0 && steps < 400, 'the bake is under way, not done');
    // a chunk walked into before its bake ahead finished: that bake is finished at once and shown
    const k = mt._job.key, cx = Math.floor(k / 65536 + 0.5), cy = k - cx * 65536;
    const ch = mt._chunk(cx, cy);
    assert.equal(ch.ground, `${cx},${cy}`);
    assert.equal(mt._job, null);
    assert.equal(steps, 400, 'the same bake, run to its end (not begun again)');
    // a stale chunk in view keeps its old bake until the new one is done
    mt.chunks.get(0).stale = true;
    mt._work(0, 0, 0, 0);
    assert.equal(mt.chunks.get(0).ground, 'old');
    for (let i = 0; i < 200 && mt.chunks.get(0).ground === 'old'; i++) mt._work(0, 0, 0, 0);
    assert.equal(mt.chunks.get(0).ground, '0,0');
    assert.ok(!mt.chunks.get(0).stale);
});
