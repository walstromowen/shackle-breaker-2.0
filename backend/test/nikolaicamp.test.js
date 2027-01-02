// backend/test/nikolaicamp.test.js: `npm test`. Nikolai's camp at the edge of the snow (quest nikolai_camp): where it is (world/nikolaiCamp.js), what stands in it as the story goes on, the wide
// ring that leads to it, its scenes (story/encounters/story/nikolaiCamp.js), and the old road that saves from before it stay on (story/heroes.js oldRoad).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { pickCamp, nikolaiCampObjects, campArea, CAMP_BOX, SNOW } from '../../shared/world/nikolaiCamp.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';
import { questTargets, MAIN_LINE } from '../../shared/world/questMarkers.js';
import { QuestDefinitions as Q, STORY_QUESTS } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { oldRoad } from '../../shared/story/heroes.js';
import { setWorldFlag, isWorldFlag } from '../../shared/story/worldStory.js';
import { speakerOf } from '../../shared/story/voiceLines.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const world = (seed) => quiet(() => {
    gameState.seed = seed; resetWorldForNewGame();
    gameState.world.isInterior = false; gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] };
    return new WorldManager();
});
const objects = () => { const out = new Map(); nikolaiCampObjects(out); return out; };
const count = (re) => [...objects().values()].filter((id) => re.test(id || '')).length;
const results = (d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])].flatMap((o) => o.results);

test('the camp is found once the quest is there: on level snow, the same for the same world, and never before it is asked for', () => {
    const wm = world(777), w = gameState.world;
    assert.equal(wm.noticeNikolaiCamp(Infinity), false); assert.equal(w.nikolaiCamp, null, 'no quest, no camp');
    gameState.quests.active.shackled8 = { progress: {} };
    assert.equal(wm.noticeNikolaiCamp(Infinity), false); assert.equal(w.nikolaiCamp, null, 'looked for ahead of time, but not put down');
    gameState.quests.active = {}; quiet(() => QuestModel.startQuest(gameState, 'nikolai_camp'));
    assert.equal(quiet(() => wm.noticeNikolaiCamp()), true, 'there at once');
    const [c, r] = w.nikolaiCamp.split(',').map(Number), land = wm.terrain.land;
    for (let y = r + CAMP_BOX[1]; y <= r + CAMP_BOX[3]; y++) for (let x = c + CAMP_BOX[0]; x <= c + CAMP_BOX[2]; x++) {
        assert.equal(wm.terrain._naturalBiomeAt(x, y).id, SNOW, `${x},${y}`);
        assert.equal(land.levelAt(x, y), land.levelAt(c, r), `${x},${y}: level`); assert.ok(!land.onPath(x, y), `${x},${y}: off the path`);
    }
    assert.deepEqual(pickCamp(wm.terrain, [0, 0]), [c, r], 'the same again');
    assert.equal(quiet(() => wm.noticeNikolaiCamp()), false, 'once');
});

test('the marker is a wide ring with the camp somewhere in it, until the camp is found', () => {
    const wm = world(777), w = gameState.world; w.nikolaiCamp = '100,-900';
    quiet(() => QuestModel.startQuest(gameState, 'nikolai_camp'));
    assert.ok(MAIN_LINE.includes('nikolai_camp') && STORY_QUESTS.has('nikolai_camp'));
    const [c, r, radius] = campArea(), off = Math.hypot(c - 100, r + 900);
    assert.ok(radius >= 50 && off < radius && off > 10, 'in it, but not in its middle');
    const [t] = questTargets(wm); assert.deepEqual([t.col, t.row, t.radius], [c, r, radius]);
    setWorldFlag('nikolai_camp_found'); assert.deepEqual(campArea(), [100, -900]);
});

