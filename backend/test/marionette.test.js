// backend/test/marionette.test.js: `npm test`. The Marionette Forest (biomes MARIONETTE_FOREST, MARIONETTE_BOG: world/worldMap.js, world/landPlan.js MIRE): the rainy
// swamp south of the Blighted March, the shackled whom Altus hanged there in its last years in its
// trees, sewn into sacks, some of them not dead (HANGING_SHROUD; encounters/hangingShroud.js). And what the lands are called.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { TimeSystem } from '../../shared/world/timeSystem.js';
import { TREE_ART } from '../../shared/world/treeArt.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { SpawnTableDefinitions as SPAWN_TABLES } from '../../shared/battle/spawnTableDefinitions.js';
import { LootTableDefinitions as LOOT_TABLES } from '../../shared/items/lootTableDefinitions.js';
import { ENTITY_DEFINITIONS as ENTITY } from '../../shared/characters/entityDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';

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

test('flat, muddy and wet: mud and bogs, no cliffs, and trees everywhere, great ones among them with the hanged in them, and in a few of those one who is not dead', () => {
    for (const seed of SEEDS) {
        const w = world(seed), T = w.terrain, m = T.map.centre, x0 = m.x - 80, y0 = m.y + 860, n = {}, k = { mud: 0, bog: 0, deep: 0, all: 0 }, stands = new Map(), great = [], seen = new Set();
        quiet(() => { for (let r = y0; r < y0 + 160; r++) for (let c = x0; c < x0 + 160; c++) {
            const id = T.getBiomeAt(c, r).id, l = T._getLevel(c, r);
            if (!swamp(id)) continue;
            k.all++; assert.ok(l <= 2, `${seed}: ${c},${r}: level ${l}`);
            if (id === 'MARIONETTE_BOG') { k.bog++; if (l === 0) k.deep++; } else if (l === 1) k.mud++;
            const o = w.getObjectAt(c, r);
            if (!o || !o.id || seen.has(o)) continue;
            seen.add(o);   // (it answers for every cell a thing blocks)
            n[o.id] = (n[o.id] || 0) + 1;
            if (!/TREE/.test(o.id)) continue;
            assert.ok(l === 2, `${o.id} at ${c},${r} on level ${l}`);
            for (let q = 0; q < MAP_OBJECTS_DEFINITIONS[o.id].width; q++) stands.set(`${o.col + q},${o.row}`, `${o.id} ${o.col},${o.row}`);
            if (/MARIONETTE/.test(o.id)) great.push([o.col, o.row]);
        } });
        for (const [c, r] of great) for (let q = 0; q < 10; q++) {   // (no tree stands in one of the great ones)
            const at = stands.get(`${c + q % 5},${r - (q > 4)}`);
            assert.ok(!at || at.endsWith(` ${c},${r}`), `${seed}: ${at} stands in the great tree at ${c},${r}`);
        }
        const trees = n.OAK_TREE_1 + n.PINE_TREE + n.DEAD_TREE + n.MARIONETTE_TREE + n.AWAKE_MARIONETTE_TREE, hung = n.MARIONETTE_TREE + n.AWAKE_MARIONETTE_TREE;
        assert.ok(k.mud > k.all * 0.12 && k.bog > k.all * 0.05 && k.bog < k.all * 0.35 && k.deep > 0, `${seed}: ${JSON.stringify(k)}`);
        assert.ok(trees > k.all * 0.015, `${seed}: ${trees} trees`);
        assert.ok(hung > k.all / 600 && hung < trees * 0.25, `${seed}: ${hung} of ${trees} trees on ${k.all} cells`);
        assert.ok(n.AWAKE_MARIONETTE_TREE > 0 && n.AWAKE_MARIONETTE_TREE < hung * 0.3, `${seed}: ${n.AWAKE_MARIONETTE_TREE} of ${hung} awake`);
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

test('the hanged turn on their ropes: every drawing of them has all its frames, and two of them side by side are not in step', () => {
    const O = MAP_OBJECTS_DEFINITIONS, main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    // (the three below are the same trees in the same order, so that one turns into the other where it stands)
    for (const [id, count] of [['MARIONETTE_TREE', 9], ['AWAKE_MARIONETTE_TREE', 3], ['QUIET_MARIONETTE_TREE', 3], ['CUT_MARIONETTE_TREE', 3]]) {
        const d = O[id], art = TREE_ART.MARIONETTE_FOREST[d.sheet];
        assert.ok(d.frames === (d.interaction ? 16 : 8) && d.offbeat && d.isSolid, id);
        assert.equal(!!d.interaction, id === 'AWAKE_MARIONETTE_TREE', id);
        assert.equal(art.length, count, id);
        for (const key of art) {
            const m = main.match(new RegExp(`\\b${key}:\\s*'\\./([^']+)'`)), png = fs.readFileSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), w = png.readUInt32BE(16);
            assert.ok(w === d.frames * 224 && png.readUInt32BE(20) > 220, `${key}: ${w} px`);   // (as big as whom they bear asks for)
        }
    }
});

test('all its things are drawn from sheets that are there, and only the hanged are met there', () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const file = (key) => { const m = main.match(new RegExp(`\\b${key}:\\s*'\\./([^']+)'`)); assert.ok(m, `${key} is loaded`); assert.ok(fs.existsSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), m[1]); };
    for (const id of ['MARIONETTE_FOREST', 'MARIONETTE_BOG']) {
        const { groundTex, sea, stackShadows, look, ...sheets } = BIOME_DEFINITIONS[id].blobTileset;
        [...Object.values(sheets), groundTex.primary, groundTex.secondary, ...(sea ? [sea.shallow, sea.deep] : [])].filter((s) => typeof s === 'string').forEach(file);
        Object.values(BIOME_DEFINITIONS[id].battleBackgrounds).forEach(file);
    }
    Object.values(TREE_ART.MARIONETTE_FOREST).flat().forEach(file);
    for (const id of Object.keys(MAP_OBJECTS_DEFINITIONS).filter((k) => /^SWAMP_/.test(k))) file(MAP_OBJECTS_DEFINITIONS[id].sheet);
    // the hanged who are not dead, in fights and in their trees, and nobody else
    assert.deepEqual([...new Set(SPAWN_TABLES.marionette_forest_battles.pools.flatMap((p) => p.members.map((m) => m.id)))], ['HANGING_SHROUD']);
    for (const id of ['MARIONETTE_FOREST', 'MARIONETTE_BOG']) {
        const b = BIOME_DEFINITIONS[id];
        assert.deepEqual(b.battles.tables, { day: 'marionette_forest_battles' }, id);
        assert.ok(b.battles.rate > 0 && !b.encounters.pools.length, `${id}: no chance encounters`);
        for (const r of Object.values(b.mapObjects).flat()) for (const o of [r.id, ...(r.pool || [])]) if (o) assert.notEqual((MAP_OBJECTS_DEFINITIONS[o].interaction || {}).type, 'ENCOUNTER', `${id}: ${o}`);
    }
});

