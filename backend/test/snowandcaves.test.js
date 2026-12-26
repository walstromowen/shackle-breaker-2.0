// backend/test/snowandcaves.test.js: `npm test`. The encounters of the snowy mountains and the caves (snowAndCaves.js), the frozen lakes, the coal, the
// March's ground, and the shade things stand in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { StatusEffectDefinitions } from '../../shared/abilities/statusEffectDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { FROZEN_LAKES } from '../../shared/world/frozenLakes.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

WORLD_MAP.ON = false;   // (what is looked for here is where the climate alone puts it: worldmap.test.js has the fixed map)

const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
const quiet = (fn) => { const { log, warn } = console; console.log = console.warn = () => {}; try { return fn(); } finally { Object.assign(console, { log, warn }); } };
const NEW = ['hermits_fire', 'iced_patrol', 'under_the_ice', 'lamp_in_the_dark', 'webbed_chest', 'webbed_chest_won'];
const world = (seed) => quiet(() => { gameState.seed = seed; Object.assign(gameState.world, { isInterior: false, changes: {}, terrainOverrides: {}, castlesBuilt: {}, structureChunks: null }); return new WorldManager(); });

test('every picture, sound, creature and item the new encounters name exists', () => {
    const registered = (key) => assert.ok(new RegExp(`\\b${key}:`).test(main), `${key} is registered`);
    const flat = Object.keys(ItemDefinitions).length < 30 ? Object.assign({}, ItemDefinitions, ...Object.values(ItemDefinitions)) : ItemDefinitions;
    for (const id of NEW) {
        const e = encounterDefinitions[id];
        assert.ok(e, id);
        for (const [sid, s] of Object.entries(e.stages)) {
            registered(s.image.sheet || e.imageSheet);
            for (const k of [s.sfx, s.bgm]) if (k) registered(k);
            const results = s.decisions.flatMap((d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])]).flatMap((o) => o.results);
            for (const r of results) {
                if (r.type === 'START_BATTLE') for (const foe of r.payload.enemies) assert.ok(ENTITY_DEFINITIONS[foe.id], `${id}.${sid}: ${foe.id}`);
                if (r.type === 'GIVE_ITEM' || r.type === 'REMOVE_ITEM') assert.ok(flat[r.payload.itemId], `${id}.${sid}: ${r.payload.itemId}`);
                if (r.type === 'APPLY_STATUS_EFFECT') assert.ok(StatusEffectDefinitions[r.payload.effectId], r.payload.effectId);
            }
            for (const d of s.decisions) for (const c of d.conditions || []) if (c.itemId) assert.ok(flat[c.itemId], c.itemId);
        }
    }
});

test('a frozen lake is ice from shore to shore, the same every time, all in the snow, with a way off it', () => {
    const wm = world(777), t = wm.terrain, twin = world(777).terrain, F = FROZEN_LAKES, lakes = new Set();
    let ice = 0, open = 0;
    quiet(() => {
        for (let r = -400; r < 600; r += 13) for (let c = -400; c < 600; c += 13) {
            const on = t.isIce(c, r);
            assert.equal(on, twin.isIce(c, r), `${c},${r}`);
            if (!on) { if (t.getTileAt(c, r) === wm.TILES.LAYER_0 && t.getBiomeAt(c, r).id === F.BIOME) open++; continue; }
            ice++;
            lakes.add(t.frozen.lakeAt(c, r));
            assert.equal(t.getBiomeAt(c, r).id, F.BIOME);
            assert.notEqual(t.getTileAt(c, r), wm.TILES.LAYER_0, 'walked on, not swum in');
            assert.ok(!wm.isTileFree(c, r), 'nothing is built or stood on it');
            const o = wm._getRawProceduralId(c, r);
            assert.ok(!o || F.ROCKS.includes(o.id || o), `only boulders on the ice: ${JSON.stringify(o)}`);
        }
    });
    assert.ok(ice > 4 && lakes.size >= 2, `${ice} cells of ${lakes.size} lakes`);
    assert.ok(open > 0, 'and some lakes are open water still');
});

test('coal comes one to three at a time', () => {
    const i = MAP_OBJECTS_DEFINITIONS.COAL_DEPOSIT.interaction;
    assert.deepEqual([i.amount, i.maxAmount], [1, 3]);
});

test('the Blighted March has a ground of its own, drawn in the world', () => {
    const g = BIOME_DEFINITIONS.CAPITAL_BLIGHT.blobTileset.groundTex;
    for (const key of [g.primary, g.secondary]) {
        const m = main.match(new RegExp(`\\b${key}:\\s*'\\./([^']+)'`));
        assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), key);
    }
});

test('a change to the land is told by where it was, for whoever draws it', () => {
    const t = world(5).terrain, v = t.overrideVersion || 0;
    t.touch(10, 20); t.touch(14, 18);
    const c = t.changesSince(v);
    assert.ok(c, 'known');
    assert.ok(JSON.stringify(c).includes('10') && JSON.stringify(c).includes('18'), JSON.stringify(c));
});

test('whatever stands on the ground stands in shade; what lies flat, and what is part of a wall, does not', () => {
    const shade = (id) => MAP_OBJECTS_DEFINITIONS[id].shadow || null;
    for (const id of ['OAK_TREE_1', 'PINE_TREE', 'SNOWY_PINE_TREE']) assert.equal(shade(id), 'crown', id);
    for (const id of ['BOULDER_1', 'BARREL', 'CRAFTING_HOUSE', 'WOODEN_CHEST', 'TULIPS_RED', 'SMALL_ROCKS_1', 'STOOL', 'FORT_TENT', 'COAL_DEPOSIT', 'GLASS_CRAG_1']) assert.equal(shade(id), 'pool', id);
    for (const id of ['WOODEN_FENCE_H', 'FORT_PALISADE_3', 'FORT_GATE']) assert.equal(shade(id), 'strip', id);
    for (const id of ['RUG_LONG', 'DOORMAT', 'GRASS_COVERAGE_1', 'HOUSE_DOOR_WOODEN', 'CAVE_ENTRANCE', 'CAVE_ENTRANCE_TALL', 'CASTLE_TOWER_0', 'TRAP_PIT', 'MADMAN_NPC']) assert.equal(shade(id), null, id);
});
