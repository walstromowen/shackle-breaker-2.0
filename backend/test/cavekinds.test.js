// backend/test/cavekinds.test.js: `npm test`. The ice caves of the snowy mountains and the sandstone caves of the desert: a cave mouth opens into
// the kind of its biome; each kind is built a little differently (round ice domes and crevasses; square sandstone halls with buttes and wide
// canyons) and in its own stone (its own tileset, its own cave mouth from inside, its own fights).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { INTERIOR_DEFINITIONS } from '../../shared/world/interiorDefinitions.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { mapObjectFactory } from '../../shared/world/mapObjectsFactory.js';
import { SpawnTableDefinitions } from '../../shared/battle/spawnTableDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';

const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };
const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const KINDS = { ICE_CAVE: 'ICE_CAVE_INTERIOR', DESERT_CAVE: 'DESERT_CAVE_INTERIOR', FOREST_CAVE: 'FOREST_CAVE_INTERIOR' };

test('a cave mouth opens into the cave of its biome: ice in the snow, sandstone in the desert, the plain cave elsewhere', () => {
    const warp = MAP_OBJECTS_DEFINITIONS.CAVE_ENTRANCE.interaction;
    assert.equal(warp.roomType, 'CAVE');
    assert.deepEqual(warp.roomTypes, { SNOWY_MOUNTAINS: 'ICE_CAVE', DESERT: 'DESERT_CAVE', SEA_OF_GLASS: 'DESERT_CAVE' });
    assert.match(read('frontend/src/engine/sceneManager.js'), /w\.interiorType = \(data\.roomTypes && !w\.interiorStack\.length && data\.roomTypes\[w\.interiorBiome\]\) \|\| data\.roomType/);
});

test('each kind has its own biome, tileset and fights; the way out is drawn in its own stone', () => {
    const main = read('frontend/src/main.js');
    for (const [type, biomeId] of Object.entries(KINDS)) {
        const def = INTERIOR_DEFINITIONS[type], biome = BIOME_DEFINITIONS[biomeId];
        assert.equal(def.generatorType, type === 'FOREST_CAVE' ? 'OVERGROWN_CAVE' : 'CAVE');   // (there is one of that, laid out by hand)
        assert.equal(def.biome, biomeId);
        assert.ok(biome && biome.name, `${biomeId} is a biome with a name`);
        for (const [slot, key] of Object.entries(biome.blobTileset)) {
            if (typeof key !== 'string' || !/^[a-z]+[A-Z]/.test(key) || slot === 'voidColor') continue;
            const m = main.match(new RegExp(`\\b${key}:\\s*'([^']+)'`));
            assert.ok(m, `${key} is registered in main.js`);
            assert.ok(fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), `${m[1]} exists`);
        }
        assert.ok(biome.blobTileset.cliffWall !== BIOME_DEFINITIONS.CAVE_INTERIOR.blobTileset.cliffWall, 'walls of its own');
        for (const t of new Set(Object.values(biome.battles.tables))) {
            const table = SpawnTableDefinitions[t];
            assert.ok(table, `${t} exists`);
            for (const pool of table.pools) for (const m of pool.members) assert.ok(ENTITY_DEFINITIONS[m.id], `${m.id} exists`);
        }
        const exit = mapObjectFactory.resolveSheet(MAP_OBJECTS_DEFINITIONS.CAVE_EXIT_DOOR, { id: biomeId });
        assert.notEqual(exit, 'objCaveExit');
        assert.match(main, new RegExp(`${exit}: '\\./assets/mapObjects/${exit}\\.png'`));
    }
    assert.ok(SpawnTableDefinitions.ice_cave_battles.pools.some(p => p.members.some(m => m.id === 'FROZEN_TRAPPER')), 'the snow\'s shackled in the ice caves');
    assert.ok(SpawnTableDefinitions.desert_cave_battles.pools.some(p => p.members.some(m => m.id === 'SAND_STALKER')), 'the desert\'s in the sandstone caves');
});

