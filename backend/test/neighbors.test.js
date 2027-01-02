// "Our Neighbors" (quest shackled1): three houses by the workshop. The shopkeeper lives next door, calls out once the player is in the middle of his shop, and gives a quest of his own, "Never Late"
// (shopkeepers_brother): his brother, dead in a carriage, and their magic tonics. The other two are past talking to, and have to be killed. Told of his brother he opens his shop. Then the first
// meeting's staging in the workshop; and whoever is spoken to turns to face the player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { LAND } from '../../shared/world/landPlan.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { QuestSystem, retireQuests, settleQuests } from '../../shared/story/questSystem.js';
import { Staging } from '../../shared/story/staging/staging.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { QuestDefinitions } from '../../shared/story/questDefinitions.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { OverworldController } from '../../frontend/src/screens/overworld/overworldController.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';

const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
quiet(() => QuestSystem.init());   // (START_QUEST goes over the event bus)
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

const resolve = (results) => quiet(() => EncounterLogic.resolveResults(results, { context: {}, instanceId: 't' }, null));
const results = (id, stage, i = 0) => E[id].stages[stage].decisions[i].outcomes[0].results;

test('every village has three neighbours to meet: the two houses nearest the workshop after the shopkeeper\'s are theirs, and each is in his own until he is dead', () => {
    for (const seed of [1000, 3]) {
        const wm = village(seed), [shop] = wm.here('WORKSHOP_DOOR'), w = gameState.world;
        w.strangerHome = shop.join('_'); gameState.player = { ...(gameState.player || {}), col: shop[0], row: shop[1] + 1 };
        wm.noticeNeighbors(); assert.equal(w.neighborHouse1, null, 'nobody is sent to them yet');
        start(); wm.noticeNeighbors();
        const near = changed('HOUSE_DOOR_WOODEN').sort((a, b) => far(a, shop) - far(b, shop)).slice(0, 2).map((p) => p.join('_'));
        assert.equal(near.length, 2); assert.deepEqual([w.neighborHouse1, w.neighborHouse2], near, `seed ${seed}`);
        const seen = (id) => [...InteriorFactory.create(seed, 'ABANDONED_HOUSE', id).furniture.items].filter(([, o]) => /^NEIGHBOR/.test(o)).map(([, o]) => o);
        assert.deepEqual([seen(near[0]), seen(near[1]), seen('5_5')], [['NEIGHBOR_MADMAN'], ['NEIGHBOR_ADDICT'], []]);
        gameState.milestones = ['neighbor_one_met']; assert.deepEqual([seen(near[0]), seen(near[1])], [[], ['NEIGHBOR_ADDICT']]);
        gameState.quests.active = {}; assert.deepEqual(seen(near[1]), [], 'only while they are to be met');
    }
});

test('in any house there is room for a neighbour: a few steps from the door, open floor beside him, and the furnishing as it was', () => {
    fresh(5); start(); const w = gameState.world;
    for (let i = 0; i < 60; i++) {
        w.neighborHouse1 = null; const id = `${i}_${i * 7}`, bare = InteriorFactory.create(9, 'ABANDONED_HOUSE', id);
        w.neighborHouse1 = id; const g = InteriorFactory.create(9, 'ABANDONED_HOUSE', id), at = [...g.furniture.items].find(([, o]) => o === 'NEIGHBOR_MADMAN');
        assert.ok(at, `house ${i}`); const [c, r] = at[0].split(',').map(Number), door = g.getEntrySpawnPoint();
        assert.ok(Math.hypot(c - door.col, r - door.row) >= 2.5, `house ${i}`); assert.ok([[0, 1], [1, 0], [-1, 0]].some(([x, y]) => g.furniture.free(c + x, r + y)));
        assert.deepEqual([...g.furniture.items].filter(([, o]) => !/^NEIGHBOR/.test(o)), [...bare.furniture.items].filter(([, o]) => !/^(DEAD_FOLK|HOUSE_LURKER)/.test(o)), 'the rest of the house is the same');
        assert.ok(![...g.furniture.items].some(([, o]) => /^(DEAD_FOLK|HOUSE_LURKER)/.test(o)), 'and no dead in the way of the scene, and nobody hiding in the corners');
    }
});

