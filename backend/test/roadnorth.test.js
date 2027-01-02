// backend/test/roadnorth.test.js: `npm test`. The end of act II on the new road (story/encounters/story/roadNorth.js; quests road_outpost, road_halls, road_maulwurf): the outpost stormed with Mentoras,
// Nikolai freed from a cage in the halls, Jaeger on the Great Bridge, the Maulwurf woken, all in one trip; and who goes along with the party meanwhile (story/companions.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { QuestDefinitions as Q, STORY_QUESTS } from '../../shared/story/questDefinitions.js';
import { QuestModel } from '../../shared/story/questModel.js';
import { retireQuests } from '../../shared/story/questSystem.js';
import { setWorldFlag, isWorldFlag } from '../../shared/story/worldStory.js';
import { storyAmbush, noteOutpostGate, noteOutpostRect, noteOutpostGarrison, noteCage, siegeOn } from '../../shared/story/storyAmbush.js';
import { COMPANIONS, companions, companionAllies, waiting } from '../../shared/story/companions.js';
import { hallsPeople, snowHouseResidents } from '../../shared/story/heroes.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { MAP_OBJECTS_DEFINITIONS as M } from '../../shared/world/mapObjectDefinitions.js';
import { MAIN_LINE, questTargets } from '../../shared/world/questMarkers.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { speakerOf } from '../../shared/story/voiceLines.js';
import { PartyFollowers } from '../../frontend/src/screens/overworld/partyFollowers.js';
import { MapScene } from '../../frontend/src/screens/encounter/mapScene.js';
import { OverworldController } from '../../frontend/src/screens/overworld/overworldController.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const HALLS = 'PANZERIAN_HALLS_INTERIOR', IDS = ['north_gate', 'north_breach', 'north_beast', 'north_taken', 'north_landing', 'north_cage', 'north_cage_won', 'north_cage_tame', 'north_bridge', 'north_bridge_won'];
const begin = (...flags) => {
    gameState.milestones = []; gameState.world.changes = {}; gameState.world.isInterior = false; gameState.world.interiorType = null;
    gameState.quests = { active: {}, completed: ['nikolai_camp', 'frozen_towns'], trackedIds: [] }; gameState.party.members = [{ name: 'a', hp: 10, maxHp: 10 }];
    for (const f of ['mentoras_parted', 'frozen_sign_1', 'frozen_sign_2', 'frozen_sign_3', ...flags]) setWorldFlag(f);
};
const quest = (...ids) => quiet(() => ids.forEach((id) => QuestModel.startQuest(gameState, id)));
const results = (d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])].flatMap((o) => o.results);
const all = (id) => Object.values(E[id].stages).flatMap((s) => s.decisions.flatMap(results));
const grants = (id) => all(id).filter((r) => r.type === 'GRANT_MILESTONE').map((r) => r.payload.id);
const fights = (id) => all(id).filter((r) => r.type === 'START_BATTLE').map((r) => r.payload);
const foes = (b) => b.enemies.map((e) => e.id || e);
const at = (col, row) => { gameState.player = { ...gameState.player, col, row }; };
const hall = (seed) => quiet(() => InteriorFactory.create(seed, 'PANZERIAN_HALLS', 'INT'));
const outpost = (left = 3) => { noteOutpostGate([50, 50]); noteOutpostRect([40, 30, 60, 50]); noteOutpostGarrison(left); };

test('three quests run on from the frozen towns, each done by itself, and a save that had finished the towns is given the first', () => {
    for (const [id, next] of [['road_outpost', ['road_halls']], ['road_halls', ['road_maulwurf']], ['road_maulwurf', undefined]]) {
        assert.ok(Q[id].autoComplete && STORY_QUESTS.has(id) && MAIN_LINE.includes(id), id);
        assert.deepEqual(Q[id].rewards.quests, next, id);
    }
    assert.deepEqual(Q.frozen_towns.rewards.quests, ['road_outpost']);
    begin(); quiet(() => retireQuests(gameState)); assert.ok(gameState.quests.active.road_outpost);
    begin(); gameState.world.changes = {}; gameState.milestones = []; setWorldFlag('darius_slain');
    quiet(() => retireQuests(gameState)); assert.ok(!gameState.quests.active.road_outpost, 'not on the old road');
    for (const f of ['nikolai_freed', 'halls_first_look']) assert.ok(isWorldFlag(f), f);
});

