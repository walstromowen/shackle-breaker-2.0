// backend/test/hunts.test.js: `npm test`. Hunts (shared/story/hunts.js): quests that count the patrols on the map, not the enemies of their fights.
// While one is on, a hunted patrol's fight cannot be fled and the patrol leaves the map only beaten (patrol_down). The madmen of "Our Neighbors"
// (act 1), the desert fort's hostiles in "Unwelcome Company" (act 2, before the search for Codey), the outpost's garrison (act IV).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { events } from '../../shared/core/eventBus.js';
import { QuestDefinitions as Q, STORY_QUESTS } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { QuestSystem } from '../../shared/story/questSystem.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { huntOf, huntResults, noteDesertFortRect, desertFortRect } from '../../shared/story/hunts.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { isPatrol } from '../../shared/world/patrols.js';
import { VOICED } from '../../shared/story/voiceLines.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const quests = (active = [], completed = []) => {
    gameState.quests = { active: {}, completed: completed.slice(), trackedIds: [] };
    for (const id of active) quiet(() => QuestModel.startQuest(gameState, id));
};
const resultsOf = (enc, stage, i = 0) => { const d = enc.stages[stage].decisions[i]; return (d.outcomes || d.successOutcomes)[0].results; };
const MADMAN = { col: 10, row: 10, objectId: 'MADMAN_NPC' };

test('"Our Neighbors" counts madmen on the map, beaten, not the madmen of their fights', () => {
    const [obj] = Q.shackled1.objectives;
    assert.deepEqual([obj.type, obj.targetId, obj.amount, obj.description], ['defeat_patrol', 'MADMAN_NPC', 3, 'Put three madmen down']);
    quiet(() => QuestSystem.init());
    gameState.milestones = [];
    quests(['shackled1']);
    events.emit('ENEMY_KILLED', { enemyId: 'MAD_MAN', amount: 3 });
    assert.equal(gameState.quests.active.shackled1.progress.obj_kill_madmen_part_1 || 0, 0, 'three madmen killed in one fight are not three madmen on the map');
    for (let n = 0; n < 3; n++) quiet(() => events.emit('PATROL_DEFEATED', { objectId: 'MADMAN_NPC' }));
    assert.ok(QuestModel.checkCompletion(gameState, 'shackled1'), 'three beaten');
});

test('a hunted madman is fought to the end: no running, and gone from the map only once beaten', () => {
    const sight = E.a_disturbing_sight, charge = resultsOf(sight, 'discovery');
    quests([]);
    assert.equal(huntOf(MADMAN), null, 'no hunt without the quest');
    assert.equal(huntResults(charge, MADMAN), charge, 'and the fight is as it always was');
    quests(['shackled1']);
    assert.equal(huntOf(MADMAN).id, 'madmen');
    assert.equal(huntOf({ ...MADMAN, objectId: 'LEGIONARY_PATROL' }), null, 'a madman only');
    const hunted = huntResults(charge, MADMAN);
    assert.ok(!hunted.some(r => r.type === 'DESTROY_OBJECT'), 'still standing there if the fight is lost');
    const b = hunted.find(r => r.type === 'START_BATTLE').payload;
    assert.equal(b.noEscape, true, 'no running from it');
    assert.deepEqual(b.afterVictory, { encounterId: 'patrol_down' });
    assert.equal(b.tableId, 'madman_pack', 'the same fight otherwise');
    for (const st of ['startled_prey', 'a_howl_in_the_dark', 'enraged_lunatic', 'spotted', 'descent_into_madness', 'a_new_friend', 'rejected_by_the_magic', 'shattered_illusions'])
        assert.equal(huntResults(resultsOf(sight, st), MADMAN).find(r => r.type === 'START_BATTLE').payload.noEscape, true, st);
    assert.equal(huntResults(resultsOf(E.madman_spots_you, 'spotted'), MADMAN).find(r => r.type === 'START_BATTLE').payload.noEscape, true, 'seen first, too');
    // a quiet kill is counted
    for (const st of ['a_quiet_end', 'a_lucky_strike']) {
        const r = huntResults(resultsOf(sight, st), MADMAN).map(x => x.type);
        assert.ok(r.indexOf('PATROL_DEFEATED') >= 0 && r.indexOf('PATROL_DEFEATED') < r.indexOf('DESTROY_OBJECT'), st);
    }
    // a fight that is not with him (the rock into the bushes) is left alone, and so is one sent off (he ran: gone, not counted)
    const wild = resultsOf(sight, 'unintended_targets');
    assert.equal(huntResults(wild, MADMAN), wild);
    const fled = resultsOf(sight, 'fleeing_shadows');
    assert.equal(huntResults(fled, MADMAN), fled);
    quests(['shackled1']);
    for (let n = 0; n < 3; n++) QuestModel.updateProgress(gameState, 'shackled1', 'obj_kill_madmen_part_1', 1);
    assert.equal(huntOf(MADMAN), null, 'three down: the hunt is over, madmen are madmen again');
});