test('what stands there: a tent, a cold fire, three dead men and three leopards at them, which lie dead once beaten', () => {
    world(777); gameState.world.nikolaiCamp = null; assert.equal(objects().size, 0);
    gameState.world.nikolaiCamp = '100,-900'; setWorldFlag('darius_slain');
    for (const id of objects().values()) if (id) assert.ok(M[id], id);
    assert.deepEqual([count(/^OUTPOST_TENT$/), count(/CAMPFIRE_OUT/), count(/HUNTER_EATEN/), count(/LEOPARD_FEEDING/), count(/HUNTER_DEAD|LEOPARD_DEAD/)], [1, 1, 3, 3, 0]);
    assert.equal(M.SNOW_LEOPARD_FEEDING_LEFT.interaction.id, 'nikolai_camp'); assert.ok(M.SNOW_LEOPARD_FEEDING_LEFT.interaction.triggerRadius >= 2, 'coming near is enough');
    assert.ok(!M.NIKOLAI_HUNTER_EATEN_1.interaction, 'nobody looks at the dead past the leopards');
    setWorldFlag('nikolai_camp_cleared');
    assert.deepEqual([count(/LEOPARD_FEEDING|EATEN/), count(/HUNTER_DEAD/), count(/LEOPARD_DEAD/)], [0, 3, 3]);
    assert.equal(M.NIKOLAI_HUNTER_DEAD_1.interaction.id, 'nikolai_hunters');
});

test('the leopards: a roll makes the fight easier, and no way past them; then the order, and the quest is done', () => {
    const A = E.nikolai_camp.stages, fight = (id) => results(A[id].decisions[0]).find((x) => x.type === 'START_BATTLE').payload;
    assert.equal(fight('turn').enemies.length, 3); assert.equal(fight('scatter').enemies.length, 2);
    assert.ok(fight('strike').enemies[0].startingStatuses.some((s) => s.id === 'bleed'));
    for (const id of ['turn', 'scatter', 'strike']) { assert.ok(fight(id).enemies.every((e) => (e.id || e) === 'SNOW_LEOPARD')); assert.equal(fight(id).afterVictory.encounterId, 'nikolai_camp_won'); }
    assert.equal(A.feeding.decisions.filter((d) => d.type === 'skill_check').length, 2);
    const H = E.nikolai_hunters; world(777);
    assert.equal(H.initialStage(), 'found');
    assert.match(H.stages.order.text, /General Jaeger Ironson.*Nikolai Ironson is a traitor to Panzeria.*Hunt him down, and kill him/);
    assert.match(H.stages.gone.text, /None of them is Nikolai/);
    // Mentoras comes, and tells from the tracks that Nikolai was taken alive; in a world where he went elsewhere, the order is the end of it
    const by = (flag) => H.stages.gone.decisions.find((d) => d.conditions[0].type === flag), to = (d) => results(d).find((x) => x.type === 'ADVANCE_STAGE')?.payload.stageId;
    assert.deepEqual(results(by('lacks_milestone')).map((x) => x.type), ['GRANT_MILESTONE', 'END_ENCOUNTER']);
    const seen = []; for (let id = to(by('has_milestone')); id; id = to(H.stages[id].decisions[0])) { seen.push(id); if (id !== 'ahead') assert.equal(speakerOf('nikolai_hunters', id), 'STRANGER', id); }
    assert.deepEqual(seen, ['comes_m1', 'brother_m1', 'his_work_m1', 'dragged_m1', 'need_m1', 'towns_m1', 'worse_m1', 'split_m1', 'ahead']);
    assert.match(H.stages.towns_m1.text, /Holzheim, Aschfeld, Hohenfest/); assert.match(H.stages.worse_m1.text, /laughing up here too/);
    assert.ok(results(H.stages.ahead.decisions[0]).some((x) => x.type === 'GRANT_MILESTONE' && x.payload.id === 'nikolai_orders_read'));
    setWorldFlag('nikolai_orders_read'); assert.equal(H.initialStage(), 'again', 'it can be read again');
    for (const id of ['mentoras_parted', 'mentoras_north', 'nikolai_camp_found', 'nikolai_camp_cleared', 'nikolai_orders_read']) assert.ok(isWorldFlag(id), id);
    assert.ok(Q.nikolai_camp.autoComplete && !Q.nikolai_camp.turnIn);
    assert.equal(speakerOf('nikolai_hunters', 'order'), 'JAEGER');
});

test('the old road is only for a save that was on it: a new game, and one parted from Mentoras, never are', () => {
    world(777); assert.equal(oldRoad(), false, 'a new game');
    for (const id of ['nikoli_met', 'jaeger_met']) { setWorldFlag(id); assert.equal(oldRoad(), false, `${id}: act I is the same for everyone`); }
    setWorldFlag('darius_slain'); assert.equal(oldRoad(), true);
    setWorldFlag('mentoras_parted'); assert.equal(oldRoad(), false);
});

