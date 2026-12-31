// Going in at a door (frontend/src/screens/overworld/doorways.js): every door on the map has its opening measured, and whoever goes in is hidden by what
// stands round it, never drawn as a shadow over it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_OBJECTS_DEFINITIONS as DEFS } from '../../shared/world/mapObjectDefinitions.js';
import { DOORWAYS, depthOf, doorwayOf, entered, wayOf } from '../../frontend/src/screens/overworld/doorways.js';

const T = 32, doors = Object.keys(DEFS).filter((id) => DEFS[id].interaction && DEFS[id].interaction.type === 'WARP');
const at = (id) => { const d = DEFS[id]; return doorwayOf({ id, col: 10, row: 20, hitboxes: d.hitboxes || [d.hitbox] }, T); };

test('every way in and out has its opening', () => {
    assert.deepEqual(doors.filter((id) => !DOORWAYS[id]), []);
    assert.deepEqual(Object.keys(DOORWAYS).filter((id) => !doors.includes(id)), []);
});

test('walking in, one is seen only through the opening, and is out of sight soon after the room beyond takes over', () => {
    for (const id of doors) {
        const door = at(id), x = door.x - T / 2, y = door.y - T, go = (n) => entered(door, x, y, T, n);
        assert.deepEqual([go(0).ox, Math.abs(go(0).oy), go(0).alpha, go(0).sunk], [0, 0, 1, 0], id);
        const far = go(depthOf(door)), end = go(110);
        if (door.sill !== undefined) { assert.equal(wayOf(door), 'DOWN'); assert.ok(far.oy > 0 && far.clip.sill > door.y, id); assert.ok(y + T + end.oy - 46 > end.clip.sill, id); }
        else if (door.pit !== undefined) assert.ok(far.sunk > 0 && end.sunk > 46, id);
        else {
            assert.equal(wayOf(door), 'UP');
            if (door.floor) assert.equal(go(door.floor - 1).clip, null, `${id}: before the rock till its floor is reached`);
            assert.ok(far.clip && far.clip.l < far.clip.r && far.clip.top < far.clip.floor, id);
            assert.ok(end.alpha === 0 || y + T + end.oy < end.clip.top, `${id}: gone in the end`);
        }
    }
});

test('a wide gateway is walked into by its middle', () => {
    const door = at('CASTLE_KEEP_DOOR'), end = entered(door, 10 * T, 18 * T, T, 40);
    assert.equal(10 * T + T / 2 + end.ox, door.x);
});
