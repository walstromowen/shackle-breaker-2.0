// backend/test/fallenencounter.test.js: `npm test`. Members at 0 HP in an encounter: the next one standing takes over, the fallen choose nothing, and
// with nobody standing the encounter is lost like a battle (the banner, then the words, then GAME_OVER).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { events } from '../../shared/core/eventBus.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { EncounterController } from '../../frontend/src/screens/encounter/encounterController.js';

const hurt = (amount, target) => ({ type: 'MODIFY_VITALS', payload: { hp: -amount, ...(target ? { target } : {}) } });
const go = (text, results) => ({ text, outcomes: [{ weight: 100, results }] });

function setup(hps, stages, stageId = 'start') {
    gameState.party.members = hps.map((hp, i) => { const m = EntityFactory.create('HUMANOID', { name: ['Aldric', 'Bryn', 'Corin'][i], level: 3 }); m.hp = hp; return m; });
    const input = { isMouseDown: false, heldKeys: new Set() };
    const c = new EncounterController(input, { CANVAS_WIDTH: 1920, CANVAS_HEIGHT: 1080 }, null);
    c.mp = null;
    c.hasDoneIntro = true;
    c._standing = new Set(gameState.party.members.filter(m => m.hp > 0));
    c.imageTransition = { active: false, timer: 0, duration: 0.4 };
    c.model = {
        id: 'test', instanceId: 'x', title: 'Test', currentStageId: stageId, context: {}, stages,
        getCurrentStage() { return this.stages[this.currentStageId]; },
        getAvailableDecisions() { return this.getCurrentStage().decisions; }, getCurrentText() { return this.getCurrentStage().text; },
        getStageDisplayText() { return this.getCurrentStage().displayText || ''; }, getImage() { return null; },
        advanceToStage(id) { this.currentStageId = id; }, updateContext(o) { Object.assign(this.context, o); }
    };
    return c;
}
const two = [go('One', []), go('Two', [])];
const names = () => gameState.party.members.map(m => m.name);
const run = (c, seconds) => { for (let t = 0; t < seconds; t += 0.05) c.update(0.05); };

test('the leader struck down by a choice: the next one standing takes their place, and says so', () => {
    const c = setup([3, 0, 20], { start: { text: 'A trap.', decisions: [go('Step in', [hurt(50), { type: 'ADVANCE_STAGE', payload: { stageId: 'next' } }]), two[0]] }, next: { text: 'Now?', decisions: two } });
    c.beginActionSequence(c.model.getAvailableDecisions()[0]);
    assert.deepEqual(names(), ['Corin', 'Aldric', 'Bryn'], 'the first one standing, not the other who had fallen before');
    assert.match(c.model.stages.encounter_rewards_stage.text, /Aldric has fallen! Corin steps up\./);
    assert.equal(c._shownMembers()[0].name, 'Corin');
    c._finishMidEncounterRewards();
    assert.equal(c.model.currentStageId, 'next', 'and the story goes on');
    assert.equal(EncounterLogic.rollerEntity().name, 'Corin', 'the one who rolls now');
});

test('one behind the leader falls: it is told, and the leader stays', () => {
    const c = setup([90, 2], { start: { text: 'Smoke.', decisions: [go('Run', [hurt(4, 'entire_party')]), two[0]] } });
    gameState.party.members[0].hp = gameState.party.members[0].maxHp;
    c.beginActionSequence(c.model.getAvailableDecisions()[0]);
    assert.deepEqual(names(), ['Aldric', 'Bryn']);
    assert.match(c.model.stages.encounter_rewards_stage.text, /^Bryn has fallen!$/);
});

