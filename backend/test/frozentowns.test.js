// backend/test/frozentowns.test.js: `npm test`. The three frozen towns of Panzeria (quest frozen_towns): where they are and what stands in them (world/frozenTowns.js), their scenes
// (story/encounters/story/frozenTowns.js), and the people in the streets of every other village in the snow (structures.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { TOWNS, pickTowns, frozenTownObjects, townsKnown, townArea } from '../../shared/world/frozenTowns.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { STRUCTURES } from '../../shared/world/structures.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';
import { MAIN_LINE, questTargets } from '../../shared/world/questMarkers.js';
import { QuestDefinitions as Q, STORY_QUESTS } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { retireQuests } from '../../shared/story/questSystem.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { setWorldFlag, isWorldFlag } from '../../shared/story/worldStory.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';
import { speakerOf } from '../../shared/story/voiceLines.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const world = (seed) => quiet(() => {
    gameState.seed = seed; resetWorldForNewGame();
    gameState.world.isInterior = false; gameState.milestones = []; gameState.quests = { active: {}, completed: [], trackedIds: [] };
    return new WorldManager();
});
/* nothing has happened yet in them */
const fresh = () => { gameState.milestones = []; for (const k of Object.keys(gameState.world.changes)) if (k.startsWith('story:')) delete gameState.world.changes[k]; };
const results = (d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])].flatMap((o) => o.results);
const SCENES = ['holzheim', 'aschfeld', 'hohenfest'];

/* a world with the quest under way, and its three towns built */
let built = null;
const towns = () => built || (built = quiet(() => {
    const wm = world(777); gameState.world.nikolaiCamp = pickCampAt(wm); QuestModel.startQuest(gameState, 'frozen_towns');
    wm.noticeFrozenTowns(Infinity);
    const at = gameState.world.frozenTowns.split('|').map((p) => wm.terrain.land.node(...p.split(',').map(Number)));
    const C = wm.CHUNK_SIZE;
    for (const n of at) {
        gameState.player = { ...gameState.player, col: Math.round(n.x), row: Math.round(n.y) };
        const cx = Math.floor(n.x / C), cy = Math.floor(n.y / C);
        for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) wm._ensureStructuresSpawned(cx + x, cy + y);
        wm.noticeFrozenTowns(Infinity);
    }
    return { wm, at };
}));
const pickCampAt = (wm) => { QuestModel.startQuest(gameState, 'nikolai_camp'); wm.noticeNikolaiCamp(Infinity); return gameState.world.nikolaiCamp; };
const objects = (wm) => { const out = new Map(); frozenTownObjects(out, wm); return out; };
const found = (wm, re) => [...objects(wm)].filter(([, id]) => re.test(id || ''));

test('three towns of the snow are picked, one after the other along the road, the same in the same world', () => {
    const { wm, at } = towns();
    assert.equal(at.length, 3); assert.equal(new Set(at.map((n) => `${n.x},${n.y}`)).size, 3);
    for (const n of at) { assert.equal(n.kind, 'TOWN'); assert.equal(n.biome, 'SNOWY_MOUNTAINS'); }
    assert.equal(townsKnown(wm), 3, 'all three have been built');
    assert.ok(MAIN_LINE.includes('frozen_towns') && STORY_QUESTS.has('frozen_towns'));
});

test('their signs are read in order, and the marker goes from town to town', () => {
    const { wm, at } = towns(); fresh();
    for (const t of TOWNS) assert.ok([t.flag, t.down].every(isWorldFlag), t.name);
    for (let i = 0; i < 3; i++) {
        const [c, r, radius] = townArea(wm); assert.ok(Math.hypot(c - at[i].x, r - at[i].y) < radius, `the marker is at ${TOWNS[i].name}`);
        assert.ok(questTargets(wm).some((t) => t.col === c && t.row === r));
        const open = found(wm, /^NIKOLAI_SIGN_(BLOCK|CLOAK|FEAST)$/).map(([, id]) => id), all = ['NIKOLAI_SIGN_BLOCK', 'NIKOLAI_SIGN_CLOAK', 'NIKOLAI_SIGN_FEAST'];
        assert.deepEqual(open.sort(), all.slice(0, i + 1).sort());
        setWorldFlag(TOWNS[i].flag);
    }
    assert.equal(townArea(wm), null);
    fresh();
});

