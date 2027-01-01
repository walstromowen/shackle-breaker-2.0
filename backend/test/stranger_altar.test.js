// backend/test/stranger_altar.test.js: `npm test`. After the Arc Knight: Dolos wakes and the voices start at once; the hooded man gets his breath
// back, sees that you hear them too, and takes you to his camp in the Marionette Forest, where he tells you of Vicus Paludis (backend/test/paludis.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { worldSync } from '../../shared/core/worldSync.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { Dolos, THRESHOLDS } from '../../shared/story/dolos.js';
import { Voices } from '../../shared/story/voices.js';
import { speakerOf } from '../../shared/story/voiceLines.js';
import { VoicesPlayer } from '../../frontend/src/engine/voicesPlayer.js';

const F = encounterDefinitions.arc_knight_fallen;
const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const results = (d) => d.outcomes.flatMap(o => o.results);

test('the knight dead, the hooded man: out of breath, the voices, then away with him, to his camp', () => {
    const leave = results(F.stages.fallen_3.decisions[0]);
    assert.ok(leave.some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'arc_knight_slain'));
    assert.equal(leave.at(-1).type, 'ADVANCE_STAGE');
    let at = leave.at(-1).payload.stageId;
    const seen = [];
    for (let i = 0; i < 6 && at; i++) {
        seen.push(at);
        at = results(F.stages[at].decisions[0]).find(r => r.type === 'ADVANCE_STAGE')?.payload.stageId;
    }
    assert.deepEqual(seen, ['fallen_m1', 'fallen_m2', 'fallen_m3', 'fallen_m4']);
    assert.match(F.stages.fallen_m1.text, /no ordinary madman/);
    assert.equal(F.stages.fallen_m1.sfx.startsWith('whisper'), true, 'the first whisper, as he gets his breath back');
    assert.match(F.stages.fallen_m2.text, /hear the voices too/);
    assert.match(F.stages.fallen_m3.text, /we must move quickly/);
    for (const id of seen) assert.equal(F.stages[id].displayText, 'The Hooded Stranger');
    if (typeof speakerOf === 'function') for (const id of seen) assert.equal(speakerOf('arc_knight_fallen', id), 'STRANGER', 'his voice');
    assert.match(F.stages.fallen_m4.text, /camp hidden in the Marionette Forest/); assert.ok(F.stages.fallen_m4.play.some(([, who, verb, to]) => who === 'stranger' && verb === 'walk' && to === 'off'), 'he goes ahead');
    const last = results(F.stages.fallen_m4.decisions[0]);
    assert.ok(last.some(r => r.type === 'COMPLETE_QUEST' && r.payload.questId === 'shackled_knight'), 'the knight at the gate, faced');
    assert.ok(last.some(r => r.type === 'START_QUEST' && r.payload.questId === 'shackled_altar'), 'the next step: hear him out in his tent');
    assert.ok(!last.some(r => r.type === 'START_QUEST' && r.payload.questId === 'shackled8'), 'not Darius yet');
    assert.ok(last.some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'stranger_to_altar'), 'and his workshop is left behind');
    assert.ok(!last.some(r => r.type === 'TRAVEL') && last.at(-1).type === 'END_ENCOUNTER', 'the player walks there');
});

test('Dolos wakes the moment the knight is dead: stirring, and the first whisper within seconds', () => {
    const keep = { changes: gameState.world.changes, time: gameState.world.time, owns: worldSync.ownsWorld };
    try {
        gameState.world.changes = {}; gameState.world.time = 600;
        if (!worldSync.ownsWorld) worldSync.ownsWorld = true;
        assert.equal(Dolos.wake(), null, 'not before the knight');
        assert.equal(Voices.level(), 0);
        gameState.world.changes['story:arc_knight_slain'] = true;
        quiet(() => Dolos.tick());
        assert.equal(Dolos.state().phase, 'stirring');
        assert.ok(Dolos.state().tension >= THRESHOLDS.stirring);
        assert.ok(Voices.level() >= 0.4, 'plainly heard');
        assert.equal(Dolos.wake(), null, 'once');
        const heard = [];
        const p = new VoicesPlayer({ rand: () => 0.5, play: (...a) => heard.push(a) });
        for (let t = 0; t < 5; t += 0.1) p.update(0.1);
        assert.equal(heard.length, 1, 'a whisper within five seconds');
        // a world that had noticed the party before this existed keeps its own phase
        gameState.world.changes = { 'story:arc_knight_slain': true, dolos: { phase: 'calm', tension: 20, since: 0, last: 600, fights: [], gazeFights: 0 } };
        Dolos.wake();
        assert.equal(Dolos.state().phase, 'calm');
    } finally { gameState.world.changes = keep.changes; gameState.world.time = keep.time; worldSync.ownsWorld = keep.owns; }
});

test('shown the stone (an old save), he asks for it: given or kept, Darius has no part in it', async () => {
    const H = encounterDefinitions.hooded_stranger, A = encounterDefinitions.mysterious_altar;
    assert.equal(H.stages.camp_go.decisions[0].conditions[0].type, 'has_item');
    assert.equal(results(H.stages.camp_go.decisions[0])[0].payload.stageId, 'waiting_shackled8_2');
    assert.match(H.stages.waiting_shackled8_2.text, /distraction/);
    assert.match(H.stages.waiting_shackled8_3.text, /Darius's groveling/);
    const [give, keep] = H.stages.waiting_shackled8_3.decisions;
    assert.ok(results(give).some(r => r.type === 'REMOVE_ITEM' && r.payload.itemId === 'grave_meteorite'));
    assert.ok(results(give).some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'stone_to_stranger'));
    assert.ok(!results(keep).some(r => r.type === 'REMOVE_ITEM'), 'kept');
    assert.equal(results(keep).at(-1).payload.stageId, 'stone_given', 'either way: "Meet me in the sands"');
    assert.equal(results(give).at(-1).payload.stageId, 'stone_given');

    // given or kept, it is nothing to Darius: one way up to him, and one fight
    const on = A.stages.approach.decisions.filter(d => JSON.stringify(d.outcomes || []).includes('darius_rises'));
    assert.deepEqual(on.map(d => d.text), ['Approach the throne.']);
    assert.ok(!JSON.stringify(on[0].conditions).includes('grave_meteorite'));
    const battle = results(A.stages.darius_turns.decisions[0]).find(r => r.type === 'START_BATTLE').payload;
    assert.equal(battle.tableId, 'darius_boss'); assert.ok(!battle.enemyStatuses, 'no buffs');
});
