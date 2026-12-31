// "Our Neighbors" (quest shackled1) only asks for a visit: the shopkeeper lives next door to the workshop, calls out once the player is in the middle of his shop, and gives a quest of his own,
// "Knock, Knock" (shackled_madmen): any three madmen to kill. Told that they are dead, he opens his shop; the first meeting's staging in the workshop; and whoever is spoken to turns to face the player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { LAND } from '../../shared/world/landPlan.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { retireQuests, settleQuests } from '../../shared/story/questSystem.js';
import { Staging } from '../../shared/story/staging/staging.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { QuestDefinitions } from '../../shared/story/questDefinitions.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { OverworldController } from '../../frontend/src/screens/overworld/overworldController.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';

const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const fresh = (seed) => { gameState.seed = seed; resetWorldForNewGame(); gameState.world.isInterior = false; gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] }; };
const start = (id = 'shackled1', progress = {}) => { quiet(() => QuestModel.startQuest(gameState, id)); Object.assign(gameState.quests.active[id].progress, progress); return gameState.quests.active[id]; };
const changed = (id) => Object.entries(gameState.world.changes).filter(([, v]) => v === id).map(([k]) => k.split(',').map(Number));

/* a village of the plains near the middle of the world, made whole */
function village(seed) {
    fresh(seed);
    const wm = new WorldManager(), land = wm.terrain.land;
    for (let k = 0; k < 40; k++) for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x += Math.abs(y) === k || !k ? 1 : 2 * k) {
        const n = land.node(x, y); if (n.kind !== 'TOWN' || n.biome !== 'PLAINS') continue;
        for (let r = -64; r <= 64; r += 16) for (let c = -64; c <= 64; c += 16) quiet(() => wm.ensureChunkLoaded(Math.round(n.x) + c, Math.round(n.y) + r));
        // (its neighbours may have been made too: only what stands in this one)
        wm.here = (id) => changed(id).filter((p) => Math.hypot(p[0] - n.x, p[1] - n.y) < 70);
        return wm;
    }
    return null;
}
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('the shopkeeper lives next door to the workshop, and stays there', () => {
    assert.ok(LAND.CELL);
    const wm = village(1000), [shop] = wm.here('WORKSHOP_DOOR'), [his] = wm.here('SHOPKEEPER_HOUSE_DOOR'), houses = wm.here('HOUSE_DOOR_WOODEN');
    assert.ok(shop && his); for (const h of houses) assert.ok(far(h, shop) >= far(his, shop), 'no house nearer the workshop than his');
    gameState.world.strangerHome = shop.join('_'); gameState.player = { ...(gameState.player || {}), col: his[0], row: his[1] + 1 };
    start(); wm.noticeNeighbors();
    assert.ok(houses.length && far(his, shop) < 12); assert.deepEqual(wm.here('SHOPKEEPER_HOUSE_DOOR'), [his], 'he is next door already');
});

test('the Stranger in another smithy, or an older world: the shopkeeper moves in next door, once', () => {
    const wm = village(1000), [his] = wm.here('SHOPKEEPER_HOUSE_DOOR'), other = wm.here('HOUSE_DOOR_WOODEN').sort((a, b) => far(b, his) - far(a, his))[0];
    gameState.world.strangerHome = `${other[0] + 2}_${other[1]}`; gameState.player = { ...(gameState.player || {}), col: other[0], row: other[1] + 1 };
    start(); wm.noticeNeighbors();
    assert.deepEqual(wm.here('SHOPKEEPER_HOUSE_DOOR'), [other]); assert.equal(gameState.world.changes[his.join()], 'HOUSE_DOOR_WOODEN');
});

