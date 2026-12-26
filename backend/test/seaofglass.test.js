// The Sea of Glass (shared/world/glassSites.js), and the storms that never end: there without rain, over the Blighted March with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { TerrainGenerator } from '../../shared/world/terrainGenerator.js';
import { GLASS_SITES } from '../../shared/world/glassSites.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { BiomeModel } from '../../shared/world/biomeModel.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { SpawnTableDefinitions } from '../../shared/battle/spawnTableDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';
import { TimeSystem } from '../../shared/world/timeSystem.js';
import { GroundLightning, GROUND_LIGHTNING } from '../../frontend/src/screens/overworld/groundLightning.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

WORLD_MAP.ON = false;   // (what is looked for here is where the climate alone puts it: worldmap.test.js has the fixed map)

const quiet = (fn) => { const { log, warn } = console; console.log = console.warn = () => {}; try { return fn(); } finally { Object.assign(console, { log, warn }); } };
const world = (seed = 777) => {
    Object.assign(gameState.world, { isInterior: false, castlesBuilt: {}, structureChunks: null });
    return quiet(() => new TerrainGenerator(seed));
};
const first = (t) => { for (let ry = -1; ry <= 0; ry++) for (let rx = -1; rx <= 0; rx++) { const s = t.glass._site(rx, ry); if (s) return s; } return t.glass._site(1, 0) || t.glass._site(0, 1); };

test('the same seed always has its Seas of Glass in the same places, away from the start', () => {
    const a = first(world()), b = first(world());
    assert.ok(a, 'this world has one near its middle');
    assert.deepEqual(a, b);
    assert.ok(Math.hypot(a.x, a.y) >= GLASS_SITES.START_CLEAR);
    const t = world();
    assert.equal(t.getBiomeAt(a.x, a.y).id, 'SEA_OF_GLASS');
    assert.notEqual(t.getBiomeAt(0, 0).id, 'SEA_OF_GLASS');
});

test('it is one flat sheet of glass, over hills and water alike, with a little sand', () => {
    const t = world(), s = first(t);
    let sand = 0, n = 0;
    for (let dy = -60; dy <= 60; dy += 3) for (let dx = -60; dx <= 60; dx += 3) {
        const c = s.x + dx, r = s.y + dy;
        if (t.getBiomeAt(c, r).id !== 'SEA_OF_GLASS') continue;
        const a = t.getTileAt(c, r);
        n++;
        assert.ok(a === 1 || a === 2, `${c},${r}: ${a}, no water and no cliff in it`);
        if (a === 1) sand++;
    }
    assert.ok(n > 500, `${n} cells`);
    assert.ok(sand > 0 && sand < n * 0.1, `very little sand: ${sand} of ${n}`);
    assert.equal(BIOME_DEFINITIONS.SEA_OF_GLASS.blobTileset.groundTex.primary, 'glassMatGlass');
});

test('its mountains are few, inside its edge, clear of each other, drawn, and none has a cave for now', () => {
    const t = world(), s = first(t), G = GLASS_SITES, crags = [];
    quiet(() => { for (let gy = -6; gy <= 6; gy++) for (let gx = -6; gx <= 6; gx++) { const m = t.glass._cragOf(Math.floor(s.x / G.SPACING) + gx, Math.floor(s.y / G.SPACING) + gy); if (m) crags.push(m); } });
    assert.ok(crags.length >= 5 && crags.length <= 40, `${crags.length} of them`);
    assert.ok(crags.every((m) => G.CRAGS.includes(m.id)), 'no caves in the Sea of Glass');
    for (const id of [...G.CRAGS, G.CAVE_CRAG]) {
        const d = MAP_OBJECTS_DEFINITIONS[id];
        assert.ok(d && d.isSolid, id);
        assert.ok(fs.existsSync(new URL(`../../frontend/src/assets/mapObjects/${d.sheet}.png`, import.meta.url)), d.sheet);
    }
    assert.ok(MAP_OBJECTS_DEFINITIONS.GLASS_CRAG_MOUTH, 'the mouth of the one with a cave');
});

