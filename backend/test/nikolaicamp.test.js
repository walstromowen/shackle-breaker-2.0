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
    gameState.world.nikolaiCamp = '100,-900';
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
    assert.deepEqual(seen, ['comes_m1', 'brother_m1', 'his_work_m1', 'dragged_m1', 'need_m1', 'halls_m1', 'ahead']);
    assert.match(H.stages.halls_m1.text, /old halls under it.*we go in together/);
    assert.ok(results(H.stages.ahead.decisions[0]).some((x) => x.type === 'GRANT_MILESTONE' && x.payload.id === 'nikolai_orders_read'));
    setWorldFlag('nikolai_orders_read'); assert.equal(H.initialStage(), 'again', 'it can be read again');
    for (const id of ['mentoras_parted', 'mentoras_north', 'nikolai_camp_found', 'nikolai_camp_cleared', 'nikolai_orders_read']) assert.ok(isWorldFlag(id), id);
    assert.ok(Q.nikolai_camp.autoComplete && !Q.nikolai_camp.turnIn);
    assert.equal(speakerOf('nikolai_hunters', 'order'), 'JAEGER');
});

test('the old road is only for a save that was on it: a new game, and one parted from Mentoras, never are', () => {
    world(777); assert.equal(oldRoad(), false, 'a new game');
    for (const id of ['darius_slain', 'nikoli_met', 'jaeger_met']) { world(777); setWorldFlag(id); gameState.milestones.push(id); assert.equal(oldRoad(), true, id); }
    setWorldFlag('mentoras_parted'); assert.equal(oldRoad(), false);
});
