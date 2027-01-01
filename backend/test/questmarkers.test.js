// backend/test/questmarkers.test.js: `npm test`. Where the main quest's golden marker stands (shared/world/questMarkers.js), every continent's name on the map from far off
// (realms.js realmHomes, the world map's far zooms), the weather's own status icons, and the size encounter pictures are drawn at (story/encounterScale.js).
import { paludisPlan } from '../../shared/world/paludis.js';
import fs from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { questTarget, questTargets, MAIN_LINE, SIDE_LINE } from '../../shared/world/questMarkers.js';
import { REALMS, realmHomes, realmOf } from '../../shared/world/realms.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { objectiveText, returnText } from '../../shared/story/questWords.js';
import { QuestDefinitions } from '../../shared/story/questDefinitions.js';
import { StatusEffectDefinitions } from '../../shared/abilities/statusEffectDefinitions.js';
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

test('the marker leads to a village, then to the workshop, the hooded man\'s camp, Vicus Paludis, a desert fort and the camp in the snow', () => {
    const wm = world(777), w = gameState.world, m = wm.terrain.map.centre, biome = (t) => wm.terrain._naturalBiomeAt(t.col, t.row).id;
    assert.equal(questTarget(wm), null, 'no quest, no marker');
    on('shackled_stranger');
    const village = questTarget(wm);
    assert.equal(village.label, 'Find someone who can help', 'in the quest\'s own words');
    assert.equal(biome(village), 'PLAINS');
    assert.ok(Math.hypot(village.col - gameState.player.col, village.row - gameState.player.row) < 250, 'near by');
    assert.deepEqual(questTarget(wm), village, 'and it stays there');
    w.strangerHome = '120_-40';
    assert.deepEqual([questTarget(wm).col, questTarget(wm).row], [120, -40], 'his own workshop, once he has one');
    on('shackled1');
    assert.deepEqual([questTarget(wm).label, questTarget(wm).col], ['Meet the neighbors', 120]);
    // the three houses, each until whoever is in it has been met; and in the house, whoever is in it
    const at = () => questTargets(wm).map((t) => [t.label, t.col, t.row]), MEET = 'Meet the neighbors';
    w.neighborHouse1 = '130_-30'; w.neighborHouse2 = '110_-20';
    assert.deepEqual(at(), [[MEET, 120, -40], [MEET, 130, -30], [MEET, 110, -20]]);
    gameState.milestones = ['shopkeeper_asked', 'neighbor_two_met']; assert.deepEqual(at(), [[MEET, 130, -30]]);
    const kept = wm.objects, inside = (id) => { w.isInterior = true; wm.objects = new Map([['a', { id: 'BARREL', col: 1, row: 1 }], ['b', { id, col: 2, row: -5 }]]); const t = at(); wm.objects = kept; w.isInterior = false; return t; };
    assert.deepEqual(inside('NEIGHBOR_MADMAN'), [[MEET, 2, -5]]); assert.deepEqual(inside('CRAZED_SHOPKEEPER_NPC'), [], 'he has been met'); assert.deepEqual(inside('CHAIR'), []);
    gameState.milestones = []; assert.deepEqual(inside('CRAZED_SHOPKEEPER_NPC'), [[MEET, 2, -5]]);
    w.neighborHouse1 = w.neighborHouse2 = null;
    on('shackled_return');
    assert.deepEqual([questTarget(wm).label, questTarget(wm).col], ['Go back to the hooded man', 120]);
    // his camp, then, the way in chosen, the gate (or the breach in the wall), and once past it the mansion
    w.paludis = '200,60'; const town = paludisPlan(), here = (...a) => { gameState.milestones = a; const t = questTarget(wm); return [t.col, t.row]; }, me = { ...gameState.player };
    on('shackled_altar'); assert.deepEqual(here('stranger_to_altar'), town.tentDoor);
    on('shackled8'); assert.deepEqual(here('stranger_to_altar'), town.tentDoor, 'nothing chosen yet');
    assert.deepEqual(here('stranger_to_altar', 'paludis_storm'), town.gateway); assert.deepEqual(here('stranger_to_altar', 'paludis_sneak'), town.gateway);
    on('paludis_survivors'); assert.deepEqual(here('stranger_to_altar', 'paludis_search'), town.gateway, 'the houses: in by the gate');
    Object.assign(gameState.player, { col: 200, row: 85 }); assert.ok(town.houseDoors.map(String).includes(String(here('stranger_to_altar', 'paludis_search'))), 'the nearest house not searched');
    assert.deepEqual(here('stranger_to_altar', 'paludis_search', ...[1, 2, 3, 4, 5, 6].map((n) => `paludis_letter_${n}`)), town.meetAt, 'all read: to him, in the street');
    on('shackled8'); assert.deepEqual(here('stranger_to_altar', 'paludis_storm'), town.mansionDoor); assert.ok(town.cellarDoors.map(String).includes(String(here('stranger_to_altar', 'paludis_sneak'))), 'one of the houses with the cellar'); Object.assign(gameState.player, me);
    w.paludis = null;
    gameState.milestones = ['stranger_to_altar', 'darius_slain']; on('shackled_sands');
    const fort = questTarget(wm);
    assert.equal(biome(fort), 'DESERT');
    assert.ok(fort.row - m.y > 1200, 'far to the south');
    w.strangerDesertHome = '-900_1800';
    assert.deepEqual([questTarget(wm).col, questTarget(wm).row], [-900, 1800]);
    w.mentorasCamp = '50,-900'; on('mentoras_camp');
    assert.deepEqual([questTarget(wm).label, questTarget(wm).col, questTarget(wm).row], ["Find Mentoras's camp", 50, -900]);
    // two at once: the one further on in the story
    quiet(() => QuestModel.startQuest(gameState, 'shackled_sands'));
    assert.equal(questTarget(wm).questId, 'mentoras_camp');
    w.isInterior = true;
    assert.equal(questTarget(wm), null, 'indoors there is no marker, but for whoever in the house is meant');
    w.isInterior = false;
});