test('the scenes spring in turn: the gate, the yard, the foot of the ladder, the cage, the bridge', () => {
    begin(); quest('road_outpost'); outpost(); assert.ok(siegeOn());
    at(50, 51); const gate = storyAmbush('SNOWY_MOUNTAINS', null); assert.equal(gate && gate.id, 'north_gate');
    setWorldFlag('outpost_breached'); at(50, 45); assert.equal(storyAmbush('SNOWY_MOUNTAINS', null), null, 'not while one of them is left');
    noteOutpostGarrison(0); assert.equal(storyAmbush('SNOWY_MOUNTAINS', null).id, 'north_beast');
    setWorldFlag('outpost_stormed'); assert.equal(storyAmbush('SNOWY_MOUNTAINS', null), null);
    Object.assign(gameState.world, { isInterior: true, interiorType: 'PANZERIAN_HALLS' });
    noteCage(new Set(['-99,55', '-93,52']));
    at(0, 0); assert.equal(storyAmbush(HALLS, null).id, 'north_landing'); setWorldFlag('halls_first_look'); assert.equal(storyAmbush(HALLS, null), null);
    for (const [c, r] of [[-99, 55], [-93, 52]]) { at(c, r); assert.equal(storyAmbush(HALLS, null).id, 'north_cage'); }
    setWorldFlag('nikolai_freed'); assert.equal(storyAmbush(HALLS, null), null);
    at(0, -50); assert.equal(storyAmbush(HALLS, null).id, 'north_bridge'); setWorldFlag('jaeger_halls_won'); assert.equal(storyAmbush(HALLS, null), null, 'and nobody is fetched from above');
    // the old road has its own
    begin(); gameState.milestones = []; gameState.world.changes = {}; quest('storm_outpost'); outpost(); at(50, 51); assert.equal(storyAmbush('SNOWY_MOUNTAINS', null).id, 'outpost_storm');
});

test('each scene leads to the next, and every flag of the three quests is granted in one', () => {
    assert.ok(grants('north_breach').includes('outpost_breached')); assert.ok(grants('north_beast').includes('outpost_garrison_cut'));
    assert.ok(grants('north_taken').includes('outpost_stormed')); assert.ok(grants('halls_hatch').includes('hatch_open')); assert.ok(grants('north_landing').includes('halls_first_look'));
    for (const id of ['north_cage_won', 'north_cage_tame']) assert.deepEqual(grants(id), ['nikolai_freed']);
    for (const g of ['maulwurf_heart', 'jaeger_spared', 'jaeger_dead', 'jaeger_halls_won']) assert.ok(grants('north_bridge_won').includes(g), g);
    const then = { north_gate: ['north_breach'], north_beast: ['north_taken'], north_cage: ['north_cage_won', 'north_cage_tame'], north_bridge: ['north_bridge_won'] };
    for (const [id, won] of Object.entries(then)) { const all = fights(id); assert.ok(all.length); for (const b of all) assert.ok(won.includes(b.afterVictory.encounterId) && b.bgm, id); }
    for (const id of ['north_beast', 'north_cage', 'north_bridge']) for (const b of fights(id)) assert.ok(b.noEscape, id);
});

