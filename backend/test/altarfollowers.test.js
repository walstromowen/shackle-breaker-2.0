// backend/test/altarfollowers.test.js: `npm test`. "Sparks of the Mad": the hooded man marks a cave on the map, and at its bottom, before the altar over the catacombs, two of
// Darius's followers stand until they are put down (altarFollowers.js, WorldManager.noticeAltarCave, InteriorFactory.altarFollowers).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { questTargets } from '../../shared/world/questMarkers.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { ActSystem } from '../../shared/story/actSystem.js';

const quiet = (f) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };
const fresh = (seed = 980) => { gameState.seed = seed; resetWorldForNewGame(); gameState.world.isInterior = false; gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] }; };
const on = (id) => { gameState.quests.active = {}; quiet(() => QuestModel.startQuest(gameState, id)); };
const results = (d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])].flatMap((o) => o.results);
const resultsOf = (s) => s.decisions.flatMap(results);

test('the cave is looked for a little at a time, before he tells of it, and is the nearest to his workshop that the player has not been at work in', () => {
    fresh();
    const wm = quiet(() => new WorldManager()), w = gameState.world, seek = () => { for (let i = 0; i < 4000 && (!wm._altarSeek || wm._altarSeek.steps); i++) wm.noticeAltarCave(20); };
    gameState.player = { ...(gameState.player || {}), col: 0, row: 0 };
    w.strangerHome = '100_60';
    on('shackled_stranger'); assert.equal(wm.noticeAltarCave(), null); assert.ok(!wm._altarSeek, 'not from the first');
    on('shackled1'); seek(); assert.ok(wm._altarSeek.at, 'found'); assert.equal(w.strangerAltarCave, null, 'and nobody\'s yet'); assert.equal(wm.noticeAltarCave(), null);
    const first = wm._altarSeek.at, far = ([c, r]) => Math.hypot(c + 1 - 100, r - 60);
    for (let r = first[1] - 1; r <= first[1] + 1; r++) assert.equal(wm._isCaveMouth(first[0], r), r === first[1], 'a cave mouth');
    assert.equal(wm.getBiomeAt(...first).id, 'PLAINS');
    // at work in it since: another is found, no nearer
    w.changes[`INT_${first.join('_')}_3,3`] = null;
    on('shackled3'); assert.equal(wm.noticeAltarCave(), null); seek();
    const at = wm.noticeAltarCave(), id = w.strangerAltarCave;
    assert.ok(at && id && id !== first.join('_')); assert.deepEqual(id.split('_').map(Number), [at[0] - 1, at[1]]); assert.ok(far([at[0] - 1, at[1]]) >= far(first));
    // and it is marked on the map, in the quest's own words, until they are dead; then the way leads back to him
    const marks = () => questTargets(wm).map((t) => [t.label, t.col, t.row]);
    assert.deepEqual(marks(), [['Kill the two magic addicts in the cave', ...at]]);
    gameState.quests.active.shackled3.progress.obj_kill_magic_addicts = 2; assert.deepEqual(marks(), [['Return to the Hooded Stranger', 100, 60]]);
});

test('at its bottom they stand before the altar, either side of the way up to it; dead, they lie there', () => {
    for (let s = 1; s <= 8; s++) {
        fresh(); Object.assign(gameState.world, { interiorBiome: 'PLAINS', strangerAltarCave: `${s}_${s}` }); on('shackled3');
        const make = () => InteriorFactory.create(s * 7919, 'CAVE', `${s}_${s}`), ids = (cave) => cave.gatheredAt.map(([c, r]) => cave.objects.get(`${c},${r}`));
        const cave = make(), { c, r } = cave.depthSpot;
        assert.deepEqual(ids(cave), ['DARIUS_FOLLOWER', 'DARIUS_FOLLOWER_2'], `cave ${s}`);
        assert.deepEqual(cave.gatheredAt, [[c - 1, r + 3], [c + 1, r + 3]]);
        for (let y = r + 2; y <= r + 4; y++) { assert.ok(cave._walkable(c, y) && !cave.solid.has(`${c},${y}`), 'the way between them is free'); assert.equal(cave._lv(c, y), cave._lv(c, r)); }
        // (the arrow in the cave points at them)
        gameState.world.isInterior = true; assert.deepEqual(questTargets({ terrain: cave, objects: new Map() }).map((t) => [t.col, t.row]), [cave.gatheredAt[0]]);
        ActSystem.grantMilestone('altar_followers_slain'); gameState.quests.active = {}; gameState.quests.completed = ['shackled3'];
        assert.deepEqual(ids(make()), ['DARIUS_FOLLOWER_DEAD', 'DARIUS_FOLLOWER_DEAD']);
        fresh(); Object.assign(gameState.world, { strangerAltarCave: `${s}_${s}` }); gameState.quests.completed = ['shackled3'];
        assert.deepEqual(make().gatheredAt, [], 'an old save that is past it: nobody');
    }
    fresh(); Object.assign(gameState.world, { strangerAltarCave: '3_3' }); on('shackled3'); ActSystem.grantMilestone('altar_followers_slain');
    assert.equal(InteriorFactory.altarFollowers()[0], 'DARIUS_FOLLOWER', 'put down by somebody else in this world: this player still has to');
    for (const id of ['DARIUS_FOLLOWER', 'DARIUS_FOLLOWER_2']) assert.equal(D[id].interaction.id, 'altar_followers');
});

test('there is no talking them round: a fight with both, or with one after a quiet knife, and either way both are counted', () => {
    const S = E.altar_followers.stages, battles = (s) => resultsOf(s).filter((r) => r.type === 'START_BATTLE').map((r) => r.payload);
    assert.deepEqual(S.found.decisions.filter((d) => d.type === 'skill_check').map((d) => d.attribute), ['attunement', 'dexterity', 'dexterity']);
    const [plain, heard] = S.found.decisions.filter((d) => d.attribute === 'dexterity'); assert.ok(heard.threshold < plain.threshold, 'what was heard helps');
    for (const s of [S.hears, S.hears_nothing]) assert.deepEqual(s.decisions.map((d) => d.text), S.found.decisions.map((d) => d.text));
    assert.deepEqual(battles(S.turn).map((p) => p.enemies.length), [2]); assert.ok(!battles(S.turn)[0].noEscape);
    const [one] = battles(S.quiet); assert.equal(one.enemies.length, 1); assert.ok(one.noEscape, 'the first is dead: nobody runs and finds him up again');
    assert.ok(resultsOf(S.quiet).some((r) => r.type === 'RECORD_KILL' && r.payload.enemyId === 'MAGIC_ADDICT'));
    for (const s of [S.turn, S.quiet]) assert.equal(battles(s)[0].afterVictory.encounterId, 'altar_followers_won');
    const won = resultsOf(E.altar_followers_won.stages.still);
    assert.ok(won.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === 'altar_followers_slain'));
    assert.deepEqual(won.filter((r) => r.type === 'REMOVE_STORY_NPC').map((r) => r.payload.objectId), ['DARIUS_FOLLOWER', 'DARIUS_FOLLOWER_2']);
    assert.ok(!/magic|meteorite|tablet/i.test(Object.values(S).map((s) => s.text).join(' ')));
});
