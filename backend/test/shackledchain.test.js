// backend/test/shackledchain.test.js: `npm test`. The Shackled questline is short: madmen, magic addicts and the old soldiers on the plains,
// then Darius around level 10. No trips to the dunes or the peaks; a save that was on one of those steps picks up from the legionaries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QuestDefinitions as Q } from '../../shared/story/questDefinitions.js';
import { retireQuests } from '../../shared/story/questSystem.js';
import { STRANGER_CHAIN } from '../../shared/story/encounters/story/hoodedStranger.js';

// the steps after "find him", in the order the Hooded Stranger hands them out
const chain = () => STRANGER_CHAIN.slice(1);

test('the chain: the neighbours, two magic addicts, the knight at his gate, finding him at the altar, then Darius (the end of act 1), then the sands; no step asks for a level', () => {
    assert.deepEqual(chain(), ['shackled1', 'shackled_return', 'shackled3', 'shackled_knight', 'shackled_altar', 'paludis_survivors', 'shackled8', 'shackled_sands']);
    for (const cut of ['shackled2', 'shackled4', 'shackled5', 'shackled6']) assert.equal(Q[cut], undefined, `${cut} is gone`);
    const targets = chain().flatMap(id => Q[id].objectives.filter(o => o.type === 'kill_enemy').map(o => o.targetId));
    for (const far of ['SAND_STALKER', 'MIRAGEWRIGHT', 'FROZEN_TRAPPER']) assert.ok(!targets.includes(far), `no ${far} hunt`);
    for (const id of chain()) assert.ok(!Q[id].objectives.some(o => o.type === 'party_level'), `${id}: no level asked`);
    const hunts = (o) => o.type === 'kill_enemy' || o.type === 'defeat_patrol';
    assert.deepEqual(chain().flatMap(id => Q[id].objectives.filter(hunts).map(o => [o.targetId, o.amount])),
        [['MAGIC_ADDICT', 2], ['DARIUS_THE_GROVELER', 1]], 'one hunt of each, and no madmen hunted');
    assert.ok(Q.shackled8.objectives.some(o => o.targetId === 'DARIUS_THE_GROVELER'));
    assert.ok(!Q.shackled7.rewards.items.some(i => i.id === 'meteorite'), 'the stone is not a reward: it is dug up');
    assert.ok(Q.shackled7.objectives.some(o => o.type === 'milestone' && o.targetId === 'stranger_stone_dug'), 'digging it up is the step');
    assert.deepEqual(Q.shackled7.objectives.filter(o => o.type === 'kill_enemy').map(o => [o.targetId, o.amount]), [['LEGIONARY', 1]], 'one legionary, no watchmen');
});

test('a save on a cut step picks up from the Stranger\'s stone (shackled7)', () => {
    const state = { party: { members: [] }, inventory: [], quests: { active: { shackled5: { id: 'shackled5', progress: { obj_kill_miragewright: 0 } } }, completed: ['shackled1', 'shackled2', 'shackled3', 'shackled4'], trackedIds: ['shackled5'] } };
    retireQuests(state);
    assert.ok(state.quests.active.shackled7, 'on the stone now');
    assert.equal(state.quests.active.shackled5, undefined);
    assert.ok(!state.quests.completed.includes('shackled4'));
    assert.ok(state.quests.trackedIds.includes('shackled7') && !state.quests.trackedIds.includes('shackled5'));
    const done = { party: { members: [] }, inventory: [], quests: { active: { shackled8: { id: 'shackled8', progress: {} } }, completed: ['shackled7'], trackedIds: [] } };
    retireQuests(done);
    assert.deepEqual(Object.keys(done.quests.active), ['shackled8'], 'a save already past them is left alone');
});

test('the music cuts out when the hooded man hears someone at the door', async () => {
    const { hoodedStranger } = await import('../../shared/story/encounters/story/hoodedStranger.js');
    const { knock, knight_at_gate: st } = hoodedStranger.stages;
    assert.match(st.text, /Someone is at the door/);
    assert.equal(st.bgm, 'none');
    assert.equal(knock.bgm, 'none', 'with the first blow');
});
