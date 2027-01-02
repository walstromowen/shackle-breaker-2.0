// backend/test/heroes.test.js: `npm test`. Act 3: the stories of Mentoras, Nikolai and Jaeger come together (story/heroes.js). What the player told the
// two brothers decides it: friends (Nikolai, or neither), pursuer (Jaeger), brothers (both). Mentoras never dies and never blames the player;
// nobody vanishes in front of the player; each player's story is their own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { heroesOutcome, movedNorth, snowHouseResidents, catacombResidents, mentorasTaken } from '../../shared/story/heroes.js';
import { ActSystem } from '../../shared/story/actSystem.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';
import { ENTITY_DEFINITIONS as ENT } from '../../shared/characters/entityDefinitions.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { AbilityDefinitions as A } from '../../shared/abilities/abilityDefinitions.js';
import { QuestDefinitions as Q } from '../../shared/story/questDefinitions.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { VOICED, linesOf } from '../../shared/story/voiceLines.js';
import { WorldManager } from '../../shared/world/worldManager.js';

const DESERT_DONE = ['shackled_stranger', 'shackled1', 'shackled2', 'shackled3', 'shackled7', 'shackled8', 'codey_cape', 'codey1', 'codey3'];
const story = (milestones = [], { completed = DESERT_DONE, active = {} } = {}) => {
    gameState.milestones = ['darius_slain', 'kraken_slain', ...milestones];
    gameState.quests = { active: { ...active }, completed: completed.slice(), trackedIds: [] };
};
const results = (enc, id) => E[enc].stages[id].decisions.flatMap(d => (d.outcomes || []).flatMap(o => o.results));
const nexts = (enc, id) => results(enc, id).filter(r => r.type === 'ADVANCE_STAGE').map(r => r.payload.stageId);

test('act 3 begins when the Dry Kraken dies, and keeps act 2\'s world', () => {
    assert.ok(results('codey_freed', 'sinks').some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'kraken_slain'));
    gameState.milestones = ['darius_slain', 'kraken_slain'];
    assert.equal(ActSystem.getAct(), 3);
    assert.ok(!ActSystem.getActDefinition().bloodMoon, 'no blood moon yet (it waits for a later act)');
    gameState.milestones = [];
});

test('the three outcomes follow who was told (neither told is "friends" too); Jaeger never met counts as not told', () => {
    story([]); assert.equal(heroesOutcome(), 'friends', 'Nikolai finds Mentoras on his own');
    story(['nikoli_told']); assert.equal(heroesOutcome(), 'friends');
    story(['jaeger_told']); assert.equal(heroesOutcome(), 'pursuer');
    story(['nikoli_told', 'jaeger_told']); assert.equal(heroesOutcome(), 'brothers');
    story([], { completed: DESERT_DONE.slice(0, -1) });
    assert.equal(movedNorth(), false, 'not before Codey is brought back');
});

test('who is in the snowy house, outcome by outcome; Mentoras is always there unless Jaeger holds him, and is never killed', () => {
    story([]); assert.deepEqual(snowHouseResidents(), ['NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC'], 'neither told: Nikolai there all the same');
    story(['nikoli_told']); assert.deepEqual(snowHouseResidents(), ['NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC']);
    story(['nikoli_told', 'friends_met']); assert.deepEqual(snowHouseResidents(), ['NIKOLI_NPC', 'HOODED_STRANGER_NPC', 'CODEY_NPC']);
    story(['nikoli_told', 'jaeger_told']); assert.deepEqual(snowHouseResidents(), ['NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC']);
    story(['jaeger_told']); assert.deepEqual(snowHouseResidents(), ['CODEY_NPC_WOUNDED']); assert.equal(mentorasTaken(), true);
    story(['jaeger_told', 'jaeger_met', 'mentoras_taken']);   // the wrecked house found (by anyone in this world)
    assert.deepEqual(catacombResidents(), ['JAEGER_CAPTOR', 'MENTORAS_CHAINED'], 'Jaeger holds him in the catacombs');
    story(['jaeger_told', 'jaeger_met', 'pursuer_done'], { completed: [...DESERT_DONE, 'the_pursuer'] });
    assert.deepEqual(snowHouseResidents(), ['NIKOLI_NPC', 'HOODED_STRANGER_NPC', 'CODEY_NPC'], 'freed, he is back, and Nikolai with him (he tracked Jaeger to the camp)');
    assert.deepEqual(catacombResidents(), []);
});