test('he stands in the hall, away from the front door; and the next room is beyond the nearest doorway, on a floor that can be walked to', () => {
    fresh(5); start(); const w = gameState.world;
    for (let i = 0; i < 60; i++) {
        const id = `${i}_${i * 7}`; w.neighborHouse1 = id; const g = InteriorFactory.create(9, 'ABANDONED_HOUSE', id), [c, r] = [...g.furniture.items].find(([, o]) => o === 'NEIGHBOR_MADMAN')[0].split(',').map(Number);
        const { door, next } = g.waysOf(c, r); assert.equal(g.roomAt(c, r), 0); assert.equal(g.roomAt(door.col, door.row), 0);
        assert.ok(Math.max(Math.abs(c - door.col), Math.abs(r - door.row)) > 2, `house ${i}: not as the door opens`);
        assert.ok(g.roomAt(next.col, next.row) > 0, `house ${i}`); assert.ok(g.furniture.walk ? g.furniture.walk(next.col, next.row) : true, `house ${i}: nothing stands there`);
    }
});

test('an older village with one more house has both in it; one with none sends the player to the nearest house anywhere: all three have to be met', () => {
    for (const n of [1, 0]) {
        const wm = village(1000), [shop] = wm.here('WORKSHOP_DOOR'), w = gameState.world, near = changed('HOUSE_DOOR_WOODEN').sort((a, b) => far(a, shop) - far(b, shop));
        for (const at of near.slice(n)) w.changes[at.join()] = null;
        wm.objects = new Map([...wm.objects].filter(([, o]) => !o || o.id !== 'HOUSE_DOOR_WOODEN' || near.slice(0, n).some((p) => p[0] === o.col && p[1] === o.row)));
        w.strangerHome = shop.join('_'); gameState.player = { ...(gameState.player || {}), col: shop[0], row: shop[1] + 1 };
        const q = start(); q.nextDoor = true; for (let i = 0; i < 10; i++) quiet(() => wm.noticeNeighbors());
        if (n) { assert.deepEqual([w.neighborHouse1, w.neighborHouse2], [near[0].join('_'), near[0].join('_')]); assert.equal(q.progress.obj_neighbors || 0, 0);
            assert.deepEqual([...InteriorFactory.create(1000, 'ABANDONED_HOUSE', w.neighborHouse1).furniture.items].filter(([, o]) => /^NEIGHBOR/.test(o)).map(([, o]) => o).sort(), ['NEIGHBOR_ADDICT', 'NEIGHBOR_MADMAN']); }
        else {
            assert.deepEqual([q.progress.obj_neighbors || 0, gameState.milestones], [0, []], 'nobody is taken as met');
            const rest = changed('HOUSE_DOOR_WOODEN').sort((a, b) => far(a, shop) - far(b, shop)); if (rest.length) assert.equal(w.neighborHouse1, rest[0].join('_'));
            else { w.changes[`${shop[0] + 300},${shop[1]}`] = 'HOUSE_DOOR_WOODEN'; quiet(() => wm.noticeNeighbors()); assert.equal(w.neighborHouse1, `${shop[0] + 300}_${shop[1]}`, 'as soon as there is one'); }
        }
    }
});