test('every cave of each kind can be walked end to end, holds its depth objects, and is the same every time', () => {
    for (const type of ['CAVE', ...Object.keys(KINDS)]) {
        for (let s = 1; s <= 6; s++) {
            const cave = quiet(() => InteriorFactory.create(s * 7919, type, 'kind' + s));
            assert.equal(cave._reach.lost.length, 0, `${type} ${s}: nothing out of reach`);
            assert.ok(cave.depthSpot, `${type} ${s}: the iron chest or the altar has its place`);
            if (s === 1) {
                const again = quiet(() => InteriorFactory.create(s * 7919, type, 'kind' + s));
                assert.deepEqual([...again.level], [...cave.level], `${type}: built the same from the same seed`);
            }
        }
    }
});

test('built differently: round ice domes with crevasses; square sandstone halls with buttes on their floors', () => {
    const ice = INTERIOR_DEFINITIONS.ICE_CAVE, sand = INTERIOR_DEFINITIONS.DESERT_CAVE;
    assert.equal(ice.roomShape, 2);
    assert.ok(ice.chutes.min >= 3 && ice.chutes.width < 2.5 && ice.chutes.length.min > 12, 'more chutes, narrower and longer: crevasses');
    assert.equal(sand.roomShape, 5);
    assert.ok(sand.canyons.min >= 1 && sand.canyons.width.min > 3.5, 'more canyons, and wider than a cave\'s (3.5..4.5)');
    let mesas = 0, raised = 0;
    for (let s = 1; s <= 6; s++) {
        const c = quiet(() => InteriorFactory.create(s * 7919, 'DESERT_CAVE', 'kind' + s));
        mesas += c.mesas.length;
        for (const m of c.mesas) if (c._lv(m.cx, m.cy) === m.top) raised++;   // its flat top is there in the finished cave
        const plain = quiet(() => InteriorFactory.create(s * 7919, 'CAVE', 'kind' + s));
        assert.equal(plain.mesas.length, 0, 'the plain cave has none');
    }
    assert.ok(mesas >= 6, `buttes in the sandstone caves (${mesas} in 6)`);
    assert.ok(raised >= mesas / 2, 'and they stand up out of the floor');
    const c = quiet(() => InteriorFactory.create(7919, 'ICE_CAVE', 'kind1'));
    assert.ok(c.rooms.every(rm => rm.p === 2));
});

/* ------------------------------------------------------------------ the ice: sliding, and the island puzzle */
const STEP = { UP: [0, -1], RIGHT: [1, 0], DOWN: [0, 1], LEFT: [-1, 0] };
/* the cave as the player meets it: a cell can be stood on if it is one of the two ground layers, not under a rock face, and no solid object is
   on it; a stair's walkway only along the stair (the island's stairs: their foot, the puzzle's goal, only going up them) */
const standable = (cave, c, r, way) => {
    const st = cave.getStairAt(c, r);
    if (st) return cave.puzzle && cave.puzzle.goal.has(`${c},${r}`) && way === (cave.puzzle.stair.kind === 'S' ? 'UP' : 'DOWN');
    const lv = cave._lv(c, r);
    if (lv !== cave.floorN && lv !== cave.floorN + 1) return false;
    if (cave._lv(c, r - 1) >= 3 && cave._lv(c, r - 1) > lv) return false;
    const id = cave.getObjectIdAt(c, r);
    return !(id && MAP_OBJECTS_DEFINITIONS[id] && MAP_OBJECTS_DEFINITIONS[id].isSolid);
};
/* one key press, as OverworldController plays it: a step, and on ice the slide on until the next cell cannot be stood on, or land is reached */
const press = (cave, [c, r], way) => {
    const [dc, dr] = STEP[way];
    if (!standable(cave, c + dc, r + dr, way)) return [c, r];
    c += dc; r += dr;
    while (cave.isIce(c, r) && standable(cave, c + dc, r + dr, way)) { c += dc; r += dr; }
    return [c, r];
};