test('what stands there: firewood and no fire, burnt houses, a wedding; an order on every square; nobody is sane and no soldier is left', () => {
    const { wm } = towns(), all = objects(wm);
    for (const id of all.values()) if (id) assert.ok(M[id], id);
    assert.ok(found(wm, /^FIREWOOD_STACK$/).length >= 5); assert.ok(found(wm, /^BURNT_/).length >= 3, 'Aschfeld burnt its houses');
    assert.equal(found(wm, /^FESTIVAL_POLE$/).length, 1); assert.equal(found(wm, /^FROZEN_FOLK_FIDDLE$/).length, 1);
    assert.deepEqual(found(wm, /^JAEGER_NOTICE/).map(([, id]) => id).sort(), ['JAEGER_NOTICE_1', 'JAEGER_NOTICE_2', 'JAEGER_NOTICE_3']);
    assert.ok(found(wm, /^FROZEN_FOLK_/).length >= 20, 'a town full of people');
    assert.equal(found(wm, /^FROZEN_WAKER_/).length, 11); assert.equal(found(wm, /_DEAD$/).length, 0);
    // none of them is in the way of what has to be reached: a side of every sign is free
    for (const [key] of found(wm, /^NIKOLAI_SIGN_/)) {
        const [c, r] = key.split(',').map(Number);
        assert.ok([[0, 1], [-1, 0], [1, 0], [0, -1]].some(([x, y]) => !all.get(`${c + x},${r + y}`)), `${all.get(key)} can be walked up to`);
    }
    setWorldFlag('frozen_down_1'); assert.equal(found(wm, /_DEAD$/).length, 3, 'beaten, they lie where they stood'); fresh();
    setWorldFlag('frozen_rest_1'); assert.equal(found(wm, /_DEAD$/).length, 1, 'the woodcutter lay down by himself'); fresh();
});

test('each town: two rolls or a fight, and every way through ends with its sign read', () => {
    SCENES.forEach((id, i) => {
        const e = E[id], flag = TOWNS[i].flag, all = Object.entries(e.stages).flatMap(([s, x]) => x.decisions.map((d) => [s, d]));
        fresh();
        const rolls = all.filter(([, d]) => d.type === 'skill_check'); assert.equal(rolls.length, 2, id);
        const battle = all.flatMap(([, d]) => results(d)).filter((x) => x.type === 'START_BATTLE'); assert.equal(battle.length, 1);
        assert.ok(battle[0].payload.enemies.every((x) => ENTITY_DEFINITIONS[x.id])); assert.equal(battle[0].payload.afterVictory.encounterId, `${id}_won`);
        // every button, whatever is rolled, leads on to the sign (or the player walks away from it)
        for (const [enc, north] of [[id, true], [id, false], [`${id}_won`, true], [`${id}_won`, false]]) {
            const stages = E[enc].stages, seen = new Set(), todo = [enc === id ? e.initialStage() : E[enc].initialStage], ends = [];
            while (todo.length) {
                const s = todo.pop(); if (seen.has(s)) continue; seen.add(s); assert.ok(stages[s], `${enc}.${s}`);
                for (const d of stages[s].decisions) {
                    if ((d.conditions || []).some((c) => (c.type === 'has_milestone' && !north) || (c.type === 'lacks_milestone' && north))) continue;
                    const rs = results(d); for (const x of rs) if (x.type === 'ADVANCE_STAGE') todo.push(x.payload.stageId);
                    if (rs.some((x) => x.type === 'GRANT_MILESTONE' && x.payload.id === flag)) ends.push(s);
                }
            }
            assert.ok(ends.length >= 1, `${enc}: the sign is read`);
        }
        assert.equal(typeof e.initialStage(), 'string'); assert.equal(Q.frozen_towns.objectives[i].targetId, flag);
        setWorldFlag(flag); assert.equal(e.initialStage(), 'again'); fresh();
    });
    assert.match(E.hohenfest.stages.road_m1.text, /old halls under it.*we go in together/, 'the road ends at the outpost');
    for (const s of ['comes_m1', 'orders_m1', 'careful_m1', 'road_m1']) assert.equal(speakerOf('hohenfest', s), 'STRANGER');
});