test('the two others: walked up to, each can be talked to or killed quietly, each way with a reward of its own; and the three met, in any order, finish the quest', () => {
    fresh(5); gameState.party.members = []; start();
    assert.deepEqual([QuestDefinitions.shackled1.description, ...QuestDefinitions.shackled1.objectives.map((o) => o.description)], ['', 'Meet the neighbors'], 'that is all it says');
    const rewards = new Set(), to = (o) => o.outcomes ? o.outcomes[0].results : o, goes = (rs) => (rs.find((r) => r.type === 'ADVANCE_STAGE') || { payload: {} }).payload.stageId;
    for (const [npc, id, met, key, enemy] of [['NEIGHBOR_MADMAN', 'neighbor_madman', 'neighbor_one_met', 'neighbor_one', 'MAD_MAN'], ['NEIGHBOR_ADDICT', 'neighbor_addict', 'neighbor_two_met', 'neighbor_two', 'MAGIC_ADDICT']]) {
        const S = E[id].stages, open = (stage) => S[stage].decisions.filter((d) => d.type !== 'switch_character' && EncounterLogic.checkConditions(d, {})), it = M[npc].interaction;
        assert.equal(it.id, id); assert.equal(M[npc].character.facing, 'UP', 'he does not turn round for whoever comes in');
        assert.ok(!it.triggerRadius && !it.sight && !it.onArrival && M[npc].isSolid, 'nothing starts by coming near: he is walked up to and interacted with');
        assert.deepEqual(open('house').map((d) => d.text), ['Talk to him.', '[DEX] Kill him quietly.', '[ATN] Listen to the rest of the house.', 'Back away.']);
        assert.ok(!/next room|wet|laugh|another/i.test(S.house.text + S.hears_nothing.text), 'only listening tells that there is another');
        assert.match(S.hears.text, /next room|behind the wall/);
        gameState.milestones = id === 'neighbor_addict' ? ['neighbor_one_met'] : [];
        // talked to: the right word, or a fight with both
        const [answer] = open('talk'); assert.equal(answer.attribute, 'intelligence'); assert.deepEqual([goes(answer.successOutcomes[0].results), goes(answer.failureOutcomes[0].results)], ['answered', 'wrong']);
        const kill = open('house')[1]; assert.deepEqual([goes(kill.successOutcomes[0].results), goes(kill.failureOutcomes[0].results)], ['quiet', 'turns']);
        const both = to(S.turns.decisions[0])[0]; assert.equal(goes(to(S.wrong.decisions[0])), 'turns'); assert.deepEqual(both.payload.enemies.map((e) => e.id), [enemy, 'MAD_MAN']);
        assert.equal(both.payload.afterVictory.encounterId, `${id}_won`); assert.ok(E[`${id}_won`].cast.neighbor.dead && M[E[`${id}_won`].cast.neighbor.lies]);
        // listened to, once, for good: the other is waited for; else he comes, alone
        const listen = open('house')[2]; gameState.milestones.push(`${key}_listened`); assert.ok(!open('house').some((d) => d.attribute === 'attunement')); assert.equal(goes(to(open('search')[0])), 'comes'); assert.equal(open('search').length, 1);
        assert.deepEqual(to(S.comes.decisions[0])[0].payload.enemies, [{ id: 'MAD_MAN' }]);
        resolve(listen.successOutcomes[0].results.filter((r) => r.type === 'GRANT_MILESTONE')); assert.equal(open('search').length, 1); assert.equal(goes(to(open('search')[0])), 'second'); assert.ok(!JSON.stringify(S.second).includes('START_BATTLE'));
        assert.ok(!S.waits && !S.comes.text && S.comes.scene.auto && !S.second.text, 'the other comes without a word: nobody asks anything from the next room');
        for (const d of [S.answered.decisions[0], S.search.decisions[0]]) { const g = to(d).find((r) => r.type === 'GIVE_ITEM').payload.items; for (const x of g) assert.ok(ItemDefinitions[x.id], x.id); rewards.add(g.map((x) => x.id).join()); }
        // however it ends, he has been met, once, and is gone from his house
        for (const end of [to(S.leaves.decisions[0]), to(S.search.decisions[0]), to(S.search.decisions[1]), results(`${id}_won`, 'still')]) assert.ok(end.some((r) => r.type === 'GRANT_MILESTONE' && r.payload.id === met) && end.some((r) => r.type === 'REMOVE_STORY_NPC' && r.payload.objectId === npc));
        const before = gameState.quests.active.shackled1.progress.obj_neighbors || 0; resolve(results(`${id}_won`, 'still')); resolve([{ type: 'GRANT_MILESTONE', payload: { id: met } }]);
        assert.equal(gameState.quests.active.shackled1.progress.obj_neighbors, before + 1, 'counted once');
    }
    assert.equal(rewards.size, 4, 'four ways, four rewards'); gameState.milestones = ['neighbor_one_met', 'neighbor_two_met'];
    assert.deepEqual(quiet(() => settleQuests(gameState)), [], 'the shopkeeper is still to be met');
    resolve(results('crazed_shopkeeper', 'neighbors_3'));
    assert.deepEqual(quiet(() => settleQuests(gameState)), [{ questId: 'shackled1', started: ['shackled_return'] }]);
    assert.ok(gameState.quests.active.shopkeepers_brother); assert.equal(E.hooded_stranger.initialStage(), 'turnin_shackled_return', 'his brother can wait');
});