test('after the win: counted, and off the map', () => {
    const down = E.patrol_down;
    assert.ok(down);
    quests(['shackled1']);
    assert.equal(down.initialStage(MADMAN), 'madman');
    for (const st of Object.keys(down.stages)) {
        const r = resultsOf(down, st).map(x => x.type);
        assert.deepEqual(r, ['PATROL_DEFEATED', 'DESTROY_OBJECT', 'END_ENCOUNTER'], st);
    }
    assert.deepEqual(VOICED.patrol_down, [], 'the narrator');
});

test('"Unwelcome Company": the hooded man\'s first ask in the desert, before Codey; every hostile inside the fort\'s walls killed', () => {
    const S = E.hooded_stranger;
    assert.ok(STORY_QUESTS.has('stranger_fort'));
    assert.equal(Q.stranger_fort.turnIn, 'HOODED_STRANGER');
    assert.deepEqual(Q.stranger_fort.objectives.map(o => [o.type, o.targetId, o.description]), [['milestone', 'desert_fort_cleared', 'Eliminate all hostiles in the fort']]);
    assert.ok(resultsOf(S, 'desert_fort_2').some(r => r.type === 'START_QUEST' && r.payload.questId === 'stranger_fort'));
    gameState.milestones = ['act2'];
    const chain = ['shackled_stranger', 'shackled1', 'shackled3', 'shackled7', 'shackled_knight', 'shackled_altar', 'shackled8', 'shackled_sands'];
    quests([], chain);
    assert.equal(S.initialStage(), 'desert_meet_2');
    quests(['stranger_fort'], chain);
    assert.equal(S.initialStage(), 'waiting_stranger_fort');
    QuestModel.updateProgress(gameState, 'stranger_fort', 'obj_fort_hostiles', 1);
    assert.equal(S.initialStage(), 'turnin_stranger_fort');
    quests([], [...chain, 'stranger_fort']);
    assert.equal(S.initialStage(), 'desert_meet_3', 'cleared and handed in: on to Codey');
    quests(['codey_cape'], chain);
    assert.equal(S.initialStage(), 'waiting_codey_cape', 'a save already looking for Codey goes straight past it');
});