test('nobody in the three towns says what the madness is', () => {
    for (const id of [...SCENES, ...SCENES.map((s) => `${s}_won`), 'frozen_folk', 'jaeger_notice']) for (const [s, x] of Object.entries(E[id].stages)) {
        assert.doesNotMatch(`${x.text} ${x.scene?.shows || ''}`, /magic|artifact|tablet|dolos|shackled|curse|another world/i, `${id}.${s}`);
    }
});

test('anyone in the streets can be looked at, and has a line of their own; the notices are in order', () => {
    const at = (enc, objectId) => E[enc].initialStage({ objectId });
    for (const [id, d] of Object.entries(M)) if (d.interaction?.id === 'frozen_folk') assert.ok(E.frozen_folk.stages[at('frozen_folk', id)], id);
    assert.notEqual(at('frozen_folk', 'FROZEN_FOLK_SWEEP_2'), at('frozen_folk', 'FROZEN_FOLK_SMITH')); assert.ok(E.frozen_folk.stages[E.frozen_folk.initialStage()]);
    for (const n of [1, 2, 3]) assert.equal(at('jaeger_notice', `JAEGER_NOTICE_${n}`), `notice_${n}`);
    for (const id of STRUCTURES.ABANDONED_VILLAGE_SNOWY.madmen.pool) assert.ok(M[id], id);
});

test('the frozen townsfolk and the houses of the snow are their own drawings, not the plains\'', () => {
    for (const id of ['FROZEN_TOWNSMAN', 'FROZEN_TOWNSWOMAN']) { const d = ENTITY_DEFINITIONS[id]; assert.match(JSON.stringify(d), /frozenTowns(man|woman)/); assert.doesNotMatch(JSON.stringify(d), /"mad(man|woman)(Sprite|Portrait)/); }
    for (const id of ['ABANDONED_HOUSE_1', 'ABANDONED_STONE_HOUSE', 'STABLE']) if (M[id]) assert.notEqual(M[id].sheet.default, M[id].sheet.SNOWY_MOUNTAINS, id);
});

test('a village of the snow has one mead hall, with a door, and no stable', () => {
    const { wm } = towns(), ids = Object.values(gameState.world.changes), count = (id) => ids.filter((x) => x === id).length;
    assert.equal(count('STABLE'), 0); assert.ok(count('MEAD_HALL') >= 3, `${count('MEAD_HALL')} halls`); assert.equal(count('MEAD_HALL'), count('MEAD_HALL_DOOR'));
    assert.ok(wm);
});

test('the mead hall: everything is ready in it, nobody is there, and its hearth can be lit and slept by, once', () => {
    for (let i = 0; i < 12; i++) {
        const hall = quiet(() => InteriorFactory.create(5, 'MEAD_HALL_INTERIOR', `h_${i}_9`)), got = [...hall.furniture.items.values()], count = (re) => got.filter((id) => re.test(id)).length;
        assert.deepEqual([count(/^MEAD_TABLE$/), count(/^MEAD_BENCH/), count(/^HIGH_SEAT$/), count(/^MEAD_HEARTH$/), count(/^WOODEN_CHEST$/)], [4, 4, 1, 1, 1], `hall ${i}: ${got}`);
        assert.equal(count(/LURKER|DEAD|FOLK/), 0); assert.ok(hall.furniture._connected(), 'every cell of it can be walked to');
        assert.equal(hall.getObjectIdAt(0, 1), 'HOUSE_EXIT_DOOR');
    }
    const h = E.mead_hearth.stages; assert.equal(M.MEAD_HEARTH.interaction.id, 'mead_hearth'); assert.ok(!M.MEAD_HEARTH_LIT.interaction);
    for (const d of [h.lit.decisions[1], h.sleep.decisions[0]]) assert.ok(results(d).some((x) => x.type === 'REPLACE_OBJECT' && x.payload.objectId === 'MEAD_HEARTH_LIT'));
});

test('a save whose camp quest is done takes up the three towns', () => {
    world(777); gameState.quests = { active: {}, completed: ['nikolai_camp'], trackedIds: [] }; for (const f of ['darius_slain', 'mentoras_parted']) setWorldFlag(f);
    quiet(() => retireQuests(gameState)); assert.ok(gameState.quests.active.frozen_towns);
});