test('what the hooded man says of them, screen by screen', () => {
    const S = E.hooded_stranger.stages, on = (id) => S[id].decisions[0].outcomes[0].results.find((r) => r.type === 'ADVANCE_STAGE').payload.stageId;
    assert.deepEqual([on('offer_shackled1_2'), on('offer_shackled1_3'), on('offer_shackled1_4')], ['offer_shackled1_3', 'offer_shackled1_4', 'give_shackled1']);
    assert.deepEqual(['offer_shackled1_3', 'offer_shackled1_4', 'give_shackled1'].map((id) => S[id].text), ['"We are not the first, you and I."', '"Perhaps it\'s time to acquaint you with our neighbors."', '"And when you meet them," [pause] "make it quick."']);
});

test('the shopkeeper: his brother, and the tonics; he trades once he has them, and never offers to come along', () => {
    fresh(5); gameState.party.members = []; gameState.party.inventory = []; const S = E.crazed_shopkeeper, at = () => S.initialStage(), C = E.ruined_carriage;
    const trades = (id) => S.stages[id].decisions.some((d) => d.type === 'open_shop');
    assert.equal(at(), 'closed', 'nobody has been sent to him yet: his shop is shut'); assert.ok(!trades('closed'));
    start(); assert.equal(at(), 'neighbors');
    for (const [id, s] of Object.entries(S.stages)) assert.ok(!(s.play || []).some((c) => ['hero', 'party'].includes(c[1]) && ['walk', 'run'].includes(c[2])), `${id}: nobody is walked up to him`);
    assert.deepEqual([M.CRAZED_SHOPKEEPER_NPC.interaction.onArrival, M.CRAZED_SHOPKEEPER_NPC.interaction.calls], [undefined, { quest: 'shackled1', until: 'shopkeeper_asked' }]);
    assert.match(S.stages.neighbors_2.text, /brother/); assert.match(S.stages.neighbors_3.text, /tonics/);
    resolve(results('crazed_shopkeeper', 'neighbors_3')); assert.equal(at(), 'neighbors_waiting'); assert.equal(E.hooded_stranger.initialStage(), 'waiting_shackled1', 'two more to meet');
    // the carriage: a choice of its own, there only while he is looked for, and first
    const ask = (id) => id.stages[id.initialStage].decisions[0];
    for (const c of [C, E.ruined_carriage_cleared]) {
        assert.match(ask(c).text, /brother/); assert.deepEqual(ask(c).conditions, [{ type: 'quest_active', id: 'shopkeepers_brother' }, { type: 'lacks_milestone', id: 'brother_found' }]);
        assert.equal(ask(c).outcomes[0].results[0].payload.stageId, 'brother');
    }
    assert.ok(!results('ruined_carriage', 'brother').some((r) => r.type === 'REPLACE_OBJECT'), 'the rest of the wagon is still there to be searched');
    resolve(results('ruined_carriage', 'brother'));
    assert.ok(gameState.party.inventory.some((i) => i.defId === 'magic_tonics')); assert.ok(QuestModel.checkCompletion(gameState, 'shopkeepers_brother')); assert.equal(at(), 'brother_back');
    // no trade until he has them
    assert.ok(!['neighbors', 'neighbors_2', 'neighbors_3', 'neighbors_waiting', 'brother_back', 'brother_dead', 'brother_tonics', 'brother_drinks'].some(trades));
    assert.equal(results('crazed_shopkeeper', 'brother_back')[0].payload.stageId, 'brother_dead'); assert.equal(results('crazed_shopkeeper', 'brother_dead')[0].payload.stageId, 'brother_tonics');
    resolve(results('crazed_shopkeeper', 'brother_tonics')); assert.ok(!gameState.party.inventory.some((i) => i.defId === 'magic_tonics'), 'he has them');
    assert.equal(resolve(results('crazed_shopkeeper', 'brother_drinks')).newStageId, 'neighbors_open'); assert.ok(trades('neighbors_open'));
    assert.ok(gameState.quests.completed.includes('shopkeepers_brother')); assert.equal(at(), 'act1', 'open from now on, whoever else is still to be met'); assert.ok(trades('act1'));
});