test('the desert fort: its walls found from the tent door, its hostiles counted, the hunt inside them, cleared once none is left', () => {
    Object.assign(gameState.world, { isInterior: false, changes: {}, terrainOverrides: {}, levelPaths: {}, villageStairs: [], structureChunks: null, fallenPatrols: {} });
    gameState.seed = 777;
    const lines = [];
    const log = console.log; console.log = (...a) => lines.push(a.join(' '));
    let wm;
    try { wm = new WorldManager(); for (let cx = -12; cx <= 12; cx++) for (let cy = -12; cy <= 12; cy++) wm._ensureStructuresSpawned(cx, cy); } finally { console.log = log; }
    const forts = lines.map((l) => l.match(/Building a (\d+) x (\d+) desert fort at (-?\d+), (-?\d+)/)).filter(Boolean).map((m) => ({ w: +m[1], h: +m[2], c: +m[3], r: +m[4] }));
    assert.ok(forts.length >= 3);
    const ch = gameState.world.changes;
    for (const f of forts.slice(0, 4)) {
        let door = null;
        for (let r = f.r; r < f.r + f.h && !door; r++) for (let c = f.c; c < f.c + f.w; c++) if (ch[wm._s(c, r)] === 'FORT_CRAFT_TENT_DOOR') door = [c, r];
        assert.ok(door, 'its crafting tent');
        assert.deepEqual(wm.fortWalls(door[0], door[1]), [f.c, f.r, f.c + f.w - 1, f.r + f.h - 1], 'the walls are the fort');
    }
    const f = forts[0];
    let door;
    for (let r = f.r; r < f.r + f.h && !door; r++) for (let c = f.c; c < f.c + f.w; c++) if (ch[wm._s(c, r)] === 'FORT_CRAFT_TENT_DOOR') door = [c, r];
    gameState.world.strangerDesertHome = `${door[0]}_${door[1]}`;
    gameState.milestones = ['act2'];
    quests([]);
    assert.equal(quiet(() => wm.noticeDesertFort()), null, 'nothing without the quest');
    assert.equal(desertFortRect(), null);
    quests(['stranger_fort']);
    const rect = quiet(() => wm.noticeDesertFort());
    assert.deepEqual(rect, [f.c, f.r, f.c + f.w - 1, f.r + f.h - 1]);
    const hostiles = wm.fortHostiles(rect);
    assert.ok(hostiles.length > 0 && hostiles.every(([, id]) => isPatrol(id)), 'legionaries on watch');
    assert.ok(!QuestModel.checkCompletion(gameState, 'stranger_fort'));
    // the hunt: inside the walls (and a few steps out of the gate), a patrol only
    const [k, id] = hostiles[0], [hc, hr] = k.split(',').map(Number);
    const ctx = { col: hc, row: hr, objectId: id };
    assert.equal(huntOf(ctx).id, 'desert_fort');
    assert.equal(huntOf({ col: rect[0] - 20, row: hr, objectId: id }), null, 'not out in the desert');
    assert.equal(huntOf({ ...ctx, objectId: 'BARREL' }), null);
    const P = E.legionary_patrol;
    const fight = huntResults(resultsOf(P, 'turned'), ctx);
    assert.ok(!fight.some(r => r.type === 'DESTROY_OBJECT') && fight.find(r => r.type === 'START_BATTLE').payload.noEscape);
    const distracted = P.stages.distracted.decisions[0].outcomes[0].results;
    assert.ok(distracted.some(r => r.type === 'DESTROY_OBJECT'));
    assert.ok(!huntResults(distracted, ctx).some(r => r.type === 'DESTROY_OBJECT'), 'distracted, he goes back to his round: the fort is cleared by killing');
    const slain = huntResults(P.stages.slain.decisions[0].outcomes[0].results, ctx).map(r => r.type);
    assert.ok(slain.includes('PATROL_DEFEATED') && slain.includes('DESTROY_OBJECT'), 'a quiet kill counts');
    assert.equal(E.patrol_down.initialStage(ctx), 'fort');
    // all of them killed (DESTROY_OBJECT: their cells cleared): on the way out, the fort is cleared
    for (const [key] of hostiles) { const [c, r] = key.split(',').map(Number); quiet(() => wm.modifyWorld(c, r, null)); }
    assert.deepEqual(wm.fortHostiles(rect), []);
    quiet(() => wm.noticeDesertFort());
    assert.ok(gameState.milestones.includes('desert_fort_cleared'));
    assert.ok(QuestModel.checkCompletion(gameState, 'stranger_fort'), 'ready to hand in');
    assert.equal(huntOf(ctx), null, 'the hunt is over');
    noteDesertFortRect(null);
});

test('the outpost\'s objective reads as the others do', () => {
    assert.equal(Q.storm_outpost.objectives.find(o => o.id === 'obj_garrison').description, 'Eliminate all hostiles in the outpost');
});
