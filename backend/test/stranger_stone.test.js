// backend/test/stranger_stone.test.js: `npm test`. The Hooded Stranger has the stone, and the player is never sent to find one. Handing in shackled3
// rouses the King's Arc Knight at his gate; once the knight is dead he trusts the player with his stone: buried under an old gravestone he marks on the
// map (world.strangerGrave), dug up through the Old Gravestone's own encounter (a choice of its own there).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { QuestDefinitions as Q } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { retireQuests } from '../../shared/story/questSystem.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { getMarkers } from '../../shared/world/mapMarkers.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const E = encounterDefinitions.hooded_stranger;
const G = encounterDefinitions.old_gravestone;
const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const nextOf = (id) => (E.stages[id].decisions[0].outcomes || []).flatMap(o => o.results).find(r => r.type === 'ADVANCE_STAGE')?.payload.stageId;
const save = () => ({ milestones: gameState.milestones, quests: gameState.quests, changes: gameState.world.changes, grave: gameState.world.strangerGrave, decoys: gameState.world.strangerGraveDecoys, home: gameState.world.strangerHome, markers: gameState.world.mapMarkers });
const restore = (s) => { gameState.milestones = s.milestones; gameState.quests = s.quests; gameState.world.changes = s.changes; gameState.world.strangerGrave = s.grave; gameState.world.strangerGraveDecoys = s.decoys; gameState.world.strangerHome = s.home; gameState.world.mapMarkers = s.markers; };

test('no step asks the player to find a stone (one legionary, no watchmen): the magic addicts start the search; dug up, it goes back to him, and handing it in rouses the Arc Knight; Darius waits until he is dead', () => {
    const chain = ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7', 'shackled8'].flatMap(id => Q[id].objectives);
    assert.equal(chain.filter(o => o.targetId === 'LEGIONARY').reduce((n, o) => n + o.amount, 0), 1, 'the whole chain: one legionary');
    assert.ok(!chain.some(o => o.targetId === 'WATCHMAN'), 'and no watchmen');
    assert.deepEqual(Q.shackled3.rewards.quests, ['shackled7'], 'the magic addicts start it');
    assert.equal(Q.shackled7.turnIn, 'HOODED_STRANGER', 'and it is handed in to him');
    assert.match(Q.shackled7.description, /Three old graves/);
    const kept = save();
    try {
        gameState.milestones = [];
        gameState.world.changes = {};
        // a save that handed the magic addicts in to him before: the search starts when it loads
        gameState.quests = { active: {}, completed: ['shackled_stranger', 'shackled1', 'shackled3'], trackedIds: [] };
        retireQuests(gameState);
        assert.ok(gameState.quests.active.shackled7, 'an older save picks up the search');
        assert.equal(E.initialStage(), 'waiting_shackled7', 'meanwhile he only curses the rock');
        // handing in the stone: you show it to him, he knows it, then the knight at his gate, not a new step
        const handIn = E.stages.turnin_shackled7.decisions[0].outcomes[0].results;
        assert.ok(handIn.some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'arc_knight_roused'), 'it rouses the Arc Knight');
        let at = 'lore_shackled7'; for (let i = 0; i < 10 && at !== 'knight_at_gate'; i++) at = nextOf(at);
        assert.equal(at, 'knight_at_gate', 'he sees the stone, then someone is at his gate');
        assert.ok(E.stages.lore_shackled7_3.play.some(([, , verb]) => verb === 'glow'), 'it glows in his hand');
        gameState.quests = { active: {}, completed: ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7'], trackedIds: [] };
        assert.equal(E.initialStage(), 'knight_waits', 'while the knight stands at the gate he only says so');
        gameState.world.changes['story:arc_knight_slain'] = true;
        assert.equal(E.initialStage(), 'offer_shackled8');
        assert.equal(nextOf(nextOf('offer_shackled8')), 'give_shackled8', 'an old save: he marks the altar on the map');
        const marked = E.stages.give_shackled8.decisions[0].outcomes[0].results;
        assert.ok(marked.some(r => r.type === 'START_QUEST' && r.payload.questId === 'shackled_altar'), 'find him there (he gives Darius beside the altar)');
        assert.ok(marked.some(r => r.type === 'GRANT_MILESTONE' && r.payload.id === 'stranger_to_altar'), 'and goes ahead to the altar');
    } finally { restore(kept); }
});

