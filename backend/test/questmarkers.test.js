// backend/test/questmarkers.test.js: `npm test`. Where the main quest's golden marker stands (shared/world/questMarkers.js), every continent's name on the map from far off
// (realms.js realmHomes, the world map's far zooms), the weather's own status icons, and the size encounter pictures are drawn at (story/encounterScale.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { questTarget, MAIN_LINE } from '../../shared/world/questMarkers.js';
import { REALMS, realmHomes, realmOf } from '../../shared/world/realms.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { QuestDefinitions } from '../../shared/story/questDefinitions.js';
import { StatusEffectDefinitions } from '../../shared/abilities/statusEffectDefinitions.js';
import { WeatherDefinitions } from '../../shared/world/weatherDefinitions.js';
import { pictureScale } from '../../shared/story/encounterScale.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const world = (seed) => quiet(() => {
    gameState.seed = seed; resetWorldForNewGame();
    gameState.world.isInterior = false; gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] };
    const wm = new WorldManager(), m = wm.terrain.map.centre;
    gameState.player = { ...(gameState.player || {}), col: m.x - 300, row: m.y + 100 };
    return wm;
});
const on = (id) => { gameState.quests.active = {}; quiet(() => QuestModel.startQuest(gameState, id)); };

test('every quest of the main line is a quest there is', () => {
    for (const id of MAIN_LINE) assert.ok(QuestDefinitions[id], id);
});

test('the marker leads to a village, then to the workshop, the cave, a desert fort and the camp in the snow', () => {
    const wm = world(777), w = gameState.world, m = wm.terrain.map.centre, biome = (t) => wm.terrain._naturalBiomeAt(t.col, t.row).id;
    assert.equal(questTarget(wm), null, 'no quest, no marker');
    on('shackled_stranger');
    const village = questTarget(wm);
    assert.equal(biome(village), 'PLAINS');
    assert.ok(Math.hypot(village.col - gameState.player.col, village.row - gameState.player.row) < 250, 'near by');
    assert.deepEqual(questTarget(wm), village, 'and it stays there');
    w.strangerHome = '120_-40';
    assert.deepEqual([questTarget(wm).col, questTarget(wm).row], [120, -40], 'his own workshop, once he has one');
    on('shackled1');
    assert.equal(questTarget(wm), null, 'the madmen are met anywhere');
    gameState.quests.active.shackled1.progress = Object.fromEntries(QuestDefinitions.shackled1.objectives.map((o) => [o.id, o.amount || 1]));
    assert.deepEqual([questTarget(wm).label, questTarget(wm).col], ['Return to the hooded man', 120]);
    w.strangerAltarCave = '200_60'; on('shackled8');
    assert.deepEqual([questTarget(wm).col, questTarget(wm).row], [201, 60]);
    gameState.milestones = ['stranger_to_altar', 'darius_slain']; on('shackled_sands');
    const fort = questTarget(wm);
    assert.equal(biome(fort), 'DESERT');
    assert.ok(fort.row - m.y > 1200, 'far to the south');
    w.strangerDesertHome = '-900_1800';
    assert.deepEqual([questTarget(wm).col, questTarget(wm).row], [-900, 1800]);
    w.mentorasCamp = '50,-900'; on('mentoras_camp');
    assert.deepEqual([questTarget(wm).label, questTarget(wm).col, questTarget(wm).row], ["Mentoras's camp", 50, -900]);
    // two at once: the one further on in the story
    quiet(() => QuestModel.startQuest(gameState, 'shackled_sands'));
    assert.equal(questTarget(wm).questId, 'mentoras_camp');
    w.isInterior = true;
    assert.equal(questTarget(wm), null, 'indoors there is no marker');
    w.isInterior = false;
});

test("every continent has its name's place on its own land, well apart, in every world", () => {
    for (const seed of [777, 36, 5]) {
        const T = world(seed).terrain, homes = realmHomes(T);
        const realms = Array.isArray(REALMS) ? REALMS : Object.values(REALMS);
        assert.equal(homes.size, new Set(realms).size, `${seed}: every one of them`);
        for (const [realm, [c, r]] of homes) assert.equal(realmOf(T._naturalBiomeAt(c, r).id), realm);
        const at = [...homes.values()];
        for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(at[i][0] - at[j][0]) > 900 || Math.abs(at[i][1] - at[j][1]) > 400, `${seed}: names apart`);
    }
});

test('each weather has a status icon of its own', () => {
    const cell = (s) => `${s.icon.col},${s.icon.row}`, all = Object.values(StatusEffectDefinitions);
    const ids = new Set(Object.values(WeatherDefinitions).map((w) => w.appliedStatusId).filter(Boolean));
    assert.ok(ids.size >= 4);
    for (const id of [...ids, 'eye_of_the_storm', 'living_bomb']) assert.equal(all.filter((s) => s.icon && cell(s) === cell(StatusEffectDefinitions[id])).length, 1, id);
});

test('people and beasts are drawn at twice their size in an encounter, a chest at its own', () => {
    assert.equal(pictureScale({ sheet: 'madman', size: 128 }), 2);
    assert.equal(pictureScale({ sheet: 'encounter_ruined_carriage', col: 0, row: 0 }), 2, 'the carriage');
    assert.equal(pictureScale({ sheet: 'poses_carriage', col: 6, row: 0 }), 2, 'its seat');
    assert.equal(pictureScale({ sheet: 'poses_carriage', col: 2, row: 0 }), 1, 'the ring');
});