test('the workshops: the camp\'s tent takes them in, the desert workshop keeps only the mark on the anvil, the old one empties', () => {
    resetWorldForNewGame();
    const w = gameState.world;
    w.strangerHome = '1_1'; w.strangerDesertHome = '2_2'; w.mentorasCamp = '3,3';
    story(['nikoli_told']);
    assert.equal(InteriorFactory.workshopResident('1_1', 'PLAINS'), null, 'Nikolai has gone north from the old workshop');
    assert.equal(InteriorFactory.workshopResident('2_2', 'DESERT'), 'STRANGER_MARK');
    assert.deepEqual(InteriorFactory.workshopResident('3_3', 'SNOWY_MOUNTAINS', 'TENT_WORKSHOP_SNOW'), ['NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC']);
    assert.equal(InteriorFactory.workshopResident('4_4', 'SNOWY_MOUNTAINS'), null, 'no snowy house of their own any more: only the camp');
    assert.equal(w.strangerSnowHome, null);
    // all three really stand in the tent
    const house = InteriorFactory.create(9, 'TENT_WORKSHOP_SNOW', '3_3');
    const found = [];
    for (let r = house.bounds.minR; r <= house.bounds.maxR; r++) for (let c = house.bounds.minC; c <= house.bounds.maxC; c++) {
        const id = house.getObjectIdAt(c, r); if (['NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC'].includes(id)) found.push(id);
    }
    assert.deepEqual(found.sort(), ['CODEY_NPC', 'HOODED_STRANGER_NPC', 'NIKOLI_NPC_REUNION']);
    // before Codey is back, the desert still has Mentoras; once the kraken is dead, Codey too, the two face to face
    story(['nikoli_told'], { completed: DESERT_DONE.slice(0, -1) });
    assert.deepEqual(InteriorFactory.workshopResident('2_2', 'DESERT'), ['HOODED_STRANGER_NPC_LEFT', 'CODEY_NPC_RIGHT']);
    assert.equal(M.HOODED_STRANGER_NPC_LEFT.character.facing, 'LEFT');
    assert.equal(M.CODEY_NPC_RIGHT.character.facing, 'RIGHT');
    assert.equal(M.CODEY_NPC_RIGHT.interaction.id, 'codey');
    assert.equal(E.codey.initialStage(), 'standoff');
    const tent = InteriorFactory.create(9, 'TENT_WORKSHOP', '2_2');
    const at = {};
    for (let r = tent.bounds.minR; r <= tent.bounds.maxR; r++) for (let c = tent.bounds.minC; c <= tent.bounds.maxC; c++) {
        const id = tent.getObjectIdAt(c, r); if (id === 'HOODED_STRANGER_NPC_LEFT' || id === 'CODEY_NPC_RIGHT') at[id] = c;
    }
    assert.ok(at.HOODED_STRANGER_NPC_LEFT > at.CODEY_NPC_RIGHT, 'Mentoras on the right facing left, Codey on the left facing right');
    gameState.milestones = ['darius_slain'];
    assert.equal(InteriorFactory.workshopResident('2_2', 'DESERT'), 'HOODED_STRANGER_NPC', 'alone before the kraken dies');
    resetWorldForNewGame();
});

test('act 4: Nikolai leaves his campfire for Mentoras\'s camp, told or not; only in "pursuer" does he stay by his fire', () => {
    gameState.world.nikoliCampfire = '40,60'; gameState.world.isInterior = false;
    const at = () => WorldManager.prototype._storyObjects.call({}).get('40,59');
    story(['nikoli_met']); assert.equal(at(), undefined, 'neither told: gone to the camp');
    story(['nikoli_met', 'jaeger_told']); assert.equal(at(), 'NIKOLI_NPC', 'pursuer: Nikolai, never told, still waits by his fire');
    story(['nikoli_met'], { completed: DESERT_DONE.slice(0, -1) }); assert.equal(at(), 'NIKOLI_NPC', 'before act 4 moves them north, by his fire');
    gameState.world.nikoliCampfire = null; gameState.milestones = [];
});

test('no Brother\'s Sword, and nothing says Nikolai died', () => {
    assert.equal(I.brothers_sword, undefined);
    assert.equal(A.last_watch, undefined);
    assert.equal(E.brothers_sword, undefined);
    assert.equal(M.BROTHERS_SWORD, undefined);
    for (const id of ['sword', 'sword_2', 'sword_3']) assert.equal(E.hooded_stranger.stages[id], undefined);
    assert.ok(!JSON.stringify(E.hooded_stranger.stages).includes('brothers_sword'));
});

