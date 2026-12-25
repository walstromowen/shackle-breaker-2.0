// backend/test/halls.test.js: `npm test`. The Panzerian halls (generators/hallsGenerator.js): a city over lava as wide as a biome, its districts
// walled castles joined by bridges, and its puzzles (world/hallsPuzzle.js): the slag yards (blocks pushed into a lava channel cool to a crust),
// the plate rooms, the valves that open the great gate, the reset levers; and the way there (the hatch, open) and the Maulwurf at the end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { ActSystem } from '../../shared/story/actSystem.js';
import { QuestDefinitions as Q, STORY_QUESTS } from '../../shared/story/questDefinitions.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { INTERIOR_DEFINITIONS } from '../../shared/world/interiorDefinitions.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { SpawnTableDefinitions as SPAWN } from '../../shared/battle/spawnTableDefinitions.js';
import { solveFill } from '../../shared/world/generators/hallsGenerator.js';
import { solvePush } from '../../shared/world/generators/sandCastleGenerator.js';
import { HP, pushHallsBlock, pullHallsSwitch, hallsState, roomSolved, resetHalls } from '../../shared/world/hallsPuzzle.js';
import { CONFIG } from '../../shared/core/constants.js';

const ID = '40_12';
const fresh = (seed = 777) => {
    gameState.world.changes = {};
    gameState.world.isInterior = true;
    gameState.world.interiorId = ID;
    gameState.milestones = [];
    return InteriorFactory.create(seed, 'PANZERIAN_HALLS', ID);
};
/* just enough of a WorldManager for the puzzle: the world's changes, the objects on the map */
const fakeWm = (gen) => {
    const objects = new Map();
    return {
        terrain: gen, objects,
        _s: (c, r) => `INT_${ID}_${c},${r}`,
        ensureChunkLoaded() {},
        modifyWorld(c, r, v) { gameState.world.changes[`INT_${ID}_${c},${r}`] = v; objects.delete(`${c},${r}`); },
        _placeObject(c, r, id) { objects.set(`${c},${r}`, id); },
    };
};
const objectAt = (wm, c, r) => { const v = gameState.world.changes[wm._s(c, r)]; return v !== undefined ? v : wm.terrain.getObjectIdAt(c, r); };
const STEP = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
/* plays moves from `at` as the player would: a step onto open floor, or into a block, which is pushed (the player follows it) */
const play = (wm, at, moves) => {
    let [c, r] = at;
    for (const m of moves) {
        const [dc, dr] = STEP[m], nc = c + dc, nr = r + dr;
        const there = objectAt(wm, nc, nr);
        if (there === HP.BLOCK || there === HP.PLATED) {
            const res = pushHallsBlock(wm, nc, nr, dc, dr);
            assert.ok(res.ok, `the push ${m} from ${c},${r} goes`);
        } else {
            assert.ok(wm.terrain._walkable(nc, nr), `${nc},${nr} can be walked`);
            assert.ok(!there || there === HP.PLATE || there === HP.CRUST || !D[there].isSolid, `nothing solid on ${nc},${nr} (${there})`);
        }
        c = nc; r = nr;
    }
    return [c, r];
};

test('the halls: an interior of its own, a whole biome wide, over lava, with its own look and its own fights', () => {
    const def = INTERIOR_DEFINITIONS.PANZERIAN_HALLS;
    assert.equal(def.generatorType, 'PANZERIAN_HALLS');
    const B = BIOME_DEFINITIONS[def.biome];
    assert.ok(B && B.blobTileset.waterAnim && B.blobTileset.voidFromLayer === 4 && B.blobTileset.water !== false, 'the lava is the pack\'s water');
    assert.ok(SPAWN[B.battles.tables.day], 'its fights have a table');
    const g = fresh();
    assert.ok(g.W >= 250 && g.H >= 250, 'as wide as a biome');
    let lava = 0, floor = 0;
    for (let r = -130; r <= 130; r += 2) for (let c = -130; c <= 130; c += 2) { const t = g.getTileAt(c, r); if (t === CONFIG.TILE_TYPES.LAYER_0) lava++; else if (t === CONFIG.TILE_TYPES.LAYER_3) floor++; }
    assert.ok(lava > floor * 0.8 && floor > 3000, `a city over lava (${lava} lava, ${floor} floor)`);
    assert.ok(Object.keys(g.districts).length === 8 && g.buildings.length >= 60, 'eight walled districts packed with buildings');
    assert.ok(g.buildings.filter((b) => b.kind === 'house').length >= 30, 'most of them houses of rooms, with doors');
    assert.ok(g.lightsIn(-20, -20, 20, 20).length > 0 || g.glows.length > 500, 'the lava glows');
});

