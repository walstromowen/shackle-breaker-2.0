// backend/test/marionette.test.js: `npm test`. The Marionette Forest (biomes MARIONETTE_FOREST, MARIONETTE_BOG: world/worldMap.js, world/landPlan.js MIRE): the rainy
// swamp south of the Blighted March, with men hung from its trees like puppets. And what the lands are called.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { TimeSystem } from '../../shared/world/timeSystem.js';
import { TREE_ART } from '../../shared/world/treeArt.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const world = (seed) => quiet(() => { gameState.seed = seed; resetWorldForNewGame(); return new WorldManager(); });
const SEEDS = [777, 36, 5, 1234];
const STEPS = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
/* on foot from one cell towards another: does one come within R of it? */
function walks(w, [x0, y0], [tx, ty], R, most = 250000) {
    const Q = [], seen = new Set();
    let lo = 1e9;
    const push = (x, y, u) => {
        const k = ((x + 6000) * 12000 + y + 6000) * 2 + u;
        if (seen.has(k)) return;
        seen.add(k);
        const d = Math.max(0, Math.hypot(x - tx, y - ty) - R) | 0;
        (Q[d] = Q[d] || []).push([x, y, u]);
        if (d < lo) lo = d;
    };
    push(x0, y0, 0);
    for (let i = 0; i < most; i++) {
        while (lo < Q.length && !(Q[lo] && Q[lo].length)) lo++;
        if (lo >= Q.length) return false;
        if (lo === 0) return true;
        const [x, y, u] = Q[lo].pop();
        for (const [dx, dy, dir] of STEPS) if (w.canMove(x, y, x + dx, y + dy, dir, !!u)) push(x + dx, y + dy, w.underAfter(x, y, x + dx, y + dy, !!u) ? 1 : 0);
    }
    return false;
}

const swamp = (id) => id === 'MARIONETTE_FOREST' || id === 'MARIONETTE_BOG';

test('the snowy mountains are Panzeria and the plains the Altus Plains; the biomes are what they were', () => {
    assert.equal(BIOME_DEFINITIONS.SNOWY_MOUNTAINS.name, 'Panzeria');
    assert.equal(BIOME_DEFINITIONS.PLAINS.name, 'The Altus Plains');
    assert.equal(BIOME_DEFINITIONS.MARIONETTE_FOREST.name, 'The Marionette Forest');
    assert.equal(BIOME_DEFINITIONS.MARIONETTE_BOG.name, 'The Marionette Forest');
});

test('it lies south of the Blighted March, begins where that ends, and is great', () => {
    for (const seed of SEEDS) {
        const T = world(seed).terrain, m = T.map.centre;
        for (const x of [-120, -40, 40, 120]) {
            const seen = [];
            for (let y = 330; y < 1000; y++) { const b = T.getBiomeAt(m.x + x, m.y + y), id = b.id.replace('MARIONETTE_BOG', 'MARIONETTE_FOREST'); if (!b.river && seen.at(-1) !== id) seen.push(id); }
            assert.deepEqual(seen.slice(0, 2), ['CAPITAL_BLIGHT', 'MARIONETTE_FOREST'], `${seed}: ${x}: ${seen}`);
        }
        let n = 0, north = 0;
        for (let y = -900; y < 1900; y += 10) for (let x = -900; x < 900; x += 10) if (swamp(T._naturalBiomeAt(m.x + x, m.y + y).id)) { n++; if (y < 200) north++; }
        assert.equal(north, 0);
        assert.ok(n * 100 > 1100000, `${seed}: ${n * 100} cells of it`);
        assert.equal(T.getBiomeAt(0, 0).id, 'PLAINS', 'a game does not begin in it');
    }
});

test('it always rains there', () => {
    for (const id of ['MARIONETTE_FOREST', 'MARIONETTE_BOG']) assert.equal(TimeSystem.permanentWeatherFor(id), 'RAIN');
});

