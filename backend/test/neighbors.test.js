// "Our Neighbors" (quest shackled1): the shopkeeper lives next door to the workshop and asks the player to track down three madmen, who are then out in the grass
// round his village, each by himself; the first meeting's staging in the workshop; and whoever is spoken to turns to face the player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { LAND } from '../../shared/world/landPlan.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { retireQuests } from '../../shared/story/questSystem.js';
import { Staging } from '../../shared/story/staging/staging.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';

const quiet = (fn) => { const l = console.log; console.log = () => {}; try { return fn(); } finally { console.log = l; } };
const fresh = (seed) => { gameState.seed = seed; resetWorldForNewGame(); gameState.world.isInterior = false; gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] }; };
const start = (progress = {}) => { quiet(() => QuestModel.startQuest(gameState, 'shackled1')); Object.assign(gameState.quests.active.shackled1.progress, progress); return gameState.quests.active.shackled1; };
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

test('the shopkeeper lives next door; once he has asked, three madmen are out in the grass round his village, apart, and new ones only for those still to find', () => {
    assert.ok(LAND.CELL);
    const wm = village(1000), [shop] = wm.here('WORKSHOP_DOOR'), [his] = wm.here('SHOPKEEPER_HOUSE_DOOR'), houses = wm.here('HOUSE_DOOR_WOODEN');
    assert.ok(shop && his); for (const h of houses) assert.ok(far(h, shop) >= far(his, shop), 'no house nearer the workshop than his');
    gameState.world.strangerHome = shop.join('_'); gameState.player = { ...(gameState.player || {}), col: his[0], row: his[1] + 1 };
    const q = start();
    assert.equal(wm.noticeShopMadmen(), 0, 'not before he has asked'); assert.equal(changed('SHOP_MADMAN').length, 0);
    assert.ok(houses.length && far(his, shop) < 12); assert.deepEqual(wm.here('SHOPKEEPER_HOUSE_DOOR'), [his], 'he is next door already');
    q.progress.obj_shopkeeper = 1;
    assert.equal(quiet(() => wm.noticeShopMadmen()), 3);
    const mad = changed('SHOP_MADMAN');
    assert.equal(mad.length, 3); assert.deepEqual(q.madmenAt.slice().sort(), mad.map((m) => m.join()).sort());
    for (const m of mad) { assert.ok(far(m, his) >= 12 && far(m, his) <= 28, `${far(m, his)} from his door`); assert.equal(wm.getObjectAt(...m)?.id, 'SHOP_MADMAN'); for (const o of mad) if (o !== m) assert.ok(far(o, m) >= 3); }
    assert.equal(wm.noticeShopMadmen(), 0, 'they are there');
    // one beaten: two left, and none comes back
    wm.modifyWorld(...mad[0], null); q.progress.obj_kill_madmen_part_1 = 1;
    assert.equal(wm.noticeShopMadmen(), 0);
    // another player's quest took one: there is one more for this player
    wm.modifyWorld(...mad[1], null);
    assert.equal(quiet(() => wm.noticeShopMadmen()), 1); assert.equal(changed('SHOP_MADMAN').length, 2);
});

test('the Stranger in another smithy, or an older world: the shopkeeper moves in next door, once', () => {
    const wm = village(1000), [his] = wm.here('SHOPKEEPER_HOUSE_DOOR'), other = wm.here('HOUSE_DOOR_WOODEN').sort((a, b) => far(b, his) - far(a, his))[0];
    gameState.world.strangerHome = `${other[0] + 2}_${other[1]}`; gameState.player = { ...(gameState.player || {}), col: other[0], row: other[1] + 1 };
    start(); wm.noticeShopMadmen();
    assert.deepEqual(wm.here('SHOPKEEPER_HOUSE_DOOR'), [other]); assert.equal(gameState.world.changes[his.join()], 'HOUSE_DOOR_WOODEN');
});

