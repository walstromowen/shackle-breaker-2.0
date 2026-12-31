// backend/test/focusoutline.test.js: `npm test`. The line round what the player faces (screens/overworld/focusOutline.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outerEdge } from '../../frontend/src/screens/overworld/focusOutline.js';

const draw = (rows) => { const w = rows[0].length, e = outerEdge((x, y) => rows[y][x] === '#', w, rows.length); return Array.from({ length: rows.length + 2 }, (_, y) => Array.from(e.slice(y * (w + 2), (y + 1) * (w + 2)), (v) => (v ? 'o' : '.')).join('')); };

test('the outline follows the edge of the picture itself, one pixel outside it, and leaves the holes in it alone', () => {
    assert.deepEqual(draw(['.#.', '###']), ['..o..', '.o.o.', 'o...o', '.ooo.']);
    assert.deepEqual(draw(['###', '#.#', '###']), ['.ooo.', 'o...o', 'o...o', 'o...o', '.ooo.']);
    assert.ok(draw(['...', '...']).every((r) => !r.includes('o')), 'nothing drawn: no line');
});
