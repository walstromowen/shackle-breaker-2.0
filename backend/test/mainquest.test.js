// backend/test/mainquest.test.js: `npm test`. The main questline never leaves the journal empty: from "find someone who can help" to Mentoras's
// camp in the snow, there is always a step of it active, and after the Arc Knight that step is to find the hooded man, not to kill Darius.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { QuestDefinitions as Q } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { QuestSystem } from '../../shared/story/questSystem.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { ActSystem } from '../../shared/story/actSystem.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const S = encounterDefinitions.hooded_stranger;
const K = encounterDefinitions.arc_knight;
const MAIN = new Set(['shackled_stranger', 'stranger_garb_iron', 'stranger_garb_cloth', 'stranger_garb_leather', 'shackled1', 'shackled3', 'shackled7',
    'shackled_knight', 'shackled_altar', 'shackled8', 'codey_cape', 'codey1', 'codey3', 'mentoras_camp']);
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
    onMain('the madmen');
    finish('shackled1'); run(S, 'turnin_shackled1'); run(S, 'give_shackled3');
    onMain('the magic addicts');
    finish('shackled3'); QuestModel.completeQuest(gameState, 'shackled3');
    onMain('the stone');
    finish('shackled7');
    assert.equal(S.initialStage(), 'turnin_shackled7');
    run(S, 'turnin_shackled7');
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
    assert.equal(S.initialStage(), 'meet_altar', 'found beside the altar');
    run(S, 'meet_altar', 1);
    assert.ok(gameState.quests.completed.includes('shackled_altar'));
    assert.ok(gameState.quests.active.shackled8, 'found: he gives Darius');
    onMain('Darius');
    finish('shackled8');
    assert.match(Q.shackled8.description, /sands/, 'Darius dead, the journal says where to find him next');
    onMain('Darius dead, on the way to the sands');
    for (const m of ['darius_slain', 'act2']) ActSystem.grantMilestone(m);
    assert.equal(S.initialStage(), 'turnin_shackled8');
    run(S, 'turnin_shackled8'); run(S, 'desert_meet_4', 0);
    onMain('the tracks');
    for (const [id, give] of [['codey_cape', 'give_codey1'], ['codey1', 'give_codey3']]) {
        finish(id); run(S, `turnin_${id}`); run(S, give);
        onMain(id);
    }
    finish('codey3'); run(S, 'turnin_codey3'); run(S, 'codey_back_5');
    assert.ok(gameState.quests.active.mentoras_camp, 'sent to his camp: "Look for the Fire"');
    assert.ok(Q.mentoras_camp.objectives.some(o => o.type === 'milestone' && o.targetId === 'camp_reached'));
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
    assert.equal(S.initialStage(), 'waiting_shackled8', 'already on Darius: straight past them');
    milestones(['arc_knight_slain']);
    gameState.quests = { active: {}, completed: ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7'], trackedIds: [] };
    assert.equal(S.initialStage(), 'offer_shackled8', 'the knight killed before the scene after the fight existed: he gives the way to the altar');
    run(S, 'give_shackled8');
    assert.ok(gameState.quests.active.shackled_altar && !gameState.quests.active.shackled8);
});

test('facing Darius at the altar without having found the hooded man still counts: the search ends and Darius is the step', () => {
    const altar = encounterDefinitions.mysterious_altar;
    const fights = Object.values(altar.stages).flatMap(s => s.decisions || []).flatMap(d => d.outcomes || []).map(o => o.results)
        .filter(rs => rs.some(r => r.type === 'START_BATTLE' && r.payload.tableId === 'darius_boss'));
    assert.ok(fights.length >= 2);
    for (const rs of fights) {
        const i = rs.findIndex(r => r.type === 'COMPLETE_QUEST' && r.payload.questId === 'shackled_altar' && r.payload.force);
        assert.ok(i >= 0 && i < rs.findIndex(r => r.type === 'START_BATTLE'), 'handed in before the fight, so the kill counts for Darius');
    }
});