test('what he says follows the quest, and he never offers to come along', () => {
    fresh(5); const S = E.crazed_shopkeeper, at = () => S.initialStage();
    assert.equal(at(), 'act1'); const q = start(); assert.equal(at(), 'neighbors');
    const yes = S.stages.neighbors_3.decisions[0].outcomes[0].results;
    assert.deepEqual(yes.map((r) => r.type), ['GRANT_MILESTONE', 'END_ENCOUNTER']); assert.equal(yes[0].payload.id, 'shopkeeper_asked');
    gameState.milestones = ['shopkeeper_asked']; q.progress.obj_shopkeeper = 1; assert.equal(at(), 'neighbors_waiting');
    assert.deepEqual([0, 1, 2].map((n) => { q.progress.obj_kill_madmen_part_1 = n; return E.shop_madman.initialStage(); }), ['first', 'second', 'third']);
    q.progress.obj_kill_madmen_part_1 = 3; assert.equal(at(), 'neighbors_done'); assert.equal(E.hooded_stranger.initialStage(), 'turnin_shackled1', 'back to the Stranger');
    delete gameState.quests.active.shackled1; assert.equal(at(), 'act1');
    // a save from when it was any three madmen: done, and only to be handed in
    const old = start({ obj_kill_madmen_part_1: 3 }); delete old.progress.obj_shopkeeper; retireQuests(gameState);
    assert.ok(QuestModel.checkCompletion(gameState, 'shackled1'));
});

test('the first meeting: they face him as the room is walked into; he comes straight down the room at the hero, and backs straight up to stand before his table', () => {
    for (let i = 0; i < 40; i++) {
        fresh(77); quiet(() => QuestModel.startQuest(gameState, 'shackled_stranger')); gameState.world.strangerHome = `${i}_4`; gameState.world.interiorBiome = 'PLAINS';
        const g = quiet(() => InteriorFactory.create(300 + i, 'ABANDONED_WORKSHOP', `${i}_4`)), F = g.furniture, where = (id) => [...F.items].find(([, v]) => v === id)?.[0].split(',').map(Number);
        const him = where('HOODED_STRANGER_NPC'), one = where('FORGE_MADMAN'), two = where('FORGE_MADMAN_2'), hero = { col: 0, row: g.room.maxR - 1, dir: 'UP' };
        assert.deepEqual([M.FORGE_MADMAN.character.facing, M.FORGE_MADMAN_2.character.facing], ['RIGHT', 'LEFT']); assert.ok(one[0] < him[0] && two[0] > him[0], 'one on each side, turned to him');
        const table = [him[0], him[1] - 1]; assert.ok(F.solid.has(table.join()), `room ${i}: the table is behind him`); assert.equal(him[0], hero.col);
        const people = [him, one, two].map(String), free = (c, r) => F.walk(c, r) && (!F.solid.has(`${c},${r}`) || people.includes(`${c},${r}`));
        const cast = E.stranger_forge.cast, found = { HOODED_STRANGER_NPC: him, FORGE_MADMAN_2: two };
        const s = new Staging({ cast, world: { canMove: (c, r, nc, nr) => free(nc, nr), bare: (c, r) => !F.solid.has(`${c},${r}`) }, hero, met: { col: one[0], row: one[1], sprite: 'madmanSprite', facing: 'RIGHT' },
            find: (ids) => { const id = ids.find((x) => found[x]); return id ? { object: {}, col: found[id][0], row: found[id][1], sprite: 'x', facing: 'DOWN' } : null; } });
        const play = (id, each = () => {}) => { s.open(id, E.stranger_forge.stages[id]); for (let t = 0; t < 9; t += 0.05) { s.update(0.05, t > 0.2); each(); } };
        const a = s.get('stranger'), h = s.get('hero'), straight = () => assert.equal(a.x, hero.col, `room ${i}: in the middle of the room all the way`);
        play('forge'); play('forge_2'); play('forge_3'); play('forge_watch'); assert.ok(s.get('madman').dying > 0 && s.get('madman2').dying > 0);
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
