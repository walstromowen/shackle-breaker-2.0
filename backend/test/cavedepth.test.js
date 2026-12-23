// The bottom of a cave: the ancient skeleton, or (one cave in five) an iron chest between two torches. The mysterious altar is only in the quest's cave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { INTERIOR_DEFINITIONS } from '../../shared/world/interiorDefinitions.js';
import { CaveGenerator } from '../../shared/world/generators/caveGenerator.js';

const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };
const around = (cave, radius = 3) => {
    const { c, r } = cave.depthSpot, found = {};
    for (let dr = -radius; dr <= radius; dr++) for (let dc = -radius; dc <= radius; dc++) {
        const id = cave.getObjectIdAt(c + dc, r + dr);
        if (id) (found[id] = found[id] || []).push([dc, dr]);
    }
    return found;
};

test('the definitions: the skeleton four caves in five, else the iron chest; the altar is never rolled (the quest cave forces it)', () => {
    const def = INTERIOR_DEFINITIONS.CAVE;
    assert.equal(def.depthAlternatives.length, 2);
    assert.equal(def.depthAlternatives[0].chance, 0);
    const altar = def.depthAlternatives[0].objects;
    assert.equal(altar.filter(o => o.id === 'STANDING_TORCH').length, 4);
    assert.deepEqual(altar.filter(o => o.id === 'STANDING_TORCH').map(o => [o.dx, o.dy]).sort(), [[-2, -2], [-2, 2], [2, -2], [2, 2]].sort());
    for (const type of ['CAVE', 'ICE_CAVE', 'DESERT_CAVE']) {
        const skeleton = INTERIOR_DEFINITIONS[type].depthAlternatives.at(-1);
        assert.deepEqual(skeleton.objects.map(o => o.id), ['ANCIENT_SKELETON']);
        assert.equal(skeleton.chance, 0.8);
    }
    const chest = def.depthObjects;
    assert.deepEqual(chest.map(o => [o.id, o.dx, o.dy]), [['IRON_CHEST', 0, 0], ['STANDING_TORCH', -2, 0], ['STANDING_TORCH', 2, 0]]);
});

test('generated caves hold what the definitions say: both kinds turn up, each laid out as described, and the cell in front stays free', () => {
    const kinds = { altar: 0, skeleton: 0, chest: 0 };
    for (let s = 1; s <= 40; s++) {
        // the last ten are the quest's kind of cave: its altar forced, as InteriorFactory.create does for world.strangerAltarCave
        const cave = quiet(() => (s <= 30 ? InteriorFactory.create(s * 7919, 'CAVE', 'depth' + s)
            : new CaveGenerator(s * 7919, 'CAVE', InteriorFactory.withAltar(INTERIOR_DEFINITIONS.CAVE), 'depth' + s)));
        const found = around(cave);
        if (s <= 30) assert.equal(found.MYSTERIOUS_ALTAR, undefined, 'no altar in an ordinary cave');
        const { c, r } = cave.depthSpot;
        kinds[found.MYSTERIOUS_ALTAR ? 'altar' : found.ANCIENT_SKELETON ? 'skeleton' : 'chest']++;
        if (found.ANCIENT_SKELETON) {
            assert.deepEqual(found.ANCIENT_SKELETON, [[0, 0]], 'the skeleton lies on the spot');
            assert.equal(found.IRON_CHEST, undefined, 'in place of the chest');
            assert.equal(found.STANDING_TORCH, undefined, 'and its torches');
        } else if (found.MYSTERIOUS_ALTAR) {
            assert.deepEqual(found.MYSTERIOUS_ALTAR, [[-1, 1]], 'the altar sits on the middle of the square (anchor at the bottom left)');
            assert.deepEqual((found.STANDING_TORCH || []).sort(), [[-2, -2], [-2, 2], [2, -2], [2, 2]].sort(), 'four torches in the corners');
            assert.equal(found.IRON_CHEST, undefined);
        } else {
            assert.deepEqual(found.IRON_CHEST, [[0, 0]]);
            assert.deepEqual((found.STANDING_TORCH || []).sort(), [[-2, 0], [2, 0]].sort(), 'two torches, two cells out on either side, level with the chest');
            assert.equal(cave.getObjectIdAt(c, r + 1), null, 'nothing is scattered in front of the chest');
            assert.equal(cave.getObjectIdAt(c - 2, r + 1), null);
            assert.equal(cave.getObjectIdAt(c + 2, r + 1), null);
        }
    }
    assert.ok(kinds.altar > 0 && kinds.chest > 0 && kinds.skeleton > kinds.chest * 2, JSON.stringify(kinds));
});