test('a roll makes a fight easier, and failing it never ends the road', () => {
    const sizes = (id) => new Set(fights(id).map((b) => foes(b).length));
    assert.deepEqual([...sizes('north_gate')].sort(), [2, 3]); assert.deepEqual([...sizes('north_cage')].sort(), [1, 2]);
    for (const id of ['north_beast', 'north_bridge']) assert.ok(fights(id).some((b) => b.enemies[0].startingStatuses) && fights(id).some((b) => !b.enemies[0].startingStatuses), id);
    for (const [id, stage, n] of [['north_gate', 'choice', 3], ['north_beast', 'comes', 2], ['north_cage', 'feeds', 3], ['north_bridge', 'hand', 2]]) {
        const ds = E[id].stages[stage].decisions; assert.equal(ds.filter((d) => d.type === 'skill_check').length, n, id); assert.ok(ds.some((d) => d.type === 'switch_character'), id);
        assert.ok(ds.some((d) => d.type !== 'skill_check' && d.type !== 'switch_character'), `${id}: a way with no roll`);
    }
    assert.ok(fights('north_cage').filter((b) => b.allies.length === 2).length === 2, 'let out first, Nikolai fights too');
});

test('Mentoras is in every fight, Nikolai from his cage on; each by his name', () => {
    for (const id of ['north_gate', 'north_beast', 'north_cage', 'north_bridge']) for (const b of fights(id)) { assert.equal(b.allies[0].name, 'Mentoras', id); assert.equal(b.allySlots, 1); }
    for (const b of fights('north_bridge')) assert.deepEqual(b.allies.map((a) => a.id), ['HOODED_STRANGER_ALLY', 'NIKOLI']);
    for (const c of Object.values(COMPANIONS)) assert.ok(ENTITY_DEFINITIONS[c.ally.id], c.ally.id);
    assert.equal(quiet(() => EntityFactory.create('HOODED_STRANGER_ALLY', { level: 12, name: 'Mentoras' })).name, 'Mentoras');
});

test('they walk with the party inside the walls and in the halls, and wait at the gate when it goes out', () => {
    begin(); outpost(); at(50, 45); assert.deepEqual([companions(), waiting()], [[], []], 'not before the gate is taken');
    setWorldFlag('outpost_breached'); assert.deepEqual(companions(), ['mentoras']); assert.deepEqual(companionAllies(), [{ id: 'HOODED_STRANGER_ALLY', name: 'Mentoras' }]);
    at(50, 60); assert.deepEqual([companions(), waiting()], [[], ['mentoras']]);
    Object.assign(gameState.world, { isInterior: true, interiorType: 'PANZERIAN_HALLS' }); setWorldFlag('nikolai_freed'); assert.deepEqual(companions(), ['mentoras', 'nikoli']);
    gameState.world.interiorType = 'ICE_CAVE'; assert.deepEqual([companions(), waiting()], [[], []]);
    gameState.world.interiorType = 'PANZERIAN_HALLS'; setWorldFlag('maulwurf_awake'); assert.deepEqual(companions(), [], 'the machine awake, they stay by it');
    assert.deepEqual(hallsPeople(), { NIKOLI: 'NIKOLI_HALLS', MENTORAS: 'HOODED_STRANGER_NPC' });
    begin(); assert.deepEqual(snowHouseResidents(), ['HOODED_STRANGER_NPC']); setWorldFlag('outpost_breached'); assert.deepEqual(snowHouseResidents(), []);
});

test('on the map they come after the party in its line', () => {
    const T = 32, f = new PartyFollowers(T, 4); f.follow(1, ['hoodedStrangerSprite', 'warlordHeroSprite']);
    assert.deepEqual(f.entities.map((e) => e.spriteKey), [null, 'hoodedStrangerSprite', 'warlordHeroSprite', null]); assert.deepEqual(f.entities.map((e) => e.remote), [false, true, true, true]);
    const self = { config: { TILE_SIZE: T }, followers: f };
    begin('outpost_breached', 'nikolai_freed'); outpost(); at(50, 45);
    f.entities.forEach((e, k) => Object.assign(e, { x: 50 * T, y: (46 + k) * T })); OverworldController.prototype._syncCompanions.call(self, 0.1);
    assert.deepEqual(OverworldController.prototype.companionsHere.call(self).map((c) => [c.name, c.row]), [['mentoras', 46], ['nikoli', 47]], 'a party of one: right behind the player');
    at(50, 58); OverworldController.prototype._syncCompanions.call(self, 0.1);
    assert.deepEqual([...self.atGate.keys()], ['mentoras', 'nikoli'], 'left at the gate'); assert.ok([...self.atGate.values()].every((w) => w.y / T < 50));
    assert.deepEqual(f.entities.map((e) => e.spriteKey), [null, null, null, null]);
    at(50, 45); for (let i = 0; i < 10; i++) OverworldController.prototype._syncCompanions.call(self, 0.1); assert.equal(self.atGate.size, 0, 'and with them again');
});