test('neither told: Nikolai meets them at the camp all the same, but has no Insight of Ice for the player; told, he thanks them with one', () => {
    const path = (milestones) => {
        story(milestones);
        const ok = (d) => (d.conditions || []).every(c => c.type === 'has_milestone' ? gameState.milestones.includes(c.id) : c.type === 'lacks_milestone' ? !gameState.milestones.includes(c.id) : true);
        const seen = []; let id = E.nikoli.initialStage();
        while (id && !seen.includes(id)) {
            seen.push(id);
            const d = E.nikoli.stages[id].decisions.find(ok);
            const rs = d.outcomes.flatMap(o => o.results);
            for (const r of rs) if (r.type === 'GRANT_MILESTONE') gameState.milestones.push(r.payload.id);
            id = (rs.find(r => r.type === 'ADVANCE_STAGE') || {}).payload?.stageId;
            if (!id) return { seen, rs };
        }
        return { seen, rs: [] };
    };
    const gifts = (p) => p.seen.flatMap(s => results('nikoli', s)).filter(r => r.type === 'GIVE_ITEM' && r.payload.itemId === 'insight_of_ice');
    const told = path(['nikoli_met', 'nikoli_told']);
    assert.ok(told.seen.includes('reunion_4') && told.seen.includes('reunion_7'));
    assert.ok(told.rs.some(r => r.type === 'GIVE_ITEM' && r.payload.itemId === 'insight_of_ice'));
    const untold = path(['nikoli_met']);
    assert.ok(untold.seen.includes('reunion_4u') && untold.seen.includes('reunion_7u') && !untold.seen.includes('reunion_7'));
    assert.ok(!untold.rs.some(r => r.type === 'GIVE_ITEM'), 'nothing for the player');
    assert.ok(gameState.milestones.includes('friends_met'));
    const stranger = path([]);
    assert.ok(stranger.seen.includes('reunion_2n'), 'never met by his fire: he introduces himself');
    assert.ok(gameState.milestones.includes('nikoli_met'));
    story(['nikoli_met', 'friends_met']); assert.equal(E.nikoli.initialStage(), 'friends_after');
    gameState.milestones = [];
});

test('pursuer: Codey, wounded, starts the quest; Jaeger, beaten in the catacombs, flees as the scene tells it; Mentoras thanks you and never blames you', () => {
    assert.ok(results('codey', 'taken_3').some(r => r.type === 'START_QUEST' && r.payload.questId === 'the_pursuer'));
    assert.equal(Q.the_pursuer.objectives[0].targetId, 'JAEGER_BOSS');
    const fight = results('pursuer', 'captive_4').find(r => r.type === 'START_BATTLE');
    assert.deepEqual(fight.payload.enemies, ['JAEGER_BOSS']);
    assert.equal(fight.payload.afterVictory.encounterId, 'pursuer_won');
    assert.ok(results('pursuer_won', 'fled').some(r => r.type === 'REMOVE_STORY_NPC' && r.payload.objectId === 'JAEGER_CAPTOR'), 'he leaves as the scene says he does');
    const thanks = Object.values(E.pursuer_won.stages).map(s => s.text).join(' ');
    assert.match(thanks, /Thank you/);
    assert.doesNotMatch(thanks + JSON.stringify(E.hooded_stranger.stages.rescued_m), /told him|your fault|blame/i, 'he never blames the player');
    assert.ok(ENT.JAEGER_BOSS.tags.includes('BOSS'));
});

test('brothers: Jaeger walks in, the player and Nikolai fight him, he flees; then the old friends travel together', () => {
    const fight = results('nikoli', 'brothers_j2').find(r => r.type === 'START_BATTLE');
    assert.deepEqual(fight.payload.allies, [{ id: 'NIKOLI' }], 'Nikolai fights beside the player');
    assert.equal(fight.payload.afterVictory.encounterId, 'brothers_won');
    assert.ok(results('brothers_won', 'won_6').some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'brothers_done'));
    assert.match(E.brothers_won.stages.won_m1.text, /We leave at first light\. Both of us\./);
    // friends: the reunion, no fight
    const reunion = []; let id = 'reunion';
    while (id) { reunion.push(id); id = nexts('nikoli', id)[0]; }
    assert.ok(!reunion.some(s => results('nikoli', s).some(r => r.type === 'START_BATTLE')), 'Old Friends has no fight');
    assert.ok(results('nikoli', 'reunion_7').some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'friends_met'));
});

