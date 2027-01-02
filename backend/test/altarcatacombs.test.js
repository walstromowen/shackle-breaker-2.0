// backend/test/altarcatacombs.test.js: `npm test`. Darius is a step of the main quest and nothing else: he kneels before the throne only while the quest for
// him is on, and it is he who is walked up to. The way down to the catacombs is not under the king's throne but under the altar in a cave of the plains (catacombsAltar.js), from Sparks of the Mad on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { gameState } from '../../shared/core/gameState.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { INTERIOR_DEFINITIONS } from '../../shared/world/interiorDefinitions.js';
import { CaveGenerator } from '../../shared/world/generators/caveGenerator.js';
import { Staging } from '../../shared/story/staging/staging.js';

const altar = encounterDefinitions.mysterious_altar;
const resultsOf = (stage) => (stage.decisions || []).flatMap(d => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])]).flatMap(o => o.results || []);
const uncovers = (stage) => resultsOf(stage).some(r => r.type === 'REPLACE_OBJECT' && r.payload && r.payload.objectId === 'CATACOMBS_STAIRS');

test('the throne is a thing to look at: Darius is who is spoken to, only for the quest, with nothing to roll for and one way on', () => {
    assert.equal(MAP_OBJECTS_DEFINITIONS.MYSTERIOUS_ALTAR.interaction, undefined, 'a thing to look at');
    assert.equal(MAP_OBJECTS_DEFINITIONS.DARIUS_KNEELING.interaction.id, 'mysterious_altar');
    const D = altar.stages.approach.decisions;
    assert.ok(!D.some(d => d.type === 'skill_check'));
    const on = D.filter(d => d.outcomes && !/^Leave/.test(d.text));
    assert.equal(on.length, 1);
    for (const d of on) assert.ok(JSON.stringify(d.outcomes).includes('darius_rises'), d.text);
    const keep = { m: gameState.milestones, w: gameState.world };
    try {
        // it stands at the head of the hall of the governor's mansion (world/paludis.js)
        for (const milestones of [[], ['stranger_to_altar'], ['stranger_to_altar', 'darius_slain']]) {
            gameState.milestones = milestones; gameState.world = { ...keep.w, changes: Object.fromEntries(milestones.map(m => [`story:${m}`, true])) };
            const hall = InteriorFactory.create(31 * 7919, 'MANSION_INTERIOR', '1_1'), a = hall.layoutState.room1;
            assert.equal(hall.getObjectIdAt(-1, a.minR + 3), 'MYSTERIOUS_ALTAR', String(milestones));
            assert.equal(hall.getObjectIdAt(0, a.minR + 4), [null, 'DARIUS_KNEELING', 'DARIUS_DEAD'][milestones.length], 'him on his knees before it, or lying there');
        }
    } finally { gameState.milestones = keep.m; gameState.world = keep.w; }
});

test('the altar over the catacombs: in the first plains cave walked into from Sparks of the Mad on, and only there', () => {
    const keep = { m: gameState.milestones, w: gameState.world, q: gameState.quests };
    const has = (id, type = 'CAVE') => [...InteriorFactory.create(31 * 7919, type, id).objects.values()].includes('CATACOMBS_ALTAR');
    try {
        gameState.milestones = []; gameState.world = { ...keep.w, strangerAltarCave: null, interiorBiome: 'PLAINS', changes: { 'INT_5_5_3,3': null } };
        gameState.quests = { active: { shackled1: {} }, completed: [] };
        assert.ok(!has('1_1') && !gameState.world.strangerAltarCave, 'not before');
        gameState.quests = { active: { shackled3: {} }, completed: [] };
        gameState.world.interiorBiome = 'MARIONETTE_FOREST'; assert.ok(!has('2_2'), 'not in another land');
        gameState.world.interiorBiome = 'PLAINS'; assert.ok(!has('5_5'), 'not in a cave the player has been at work in');
        assert.ok(has('3_3')); assert.equal(gameState.world.strangerAltarCave, '3_3');
        assert.ok(!has('4_4') && has('3_3'), 'that cave, for good');
        assert.ok([...InteriorFactory.create(61 * 7919 + 13, 'CAVE', '3_3').objects.values()].includes('CATACOMBS_ALTAR'), 'a cave with no room for it is dug again');
    } finally { gameState.milestones = keep.m; gameState.world = keep.w; gameState.quests = keep.q; }
});

test('the skeletons lie about it from the start: walked over, never on anything, and the way up to its front is clear', () => {
    for (let s = 1; s <= 12; s++) {
        const cave = new CaveGenerator(s * 7919, 'CAVE', InteriorFactory.withAltar(INTERIOR_DEFINITIONS.CAVE), 'bones' + s);
        const { c, r } = cave.depthSpot, at = [...cave.objects].filter(([, id]) => /^SKELETON_REMAINS/.test(id)).map(([k]) => k.split(',').map(Number));
        assert.ok(at.length >= 3, `cave ${s}: ${at.length} bodies`);
        for (const [x, y] of at) { assert.ok(Math.hypot(x - c, y - r) < 7); assert.ok(!cave.solid.has(`${x},${y}`)); assert.ok(!([x, x + 1].includes(c) && y > r + 1 && y < r + 5), 'not where Darius and the hero meet'); }
    }
    for (const i of [1, 2, 3, 4]) { const d = MAP_OBJECTS_DEFINITIONS[`SKELETON_REMAINS_${i}`]; assert.ok(d.isGround && !d.isSolid && !d.interaction); }
});