test('the same halls every time; every opening, door, lever and the Maulwurf can be walked to from the stairway', () => {
    for (const seed of [1, 777, 4242, 90210]) {
        const a = fresh(seed), b = fresh(seed);
        assert.deepEqual(a.halls.plates, b.halls.plates);
        assert.equal(a.halls.valves.length, 3);
        const targets = [...a.anchors, ...a.halls.resets.map((s) => [s.c - 3, s.r]), ...a.halls.levers.map((l) => [l.c, l.r + 1]), [a.maulwurf.c, a.maulwurf.r + 2]];
        assert.ok(a._reachable(targets), `seed ${seed}: all reachable`);
        assert.ok(a.houseDoors.length >= 30 && a._reachable(a.houseDoors), `seed ${seed}: every house can be walked into`);
        const sp = a.getEntrySpawnPoint();
        assert.ok(a._walkable(sp.col, sp.row), 'the player starts on open floor');
    }
});

test('every puzzle of the city can be solved by playing it, and solved, the valves open the great gate', () => {
    for (const seed of [1, 777, 4242]) {
        const g = fresh(seed), wm = fakeWm(g), H = g.halls;
        // the plate rooms
        for (const p of H.plates) {
            const R = H.rooms[p.room], blk = H.blocks.find((b) => b.room === p.room);
            const res = solvePush(g, R, [R.cx, R.y1], [blk.c, blk.r], [p.c, p.r]);
            assert.ok(res, `${p.room} solvable`);
            play(wm, [R.cx, R.y1], res.moves);
            assert.equal(objectAt(wm, p.c, p.r), HP.PLATED);
            assert.ok(roomSolved(wm, p.room), `${p.room}: its gate is up`);
        }
        // the slag yards: two blocks into the one open column
        for (const f of H.fills) {
            const R = H.rooms[f.room], [A, B] = H.blocks.filter((b) => b.room === f.room).map((b) => [b.c, b.r]);
            let done = false;
            for (const [p, q] of [[A, B], [B, A]]) {
                const r1 = solveFill(g, R, [R.cx, R.y1], p, f.cells[0], [q]);
                if (!r1) continue;
                const r2 = solveFill(g, R, r1.end, q, f.cells[1], [], [f.cells[0]]);
                if (!r2) continue;
                const end1 = play(wm, [R.cx, R.y1], r1.moves);
                assert.ok(g.isCrust(...f.cells[0]), 'the first block sank and cooled');
                assert.deepEqual(end1, r1.end);
                play(wm, end1, r2.moves);
                done = true; break;
            }
            assert.ok(done, `${f.room} solvable`);
            assert.ok(roomSolved(wm, f.room), `${f.room}: bridged`);
            assert.ok(g._walkable(f.gap, f.bank), 'the far bank is no lip any more');
        }
        // the valves: one by one their gauges light; the last opens the great gate
        for (const [i, v] of H.valves.entries()) {
            const res = pullHallsSwitch(wm, v.c, v.r);
            assert.ok(res.ok);
            assert.equal(objectAt(wm, v.gauge.c, v.gauge.r), HP.GAUGE_LIT);
            assert.equal(hallsState(wm).open, i === H.valves.length - 1);
        }
        assert.ok(ActSystem.hasMilestone('halls_gate_open'));
        assert.equal(pullHallsSwitch(wm, H.valves[0].c, H.valves[0].r).ok, false, 'a valve turns once');
        // the ward's lever
        const L = H.levers[0];
        assert.ok(pullHallsSwitch(wm, L.c, L.r).ok);
        assert.equal(objectAt(wm, H.gates.ward.c, H.gates.ward.r), HP.GATE_OPEN);
    }
});

