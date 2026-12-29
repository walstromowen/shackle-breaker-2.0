// The rivers of a planned world (shared/world/rivers.js): each runs from one ocean to another, along the borders between lands for the most part, and is crossed
// where a path comes through. The islands of the seas are all plains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { RIVERS } from '../../shared/world/rivers.js';
import { BIOME_DEFINITIONS, riverThrough } from '../../shared/world/biomeDefinitions.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

WORLD_MAP.ON = false;   // (what is looked for here is where the climate alone puts it: worldmap.test.js has the fixed map)

const quiet = (fn) => { const { log, warn } = console; console.log = console.warn = () => {}; try { return fn(); } finally { Object.assign(console, { log, warn }); } };
/* a world and the courses of its rivers about the start: { wm, T, courses: [[x, y, half][]] } */
const world = (seed) => quiet(() => {
    gameState.seed = seed; resetWorldForNewGame();
    const wm = new WorldManager(), T = wm.terrain, R = T.ocean.rivers, courses = [], make = R._make.bind(R);
    R._make = (q) => { const out = make(q); courses.push(...out); return out; };
    for (let y = -1000; y <= 1000; y += 100) for (let x = -1000; x <= 1000; x += 100) R.at(x, y);
    return { wm, T, courses };
});
const SEEDS = [777, 36, 5, 1234], WORLDS = SEEDS.map(world), [{ wm: W, T, courses }] = WORLDS;
const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

test('every river runs from sea to sea, and keeps off the start', () => {
    WORLDS.forEach(({ T: t, courses: all }, i) => {
        assert.ok(all.length >= 3, `${SEEDS[i]}: ${all.length}`);
        for (const p of all) {
            for (const [x, y] of [p[0], p[p.length - 1]]) assert.ok(t.ocean.open(Math.round(x), Math.round(y)) > 0, `${SEEDS[i]}: ends in the sea at ${x},${y}`);
            for (const [x, y] of p) assert.ok(Math.hypot(x, y) > RIVERS.START_CLEAR - 15, `${SEEDS[i]}: ${x},${y}`);
        }
    });
});

test('they run where two lands meet, mostly', () => {
    let along = 0, all = 0;
    for (const { T: t, courses: list } of WORLDS) for (const p of list) for (const q of p) {
        const x = Math.round(q[0]), y = Math.round(q[1]);
        if (t.ocean.open(x, y) > -RIVERS.COAST) continue;
        all++;
        const id = t._climateAt(x, y).id;
        if ([[14, 0], [-14, 0], [0, 14], [0, -14], [10, 10], [-10, -10], [10, -10], [-10, 10]].some(([a, b]) => t._climateAt(x + a, y + b).id !== id)) along++;
    }
    assert.ok(all > 500 && along > all * 0.7, `${along} of ${all}`);
});

test('there is water all the way down one, deep but where a path wades through; and there are such places', () => quiet(() => {
    let deep = 0, ford = 0, dry = 0, crossed = 0;
    for (const p of courses) for (const q of p) {
        const x = Math.round(q[0]), y = Math.round(q[1]);
        if (Math.abs(x) > 1000 || Math.abs(y) > 1000 || T.ocean.open(x, y) > 0) continue;
        const lv = T.land.levelAt(x, y);
        if (lv === 0) { deep++; continue; }
        if (lv > 1) { dry++; continue; }
        ford++;
        const b = T.getBiomeAt(x, y), land = T._climateAt(x, y).id;
        assert.ok(b.river && (b.id === land || (b.id === 'CAPITAL_BLIGHT' && land === 'PLAINS')), `${x},${y}: a river is part of the land it runs through (${b.id} in ${land})`);
        for (const [dc, dr] of D4) if (W.getTileAt(x + dc, y + dr) === W.TILES.LAYER_1 && !W.getSolidObjectAt(x + dc, y + dr)) { crossed++; assert.ok(W.canMove(x, y, x + dc, y + dr, dc ? (dc > 0 ? 'RIGHT' : 'LEFT') : dr > 0 ? 'DOWN' : 'UP', false), `${x},${y}`); }
    }
    assert.ok(deep > 400 && ford > 20 && crossed > 40 && dry <= deep * 0.02, `deep ${deep} ford ${ford} dry ${dry}`);
}));

test('no other rivers, no castle, outpost or Sea of Glass in the way of one, and no pond where its edge is ragged', () => quiet(() => {
    assert.equal(T.getRiverHalfWidth(0, 0), 0);
    const R = 1500;
    for (const { T: t } of WORLDS) {
        for (const sites of [t.castles.castles, t.castles.outposts]) for (const s of sites.sitesIn(-R, -R, R, R)) {
            const B = sites === t.castles.castles ? 270 : 64;
            assert.ok(!t.ocean.rivers.crosses(s.bx, s.by, s.bx + B, s.by + B), s.id);
        }
    }
    let water = 0;
    for (const p of courses.slice(0, 2)) for (let i = 0; i < p.length; i += 2) {
        const x0 = Math.round(p[i][0]), y0 = Math.round(p[i][1]);
        if (Math.abs(x0) > 900 || Math.abs(y0) > 900) continue;
        for (let y = y0 - 12; y <= y0 + 12; y += 1) for (let x = x0 - 12; x <= x0 + 12; x += 1) {
            if (T.land.levelAt(x, y) !== 0) continue;
            water++;
            if (T._naturalBiomeAt(x, y).id !== 'OCEAN') assert.ok(!D4.some(([dc, dr]) => T._naturalBiomeAt(x + dc, y + dr).id === 'OCEAN'), `${x},${y}`);
        }
    }
    assert.ok(water > 1000, `${water}`);
}));

test('the islands of the seas are plains', () => {
    let n = 0;
    for (const { T: t } of WORLDS) for (let y = -1000; y < 1000; y += 9) for (let x = -1000; x < 1000; x += 9) {
        if (t.ocean.open(x, y) <= 12) continue;   // (nearer in, it is the coast's own land)
        const id = t._naturalBiomeAt(x, y).id;
        if (id !== 'OCEAN') { n++; assert.equal(id, 'PLAINS', `${x},${y}`); }
    }
    assert.ok(n > 200, `${n}`);
});

test('a river is no biome of its own: it has the name, the music and the fights of the land it runs through, with the sea\'s water in it', () => {
    assert.ok(!BIOME_DEFINITIONS.RIVER);
    for (const id of ['PLAINS', 'DESERT', 'SNOWY_MOUNTAINS', 'CAPITAL_BLIGHT', 'MARIONETTE_FOREST', 'NAMUH_WASTES', 'CRATERS']) {
        const def = riverThrough(id), land = BIOME_DEFINITIONS[id];
        assert.equal(def.name, land.name); assert.equal(def.id, land.id); assert.equal(def.battles, land.battles); assert.equal(def.music, land.music);
        assert.equal(def.blobTileset.sea, BIOME_DEFINITIONS.OCEAN.blobTileset.sea);
        assert.ok(def.river && !land.river);
    }
});