test('desert and snow never touch: plains run between them, but in a world begun before they did', () => {
    const touch = (t) => { let n = 0; for (let r = -900; r < 900; r += 12) for (let c = -900; c < 900; c += 12) { const a = t._naturalBiomeAt(c, r).id; for (const b of [t._naturalBiomeAt(c + 12, r).id, t._naturalBiomeAt(c, r + 12).id]) if ((a === 'DESERT' && b === 'SNOWY_MOUNTAINS') || (b === 'DESERT' && a === 'SNOWY_MOUNTAINS')) n++; } return n; };
    assert.equal(touch(world()), 0);
    gameState.world.meadowBelt = false;
    try { assert.ok(touch(world()) > 0, 'an old world keeps its land'); } finally { gameState.world.meadowBelt = true; }
});

test('land a saved world has already made keeps what it had, and one that was seen stays', () => {
    const s = first(world());
    let t = world();
    gameState.world.structureChunks = { chunks: { [`${Math.floor(s.x / 16)},${Math.floor(s.y / 16)}`]: 1 } };
    assert.notEqual(t.getBiomeAt(s.x, s.y).id, 'SEA_OF_GLASS', 'walked before there were any');
    t = world();
    t.glass.settle(s.x, s.y);
    const kept = { ...gameState.world.castlesBuilt };
    assert.equal(kept[s.id], `${s.x},${s.y}`);
    t = world();
    gameState.world.castlesBuilt = kept;
    gameState.world.structureChunks = { chunks: { [`${Math.floor(s.x / 16)},${Math.floor(s.y / 16)}`]: 1 } };
    assert.equal(t.getBiomeAt(s.x, s.y).id, 'SEA_OF_GLASS', 'come back to');
    gameState.world.structureChunks = null;
    gameState.world.castlesBuilt = {};
});

test('everything it is made of exists: objects, pictures, fights', () => {
    const def = BIOME_DEFINITIONS.SEA_OF_GLASS, main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const file = (key) => {
        const m = main.match(new RegExp(`\\b${key}:\\s*'([^']+)'`));
        assert.ok(m, `${key} is registered`);
        assert.ok(fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), m[1]);
    };
    for (const id of new Set(JSON.stringify(def.mapObjects).match(/"id":"[A-Z0-9_]+"/g).map((m) => m.slice(6, -1)))) {
        const o = MAP_OBJECTS_DEFINITIONS[id];
        assert.ok(o, id);
        if (typeof o.spriteSheet === 'string') file(o.spriteSheet);
    }
    file(MAP_OBJECTS_DEFINITIONS.CAVE_ENTRANCE.sheets ? MAP_OBJECTS_DEFINITIONS.CAVE_ENTRANCE.sheets.SEA_OF_GLASS : 'objCaveEntranceGlass');
    file('seaOfGlassBattleBg');
    for (const id of new Set(Object.values(def.battles.tables))) {
        const table = SpawnTableDefinitions[id];
        assert.ok(table, id);
        for (const e of JSON.stringify(table).match(/"id":"[A-Z0-9_]+"/g) || []) assert.ok(ENTITY_DEFINITIONS[e.slice(6, -1)], e);
        assert.deepEqual([...new Set(table.pools.flatMap((p) => p.members.map((m) => m.id)))].sort(), ['FULGURITE_CONSTRUCT', 'GLASS_GOLEM', 'SHACKLED_SPIRIT', 'WOLF'], `${id}: wolves, shackled spirits, fulgurite constructs and glass golems, nothing else`);
    }
});