test('the Hanging Shroud has come down off its rope: slow, hard to club and easy to cut or burn; and it has its loot', () => {
    const e = quiet(() => EntityFactory.create('HANGING_SHROUD', { level: 5 }));
    assert.ok(e && e.tags.includes('UNDEAD') && !e.tags.includes('FLOATING'));
    const r = ENTITY.HANGING_SHROUD.baseStats.baseResistance;
    assert.ok(r.blunt > 0 && r.slash < 0 && r.fire < 0 && r.light < 0);
    assert.ok(LOOT_TABLES[ENTITY.HANGING_SHROUD.lootTableId]);
});

test('hanging_shroud: every way out of it leaves the tree changed, and a failed try ends in the fight', () => {
    const { stages, initialStage } = encounterDefinitions.hanging_shroud, trees = ['QUIET_MARIONETTE_TREE', 'CUT_MARIONETTE_TREE'];
    const walk = (id, seen = new Set()) => {
        if (seen.has(id)) return seen;
        seen.add(id); assert.ok(stages[id], id);
        for (const d of stages[id].decisions) for (const o of [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])]) {
            const next = o.results.find((x) => x.type === 'ADVANCE_STAGE'), left = o.results.find((x) => x.type === 'REPLACE_OBJECT');
            if (next) walk(next.payload.stageId, seen); else assert.ok(left && trees.includes(left.payload.objectId), `${id}: ${d.text}`);
        }
        for (const d of stages[id].decisions) for (const o of d.failureOutcomes || []) assert.equal(o.results.find((x) => x.type === 'ADVANCE_STAGE').payload.stageId, 'wakes');
        return seen;
    };
    assert.equal(walk(initialStage).size, Object.keys(stages).length);
    assert.ok(stages.wakes.decisions[0].outcomes[0].results.some((x) => x.type === 'START_BATTLE'));
});