test('what he says follows the quest, and he never offers to come along', () => {
    fresh(5); const S = E.crazed_shopkeeper, at = () => S.initialStage();
    const trades = (id) => S.stages[id].decisions.some((d) => d.type === 'open_shop');
    assert.equal(at(), 'closed', 'nobody has been sent to him yet: his shop is shut'); assert.ok(!trades('closed'));
    start(); assert.equal(at(), 'neighbors');
    assert.deepEqual([QuestDefinitions.shackled1.description, ...QuestDefinitions.shackled1.objectives.map((o) => o.description)], ['', 'Visit the neighbors'], 'that is all it says');
    for (const [id, s] of Object.entries(S.stages)) assert.ok(!(s.play || []).some((c) => ['hero', 'party'].includes(c[1]) && ['walk', 'run'].includes(c[2])), `${id}: nobody is walked up to him`);
    assert.deepEqual([M.CRAZED_SHOPKEEPER_NPC.interaction.onArrival, M.CRAZED_SHOPKEEPER_NPC.interaction.calls], [undefined, 'shackled1']);
    const yes = S.stages.neighbors_3.decisions[0].outcomes[0].results;
    assert.deepEqual(yes.map((r) => r.type), ['GRANT_MILESTONE', 'END_ENCOUNTER']); assert.equal(yes[0].payload.id, 'shopkeeper_asked');
    gameState.party.members = []; quiet(() => EncounterLogic.resolveResults(yes, { context: {}, instanceId: 't' }, null)); quiet(() => settleQuests(gameState));
    const q = gameState.quests.active.shackled_madmen; assert.ok(q && gameState.quests.completed.includes('shackled1')); assert.equal(at(), 'neighbors_waiting');
    assert.equal(E.hooded_stranger.initialStage(), 'waiting_shackled1');
    assert.ok(!E.shop_madman && !M.SHOP_MADMAN, 'the madmen are like any others');
    // no trade until he has been told that they are dead
    assert.ok(!['neighbors', 'neighbors_2', 'neighbors_3', 'neighbors_waiting', 'neighbors_done'].some(trades));
    q.progress.obj_shop_madmen = 3; assert.equal(at(), 'neighbors_done'); assert.equal(E.hooded_stranger.initialStage(), 'waiting_shackled1', 'his to be told first');
    const told = quiet(() => EncounterLogic.resolveResults(S.stages.neighbors_done.decisions[0].outcomes[0].results, { context: {}, instanceId: 't' }, null));
    assert.equal(told.newStageId, 'neighbors_open'); assert.ok(trades('neighbors_open')); assert.equal(at(), 'act1', 'open from now on'); assert.ok(trades('act1'));
    assert.ok(gameState.quests.active.shackled_return); assert.equal(E.hooded_stranger.initialStage(), 'turnin_shackled_return', 'and back to the Stranger');
    quiet(() => EncounterLogic.resolveResults(E.hooded_stranger.stages.turnin_shackled_return.decisions[0].outcomes[0].results, { context: {}, instanceId: 't' }, null));
    assert.ok(gameState.quests.completed.includes('shackled_return')); assert.equal(E.hooded_stranger.initialStage(), 'offer_shackled3');
});

test('a save from when the madmen were part of "Our Neighbors" goes on with them, those down counted; one already past them trades', () => {
    const at = () => E.crazed_shopkeeper.initialStage();
    for (const [progress, kills] of [[{ obj_kill_madmen_part_1: 3 }, 3], [{ obj_shopkeeper: 1, obj_kill_madmen_part_1: 2 }, 2], [{ obj_shopkeeper: 1, obj_kill_madmen_part_1: 0 }, 0]]) {
        fresh(5); gameState.party.members = []; const old = start(); old.progress = progress; quiet(() => retireQuests(gameState));
        const m = gameState.quests.active.shackled_madmen; assert.ok(m && !gameState.quests.active.shackled1);
        assert.equal(m.progress.obj_shop_madmen, kills); assert.equal(at(), kills === 3 ? 'neighbors_done' : 'neighbors_waiting');
    }
    fresh(5); const early = start(); early.progress = { obj_shopkeeper: 0, obj_kill_madmen_part_1: 0 }; quiet(() => retireQuests(gameState)); assert.equal(at(), 'neighbors');
    fresh(5); gameState.quests.completed = ['shackled_stranger', 'shackled1']; assert.equal(at(), 'act1'); assert.equal(E.hooded_stranger.initialStage(), 'offer_shackled3');
});

test('sent to him, he calls out in the middle of his shop, not at the door; without the quest, or in any other house, nothing happens', () => {
    fresh(5); const him = { id: 'CRAZED_SHOPKEEPER_NPC', col: 2, row: -9, interaction: M.CRAZED_SHOPKEEPER_NPC.interaction }, P = OverworldController.prototype;
    const calledAt = (c, r) => r <= 1;
    const zones = (residentPos, row = 1) => P.findEncounterZones.call({ worldManager: { terrain: { residentPos, calledAt }, getObject: (c, r) => (c === 2 && r === -9 ? him : null) }, busyObject: () => false, sightOf: () => 0, sameLevel: () => true }, 0, row).size;
    gameState.world.isInterior = true;
    assert.equal(zones([2, -9]), 0); start(); assert.equal(zones([2, -9]), 1); assert.equal(zones([2, -9], 4), 0, 'not at the door'); assert.equal(zones(undefined), 0);
    gameState.world.isInterior = false; assert.equal(zones([2, -9]), 0);
});