test('its dry thunderstorm and the rainstorm over the Blighted March never end, and stay behind when the party leaves', () => {
    const w = gameState.world;
    for (const [biome, storm] of [['SEA_OF_GLASS', 'dry_thunderstorm'], ['CAPITAL_BLIGHT', 'thunderstorm'], ['CASTLE_GROUNDS', 'thunderstorm']]) {
        Object.assign(w, { isInterior: false, time: 600, day: 1, biomeWeather: {}, weatherBiome: null, currentBiome: null, currentWeather: null });
        TimeSystem.followsWeather = false;
        TimeSystem.syncBiomeWeather('PLAINS');
        TimeSystem.setWeather('CLEAR');
        TimeSystem.syncBiomeWeather(biome);
        assert.equal(w.currentWeather.id.toLowerCase(), storm, biome);
        for (let i = 0; i < 60; i++) { w.time = (w.time + 60) % 1440; w.currentWeather.timeRemaining -= 1; TimeSystem.syncBiomeWeather(biome); }
        assert.equal(w.currentWeather.id.toLowerCase(), storm, `${biome}: still, days later`);
        assert.ok(w.currentWeather.timeRemaining > 0);
        TimeSystem.syncBiomeWeather('PLAINS');
        assert.notEqual(w.currentWeather.id.toLowerCase(), storm, 'the plains have their own sky');
        TimeSystem.followsWeather = true;   // a guest in another player's world, whose weather the host sends
        TimeSystem.syncBiomeWeather(biome);
        assert.equal(w.currentWeather.id.toLowerCase(), storm, 'for a guest too');
        TimeSystem.followsWeather = false;
    }
});

test('lightning strikes the ground after a warning; it burns whoever stays, never to death', () => {
    assert.ok(new BiomeModel(BIOME_DEFINITIONS.SEA_OF_GLASS).groundLightning);
    assert.ok(!new BiomeModel(BIOME_DEFINITIONS.DESERT).groundLightning);
    const member = (hp) => ({ hp, maxHp: 100, modifyResource(k, n) { this[k] += n; } });
    const party = gameState.party.members;
    gameState.party.members = [member(100), member(5), member(0)];
    const L = new GroundLightning();
    L.strikes = [{ col: 11, row: 10, t: 0, seed: 1 }]; L.next = 99;
    assert.equal(L.update(GROUND_LIGHTNING.WARN * 0.9, true, 10, 10), 0, 'only the glow yet');
    assert.equal(L.update(GROUND_LIGHTNING.WARN * 0.2, true, 10, 10), 12 + 4);
    assert.deepEqual(gameState.party.members.map((m) => m.hp), [88, 1, 0]);
    assert.equal(L.glass.length, 1, 'fresh glass where it struck');
    L.strikes = [{ col: 13, row: 10, t: 0, seed: 1 }];
    assert.equal(L.update(GROUND_LIGHTNING.WARN + 0.01, true, 10, 10), 0, 'stepped away');
    // a menu or a fight opening calls off a bolt that has not fallen
    L.strikes = [{ col: 10, row: 10, t: 0.5, seed: 1 }];
    assert.equal(L.update(0.01, false, 10, 10), 0);
    assert.equal(L.strikes.length, 0);
    // and over a long walk they come steadily, only where they may
    let seen = 0;
    L.next = null;
    for (let i = 0; i < 6000; i++) { const b = L.strikes.length; L.update(0.1, true, 0, 0, (c) => c > 0); if (L.strikes.length > b) seen++; for (const s of L.strikes) assert.ok(s.col > 0); }
    assert.ok(seen > 60 && seen < 150, `${seen} in ten minutes`);
    gameState.party.members = party;
});

test('wolves hunt in the snowy mountains too, at every hour, in packs of their own', () => {
    for (const k of ['day', 'night', 'blood_moon']) {
        const pools = SpawnTableDefinitions[`snowy_mountains_battles_${k}`].pools.filter((p) => p.members.some((m) => m.id === 'WOLF'));
        assert.equal(pools.length, 1, k);
        assert.equal(pools[0].members.length, 1);
        assert.ok(!pools[0].minAct && pools[0].weight >= 10);
    }
});
