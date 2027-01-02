// backend/test/mainquest.test.js: `npm test`. The main questline never leaves the journal empty: from "find someone who can help" to Mentoras's
// camp in the snow, there is always a step of it active, and after the Arc Knight that step is to find the hooded man, not to kill Darius.
// Nor does it pause: nothing is collected from the journal. Each step is handed in to someone in person, or finishes by itself and gives the next.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { QuestDefinitions as Q } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { QuestSystem, settleQuests } from '../../shared/story/questSystem.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { ActSystem } from '../../shared/story/actSystem.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const S = encounterDefinitions.hooded_stranger;
const K = encounterDefinitions.arc_knight;
const MAIN = new Set(['shackled_stranger', 'stranger_garb_iron', 'stranger_garb_cloth', 'stranger_garb_leather', 'shackled1', 'shackled_return', 'shackled3', 'shackled7',
    'shackled_knight', 'shackled_altar', 'paludis_survivors', 'shackled8', 'nikolai_camp', 'frozen_towns', 'shackled_sands', 'codey_cape', 'codey1', 'codey3', 'mentoras_camp']);
const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const model = { context: {}, instanceId: 'main' };
const run = (enc, stageId, i = 0) => quiet(() => EncounterLogic.resolveResults(enc.stages[stageId].decisions[i].outcomes[0].results, model, null));
const finish = (id) => { for (const o of Q[id].objectives) QuestModel.updateProgress(gameState, id, o.id, o.amount || 1); };
const active = () => Object.keys(gameState.quests.active);
// milestones, the world's story flags with them (story/worldStory.js keeps those in world.changes)
const milestones = (list) => { gameState.milestones = list.slice(); gameState.world.changes = {}; };
const onMain = (where) => assert.ok(active().some(id => MAIN.has(id)), `${where}: a step of the main quest is in the journal (active: ${active().join(', ') || 'none'})`);

