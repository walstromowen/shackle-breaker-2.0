// backend/test/camps.test.js: `npm test`. What travellers left standing in the wild (world/landPlan.js CAMPS): campfires, tents with their stores, barrels and crates by the
// roads, in the three lands people travel, clear of every path; and the ruined carriage, which stands at crossroads and nowhere else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const world = (seed) => quiet(() => { gameState.seed = seed; resetWorldForNewGame(); return new WorldManager(); });
const SHEET = 48;
/* every camp and wreck of the box round (x, y), n cells each way */
const around = (P, x, y, n) => {
    const out = [];
    for (let sy = Math.floor((y - n) / SHEET); sy <= (y + n) / SHEET; sy++) for (let sx = Math.floor((x - n) / SHEET); sx <= (x + n) / SHEET; sx++) { const s = P._sheet(sx, sy), had = P._sheets.size; P._campsOf(s); assert.equal(P._sheets.size, had, 'no other sheet is worked out for them'); out.push(...s.stood); }
    return out;
};

const W = world(1000), P = W.terrain.land;
const PLAINS = quiet(() => around(P, 60, -160, 280)), DESERT = quiet(() => around(P, 60, 1720, 130)), SNOW = quiet(() => around(P, 60, -1560, 130));

test('there are campfires, tents and stores about the plains, the desert and the snow', () => {
    const of = (list, kind) => list.filter((c) => c.kind === kind).length;
    assert.ok(PLAINS.length > 25, `${PLAINS.length}`);
    for (const k of ['STORES', 'WRECK']) assert.ok(of(PLAINS, k) > 2, `${k}: ${of(PLAINS, k)}`);
    assert.ok(of(PLAINS, 'CAMP') + of(PLAINS, 'SNUG') > 8, `${of(PLAINS, 'CAMP')} and ${of(PLAINS, 'SNUG')} tents`);
    for (const c of PLAINS) { const ids = [...c.cells.values()]; if (ids.includes('CAMPFIRE')) assert.ok(ids.includes('FORT_TENT') && ids.filter((id) => id === 'BARREL').length >= 2, 'no fire of the plains without a tent and barrels'); }
    for (const list of [DESERT, SNOW]) assert.ok(of(list, 'FIRE') > 2 && of(list, 'STORES') > 0 && !of(list, 'WRECK'));
    for (const c of [...PLAINS, ...DESERT, ...SNOW]) {
        const ids = [...c.cells.values()].filter(Boolean);
        for (const id of ids) assert.ok(MAP_OBJECTS_DEFINITIONS[id], id);
        if (['CAMP', 'SNUG', 'FIRE'].includes(c.kind)) assert.ok(ids.includes('CAMPFIRE'));
        if (['CAMP', 'SNUG'].includes(c.kind)) assert.ok(ids.some((id) => /_TENT$/.test(id)) && ids.some((id) => /_TENT_DOOR$/.test(id)));
        if (c.kind === 'STORES') assert.ok(ids.length >= 2);
    }
});

test('they stand where they are set, and never on a path', () => quiet(() => {
    let there = 0, all = 0;
    for (const c of [...PLAINS, ...DESERT, ...SNOW]) for (const [k, id] of c.cells) {
        const [x, y] = k.split(',').map(Number), [s, i] = P._cell(x, y);
        if (id) { all++; assert.ok(!(s.mark[i] & 1), `${id} on a path at ${k}`); W.ensureChunkLoaded(x, y); const o = W.getObject(x, y); if (o && o.id === id) there++; }
    }
    assert.ok(there / all > 0.97, `${there} of ${all}`);   // (a village's own things may take a cell)
}));

test('a ruined carriage stands where three ways or more meet, and nowhere else', () => quiet(() => {
    const wrecks = PLAINS.filter((c) => c.kind === 'WRECK'), at = new Set(wrecks.map((c) => c.x + ',' + c.y));
    for (const c of wrecks) {
        const { gx, gy } = c.at;
        assert.ok([P.joined(gx, gy, 0), P.joined(gx, gy, 1), P.joined(gx - 1, gy, 0), P.joined(gx, gy - 1, 1)].filter(Boolean).length >= 3);
        assert.ok(Math.hypot(c.x - c.at.x, c.y - c.at.y) < 16, 'beside the crossing');
    }
    let seen = 0;
    for (let y = -300; y < 100; y++) for (let x = -160; x < 260; x++) if (P.thingAt(x, y, 'PLAINS') === 'RUINED_CARRIAGE') { seen++; assert.ok(at.has(x + ',' + y), `${x},${y}`); }
    assert.ok(seen > 1, `${seen}`);
}));

test('the same world has the same camps', () => {
    const again = quiet(() => around(world(1000).terrain.land, 60, -120, 100)), first = quiet(() => around(P, 60, -120, 100));
    assert.deepEqual(again.map((c) => [c.kind, c.x, c.y]), first.map((c) => [c.kind, c.x, c.y]));
});