test('act I: he camps in the first clearing of the snow the player comes near, out of sight, and it is the same camp that is found empty in act II', () => {
    const wm = world(777), w = gameState.world, land = wm.terrain.land, spot = pickCamp(wm.terrain, [0, 0]);
    assert.ok(!wm.noticeNikolaiFire(0, 0, Infinity), 'not on the plains');
    let at = null;   // walk up to a clearing from the south
    for (let d = 100; d > 0 && !at; d--) if (quiet(() => wm.noticeNikolaiFire(spot[0], spot[1] + d, Infinity))) at = [spot[0], spot[1] + d];
    assert.ok(at, 'come upon'); const [c, r] = w.nikolaiCamp.split(',').map(Number);
    assert.ok(Math.abs(c - at[0]) > 30 || Math.abs(r - at[1]) > 22, 'out of sight'); assert.ok(Math.hypot(c - at[0], r - at[1]) < 80, 'and not far');
    assert.equal(wm.terrain._naturalBiomeAt(c, r).id, SNOW); assert.ok(!land.onPath(c, r));
    assert.ok(!wm.noticeNikolaiFire(c, r, Infinity), 'once');
    assert.deepEqual([count(/^NIKOLI_NPC_WATCHING$/), count(/STALKING/), count(/^CAMPFIRE$/), count(/HUNTER|FEEDING/)], [1, 3, 1, 0]);
    setWorldFlag('nikoli_met'); setWorldFlag('nikoli_told');
    assert.deepEqual([count(/^NIKOLI_NPC$/), count(/STALKING/), count(/LEOPARD_DEAD/)], [1, 0, 3], 'met, and told: he stays, and the cats lie where they fell');
    assert.deepEqual(campArea(), [c, r], 'the player knows where it is');
    setWorldFlag('darius_slain'); setWorldFlag('mentoras_parted');
    assert.deepEqual([count(/^NIKOLI/), count(/CAMPFIRE_OUT/), count(/HUNTER_EATEN/), count(/FEEDING/), count(/LEOPARD_DEAD/)], [0, 1, 3, 3, 0], 'act II: taken');
    quiet(() => QuestModel.startQuest(gameState, 'nikolai_camp')); assert.ok(!wm.noticeNikolaiCamp(Infinity)); assert.equal(w.nikolaiCamp, `${c},${r}`);
});

test('the war beast dead and Nikolai taken: what he promised for it is at his camp', () => {
    world(777); const H = E.nikolai_hunters; setWorldFlag('nikolai_orders_read');
    quiet(() => QuestModel.startQuest(gameState, 'panzerian_war_beast')); assert.equal(H.initialStage(), 'again', 'not before it is dead');
    gameState.quests.active.panzerian_war_beast.progress = { obj_kill_panzerkamfer: 1 }; assert.equal(H.initialStage(), 'owed');
    assert.ok(results(H.stages.owed.decisions[0]).some((x) => x.type === 'COMPLETE_QUEST' && x.payload.questId === 'panzerian_war_beast'));
});

test('what was said to the brothers comes back at the end of act I', () => {
    const A = E.act_two.stages, can = (id, flags) => A[id].decisions.filter((d) => (d.conditions || []).every((c) => flags.includes(c.id) === (c.type === 'has_milestone'))).map((d) => results(d)[0].payload.stageId);
    assert.deepEqual(can('nikolai_m1', []), ['friend_m1']);
    assert.deepEqual(can('nikolai_m1', ['nikoli_met']), ['known_m1']);
    assert.deepEqual(can('nikolai_m1', ['nikoli_met', 'jaeger_met']), ['known_m1', 'catacombs_m1']);
    assert.deepEqual(can('not_him_m1', ['jaeger_met', 'jaeger_told']), ['told_him_m1']); assert.deepEqual(can('not_him_m1', ['jaeger_met']), ['told_none_m1']);
    for (const id of ['known_m1', 'told_him_m1', 'told_none_m1']) assert.deepEqual(can(id, []), ['friend_m1'], id);
    assert.deepEqual(can('differ_m1', []), ['north_m1']); assert.deepEqual(can('differ_m1', ['nikoli_met']), ['meet_m1'], 'no rough mark on the map for someone who has sat by his fire');
});
