// A rug lies under the chairs and stools on it: every floor object is drawn in the terrain pass, rugs and doormats (underlay) first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { MapObjectModel } from '../../shared/world/mapObjectModel.js';

test('rugs and doormats are drawn under the other floor objects', () => {
    for (const id of ['RUG_SMALL', 'RUG_GREEN', 'RUG_LONG', 'DOORMAT']) {
        assert.equal(MAP_OBJECTS_DEFINITIONS[id].underlay, true, id);
        assert.equal(new MapObjectModel('x', 0, 0, MAP_OBJECTS_DEFINITIONS[id], id).underlay, true, `${id} keeps it on the map`);
    }
    for (const id of ['CHAIR', 'STOOL']) {
        assert.equal(MAP_OBJECTS_DEFINITIONS[id].isGround, true, `${id} is drawn with the floor`);
        assert.ok(!MAP_OBJECTS_DEFINITIONS[id].underlay, `${id} goes over a rug`);
    }
    const src = fs.readFileSync(new URL('../../frontend/src/screens/overworld/mapRenderer.js', import.meta.url), 'utf8');
    assert.match(src, /for \(const under of \[true, false\]\)/, 'the underlay is drawn first');
});