test('nobody vanishes: no scene takes a character off the map without the scene saying they leave', () => {
    for (const id of ['codey', 'stranger_mark', 'pursuer', 'pursuer_won', 'brothers_won', 'nikoli', 'hooded_stranger', 'jaeger']) {
        for (const [sid, s] of Object.entries(E[id].stages)) for (const r of results(id, sid)) {
            assert.ok(!['DESTROY_OBJECT', 'UNPLACE_OBJECT'].includes(r.type) || id === 'nikoli', `${id}.${sid}: ${r.type}`);
            // (the madmen of the first meeting are dead, and lie where they fell: cast `lies`)
            if (r.type === 'REMOVE_STORY_NPC') assert.ok(Object.values(E[id].cast).some((c) => c.lies && (c.find || []).includes(r.payload.objectId)) || /gone/i.test(s.text) || (s.play || []).some(([, , verb, to]) => ['walk', 'run', 'back'].includes(verb) && ['off', 'door'].includes(to)), `${id}.${sid}: the scene shows it`);
        }
    }
});

test('the assets: Codey on the male nightblade\'s sheets; every voiced line has a voice', () => {
    assert.equal(ENT.CODEY.spriteOverworld, 'nightbladeHeroSprite');
    assert.equal(ENT.CODEY.spritePortrait, 'nightbladeHeroPortrait');
    for (const id of ['CODEY_NPC', 'CODEY_NPC_WOUNDED', 'NIKOLI_NPC_REUNION', 'JAEGER_CAPTOR', 'MENTORAS_CHAINED', 'STRANGER_MARK']) {
        assert.ok(M[id], id);
        assert.ok(E[M[id].interaction.id], `${id}: its scene exists`);
    }
    const voices = JSON.parse(fs.readFileSync(new URL('../../tools/voice/voices.json', import.meta.url), 'utf8')).voices;
    for (const id of Object.keys(VOICED)) for (const l of linesOf(id, E[id])) assert.ok(voices[l.speaker], `${id}.${l.stageId}: ${l.speaker}`);
});

test('act 2: his old workshop holds Nikolai if he was told, else nothing (he left no word); Nikolai gone once he has gone north', () => {
    resetWorldForNewGame();
    gameState.world.strangerHome = '1_1';
    story([]);
    gameState.milestones = ['darius_slain'];   // act 2, Codey not yet found
    assert.equal(InteriorFactory.workshopResident('1_1', 'PLAINS'), null, 'no Nikolai: an empty workshop, no note');
    assert.ok(!E.stranger_note, 'the note is gone');
    gameState.milestones = ['darius_slain', 'nikoli_told'];
    assert.equal(InteriorFactory.workshopResident('1_1', 'PLAINS'), 'NIKOLI_NPC', 'Nikolai tells it instead');
    gameState.milestones = ['darius_slain', 'kraken_slain', 'codey_back'];
    assert.equal(InteriorFactory.workshopResident('1_1', 'PLAINS'), null, 'gone north: nothing left there');
    assert.match(E.nikoli.stages.workshop_2.text, /desert/i);
});

test('in the camp tent, everyone can be walked up to and spoken to: no barrel or crate ever boxes Mentoras, Codey or Nikolai in', async () => {
    const { CraftingHouseGenerator } = await import('../../shared/world/generators/craftingHouseGenerator.js');
    const { INTERIOR_DEFINITIONS } = await import('../../shared/world/interiorDefinitions.js');
    for (const ids of [['NIKOLI_NPC', 'HOODED_STRANGER_NPC', 'CODEY_NPC'], ['NIKOLI_NPC_REUNION', 'HOODED_STRANGER_NPC', 'CODEY_NPC']]) {
        for (let i = 0; i < 200; i++) {
            const id = `${i * 7 - 500}_${i * 3 + 11}`;
            const g = new CraftingHouseGenerator(1000 + i, 'TENT_WORKSHOP_SNOW', { ...INTERIOR_DEFINITIONS.TENT_WORKSHOP_SNOW, questGiver: ids }, id);
            const F = g.furniture, s = g.getEntrySpawnPoint();
            const open = (c, r) => F.walk(c, r) && !F.solid.has(c + ',' + r);
            const seen = new Set([s.col + ',' + s.row]), q = [[s.col, s.row]];
            while (q.length) {
                const [c, r] = q.pop();
                for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const key = (c + dc) + ',' + (r + dr); if (!seen.has(key) && open(c + dc, r + dr)) { seen.add(key); q.push([c + dc, r + dr]); } }
            }
            for (const who of ids) {
                const at = [...F.items].find(([, v]) => v === who);
                assert.ok(at, `${id}: ${who} is there`);
                const [c, r] = at[0].split(',').map(Number);
                assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => seen.has((c + dc) + ',' + (r + dr))), `${id}: ${who} can be reached from the door`);
            }
        }
    }
});