test('walking the main questline, the journal always holds a step of it', () => {
    QuestSystem.init();
    milestones([]);
    gameState.quests = { active: {}, completed: [], trackedIds: [] };
    gameState.party.members = [];
    QuestModel.startQuest(gameState, 'shackled_stranger');
    onMain('a new game');
    run(S, 'meet_5', 0);
    onMain('the chest piece given');
    finish('stranger_garb_iron');
    assert.equal(Q.stranger_garb_iron.turnIn, 'HOODED_STRANGER', 'shown to him, not collected in the journal (which would leave it empty)');
    assert.equal(S.initialStage(), 'offer_shackled1');
    run(S, 'offer_shackled1'); run(S, 'give_shackled1');
    onMain('the neighbours');
    finish('shackled1');
    assert.deepEqual(quiet(() => settleQuests(gameState)), [{ questId: 'shackled1', started: ['shackled_return'] }], 'all three met: back to him, at once');
    onMain('the neighbours met');
    assert.equal(S.initialStage(), 'turnin_shackled_return'); run(S, 'turnin_shackled_return'); run(S, 'give_shackled3');
    onMain('the magic addicts');
    finish('shackled3');
    assert.deepEqual(quiet(() => settleQuests(gameState)), [], 'the orders are shown to him');
    onMain('the orders found');
    assert.equal(S.initialStage(), 'turnin_shackled3');
    run(S, 'turnin_shackled3');
    assert.ok(gameState.quests.active.shackled_knight, 'the knight at the gate is the next step');
    onMain('the knight at the gate');
    assert.equal(S.initialStage(), 'knight_waits');
    // the fight won: the scene after it
    run(K, 'fallen_2');
    run(K, 'fallen_m4');
    assert.ok(gameState.quests.completed.includes('shackled_knight'));
    assert.ok(gameState.quests.active.shackled_altar, 'after the knight: find the hooded man');
    assert.ok(!gameState.quests.active.shackled8, 'not straight on to Darius');
    onMain('after the knight');
    assert.equal(S.initialStage(), 'camp_meet', 'found in his camp');
    run(S, 'camp_ask_2');
    assert.ok(gameState.quests.completed.includes('shackled_altar'));
    assert.ok(gameState.quests.active.paludis_survivors && !gameState.quests.active.shackled8, 'the houses first');
    onMain('the quiet houses'); assert.equal(S.initialStage(), 'quiet_waiting');
    for (let n = 1; n <= 6; n++) { assert.equal(encounterDefinitions.paludis_letter.initialStage(), `letter_${n}`); run(encounterDefinitions.paludis_letter, `letter_${n}`); }
    assert.ok(Object.values(gameState.quests.active.paludis_survivors.progress).every((n) => n >= 6), 'all six read'); onMain('the letters read');
    assert.equal(S.initialStage(), 'quiet_met');
    run(S, 'quiet_choice');
    assert.equal(S.initialStage(), 'camp_go');
    assert.ok(gameState.quests.completed.includes('paludis_survivors'));
    assert.ok(gameState.quests.active.shackled8, 'the way in chosen: he gives Darius');
    onMain('Darius');
    finish('shackled8');
    // the scene after the fight (A Dark Truth): act 2, Darius handed in and the next step given at once
    run(encounterDefinitions.act_two, 'parted');
    assert.equal(ActSystem.getAct(), 2, 'Darius dead: act 2');
    assert.ok(gameState.quests.completed.includes('shackled8'), 'Darius: nothing to collect in the journal');
    assert.ok(gameState.quests.active.nikolai_camp && !gameState.quests.active.shackled_sands, 'north, to look for Nikolai');
    assert.ok(!gameState.quests.active.act2_red_moon);
    onMain('Darius dead, on the way to Nikolai\'s camp');
    run(encounterDefinitions.nikolai_camp, 'turn'); run(encounterDefinitions.nikolai_camp_won, 'still'); run(encounterDefinitions.nikolai_hunters, 'ahead');
    assert.deepEqual(quiet(() => settleQuests(gameState)), [{ questId: 'nikolai_camp', started: ['frozen_towns'] }], 'the order read: done by itself, and on to the three towns');
    onMain('on the road through the frozen towns');
    for (const id of ['holzheim', 'aschfeld', 'hohenfest']) run(encounterDefinitions[id], { holzheim: 'tracks', aschfeld: 'soup', hohenfest: 'ahead' }[id]);
    assert.deepEqual(quiet(() => settleQuests(gameState)), [{ questId: 'frozen_towns', started: ['road_outpost'] }], 'the three signs read: done by itself, and on to the outpost');
    // the one trip, with Mentoras: the outpost, Nikolai freed in the halls, his brother on the bridge, the Maulwurf awake
    onMain('before the outpost');
    run(encounterDefinitions.north_breach, 'breach_m1'); run(encounterDefinitions.north_beast, 'quiet'); run(encounterDefinitions.north_taken, 'collar_m1'); run(encounterDefinitions.halls_hatch, 'north_key_m1');
    assert.deepEqual(quiet(() => settleQuests(gameState)), [{ questId: 'road_outpost', started: ['road_halls'] }]);
    onMain('in the halls');
    run(encounterDefinitions.north_landing, 'street_m2'); run(encounterDefinitions.north_cage_won, 'heart_n2');
    run(encounterDefinitions.great_forge_won, 'coal'); run(encounterDefinitions.halls_cistern_won, 'folds');
    assert.deepEqual(quiet(() => settleQuests(gameState)), [], 'the valves are still to open');
    quiet(() => EncounterLogic.resolveResults([{ type: 'GRANT_MILESTONE', payload: { id: 'halls_gate_open' } }], model, null));
    assert.deepEqual(quiet(() => settleQuests(gameState)), [{ questId: 'road_halls', started: ['road_maulwurf'] }]);
    onMain('before the bridge');
    run(encounterDefinitions.north_bridge_won, 'stands'); run(encounterDefinitions.maulwurf, 'north_found_n1'); run(encounterDefinitions.maulwurf, 'north_awake_m2');
    assert.deepEqual(quiet(() => settleQuests(gameState)), [{ questId: 'road_maulwurf', started: [] }], 'the machine awake (the story stops here for now)');
    // the old road: a save that had gone on to the desert before Mentoras parted ways with the player
    milestones(['arc_knight_slain', 'stranger_to_altar', 'gwen_letter', 'darius_slain']);
    gameState.quests = { active: {}, completed: gameState.quests.completed.filter((id) => id !== 'nikolai_camp' && id !== 'frozen_towns'), trackedIds: [] };
    QuestModel.startQuest(gameState, 'shackled_sands');
    assert.match(Q.shackled_sands.description, /desert/, 'the journal says where to find him');
    onMain('Darius dead, on the way to the sands');
    assert.equal(S.initialStage(), 'sands_meet');
    run(S, 'sands_meet');
    assert.ok(gameState.quests.completed.includes('shackled_sands'));
    run(S, 'desert_meet_4', 0);
    onMain('the tracks');
    for (const [id, give] of [['codey_cape', 'give_codey1'], ['codey1', 'give_codey3']]) {
        finish(id); run(S, `turnin_${id}`); run(S, give);
        onMain(id);
    }
    finish('codey3'); run(S, 'turnin_codey3'); run(S, 'codey_back_5');
    assert.ok(gameState.quests.active.mentoras_camp, 'sent to his camp: "Look for the Fire"');
    assert.ok(Q.mentoras_camp.objectives.some(o => o.type === 'milestone' && o.targetId === 'camp_reached'));
    ActSystem.grantMilestone('kraken_slain');
    assert.equal(ActSystem.getAct(), 3, 'the Kraken dead: act 3');
});