test('a save from when he had three madmen after him, or from when they were part of "Our Neighbors", goes on with his brother; one already past them trades', () => {
    const at = () => E.crazed_shopkeeper.initialStage(), old = (fn) => { fresh(5); gameState.party.members = []; fn(gameState.quests); quiet(() => retireQuests(gameState)); };
    old((q) => { q.active.shackled_madmen = { progress: { obj_shop_madmen: 2 } }; q.completed = ['shackled1']; q.trackedIds = ['shackled_madmen']; });
    assert.deepEqual(Object.keys(gameState.quests.active).sort(), ['shackled1', 'shopkeepers_brother']); assert.equal(at(), 'neighbors_waiting');
    assert.equal(gameState.quests.active.shackled1.progress.obj_neighbors, 1, 'the other two are still to be met'); assert.equal(E.hooded_stranger.initialStage(), 'waiting_shackled1');
    // sent back to him without having met all three: the rest first; with all three met, on
    old((q) => { q.active.shackled_return = { progress: {} }; q.completed = ['shackled_stranger', 'shackled1', 'shopkeepers_brother']; gameState.milestones = ['neighbor_one_met']; });
    assert.deepEqual([Object.keys(gameState.quests.active), gameState.quests.active.shackled1.progress.obj_neighbors, at()], [['shackled1'], 2, 'act1']);
    old((q) => { q.active.shackled_return = { progress: {} }; q.completed = ['shackled_stranger', 'shackled1', 'shopkeepers_brother']; gameState.milestones = ['neighbor_one_met', 'neighbor_two_met']; });
    assert.deepEqual(Object.keys(gameState.quests.active), ['shackled_return']);
    old((q) => { q.completed = ['shackled_stranger', 'shackled1', 'shackled_madmen']; }); assert.equal(at(), 'act1'); assert.equal(E.hooded_stranger.initialStage(), 'offer_shackled3');
    for (const progress of [{ obj_shopkeeper: 0 }, { obj_shopkeeper: 0, obj_kill_madmen_part_1: 2 }]) {
        old((q) => { q.active.shackled1 = { progress }; }); assert.deepEqual(gameState.quests.active.shackled1.progress, { obj_neighbors: 0 }); assert.equal(at(), 'neighbors');
    }
    fresh(5); gameState.quests.completed = ['shackled_stranger', 'shackled1']; assert.equal(at(), 'act1'); assert.equal(E.hooded_stranger.initialStage(), 'offer_shackled3');
});

