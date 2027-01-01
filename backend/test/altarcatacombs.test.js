// backend/test/altarcatacombs.test.js: `npm test`. The altar is a step of the main quest and nothing else: it can be walked up to only while the quest for
// Darius is on. There is a catacomb under it: beating Darius uncovers the stair down, and nothing removes the altar without leaving the stair.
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

test('the altar is only there for the quest: nothing to roll for, nothing to search, one way on, and that is Darius', () => {
    assert.equal(MAP_OBJECTS_DEFINITIONS.MYSTERIOUS_ALTAR.interaction, undefined, 'a thing to look at');
    assert.equal(MAP_OBJECTS_DEFINITIONS.MYSTERIOUS_ALTAR_QUEST.interaction.id, 'mysterious_altar');
    const D = altar.stages.approach.decisions;
    assert.ok(!D.some(d => d.type === 'skill_check'));
    const on = D.filter(d => d.outcomes && !/^Leave/.test(d.text));
    assert.equal(on.length, 3);
    for (const d of on) assert.ok(JSON.stringify(d.outcomes).includes('darius_rises'), d.text);
    const keep = { m: gameState.milestones, w: gameState.world };
    try {
        // it stands at the head of the hall of the governor's mansion (world/paludis.js)
        for (const [milestones, id] of [[[], 'MYSTERIOUS_ALTAR'], [['stranger_to_altar'], 'MYSTERIOUS_ALTAR_QUEST'], [['stranger_to_altar', 'darius_slain'], 'CATACOMBS_STAIRS']]) {
            gameState.milestones = milestones; gameState.world = { ...keep.w, changes: Object.fromEntries(milestones.map(m => [`story:${m}`, true])) };
            const hall = InteriorFactory.create(31 * 7919, 'MANSION_INTERIOR', '1_1'), a = hall.layoutState.room1;
            assert.equal(hall.getObjectIdAt(-1, a.minR + 3), id, String(milestones));
        }
        // and an old save that beat him at the altar of a cave keeps its way down
        gameState.world.strangerAltarCave = 'here';
        assert.ok([...InteriorFactory.create(31 * 7919, 'CAVE', 'here').objects.values()].includes('CATACOMBS_STAIRS'));
    } finally { gameState.milestones = keep.m; gameState.world = keep.w; }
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

test('Darius kneels in the middle of the altar\'s front, whichever way the hero came to it', () => {
    for (const [dx, dy, dir] of [[1, 1, 'UP'], [-1, -1, 'RIGHT'], [3, 0, 'LEFT']]) {
        const met = { col: 10, row: 10, w: 3 }, solid = (c, r) => c >= 10 && c <= 12 && (r === 10 || r === 9);
        const s = new Staging({ cast: altar.cast, met, hero: { col: 10 + dx, row: 10 + dy, dir }, world: { canMove: (a, b, c, r) => !solid(c, r) } });
        s.open('darius_rises', altar.stages.darius_rises); for (let i = 0; i < 150; i++) s.update(1 / 30);
        const d = s.get('darius'), h = s.get('hero');
        assert.deepEqual([d.col, d.row, d.dir], [11, 11, 'UP'], `from ${dx},${dy}`);
        assert.deepEqual([h.col, h.row, h.dir], [11, 13, 'UP']);
    }
    assert.ok(!JSON.stringify(altar.stages).match(/"darius","(kneel|rise)"/), 'he is on his knees as he is');
});

test('beating Darius uncovers the catacombs (A Dark Truth)', () => {
    assert.ok(Object.values(encounterDefinitions.act_two.stages).some(uncovers), 'beating Darius uncovers it');
    assert.equal(MAP_OBJECTS_DEFINITIONS.CATACOMBS_STAIRS.interaction.roomType, 'CATACOMBS');
});

test('the meteorite is spent once, at the approach: the altar remembers it and opens on Darius again after a lost fight', () => {
    const approach = altar.stages.approach.decisions.find(d => JSON.stringify(d.conditions || []).includes('meteorite'));
    const results = approach.outcomes[0].results;
    assert.ok(results.some(r => r.type === 'REMOVE_ITEM' && r.payload.itemId === 'grave_meteorite'), 'the stone is spent');
    assert.ok(results.some(r => r.type === 'REPLACE_OBJECT' && r.payload.objectId === 'MYSTERIOUS_ALTAR_AWAKENED'), 'the altar is awakened');
    const awake = MAP_OBJECTS_DEFINITIONS.MYSTERIOUS_ALTAR_AWAKENED;
    assert.ok(awake && awake.interaction.id === 'mysterious_altar' && awake.sheet === MAP_OBJECTS_DEFINITIONS.MYSTERIOUS_ALTAR.sheet, 'the same altar to look at');
    assert.equal(altar.initialStage({ objectId: 'MYSTERIOUS_ALTAR_AWAKENED' }), 'awakened');
    assert.equal(altar.initialStage({ objectId: 'MYSTERIOUS_ALTAR_QUEST' }), 'approach');
    const face = altar.stages.awakened.decisions.find(d => d.text === 'Face Darius.');
    assert.ok(face && !JSON.stringify(face.conditions).includes('meteorite'), 'no second stone needed');
    assert.ok(JSON.stringify(face.outcomes).includes('darius_rises'));
    // the fight itself leaves the altar standing: losing it costs nothing more
    assert.ok(!resultsOf(altar.stages.darius_wrath).some(r => r.type === 'REPLACE_OBJECT' || r.type === 'DESTROY_OBJECT'), 'the altar stays through the fight');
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