test('a side quest that leads somewhere has its marker too, beside the main story\'s; one that leads nowhere has none', () => {
    const wm = world(777), w = gameState.world, m = wm.terrain.map.centre, start = (id) => quiet(() => QuestModel.startQuest(gameState, id));
    const seen = () => questTargets(wm).map((t) => [t.questId, t.label, t.col, t.row]);
    const done = (id) => { gameState.quests.active[id].progress = Object.fromEntries(QuestDefinitions[id].objectives.map((o) => [o.id, o.amount || 1])); };
    // the shopkeeper's brother: the nearest carriage to the workshop (looked for a little at a time), the next one once that is emptied, and back to him
    gameState.quests = { active: {}, completed: [], trackedIds: [] };
    { const [c, r] = wm.terrain._naturalBiomeAt ? (() => { on('shackled_stranger'); const t = questTarget(wm); return [t.col, t.row]; })() : [0, 0];
        w.strangerHome = `${c}_${r}`; gameState.quests = { active: {}, completed: [], trackedIds: [] }; start('shopkeepers_brother');
        const search = () => { for (let i = 0; i < 3000; i++) { const s = seen(); if (s.length) return s[0]; } return null; };
        const first = search(); assert.ok(first, 'there is one'); assert.equal(first[1], 'Find the brother\'s carriage'); assert.ok(Math.hypot(first[2] - c, first[3] - r) < 500);
        quiet(() => wm.ensureChunkLoaded(first[2], first[3])); assert.equal(wm.getObject(first[2], first[3]).id, 'RUINED_CARRIAGE', 'and it stands there');
        w.changes[`${first[2]},${first[3]}`] = 'RUINED_CARRIAGE_LOOTED'; const second = search(); assert.ok(second && (second[2] !== first[2] || second[3] !== first[3]), 'the next one');
        done('shopkeepers_brother'); assert.deepEqual(seen()[0].slice(0, 2), ['shopkeepers_brother', 'Return to the Crazed Shopkeeper']);
        gameState.quests = { active: {}, completed: [], trackedIds: [] }; }
    for (const id of SIDE_LINE) assert.ok(QuestDefinitions[id] && !MAIN_LINE.includes(id), id);
    Object.assign(w, { strangerHome: '120_-40', amputatorGraveyard: '10,20', amputatorQuarry: '60,80', nikoliCampfire: '5,-700', kagerouBones: `${m.x},${m.y + 1700}` });
    on('shackled_stranger'); start('amputators_trial'); start('bg_ranger_1');
    assert.deepEqual(seen(), [['shackled_stranger', 'Find someone who can help', 120, -40], ['amputators_trial', 'Put Surgeon Garrick to rest', 60, 80]]);
    done('amputators_trial');
    assert.deepEqual(seen()[1], ['amputators_trial', returnText(QuestDefinitions.amputators_trial), 10, 20], 'then back to Osric');
    on('panzerian_war_beast'); assert.deepEqual(seen(), [], 'its tracks are met anywhere');
    done('panzerian_war_beast'); assert.deepEqual(seen().map((t) => t.slice(2)), [[5, -700]]);
    // the castle in the sand: where one rises
    on('kagerou_castle');
    const [castle] = questTargets(wm);
    assert.equal(castle.label, 'Enter the Sand Castle in a sandstorm');
    assert.equal(wm.terrain._naturalBiomeAt(castle.col, castle.row).id, 'DESERT');
    let found = false;
    for (let r = castle.row - 12; r <= castle.row + 12 && !found; r++) for (let c = castle.col - 12; c <= castle.col + 12 && !found; c++) found = wm._clearedSiteAt(c, r) === 'SAND_CASTLE';
    assert.ok(found, 'the castle stands there');
    done('kagerou_castle'); start('kagerou_stalkers'); done('kagerou_stalkers');
    assert.equal(seen().length, 1, 'both handed in at the same place: one marker');
});

