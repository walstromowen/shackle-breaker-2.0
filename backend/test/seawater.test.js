// backend/test/seawater.test.js: `npm test`. The water's own clock (seaRenderer.js _tick): every cell in view shows the same moment, none is left behind.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SeaRenderer } from '../../frontend/src/screens/overworld/seaRenderer.js';

const sea = () => new SeaRenderer(null, () => 1, () => null);

test('the water waits while a cell in view lacks its next picture, and never runs past the start of one', () => {
    const s = sea();
    for (let t = 0; t < 2; t += 0.016) assert.equal(s._tick(t), 0, 'nothing made yet');
    s.clock.ready = true;
    let last = 0, whole = 0;
    for (let t = 2; t < 4; t += 0.05) {
        const at = s._tick(t);
        if (Math.floor(at) > Math.floor(last)) { assert.equal(at, Math.floor(at), 'a new picture is begun at its beginning'); whole++; }
        assert.ok(at - last < 0.25, 'in small steps');
        last = at;
    }
    assert.ok(whole >= 5, `${whole} pictures in two seconds`);
});

test('it goes round, and a pause in the game does not make it jump', () => {
    const s = sea();
    s.clock.ready = true;
    s.clock.at = 11.95;
    s.clock.seen = 10;
    assert.equal(s._tick(10.05), 0);
    assert.ok(s._tick(60) < 0.5);
    assert.ok(s._tick(1) < 0.5, 'nor another game\'s time');
});
