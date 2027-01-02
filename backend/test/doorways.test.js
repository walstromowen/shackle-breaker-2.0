// Going in at a door (frontend/src/screens/overworld/doorways.js): every door on the map has its opening measured, and whoever goes in is hidden by what
// stands round it, never drawn as a shadow over it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodePng } from './pngDecode.js';
import { MAP_OBJECTS_DEFINITIONS as DEFS } from '../../shared/world/mapObjectDefinitions.js';
import { DOORWAYS, depthOf, doorwayOf, entered, wayOf } from '../../frontend/src/screens/overworld/doorways.js';

const T = 32, doors = Object.keys(DEFS).filter((id) => DEFS[id].interaction && DEFS[id].interaction.type === 'WARP');
const at = (id) => { const d = DEFS[id]; return doorwayOf({ id, col: 10, row: 20, hitboxes: d.hitboxes || [d.hitbox] }, T); };

test('every way in and out has its opening', () => {
    assert.deepEqual(doors.filter((id) => !DOORWAYS[id]), []);
    assert.deepEqual(Object.keys(DOORWAYS).filter((id) => !doors.includes(id)), []);
});

test('a door that swings has a picture for every step of it, and nothing round its leaf moves (tools/art/doorSwing.py)', () => {
    const swings = doors.filter((id) => DEFS[id].frames > 1 && DEFS[id].width === 1); assert.ok(swings.length >= 7);
    for (const id of swings) for (const sheet of typeof DEFS[id].sheet === 'string' ? [DEFS[id].sheet] : Object.values(DEFS[id].sheet)) {
        const d = { ...DEFS[id], sheet }, { w: width, h: height, px: pixels } = decodePng(fs.readFileSync(new URL(`../../frontend/src/assets/mapObjects/${d.sheet}.png`, import.meta.url)));
        assert.equal(width, d.frames * T, id); assert.equal(height, 64, id); assert.ok(Math.abs(d.frames * d.speed - 0.6) < 1e-6, `${id}: as long as ever`);
        const px = (f, x, y) => pixels.subarray((y * width + f * T + x) * 4, (y * width + f * T + x) * 4 + 4).join(), still = d.sheet === 'objHouseExitDoor' ? [[1, 30], [30, 30], [16, 12]] : d.sheet === 'objCastleDoor' ? [[16, 63], [3, 62]] : [[2, 40], [29, 40], [16, 23]];
        for (const [x, y] of still) for (let f = 1; f < d.frames; f++) assert.equal(px(f, x, y), px(0, x, y), `${id}: its frame at ${x},${y}`);
        assert.notEqual(px(1, 18, 40), px(d.frames - 1, 18, 40), `${id}: open at last`);
    }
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
