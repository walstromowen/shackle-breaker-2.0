// Two rules of the land: nothing in the Blighted March is a living tree, not even along a village's streets; and grim stags belong to the Marionette Forest, not to
// the Altus Plains.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { STRUCTURES } from '../../shared/world/structures.js';
import { SpawnTableDefinitions as SPAWN } from '../../shared/battle/spawnTableDefinitions.js';

const quiet = (fn) => { const { log, warn } = console; console.log = console.warn = () => {}; try { return fn(); } finally { Object.assign(console, { log, warn }); } };
const LIVING = /^(OAK|PINE|SNOWY_PINE)_TREE/;

test('every tree on the Blighted March is dead', () => quiet(() => {
    gameState.seed = 36; resetWorldForNewGame();
    const wm = new WorldManager(), T = wm.terrain, places = [];
    for (let y = -700; y < 100; y += 20) for (let x = -300; x < 500; x += 20) if (T.map.marchAt(x, y)) places.push([x, y]);
    let dead = 0, cells = 0;
    places.sort((a, b) => (a[0] * 7919 + a[1] * 104729) % 1009 - (b[0] * 7919 + b[1] * 104729) % 1009);
    for (const [x, y] of places.slice(0, 24)) for (let r = y; r < y + 16; r++) for (let c = x; c < x + 16; c++) {
        if (T.getBiomeAt(c, r).id !== 'CAPITAL_BLIGHT') continue;
        cells++;
        const o = wm.getSolidObjectAt(c, r), id = String((o && (o.objectId || o.type || o.id)) || '');
        if (/^DEAD_TREE/.test(id)) dead++;
        assert.ok(!LIVING.test(id), `${id} at ${c},${r}`);
    }
    assert.ok(cells > 2000 && dead > 20, `${dead} dead trees in ${cells} cells`);
}));

test('a village on the march grows only dead trees and stumps', () => {
    for (const [id, s] of Object.entries(STRUCTURES)) {
        if (!s.trees || !s.trees.pool || !s.trees.pool.some((t) => LIVING.test(t.id))) continue;
        const own = s.trees.biomes && s.trees.biomes.CAPITAL_BLIGHT;
        assert.ok(own && own.length && own.every((t) => /^(DEAD_TREE|TREE_STUMP)$/.test(t.id)), id);
    }
});

test('grim stags are met in the Marionette Forest and never on the plains', () => {
    const withStag = Object.keys(SPAWN).filter((k) => JSON.stringify(SPAWN[k]).includes('"GRIM_STAG"'));
    assert.ok(withStag.some((k) => /^marionette_forest/.test(k)), withStag.join());
    assert.deepEqual(withStag.filter((k) => /plains/.test(k)), []);
});