test('harm a stage does as it appears: the words are read first, then the next one takes over', () => {
    const c = setup([2, 20], { start: { text: 'It explodes.', decisions: [go('Onward.', [hurt(30), { type: 'ADVANCE_STAGE', payload: { stageId: 'next' } }])] }, next: { text: 'Now?', decisions: two } });
    c.textTimer = 5;
    c._playStageCues();
    assert.equal(gameState.party.members[0].hp, 0, 'the blast lands with its words');
    assert.equal(names()[0], 'Aldric', 'who are still about them');
    c.beginActionSequence(c.model.getAvailableDecisions()[0]);
    assert.equal(names()[0], 'Bryn');
});

test('nobody left: the banner, the last words, then the game over, and never the fight the choice led to', () => {
    const c = setup([3, 0], { start: { text: 'A trap.', decisions: [go('Step in', [hurt(50), { type: 'START_BATTLE', payload: { enemies: ['WOLF'] } }]), two[0]] } });
    const heard = [];
    const on = (e) => events.on(e, () => heard.push(e));
    on('START_BATTLE'); on('GAME_OVER');
    c.beginActionSequence(c.model.getAvailableDecisions()[0]);
    assert.equal(c.actionPhase, 'defeat');
    assert.equal(c.getState().decisions.length, 0, 'nothing to choose');
    run(c, 1);
    assert.equal(c.getState().defeatAlpha, 1, 'the banner is up');
    run(c, 2.2);
    assert.equal(c.model.currentStageId, 'game_over_stage');
    assert.match(c.model.getCurrentText(), /The party has fallen/);
    assert.deepEqual(heard, []);
    c.beginActionSequence(c.model.getAvailableDecisions()[0]);
    assert.deepEqual(heard, ['GAME_OVER']);
});

test('stepping forward is offered only while someone else is standing, and never to the fallen', () => {
    const swap = { type: 'switch_character', text: 'Switch', conditions: [{ type: 'has_other_party_members' }] };
    const c = setup([20, 0], { start: { text: 'x', decisions: [swap, two[0]] } });
    assert.equal(EncounterLogic.checkConditions(swap), false, 'the only other one has fallen');
    gameState.party.members[1].hp = 5;
    assert.equal(EncounterLogic.checkConditions(swap), true);
    let ask = null;
    events.on('CHANGE_SCENE', (d) => { if (d.scene === 'party') ask = d.data; });
    c.executeSelectedDecision();
    gameState.party.members[1].hp = 0;
    ask.callback(1);
    assert.equal(names()[0], 'Aldric', 'a fallen one does not step forward');
    gameState.party.members[1].hp = 5;
    ask.callback(1);
    assert.equal(names()[0], 'Bryn');
});

test('a shared encounter: the leader puts the next of the line-up forward when the active one falls, and calls it lost when none stands', () => {
    const c = setup([20], { start: { text: 'x', decisions: two } });
    const one = (name, hp, owner, idx) => ({ owner, idx, entity: { name, hp } });
    const lineup = [one('Aldric', 0, 'me', 0), one('Bryn', 0, 'you', 0), one('Corin', 9, 'you', 1)];
    c.mp = { eid: 'e', step: 0, players: ['me'], me: 'me', leader: 'me', isLeader: true, active: 0, lineup, votes: new Map([['you', 'sw:1']]), voteTimer: 3, tally: {} };
    EncounterLogic.shared = { players: ['me', 'you'], me: 'me', active: null, lineupSize: 3 };
    c._setActive(0);
    try {
        c._settleVote();
        assert.equal(c.mp.step, 0, 'a vote for a fallen character does not count');
        assert.equal(c._leaderReplacesFallen(), true);
        assert.equal(EncounterLogic.rollerEntity().name, 'Corin');
        assert.equal(c.mp.step, 1);
        assert.equal(c._leaderReplacesFallen(), false, 'they are standing: on with it');
        c._onHealth({ from: 'you', hp: { 1: 0 } });
        assert.equal(lineup[2].entity.hp, 0, 'told by the one whose character it is');
        c._leaderReplacesFallen();
        assert.equal(c.actionPhase, 'defeat');
    } finally { EncounterLogic.shared = null; c.mp = null; }
});