test('sent to him, he calls out in the middle of his shop, not at the door; without the quest, or in any other house, nothing happens', () => {
    fresh(5); const him = { id: 'CRAZED_SHOPKEEPER_NPC', col: 2, row: -9, interaction: M.CRAZED_SHOPKEEPER_NPC.interaction }, P = OverworldController.prototype;
    const calledAt = (c, r) => r <= 1;
    const zones = (residentPos, row = 1) => P.findEncounterZones.call({ worldManager: { terrain: { residentPos, calledAt }, getObject: (c, r) => (c === 2 && r === -9 ? him : null) }, busyObject: () => false, sightOf: () => 0, sameLevel: () => true }, 0, row).size;
    gameState.world.isInterior = true;
    assert.equal(zones([2, -9]), 0); start(); assert.equal(zones([2, -9]), 1); assert.equal(zones([2, -9], 4), 0, 'not at the door'); assert.equal(zones(undefined), 0);
    gameState.milestones = ['shopkeeper_asked']; assert.equal(zones([2, -9]), 0, 'only until he has asked'); gameState.milestones = [];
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
        play('forge_2'); play('forge_3');
        // one from each side, and he turns to face each of them before he strikes
        const turned = { madman: null, madman2: null }; play('forge_watch', () => { for (const n of Object.keys(turned)) if (!turned[n] && s.get(n).shake > 0 && s.t > 1) turned[n] = [a.dir, a.facing ? 0 : s.facing(a, s.get(n)), s.facing(s.get(n), a), s.get(n).dir]; });
        for (const n of Object.keys(turned)) { assert.equal(turned[n][0], turned[n][1], `room ${i}: he faces ${n}`); assert.equal(turned[n][2], turned[n][3], `room ${i}: ${n} faces him`); }
        assert.notEqual(turned.madman[0], turned.madman2[0], `room ${i}: he turns from one to the other`);
        assert.ok(s.get('madman').dying > 0 && s.get('madman2').dying > 0);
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

test('the other one, running in from the next room, stops with his face to the player, not to the one he came past; and the player has turned to him', () => {
    fresh(5); start(); const w = gameState.world; let n = 0;
    for (let i = 0; i < 60; i++) {
        const house = `${i}_${i * 7}`; w.neighborHouse1 = house; const g = InteriorFactory.create(9, 'ABANDONED_HOUSE', house), [c, r] = [...g.furniture.items].find(([, o]) => o === 'NEIGHBOR_MADMAN')[0].split(',').map(Number);
        const ways = g.waysOf(c, r), walk = (x, y) => (x === c && y === r ? false : g.furniture.walk ? g.furniture.walk(x, y) : g.furniture.free(x, y));
        for (const [dx, dy, dir] of [[0, 1, 'UP'], [1, 0, 'LEFT'], [-1, 0, 'RIGHT']]) {
            if (!walk(c + dx, r + dy)) continue;
            for (const id of ['neighbor_madman', 'neighbor_addict']) for (const stages of [['turns'], ['quiet', 'search', 'comes']]) {
                const s = new Staging({ cast: E[id].cast, world: { canMove: (a, b, x, y) => walk(x, y), ...ways }, hero: { col: c + dx, row: r + dy, dir }, met: { col: c, row: r, sprite: 'madmanSprite', facing: 'UP' } });
                for (const st of stages) { s.open(st, E[id].stages[st]); for (let t = 0; t < 400 && (t < 60 || !s.still); t++) s.update(1 / 30); }
                const other = s.get('other'), hero = s.get('hero'); n++;
                assert.ok(!other.out && !other.path.length); assert.equal(other.dir, s.facing(other, hero), `${house} ${id} ${stages.at(-1)}: he faces the player`);
                if (stages.length > 1) assert.equal(hero.dir, s.facing(hero, other), `${house} ${id}: the player faces him`);
            }
        }
    }
    assert.ok(n > 300, `${n} tries`);
});