test('three marked graves: picked out in the open near his workshop, pinned on the map; the stone under one, goods or the dead under the others, and all gone once it is dug up', () => {
    const kept = save();
    try {
        quiet(() => {
            gameState.seed = 4242; gameState.milestones = []; gameState.world.mapMarkers = [];
            Object.assign(gameState.world, { changes: {}, terrainOverrides: {}, levelPaths: {}, isInterior: false, structureChunks: {}, strangerHome: null, strangerGrave: null, strangerGraveDecoys: null });
            const wm = new WorldManager();
            const sp = wm.findSpawnPoint();
            for (let y = sp.row - 96; y <= sp.row + 96; y += 16) for (let x = sp.col - 96; x <= sp.col + 96; x += 16) wm.ensureChunkLoaded(x, y);
            const door = Object.entries(gameState.world.changes).find(([, v]) => v && /WORKSHOP_DOOR/.test(v))[0].split(',').map(Number);
            gameState.world.strangerHome = `${door[0]}_${door[1]}`;
            gameState.quests = { active: {}, completed: [], trackedIds: [] };
            assert.equal(wm.noticeStrangerGrave(), null, 'not before his quest');
            gameState.party.members = [];
            QuestModel.startQuest(gameState, 'shackled7');
            const at = wm.noticeStrangerGrave();
            assert.ok(at, 'picked');
            const far = Math.hypot(at[0] - door[0], at[1] - door[1]);
            assert.ok(far >= 18 && far <= 32, `away from his door (${far.toFixed(1)})`);
            assert.equal(gameState.world.strangerGrave, `${at[0]},${at[1]}`);
            assert.ok(getMarkers().some(m => m.col === at[0] && m.row === at[1] && m.color === 'gold'), 'a gold pin on the map');
            assert.deepEqual(wm.noticeStrangerGrave(), at, 'picked once');
            const decoys = gameState.world.strangerGraveDecoys.map(g => g.split(',').map(Number));
            assert.equal(decoys.length, 2, 'two more old graves marked with it');
            for (const d of decoys) {
                const df = Math.hypot(d[0] - door[0], d[1] - door[1]);
                assert.ok(df >= 18 && df <= 32, `away from his door too (${df.toFixed(1)})`);
                for (const o of [at, ...decoys]) if (o !== d) assert.ok(Math.hypot(o[0] - d[0], o[1] - d[1]) >= 8, 'apart from one another');
                assert.equal(wm._storyObjects().get(`${d[0]},${d[1]}`), 'STRANGER_GRAVE_DECOY');
            }
            assert.equal(getMarkers().length, 3, 'three pins, all alike');
            assert.equal(wm._storyObjects().get(`${at[0]},${at[1]}`), 'STRANGER_GRAVE');
            assert.equal(M.STRANGER_GRAVE.interaction.id, 'old_gravestone', 'an Old Gravestone to look at');

            // the grave's encounter: his choice only there, the other digs not
            const here = { col: at[0], row: at[1] }, elsewhere = { col: at[0] + 5, row: at[1] };
            const ds = G.stages.approach.decisions;
            const marked = ds.filter(d => (d.conditions || []).some(c => c.type === 'at_story_place'));
            const his = marked.find(d => d.conditions.some(c => c.key === 'strangerGrave')), decoy = marked.find(d => d !== his);
            assert.equal(his.text, decoy.text, 'the three read the same');
            assert.ok(EncounterLogic.checkConditions(his, here) && !EncounterLogic.checkConditions(his, elsewhere));
            const other = { col: decoys[0][0], row: decoys[0][1] };
            assert.ok(EncounterLogic.checkConditions(decoy, other) && !EncounterLogic.checkConditions(decoy, here) && !EncounterLogic.checkConditions(his, other));
            assert.ok(EncounterLogic.checkConditions({ conditions: (ds.find(d => d.attribute === 'strength').conditions || []).filter(c => c.type === 'not_at_story_place') }, other) === false, 'no ordinary dig at a marked grave');
            assert.deepEqual(decoy.outcomes.map(o => o.results.at(-1).payload.stageId).sort(), ['bones_rise', 'buried_things'], 'goods or the dead');
            // a decoy dug: struck off the map and the list
            EncounterLogic.resolveResults([decoy.outcomes[0].results[0]], { context: other, instanceId: 't' }, wm);
            assert.equal(gameState.world.strangerGraveDecoys.length, 1, 'one left');
            assert.ok(!getMarkers().some(m => m.col === other.col && m.row === other.row), 'its pin comes off');
            assert.equal(wm._storyObjects().get(`${other.col},${other.row}`), undefined, 'and the grave is gone');
            const digs = ds.filter(d => d.type === 'skill_check');
            assert.ok(digs.every(d => !(d.conditions || []).filter(c => c.type === 'not_at_story_place').every(c => EncounterLogic.checkConditions({ conditions: [c] }, here))), 'no grave-robbing his grave');
            assert.ok(digs.every(d => EncounterLogic.checkConditions({ conditions: (d.conditions || []).filter(c => c.type === 'not_at_story_place') }, elsewhere)), 'every other grave as before');

            // digging it up: the stone, the step done (with the level), the pin and the grave gone
            const inv = gameState.party.inventory; gameState.party.inventory = [];
            const res = G.stages.his_stone.decisions[0].outcomes[0].results;
            EncounterLogic.resolveResults(res, { context: here, instanceId: 't' }, wm);
            assert.ok(gameState.party.inventory.some(i => i.defId === 'grave_meteorite'), 'his stone: the Glowing Meteorite, a quest item of its own (the altar wakes Darius with it)');
            assert.equal(gameState.quests.active.shackled7.progress.obj_dig_stone, 1, 'the step: dug up');
            assert.ok(!getMarkers().some(m => m.col === at[0] && m.row === at[1]), 'the pin comes off');
            assert.equal(getMarkers().length, 0, 'and the other grave\'s with it');
            assert.equal(wm._storyObjects().get(`${at[0]},${at[1]}`), undefined, 'and the grave is nobody\'s again');
            assert.equal(EncounterLogic.checkConditions(his, here), false, 'nothing more to dig');
            gameState.party.inventory = inv;
        });
    } finally { restore(kept); }
});