test('the first meeting: side by side before him, a tile apart, they look up the room at him; he comes straight down the room at the hero, and backs straight up to stand before his table', () => {
    for (let i = 0; i < 40; i++) {
        fresh(77); quiet(() => QuestModel.startQuest(gameState, 'shackled_stranger')); gameState.world.strangerHome = `${i}_4`; gameState.world.interiorBiome = 'PLAINS';
        const g = quiet(() => InteriorFactory.create(300 + i, 'ABANDONED_WORKSHOP', `${i}_4`)), F = g.furniture, where = (id) => [...F.items].find(([, v]) => v === id)?.[0].split(',').map(Number);
        const him = where('HOODED_STRANGER_NPC'), one = where('FORGE_MADMAN'), two = where('FORGE_MADMAN_2'), hero = { col: 0, row: g.sceneRow, dir: 'UP' };
        assert.deepEqual([M.FORGE_MADMAN.character.facing, M.FORGE_MADMAN_2.character.facing], ['UP', 'UP']); assert.deepEqual([one, two], [[him[0] - 1, him[1] + 2], [him[0] + 1, him[1] + 2]], `room ${i}: a tile between them, and a tile between them and him`);
        const table = [him[0], him[1] - 1]; assert.ok(F.solid.has(table.join()), `room ${i}: the table is behind him`); assert.equal(him[0], hero.col);
        const people = [him, one, two].map(String), free = (c, r) => F.walk(c, r) && (!F.solid.has(`${c},${r}`) || people.includes(`${c},${r}`));
        const cast = E.stranger_forge.cast, found = { HOODED_STRANGER_NPC: him, FORGE_MADMAN_2: two };
        const s = new Staging({ cast, world: { canMove: (c, r, nc, nr) => free(nc, nr), bare: (c, r) => !F.solid.has(`${c},${r}`) }, hero, met: { col: one[0], row: one[1], sprite: 'madmanSprite', facing: 'UP' },
            find: (ids) => { const id = ids.find((x) => found[x]); return id ? { object: {}, col: found[id][0], row: found[id][1], sprite: 'x', facing: 'DOWN' } : null; } });
        const play = (id, each = () => {}) => { s.open(id, E.stranger_forge.stages[id]); for (let t = 0; t < 9; t += 0.05) { s.update(0.05, t > 0.2); each(); } };
        const a = s.get('stranger'), h = s.get('hero'), straight = () => assert.equal(a.x, hero.col, `room ${i}: in the middle of the room all the way`);
        play('forge'); assert.deepEqual([s.get('madman').dir, s.get('madman2').dir], ['UP', 'UP']);
        // three players with three characters each: they all have a place in the room, and none stands before the hero
        s.join(8); for (let n = 1; n <= 8; n++) { const p = s.get(`party${n}`); assert.ok(p.row >= hero.row && g.roomAt(p.col, p.row) === 'workshop', `room ${i}: ${n} at ${p.col},${p.row}`); }
        play('forge_2'); play('forge_3'); play('forge_watch'); assert.ok(s.get('madman').dying > 0 && s.get('madman2').dying > 0);
        play('forge_throat', straight); assert.deepEqual([a.col, a.row, a.dir, h.dir], [hero.col, hero.row - 1, 'DOWN', 'UP'], `room ${i}: from the north`);
        play('forge_back', straight); assert.deepEqual([a.col, a.row, a.dir, h.dir], [...him, 'DOWN', 'UP'], `room ${i}: before his table`);
    }
});

test('whoever is walked up to and spoken to turns to face the hero, unless the scene has them do something else', () => {
    const at = (dc, dr, cast, stage) => { const s = new Staging({ cast, world: { canMove: () => true }, hero: { col: 0, row: 0, dir: 'UP' }, met: { col: dc, row: dr, sprite: 'x', facing: 'DOWN' } }); s.open('a', stage); return s.get('man').dir; };
    const cast = { man: { met: true } };
    assert.deepEqual([at(2, 0, cast, {}), at(-1, 0, cast, {}), at(0, 1, cast, {}), at(0, -1, cast, {})], ['LEFT', 'RIGHT', 'UP', 'DOWN']);
    assert.equal(at(1, 0, { man: { met: true, facing: 'DOWN' } }, { play: [[0.5, 'man', 'shake', 1]] }), 'LEFT');
    assert.equal(at(1, 0, cast, { play: [[0, 'man', 'look', 'away']] }), 'DOWN', 'until the cue');
    assert.equal(at(1, 0, { man: { met: true, dead: true } }, {}), 'DOWN', 'not the dead');
});