test('flat, muddy and wet: mud and bogs, no cliffs, and trees everywhere, many with a man hung from them', () => {
    for (const seed of SEEDS) {
        const w = world(seed), T = w.terrain, m = T.map.centre, x0 = m.x - 80, y0 = m.y + 860, n = {}, k = { mud: 0, bog: 0, deep: 0, all: 0 };
        quiet(() => { for (let r = y0; r < y0 + 160; r++) for (let c = x0; c < x0 + 160; c++) {
            const id = T.getBiomeAt(c, r).id, l = T._getLevel(c, r);
            if (!swamp(id)) continue;
            k.all++; assert.ok(l <= 2, `${seed}: ${c},${r}: level ${l}`);
            if (id === 'MARIONETTE_BOG') { k.bog++; if (l === 0) k.deep++; } else if (l === 1) k.mud++;
            const o = w.getObjectAt(c, r);
            if (o && o.id) { n[o.id] = (n[o.id] || 0) + 1; if (/TREE/.test(o.id)) assert.ok(l === 2, `${o.id} at ${c},${r} on level ${l}`); }
        } });
        const trees = n.OAK_TREE_1 + n.PINE_TREE + n.DEAD_TREE + n.MARIONETTE_TREE;
        assert.ok(k.mud > k.all * 0.12 && k.bog > k.all * 0.05 && k.bog < k.all * 0.35 && k.deep > 0, `${seed}: ${JSON.stringify(k)}`);
        assert.ok(trees > k.all * 0.035, `${seed}: ${trees} trees`);
        assert.ok(n.MARIONETTE_TREE > 50 && n.MARIONETTE_TREE < trees * 0.2, `${seed}: ${n.MARIONETTE_TREE} of ${trees}`);
    }
});

test('its places can be walked to from one another, and it from the start', () => {
    for (const seed of [777, 1234]) {
        const w = world(seed), T = w.terrain, m = T.map.centre, sp = w.findSpawnPoint(), gx = Math.floor((m.x - 200) / 80), gy = Math.floor((m.y + 860) / 80), ways = [];
        for (let y = gy; y < gy + 3; y++) for (let x = gx; x < gx + 5; x++) for (const d of [0, 1]) { const e = T.land.edge(x, y, d); if (e && e.from.kind === 'MIRE' && e.to.kind === 'MIRE') ways.push(e); }
        assert.ok(ways.length > 6, `${seed}: ${ways.length}`);
        for (const e of ways) assert.ok(quiet(() => walks(w, [e.from.x + 3, e.from.y + 3], [e.to.x, e.to.y], 8, 60000)), `${seed}: ${e.key} ${e.from.x},${e.from.y} to ${e.to.x},${e.to.y}`);
        const n = ways[0].from;
        assert.ok(quiet(() => walks(w, [sp.col, sp.row], [n.x, n.y], 10)), `${seed}: from the start to ${n.x},${n.y}`);
    }
});

test('the hanging men move: every drawing of them has all its frames, and two of them side by side are not in step', () => {
    const d = MAP_OBJECTS_DEFINITIONS.MARIONETTE_TREE, main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8'), art = TREE_ART.MARIONETTE_FOREST[d.sheet];
    assert.ok(d.frames === 16 && d.offbeat && d.isSolid && !d.interaction);
    assert.equal(art.length, 5);
    for (const key of art) {
        const m = main.match(new RegExp(`\\b${key}:\\s*'\\./([^']+)'`)), png = fs.readFileSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), w = png.readUInt32BE(16);
        assert.ok(w === 16 * 128 || w === 16 * 96, `${key}: ${w} px`);
    }
});

test('all its things are drawn from sheets that are there, and nobody is met there yet', () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const file = (key) => { const m = main.match(new RegExp(`\\b${key}:\\s*'\\./([^']+)'`)); assert.ok(m, `${key} is loaded`); assert.ok(fs.existsSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), m[1]); };
    for (const id of ['MARIONETTE_FOREST', 'MARIONETTE_BOG']) {
        const { groundTex, sea, stackShadows, look, ...sheets } = BIOME_DEFINITIONS[id].blobTileset;
        [...Object.values(sheets), groundTex.primary, groundTex.secondary, ...(sea ? [sea.shallow, sea.deep] : [])].filter((s) => typeof s === 'string').forEach(file);
        Object.values(BIOME_DEFINITIONS[id].battleBackgrounds).forEach(file);
    }
    Object.values(TREE_ART.MARIONETTE_FOREST).flat().forEach(file);
    for (const id of Object.keys(MAP_OBJECTS_DEFINITIONS).filter((k) => /^SWAMP_/.test(k))) file(MAP_OBJECTS_DEFINITIONS[id].sheet);
    // nobody to fight and nothing to come upon there, for now
    for (const id of ['MARIONETTE_FOREST', 'MARIONETTE_BOG']) {
        const b = BIOME_DEFINITIONS[id];
        assert.ok(!b.battles.tables && !b.battles.rate && !b.encounters.pools.length, `${id}: no fights, no chance encounters`);
        for (const r of Object.values(b.mapObjects).flat()) for (const o of [r.id, ...(r.pool || [])]) if (o) assert.notEqual((MAP_OBJECTS_DEFINITIONS[o].interaction || {}).type, 'ENCOUNTER', `${id}: ${o}`);
    }
});