test('whoever walks along is in every scene, where they were walking', () => {
    const on = (def, companions) => new MapScene({ player: { x: 320, y: 320, direction: 'RIGHT' }, followers: [], companions, biomeAt: () => null, sheet: () => true, world: { canMove: () => true, getObject: () => null } }, def).staging;
    const him = { name: 'mentoras', sprite: 'hoodedStrangerSprite', col: 9, row: 12, dir: 'UP' }, where = (s, n) => { const a = s.get(n); return a && [a.col, a.row, a.dir, !!a.thing, !!a.out]; };
    const scene = { cast: { foe: { sprite: 'madmanSprite', at: [3, 0] } }, stages: {} };
    assert.deepEqual(where(on(scene, [him]), 'mentoras'), [9, 12, 'UP', false, false], 'one that has no part for him');
    assert.deepEqual(where(on({ cast: { ...scene.cast, mentoras: { sprite: 'hoodedStrangerSprite', at: [-1, -1], out: true, walks: true } }, stages: {} }, [him]), 'mentoras'), [9, 12, 'UP', false, false], 'and one that has');
    assert.ok(!where(on(scene, []), 'mentoras'), 'and nobody who is not there');
});

test('Nikolai\'s cage stands by the lever of the ward\'s gate, so that nobody gets past it, and stands open behind him', () => {
    for (const seed of [1, 7, 42, 777, 2024, 31337]) {
        begin('outpost_breached', 'outpost_stormed'); const g = hall(seed), lever = g.halls.levers.find((l) => l.gate === 'ward');
        assert.ok(g.cage, `${seed}: a cage`); assert.ok(Math.abs(g.cage.c + 1 - lever.c) <= 10 && Math.abs(g.cage.r - lever.r) <= 8, `${seed}: in sight of the lever (${g.cage.c},${g.cage.r} ${lever.c},${lever.r})`);
        const near = g.cageGround(); assert.ok(near.has(`${lever.c},${lever.r + 1}`) && near.size > 12, `${seed}: met before the lever is pulled`);
        for (const k of near) { const [c, r] = k.split(',').map(Number); assert.ok(g._walkable(c, r), `${seed}: ${k}`); }
        const key = `${g.cage.c},${g.cage.r}`;
        assert.equal(g.storyObjects().get(key), 'NIKOLAI_CAGE'); setWorldFlag('nikolai_freed'); assert.equal(g.storyObjects().get(key), 'HALLS_CAGE_OPEN');
        gameState.world.changes = {}; gameState.milestones = []; assert.ok(!g.storyObjects().has(key), 'none on the old road');
    }
    for (const id of ['NIKOLAI_CAGE', 'HALLS_CAGE_OPEN']) assert.ok(M[id].isSolid && M[id].width === 3, id);
});