test('nothing on the main questline waits to be collected in the journal: every step is handed in to someone, or finishes by itself', () => {
    for (const id of MAIN) assert.ok(Q[id].turnIn || Q[id].autoComplete, `${id}: handed in in person or finishes by itself`);
    for (const id of ['shackled1', 'shackled8']) assert.ok(Q[id].autoComplete && Q[id].rewards.quests.length, `${id}: finishes by itself and gives the next step`);
});

test('Darius killed and the scene after it skipped (an old save): back on the map, the step finishes by itself and Nikolai\'s camp is next', () => {
    milestones([]);
    gameState.quests = { active: {}, completed: ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7', 'shackled_knight', 'shackled_altar'], trackedIds: [] };
    QuestModel.startQuest(gameState, 'shackled8');
    assert.deepEqual(quiet(() => settleQuests(gameState)), [], 'not before Darius is dead');
    finish('shackled8');
    assert.deepEqual(quiet(() => settleQuests(gameState)), [{ questId: 'shackled8', started: ['nikolai_camp'] }]);
    assert.equal(ActSystem.owesDarkTruth(gameState), true, 'the scene still plays on the map');
    run(encounterDefinitions.act_two, 'parted');
    assert.deepEqual(active(), ['nikolai_camp'], 'and does not give anything twice');
    assert.ok(ActSystem.hasMilestone('darius_slain'));
    // a quest that finishes by itself, but is not done: left alone
    gameState.quests = { active: {}, completed: [], trackedIds: [] };
    QuestModel.startQuest(gameState, 'mentoras_camp');
    assert.deepEqual(quiet(() => settleQuests(gameState)), []);
    ActSystem.grantMilestone('camp_reached'); QuestModel.noteMilestone(gameState, 'camp_reached');   // (as WorldManager does on entering the camp's tent)
    assert.deepEqual(quiet(() => settleQuests(gameState)), [], 'reached, but what waits in the tent not yet heard');
    ActSystem.grantMilestone('camp_heard'); QuestModel.noteMilestone(gameState, 'camp_heard');   // (the scene in the tent: heroes.js, nikoli.js)
    assert.deepEqual(quiet(() => settleQuests(gameState)).map(s => s.questId), ['mentoras_camp']);
});

test('the knight\'s and the altar\'s steps are skipped by a save already on Darius or past him', () => {
    milestones(['arc_knight_roused']);
    gameState.quests = { active: {}, completed: ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7'], trackedIds: [] };
    assert.equal(S.initialStage(), 'knight_waits', 'the stone handed in before the step existed: the knight waits');
    run(S, 'knight_waits');
    assert.ok(gameState.quests.active.shackled_knight, 'and "he is still out there" gives the step');
    gameState.quests = { active: {}, completed: ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7'], trackedIds: [] };
    QuestModel.startQuest(gameState, 'shackled8');
    milestones(['arc_knight_slain', 'stranger_to_altar']);
    assert.equal(S.initialStage(), 'camp_meet', 'already on Darius: how to get to him');
    milestones(['arc_knight_slain', 'stranger_to_altar', 'paludis_search']);
    assert.equal(S.initialStage(), 'quiet_waiting', 'asked to search the houses');
    milestones(['arc_knight_slain', 'stranger_to_altar', 'paludis_sneak']);
    assert.equal(S.initialStage(), 'camp_go', 'the way in chosen: only the reminder');
    milestones(['arc_knight_slain']);
    assert.equal(S.initialStage(), 'offer_shackled8', 'on Darius from before there was a camp: sent there first');
    milestones(['arc_knight_slain']);
    gameState.quests = { active: {}, completed: ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7'], trackedIds: [] };
    assert.equal(S.initialStage(), 'offer_shackled8', 'the knight killed before the scene after the fight existed: he sends the player to his camp');
    run(S, 'give_shackled8_2');
    assert.ok(gameState.quests.active.shackled_altar && !gameState.quests.active.shackled8);
});

test('facing Darius at the altar without having found the hooded man still counts: the search ends and Darius is the step', () => {
    const altar = encounterDefinitions.mysterious_altar;
    const fights = Object.values(altar.stages).flatMap(s => s.decisions || []).flatMap(d => d.outcomes || []).map(o => o.results)
        .filter(rs => rs.some(r => r.type === 'START_BATTLE' && r.payload.tableId === 'darius_boss'));
    assert.equal(fights.length, 1);
    for (const rs of fights) {
        const i = rs.findIndex(r => r.type === 'COMPLETE_QUEST' && r.payload.questId === 'shackled_altar' && r.payload.force);
        assert.ok(i >= 0 && i < rs.findIndex(r => r.type === 'START_BATTLE'), 'handed in before the fight, so the kill counts for Darius');
    }
});