test('a block never leaves its room, nor goes through an anvil; a reset lever (and coming back in) sets an unsolved room back, crusts and all', () => {
    const g = fresh(4242), wm = fakeWm(g), H = g.halls;
    const f = H.fills[0], R = H.rooms[f.room];
    const blk = H.blocks.find((b) => b.room === f.room);
    // push it north until it sinks (or stops)
    let [c, r] = [blk.c, blk.r], sank = false;
    for (let k = 0; k < 20 && !sank; k++) {
        if (!g._walkable(c, r + 1) && !g.isCrust(c, r + 1)) break;
        const res = pushHallsBlock(wm, c, r, 0, -1);
        if (!res.ok) break;
        if (res.sunk) { sank = true; assert.ok(g.isCrust(c, r - 1)); } else r--;
    }
    if (sank) {
        assert.equal(roomSolved(wm, f.room), false);
        const reset = H.resets.find((s) => s.room === f.room);
        assert.ok(pullHallsSwitch(wm, reset.c, reset.r).ok);
        for (const k of g.channel) { const [x, y] = k.split(',').map(Number); if (x >= R.x0 && x <= R.x1) assert.equal(g.isCrust(x, y), false, 'the lava is back'); }
        assert.equal(objectAt(wm, blk.c, blk.r), HP.BLOCK, 'the block is home');
    }
    // out of its room: pushed against its own wall it will not go
    const pr = H.plates[0], P = H.rooms[pr.room];
    gameState.world.changes[wm._s(P.x0, P.y1)] = HP.BLOCK;
    assert.equal(pushHallsBlock(wm, P.x0, P.y1, -1, 0).ok, false);
    delete gameState.world.changes[wm._s(P.x0, P.y1)];
    // coming in again: what is not solved is set back
    gameState.world.changes[wm._s(P.x0 + 1, P.y1)] = HP.BLOCK;
    resetHalls(wm);
    assert.equal(gameState.world.changes[wm._s(P.x0 + 1, P.y1)], undefined);
});

test('the way down and the end of it: the open hatch leads into the halls; the halls entered start The Maulwurf, found it ends', () => {
    const open = D.HALLS_HATCH_OPEN;
    assert.ok(open && open.interaction.type === 'WARP' && open.interaction.id === 'procedural_room_trigger' && open.interaction.roomType === 'PANZERIAN_HALLS' && open.interaction.walkIn);
    assert.ok(Q.halls_below.rewards.quests.includes('the_maulwurf') && STORY_QUESTS.has('the_maulwurf'));
    assert.deepEqual(Q.the_maulwurf.objectives.map((o) => o.targetId), ['halls_gate_open', 'maulwurf_found']);
    const g = fresh();
    assert.equal(g.getObjectIdAt(g.maulwurf.c, g.maulwurf.r), 'MAULWURF');
    assert.equal(D.MAULWURF.interaction.id, 'maulwurf');
    g.onEnter(fakeWm(g));
    assert.ok(ActSystem.hasMilestone('halls_entered'));
    const M = E.maulwurf;
    assert.equal(M.initialStage(), 'found');
    const res = M.stages.found_2.decisions[0].outcomes[0].results;
    assert.ok(res.some((x) => x.type === 'GRANT_MILESTONE' && x.payload.id === 'maulwurf_found'));
    ActSystem.grantMilestone('maulwurf_found');
    assert.equal(M.initialStage(), 'again');   // (what comes after: maulwurf.test.js)
});