test('the marker says what the quest says: the next thing it asks for, as the tracker and the journal word it', () => {
    const wm = world(777), w = gameState.world;
    Object.assign(w, { strangerHome: '1_1', paludis: '2,2', strangerDesertHome: '3_3', mentorasCamp: '4,4', outpostHatch: '5_5', strangerGrave: '6_6', jaegerCatacomb: '7_7' });
    let shown = 0;
    for (const id of MAIN_LINE) {
        on(id);
        const def = QuestDefinitions[id], quest = gameState.quests.active[id];
        if (id === 'codey3') quest.krakenAt = '8_8';
        for (const o of def.objectives) {
            const t = questTarget(wm);
            if (t && (quest.progress[o.id] || 0) < (o.amount || 1)) {
                shown++;
                if (['shackled7', 'codey3'].includes(id)) assert.ok(def.objectives.some((q) => objectiveText(q) === t.label), `${id}: "${t.label}"`);   // (the place of one objective alone)
                else assert.equal(t.label, objectiveText(o), id);
            }
            quest.progress[o.id] = o.amount || 1;
        }
        const t = questTarget(wm);
        if (def.turnIn && t) assert.equal(t.label, returnText(def), id);
    }
    assert.ok(shown > 20, `${shown}`);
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

test('every status has an icon of its own, 32 px: the size it is shown at (tools/art/statusIcons.py)', () => {
    const order = fs.readFileSync(new URL('../../tools/art/statusIcons.py', import.meta.url), 'utf8').match(/ORDER = '''([^']+)'''/)[1].split(/\s+/), seen = new Set();
    for (const [id, s] of Object.entries(StatusEffectDefinitions)) {
        assert.equal(order[s.icon.row * 8 + s.icon.col], id, `${id}: its own cell`);
        seen.add(id);
    }
    assert.deepEqual([...seen].sort(), [...order].sort());
    const png = fs.readFileSync(new URL('../../frontend/src/assets/icons/status_effects.png', import.meta.url));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [256, Math.ceil(order.length / 8) * 32]);
});

test('people and beasts are drawn at twice their size in an encounter, a chest at its own', () => {
    assert.equal(pictureScale({ sheet: 'madman', size: 128 }), 2);
    assert.equal(pictureScale({ sheet: 'encounter_ruined_carriage', col: 0, row: 0 }), 2, 'the carriage');
    assert.equal(pictureScale({ sheet: 'poses_carriage', col: 6, row: 0 }), 2, 'its seat');
    assert.equal(pictureScale({ sheet: 'poses_carriage', col: 2, row: 0 }), 1, 'the ring');
});