test('the ice caves\' floor is ice; nowhere else is', () => {
    const ice = quiet(() => InteriorFactory.create(7919, 'ICE_CAVE', 'kind1'));
    const plain = quiet(() => InteriorFactory.create(7919, 'CAVE', 'kind1'));
    let n = 0;
    for (let r = ice.bounds.minR; r <= ice.bounds.maxR; r++) for (let c = ice.bounds.minC; c <= ice.bounds.maxC; c++) if (ice.isIce(c, r)) { n++; assert.equal(ice._lv(c, r), ice.floorN); }
    assert.ok(n > 300, `a lake of ice (${n} cells)`);
    for (let r = plain.bounds.minR; r <= plain.bounds.maxR; r++) for (let c = plain.bounds.minC; c <= plain.bounds.maxC; c++) assert.equal(plain.isIce(c, r), false);
});

test('half the ice caves have the island puzzle: a ragged crag one cliff up, one flight of stairs, several slides to their foot; the rest have ore at the bottom', () => {
    let puzzles = 0, ore = 0;
    for (let s = 1; s <= 16; s++) {
        const cave = quiet(() => InteriorFactory.create(s * 7919, 'ICE_CAVE', 'kind' + s));
        const pz = cave.puzzle;
        if (!pz) {
            // no island: iron and coal at the bottom, and nothing else there
            ore++;
            const { c, r } = cave.depthSpot;
            const ids = INTERIOR_DEFINITIONS.ICE_CAVE.icePuzzle.otherwise.map((o) => cave.getObjectIdAt(c + o.dx, r + o.dy));
            assert.deepEqual(ids, INTERIOR_DEFINITIONS.ICE_CAVE.icePuzzle.otherwise.map((o) => o.id), `cave ${s}: the ore`);
            for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) assert.ok(!/CHEST|SKELETON|ALTAR/.test(cave.getObjectIdAt(c + dc, r + dr) || ''));
            continue;
        }
        puzzles++;
        assert.ok(pz.moves >= 4 && pz.moves <= 10, `cave ${s}: ${pz.moves} slides at the fewest`);
        assert.equal(pz.top, cave.floorN + 2, 'one cliff above the ice');
        // the prize stands on top of the island
        assert.ok(pz.island.has(`${cave.depthSpot.c},${cave.depthSpot.r}`), 'the chest or the altar is on the island');
        // not a square: rows of different widths
        const widths = new Map();
        for (const k of pz.island) { const r = +k.split(',')[1]; widths.set(r, (widths.get(r) || 0) + 1); }
        assert.ok(new Set(widths.values()).size >= 4, `cave ${s}: a ragged outline`);
        // no boulder on the island or round it: the cliff is the wall
        for (const k of pz.island) assert.ok(!/ICE_BOULDER/.test(cave.getObjectIdAt(...k.split(',').map(Number)) || ''), k);
        // its one way up: a stair of the island's own, whose foot is on the ice
        const ups = cave.stairs.filter((p) => p.anchors && pz.island.has(`${p.anchors[0][0]},${p.anchors[0][1]}`));
        assert.equal(ups.length, 1, 'one flight of stairs');
        const [fc, fr] = pz.stair.foot;
        assert.ok(cave.isIce(fc, fr), 'its foot opens onto the ice');
        // nothing on the lake but the puzzle's boulders
        for (const k of pz.lake) {
            const id = cave.getObjectIdAt(...k.split(',').map(Number));
            assert.ok(!id || /^ICE_BOULDER_/.test(id), `${k}: ${id}`);
        }
        // play the solution, key by key, on the cave as built: every slide but the last stops on the ice, the last onto the stairs
        let at = pz.solution.start;
        assert.ok(!cave.isIce(...at), 'it starts on the shore');
        pz.solution.moves.forEach((way, i) => {
            at = press(cave, at, way);
            if (i < pz.solution.moves.length - 1) assert.ok(cave.isIce(...at), `slide ${i + 1} stops on the ice`);
        });
        assert.ok(pz.goal.has(`${at[0]},${at[1]}`), `cave ${s}: on the stairs after ${pz.solution.moves.length} slides`);
        assert.equal(pz.solution.moves.length, pz.moves);
    }
    assert.ok(puzzles >= 4 && ore >= 4, `both kinds turn up (${puzzles} islands, ${ore} without)`);
});