test('the markers of the halls lead from the cage to the fire, the water and the valves, and over the bridge', () => {
    begin('outpost_breached', 'outpost_stormed', 'halls_first_look'); Object.assign(gameState.world, { isInterior: true, interiorType: 'PANZERIAN_HALLS' });
    const g = hall(777), objects = new Map();
    for (const v of g.halls.valves) objects.set(`${v.c},${v.r}`, 'HALLS_VALVE');
    objects.set(`${g.halls.gates.ward.c},${g.halls.gates.ward.r}`, 'CATACOMB_GATE');
    const wm = { terrain: g, getObject: (c, r) => (objects.has(`${c},${r}`) ? { id: objects.get(`${c},${r}`) } : null) };
    const marks = () => quiet(() => questTargets(wm)).map((t) => [t.col, t.row, t.label]);
    at(0, 0); quest('road_halls'); assert.deepEqual(marks().map((m) => m.slice(0, 2)), [[g.cage.c + 1, g.cage.r]]);
    const lever = g.halls.levers.find((l) => l.gate === 'ward'); setWorldFlag('nikolai_freed'); assert.deepEqual(marks().map((m) => m.slice(0, 2)), [[lever.c, lever.r]]);
    objects.delete(`${g.halls.gates.ward.c},${g.halls.gates.ward.r}`); assert.equal(marks().length, 3, 'fire, water and a valve');
    assert.equal(new Set(marks().map((m) => m[2])).size, 3, 'each says what it is');
    setWorldFlag('maulwurf_fire'); setWorldFlag('maulwurf_water'); assert.equal(marks().length, 1);
    gameState.quests.active = {}; quest('road_maulwurf'); assert.equal(marks()[0][0], 0); setWorldFlag('maulwurf_heart'); assert.equal(marks()[0][0], g.maulwurf.c + 2);
});

test('the Maulwurf is found and woken in one visit, with what it wants in hand', () => {
    const first = () => E.maulwurf.initialStage();
    begin('nikolai_freed', 'maulwurf_heart', 'jaeger_spared'); assert.equal(first(), 'north_found'); setWorldFlag('maulwurf_found'); assert.equal(first(), 'north_short_n1');
    assert.equal(E.great_forge.initialStage(), 'reach'); assert.equal(E.halls_cistern.initialStage(), 'kneels');
    setWorldFlag('maulwurf_fire'); setWorldFlag('maulwurf_water'); assert.equal(first(), 'wake'); setWorldFlag('maulwurf_awake'); assert.equal(first(), 'north_eats'); assert.equal(E.nikoli_halls.initialStage(), 'north_n1');
    assert.equal(E.hooded_stranger.initialStage({}), E.hooded_stranger.initialStage({}));
    begin('nikolai_freed'); gameState.world.changes = {}; gameState.milestones = []; assert.equal(first(), 'found', 'the old road as it was');
    begin('nikolai_freed'); assert.equal(E.great_forge.initialStage(), 'reach', 'its fire can be taken before the heart is found');
});

test('the bridge crossed before the fire and the water are fetched: the last quest finds its first steps done', () => {
    begin(); for (const f of ['nikolai_freed', 'halls_gate_open', 'maulwurf_heart', 'maulwurf_found', 'maulwurf_fire', 'maulwurf_water']) { if (isWorldFlag(f)) setWorldFlag(f); gameState.milestones.push(f); }
    quest('road_maulwurf'); const p = gameState.quests.active.road_maulwurf.progress; assert.deepEqual([p.obj_road_bridge, p.obj_road_find, p.obj_road_wake || 0], [1, 1, 0]);
});

test('everybody in them speaks in his own voice; nobody knows what the voice is, and nothing of the world above is told that is not known yet', () => {
    for (const id of IDS) for (const [sid, s] of Object.entries(E[id].stages)) {
        if (/"/.test(s.text)) assert.ok(/_[mnj]\d$/.test(sid), `${id}.${sid}: whose words`);
        for (const [re, who] of [[/_m\d$/, 'STRANGER'], [/_n\d$/, 'NIKOLI'], [/_j\d$/, 'JAEGER']]) if (re.test(sid)) assert.equal(speakerOf(id, sid), who, `${id}.${sid}`);
        assert.doesNotMatch(s.text, /\b(dolos|shackled|insight|artifact|Jacob|Gwen|my son)\b/i, `${id}.${sid}`);
    }
    assert.match(E.north_bridge.stages.told_j1.text, /You told me where he sleeps/); assert.match(E.north_bridge.stages.met_j1.text, /I was Nikolai for you/);
});
