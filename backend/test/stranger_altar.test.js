// backend/test/stranger_altar.test.js: `npm test`. After the Arc Knight: Dolos wakes and the voices start at once; the hooded man gets his breath
// back, sees that you hear them too, gives Darius, marks a cave with an altar on your map and goes ahead to wait beside that altar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { worldSync } from '../../shared/core/worldSync.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { Dolos, THRESHOLDS } from '../../shared/story/dolos.js';
import { Voices } from '../../shared/story/voices.js';
import { speakerOf } from '../../shared/story/voiceLines.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { getMarkers } from '../../shared/world/mapMarkers.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { VoicesPlayer } from '../../frontend/src/engine/voicesPlayer.js';

const F = encounterDefinitions.arc_knight_fallen;
const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const results = (d) => d.outcomes.flatMap(o => o.results);

test('the knight dead, the hooded man: out of breath, the voices, then the map: find him there (Darius is given beside the altar)', () => {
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
    assert.match(F.stages.fallen_m4.text, /Meet me at this location/);
    for (const id of seen) assert.equal(F.stages[id].displayText, 'The Hooded Stranger');
    if (typeof speakerOf === 'function') for (const id of seen) assert.equal(speakerOf('arc_knight_fallen', id), 'STRANGER', 'his voice');
    const last = results(F.stages.fallen_m4.decisions[0]);
    assert.ok(last.some(r => r.type === 'COMPLETE_QUEST' && r.payload.questId === 'shackled_knight'), 'the knight at the gate, faced');
    assert.ok(last.some(r => r.type === 'START_QUEST' && r.payload.questId === 'shackled_altar'), 'the next step: find him at the cave');
    assert.ok(!last.some(r => r.type === 'START_QUEST' && r.payload.questId === 'shackled8'), 'not Darius yet');
    assert.ok(last.some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'stranger_to_altar'), 'and he goes ahead');
    assert.equal(last.at(-1).type, 'END_ENCOUNTER');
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

test('the cave he marks: the nearest plains cave with room for its altar, pinned on the map; he waits outside it, at its mouth, his workshop empty, until Darius is dead', () => {
    const w = gameState.world;
    const keep = { seed: gameState.seed, milestones: gameState.milestones, quests: gameState.quests, changes: w.changes, home: w.strangerHome, cave: w.strangerAltarCave, markers: w.mapMarkers, party: gameState.party.members };
    try {
        quiet(() => {
            gameState.seed = 4242; gameState.milestones = []; w.mapMarkers = [];
            Object.assign(w, { changes: {}, terrainOverrides: {}, levelPaths: {}, isInterior: false, structureChunks: {}, strangerHome: null, strangerAltarCave: null });
            const wm = new WorldManager();
            const sp = wm.findSpawnPoint();
            for (let y = sp.row - 96; y <= sp.row + 96; y += 16) for (let x = sp.col - 96; x <= sp.col + 96; x += 16) wm.ensureChunkLoaded(x, y);
            const door = Object.entries(w.changes).find(([, v]) => v && /WORKSHOP_DOOR/.test(v))[0].split(',').map(Number);
            w.strangerHome = `${door[0]}_${door[1]}`;
            gameState.quests = { active: {}, completed: [], trackedIds: [] };
            gameState.party.members = [];
            assert.equal(wm.noticeStrangerAltar(), null, 'not before he sends you');
            QuestModel.startQuest(gameState, 'shackled8');
            w.changes['story:stranger_to_altar'] = true;
            const at = wm.noticeStrangerAltar();
            assert.ok(at, 'a cave picked');
            assert.equal(w.strangerAltarCave, `${at[0] - 1}_${at[1]}`, 'the cave: its mouth\'s anchor, as the walk-in warp names it');
            assert.ok(wm._isCaveMouth(at[0] - 1, at[1]), 'the doorway of a cave mouth');
            assert.ok(!['SNOWY_MOUNTAINS', 'DESERT'].includes(wm.getBiomeAt(at[0], at[1]).id), 'a plains cave');
            assert.ok(getMarkers().some(m => m.col === at[0] && m.row === at[1] && m.color === 'gold'), 'a gold pin on the map');
            assert.deepEqual(wm.noticeStrangerAltar(), at, 'picked once');

            // outside: him at the cave's mouth, beside the doorway; inside: the altar, and no one beside it
            const seed = gameState.seed + (at[0] - 1) * 73856 + at[1] * 19349;   // (as sceneManager makes it from the warp's col / row)
            const outside = [...wm._storyObjects()].filter(([, v]) => v === 'HOODED_STRANGER_NPC').map(([k]) => k.split(',').map(Number));
            assert.deepEqual(outside, [[at[0] + 1, at[1] + 1]], 'outside the cave, in front of its mouth beside the doorway');
            const cave = InteriorFactory.create(seed, 'CAVE', w.strangerAltarCave);
            const where = (id) => [...cave.objects].filter(([, v]) => v === id).map(([k]) => k.split(',').map(Number));
            assert.ok(where('MYSTERIOUS_ALTAR_QUEST').length, 'the altar is there, to be walked up to');
            assert.equal(where('HOODED_STRANGER_NPC').length, 0, 'but he is not beside it');
            assert.equal(InteriorFactory.workshopResident(w.strangerHome), null, 'his workshop empty meanwhile');

            // Darius dead: he is gone from the cave (its altar gives way to the stair down) and the pin comes off; his old workshop stands empty, no word left
            // behind; he is in the first desert fort's crafting tent entered, where Darius is handed in
            w.changes['story:darius_slain'] = true;
            const after = InteriorFactory.create(seed, 'CAVE', w.strangerAltarCave);
            assert.ok(![...after.objects.values()].includes('HOODED_STRANGER_NPC'), 'not in the cave');
            assert.ok([...after.objects.values()].includes('CATACOMBS_STAIRS'));
            assert.ok(![...wm._storyObjects().values()].includes('HOODED_STRANGER_NPC'), 'gone from its mouth: on to the desert');
            wm.noticeStrangerAltar();
            assert.ok(!getMarkers().some(m => m.col === at[0] && m.row === at[1]), 'the pin off');
            assert.equal(InteriorFactory.workshopResident(w.strangerHome, 'PLAINS', 'ABANDONED_WORKSHOP'), null, 'no note, nobody');
            w.strangerDesertHome = null;
            assert.equal(InteriorFactory.workshopResident('5_5', 'DESERT', 'ABANDONED_WORKSHOP'), null, 'not a desert village\'s workshop');
            assert.equal(InteriorFactory.workshopResident('9_9', 'DESERT', 'TENT_WORKSHOP'), 'HOODED_STRANGER_NPC', 'a desert fort\'s crafting tent');
            const H = encounterDefinitions.hooded_stranger;
            gameState.quests.completed = ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7'];
            assert.equal(H.initialStage(), 'altar_plan', 'Darius not yet counted: the reminder');
            gameState.milestones = [...gameState.milestones, 'stranger_stone_dug'];
            assert.equal(H.initialStage(), 'waiting_shackled8', 'the stone dug up (an older save): he asks for it');
            assert.match(H.stages.turnin_shackled8.text, /^"So the Groveler is dead, then\?"$/);
            assert.match(H.stages.stone_given.text, /Meet me in the sands/);
            w.strangerDesertHome = null;
        });
    } finally {
        gameState.seed = keep.seed; gameState.milestones = keep.milestones; gameState.quests = keep.quests; gameState.party.members = keep.party;
        Object.assign(w, { changes: keep.changes, strangerHome: keep.home, strangerAltarCave: keep.cave, mapMarkers: keep.markers, strangerDesertHome: null });
    }
});

test('at the altar he asks for the stone: given, Darius never feels its light and fights as he is; kept, he fights blessed, his magic strengthened', async () => {
    const H = encounterDefinitions.hooded_stranger, A = encounterDefinitions.mysterious_altar;
    assert.match(H.stages.waiting_shackled8.text, /Do you have the stone\?/);
    const [has, lacks] = H.stages.waiting_shackled8.decisions;
    assert.equal(has.conditions[0].type, 'has_item');
    assert.equal(lacks.conditions[0].type, 'lacks_item');
    assert.match(H.stages.waiting_shackled8_2.text, /distraction/);
    assert.match(H.stages.waiting_shackled8_3.text, /Darius's groveling/);
    const [give, keep] = H.stages.waiting_shackled8_3.decisions;
    assert.ok(results(give).some(r => r.type === 'REMOVE_ITEM' && r.payload.itemId === 'grave_meteorite'));
    assert.ok(results(give).some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'stone_to_stranger'));
    assert.ok(!results(keep).some(r => r.type === 'REMOVE_ITEM'), 'kept');
    assert.equal(results(keep).at(-1).payload.stageId, 'stone_given', 'either way: "Meet me in the sands"');
    assert.equal(results(give).at(-1).payload.stageId, 'stone_given');

    // given: the altar opens on Darius without it, and the light is never felt
    const approach = A.stages.approach.decisions.find(d => /hooded man has the stone/.test(d.text));
    assert.ok(approach.conditions.some(c => c.type === 'has_milestone' && c.id === 'stone_to_stranger'));
    const flag = results(approach).find(r => r.type === 'SET_CONTEXT_FLAG').payload.flagId;
    const late = A.stages.darius_late.decisions;
    const to = (ctx) => late.find(d => d.conditions.every(c => c.type === 'context_flag_set' ? !!ctx[c.flagId] : !ctx[c.flagId]));
    assert.equal(results(to({ [flag]: true })).at(-1).payload.stageId, 'darius_turns', 'he only turns on you');
    assert.equal(results(to({})).at(-1).payload.stageId, 'darius_sees', 'kept: he feels its light');
    const battle = (sid) => results(A.stages[sid].decisions[0]).find(r => r.type === 'START_BATTLE').payload;
    assert.equal(battle('darius_turns').tableId, 'darius_boss');
    assert.ok(!battle('darius_turns').enemyStatuses, 'no buffs');
    assert.deepEqual(battle('darius_wrath').enemyStatuses.map(s => s.id).sort(), ['attuned', 'blessed', 'enlightened'], 'blessed, and his magic strengthened');
});