test('the altar is the plains\' caves\' alone; any cave can hold the ancient skeleton, and searching it gives an insight of the cave\'s element', async () => {
    for (const t of ['ICE_CAVE', 'DESERT_CAVE']) {
        const def = INTERIOR_DEFINITIONS[t];
        assert.ok(![def.depthObjects, ...def.depthAlternatives.map((a) => a.objects)].flat().some((o) => o.id === 'MYSTERIOUS_ALTAR'), `${t}: no altar`);
        assert.deepEqual(def.depthAlternatives.map((a) => [a.chance, a.objects.map((o) => o.id)]), [[0.8, ['ANCIENT_SKELETON']]], `${t}: the skeleton in place of the chest, four in five`);
        for (let s = 1; s <= 10; s++) {
            const cave = quiet(() => InteriorFactory.create(s * 7919, t, 'alt' + s));
            for (let r = cave.bounds.minR; r <= cave.bounds.maxR; r++) for (let c = cave.bounds.minC; c <= cave.bounds.maxC; c++) assert.notEqual(cave.getObjectIdAt(c, r), 'MYSTERIOUS_ALTAR');
        }
    }
    const skel = MAP_OBJECTS_DEFINITIONS.ANCIENT_SKELETON;
    assert.equal(skel.interaction.type, 'SEARCH');
    const { LootTableFactory } = await import('../../shared/items/lootTableFactory.js');
    const { ItemDefinitions } = await import('../../shared/items/itemDefinitions.js');
    for (const [biome, item] of [['CAVE_INTERIOR', 'insight_of_earth'], ['ICE_CAVE_INTERIOR', 'insight_of_ice'], ['DESERT_CAVE_INTERIOR', 'insight_of_fire']]) {
        const finds = LootTableFactory.fixedFinds(skel.interaction, biome);
        assert.deepEqual(finds, [{ id: item, qty: 1 }], biome);
        assert.ok(ItemDefinitions[item], `${item} is an item`);
    }
    assert.equal(LootTableFactory.fixedFinds(MAP_OBJECTS_DEFINITIONS.ANCIENT_BARREL.interaction, 'CAVE_INTERIOR'), null, 'a barrel still rolls its table');
    assert.match(read('frontend/src/screens/overworld/overworldController.js'), /const found = fixed \|\| LootTableFactory\.searchContainer\(obj\.interaction\.lootTableId\);/);
    assert.match(read('frontend/src/main.js'), /objAncientSkeleton: '\.\/assets\/mapObjects\/objAncientSkeleton\.png'/);
});

test('the puzzle\'s boulders are frozen in: solid, and nothing to mine or search', () => {
    for (const id of ['ICE_BOULDER_1', 'ICE_BOULDER_2']) {
        const d = MAP_OBJECTS_DEFINITIONS[id];
        assert.equal(d.isSolid, true);
        assert.equal(d.interaction, undefined);
    }
});

test('the overworld slides the player on across ice, without a fight rolled on the way, and says so the first time', () => {
    const src = read('frontend/src/screens/overworld/overworldController.js');
    assert.match(src, /if \(this\.continueSlide\(\)\) return;\s*\r?\n\s*this\.player\.sliding = false;\s*\r?\n\s*\r?\n\s*this\.checkTileEvents\(\);/, 'the slide goes on before any fight is rolled');
    assert.match(src, /continueSlide\(\) \{[\s\S]*?wm\.isIce\(gameState\.player\.col, gameState\.player\.row\)[\s\S]*?this\.isSpaceFree\(nextX, nextY\)[\s\S]*?this\.player\.sliding = true;/);
    assert.match(src, /You are on ice: you slide until something stops you\./);
    assert.match(src, /this\.player\.animState = this\.player\.sliding \? 'idle'/, 'no steps while sliding');
    assert.match(read('shared/world/worldManager.js'), /isIce\(col, row\) \{\s*return !!\(this\.terrain && this\.terrain\.isIce && this\.terrain\.isIce\(col, row\)\);/);
});