test('Darius kneels in the middle of the throne\'s front, whichever way the hero came to him', () => {
    for (const [dx, dy, dir] of [[1, 2, 'UP'], [0, 1, 'RIGHT'], [2, 1, 'LEFT']]) {
        const throne = { col: 10, row: 10, w: 3 }, met = { col: 11, row: 11, w: 1, sprite: 'dariusSprite' }, solid = (c, r) => (c >= 10 && c <= 12 && (r === 10 || r === 9)) || (c === 11 && r === 11);
        const find = (ids) => (ids.includes('MYSTERIOUS_ALTAR') ? throne : ids.includes('DARIUS_KNEELING') ? met : null);
        const s = new Staging({ cast: altar.cast, met, find, hero: { col: 10 + dx, row: 10 + dy, dir }, world: { canMove: (a, b, c, r) => !solid(c, r) } });
        s.open('darius_rises', altar.stages.darius_rises); for (let i = 0; i < 150; i++) s.update(1 / 30);
        const d = s.get('darius'), h = s.get('hero');
        assert.deepEqual([d.col, d.row, d.dir], [11, 11, 'UP'], `from ${dx},${dy}`);
        assert.deepEqual([h.col, h.row, h.dir], [11, 12, 'UP']);
    }
    assert.ok(!JSON.stringify(altar.stages).match(/"darius","(kneel|rise)"/), 'he is on his knees as he is');
});

test('the throne never gives way: the altar in the plains does, as soon as its skull is touched, Darius or no Darius', () => {
    assert.ok(!Object.values(encounterDefinitions.act_two.stages).some(uncovers));
    assert.ok(!JSON.stringify(encounterDefinitions.act_two.stages).includes('CATACOMBS_STAIRS'));
    const S = encounterDefinitions.catacombs_altar.stages, reach = (from, seen = new Set()) => { if (!seen.has(from)) { seen.add(from); for (const r of resultsOf(S[from])) if (r.type === 'ADVANCE_STAGE') reach(r.payload.stageId, seen); } return seen; };
    assert.ok(!/darius|meteorite/i.test(JSON.stringify(S)), 'nothing to do with him');
    const way = reach('found'); for (const id of Object.keys(S)) assert.ok(way.has(id) || id === 'found', `${id} can be come to`);
    assert.deepEqual(S.found.decisions.filter((d) => d.type === 'skill_check').map((d) => d.attribute), ['vigor']); assert.deepEqual(S.at_the_altar.decisions.filter((d) => d.type === 'skill_check').map((d) => d.attribute), ['intelligence']);
    assert.ok(uncovers(S.hidden_stair) && uncovers(S.red_glow), 'the skull read rightly, or a fight: either way the stair'); assert.equal(MAP_OBJECTS_DEFINITIONS.CATACOMBS_ALTAR.interaction.id, 'catacombs_altar');
    assert.equal(MAP_OBJECTS_DEFINITIONS.CATACOMBS_STAIRS.interaction.roomType, 'CATACOMBS');
});

test('a lost fight leaves the altar standing, and an old save\'s awakened altar still opens on Darius', () => {
    const awake = MAP_OBJECTS_DEFINITIONS.MYSTERIOUS_ALTAR_AWAKENED;
    assert.ok(awake && awake.interaction.id === 'mysterious_altar' && awake.sheet === MAP_OBJECTS_DEFINITIONS.MYSTERIOUS_ALTAR.sheet, 'the same altar to look at');
    assert.equal(altar.initialStage({ objectId: 'MYSTERIOUS_ALTAR_AWAKENED' }), 'awakened');
    assert.equal(altar.initialStage({ objectId: 'DARIUS_KNEELING' }), 'approach');
    assert.ok(JSON.stringify(altar.stages.awakened.decisions.find(d => d.text === 'Face Darius.').outcomes).includes('darius_rises'));
    assert.ok(!resultsOf(altar.stages.darius_turns).some(r => r.type === 'REPLACE_OBJECT' || r.type === 'DESTROY_OBJECT'), 'the altar stays through the fight');
});

test('nothing takes the altar away without leaving the stair', () => {
    for (const [id, stage] of Object.entries(altar.stages)) assert.ok(!resultsOf(stage).some(r => r.type === 'DESTROY_OBJECT'), `${id} does not just remove it`);
});

test('the Fallen Meteorite is drawn from the consumables sheet (the cratered stone at 3, 1), and stays a material', async () => {
    const { ItemDefinitions } = await import('../../shared/items/itemDefinitions.js');
    const { iconSheetFor } = await import('../../frontend/src/ui/toasts.js');
    const m = ItemDefinitions.meteorite;
    assert.equal(m.type, 'material', 'still a material (crafting, quests)');
    assert.equal(m.iconSheet, 'consumables');
    assert.deepEqual(m.icon, { col: 3, row: 1 });
    assert.equal(iconSheetFor(m), 'consumables', 'toasts and the hotbar use the same sheet');
});
