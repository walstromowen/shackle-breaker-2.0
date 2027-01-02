// The map screen from inside a house or a cave: it opens on the world, the party at the door it came in by, and V turns to the map of the place itself once that has been read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { asOutside, outsideSpot } from '../../shared/world/outside.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { WorldMapController } from '../../frontend/src/screens/worldMap/worldMapController.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { QuestDefinitions } from '../../shared/story/questDefinitions.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
function indoors() {
    gameState.seed = 4242;
    const outside = quiet(() => new WorldManager());
    Object.assign(gameState.player, { col: 5, row: 6 });
    gameState.seed = 99;
    Object.assign(gameState.world, { isInterior: true, interiorType: 'CAVE', interiorId: '40_12', interiorMapId: null, savedOverworld: { seed: 4242, returnCol: 40, returnRow: 13 }, waypoints: [] });
    const room = quiet(() => new WorldManager());
    const map = new WorldMapController({ heldKeys: new Set() });
    map.sounds = []; map.playSfx = (id) => map.sounds.push(id);
    const open = () => quiet(() => map.init({ x: 5.5, y: 6.5, direction: 'up', worldManager: room, outside }));
    return { outside, room, map, open };
}

test('outside, for a moment: the overworld\'s seed and the spot by the door, and the room\'s again after, whatever happens', () => {
    indoors();
    assert.deepEqual(outsideSpot(), { col: 40, row: 13 });
    const now = () => [gameState.seed, gameState.world.isInterior, gameState.player.col, gameState.player.row], room = now();
    assert.deepEqual(asOutside(now), [4242, false, 40, 13]);
    assert.deepEqual(now(), room);
    assert.throws(() => asOutside(() => { throw new Error('no'); }));
    assert.deepEqual(now(), room);
    gameState.world.isInterior = false;
    assert.equal(outsideSpot(), null);
    assert.deepEqual(asOutside(now), [99, false, 5, 6]);
});

test('indoors the map opens on the world, and turns to this place only once its map has been read', () => {
    const { outside, room, map, open } = indoors();
    open();
    assert.ok(!map.interior && map.worldManager === outside && map.title === 'World Map' && map.homes.size > 3);
    assert.deepEqual([map.player.x, map.player.y], [40.5, 13.5]);
    const views = () => map.getState().hitboxes.filter((h) => /^view_/.test(h.id)).map((h) => [h.id, h.selected, h.dim]);
    assert.deepEqual(views(), [['view_world', true, false], ['view_inside', false, true]]);
    map.handleKeyDown('KeyV');
    assert.ok(!map.interior && /no map of this place/.test(map.notice.text), 'not read yet');
    gameState.world.interiorMapId = '40_12';
    open();
    map.onClick('view_inside');
    assert.ok(map.interior && map.worldManager === room && map.title === 'Cave' && map.mapId() === '40_12');
    assert.deepEqual([map.player.x, map.player.y], [5.5, 6.5]);
    assert.deepEqual(views(), [['view_world', false, false], ['view_inside', true, false]]);
    open();
    assert.ok(map.interior, 'it opens on the view last looked at here');
    map.handleKeyDown('KeyV');
    assert.ok(!map.interior && map.worldManager === outside);
    open();
    assert.ok(!map.interior);
});

test('a waypoint can be looked at from inside, not travelled to', () => {
    const { map, open } = indoors();
    gameState.world.waypoints = [{ id: 1, col: 90, row: 13, name: 'Far' }];
    gameState.party.currency = 9999;
    open(); map.select(1);
    assert.equal(map.travelPlan().tiles, 50, 'counted from the door');
    assert.equal(map.fastTravel(), false);
    assert.match(map.notice.text, /outside/); assert.equal(gameState.party.currency, 9999);
    gameState.world.isInterior = false; gameState.seed = 4242;
    quiet(() => map.init({ x: 40, y: 13, worldManager: map.outside }));
    assert.ok(!map.getState().hitboxes.some((h) => /^view_/.test(h.id)), 'out of doors there is one map');
});

test('the mad of the prologue are on their way to Darius, to be saved; his followers are to be found', () => {
    const { stages, initialStage } = encounterDefinitions.prologue, next = (id) => stages[id].decisions[0].outcomes[0].results[0].payload.stageId;
    const way = [initialStage]; while (way.length < 5) way.push(next(way.at(-1)));
    assert.deepEqual(way.slice(1, 4), ['almost_there', 'to_darius', 'addict_hush'], 'said before the player has any choice: nobody can miss it');
    assert.match(stages.to_darius.text, /We go to Darius! Darius save us\./);
    assert.equal(QuestDefinitions.shackled3.objectives[0].description, "Find Darius's followers");
});

test('the world can be looked at close to anywhere, however far from the party: zoomed in on a far continent, the map stays there', () => {
    const { map, open } = indoors();
    open();
    const far = [...map.homes.values()].map(([c, r]) => [Math.hypot(c - map.player.x, r - map.player.y), c, r]).sort((a, b) => b[0] - a[0])[0];
    assert.ok(far[0] > 500, 'a long way off');
    map.targetScale = map.scale = map.zoomLevels()[0]; map.cx = far[1]; map.cy = far[2]; map._clamp();
    // the wheel over the continent's name, all the way in
    const at = { x: 960 + (far[1] - map.cx) * map.scale, y: 486 + (far[2] - map.cy) * map.scale };
    while (map.zoomStep(1, at)) for (let i = 0; i < 90; i++) map.update(1 / 60);
    assert.equal(map.scale, map.zoomLevels().at(-1));
    assert.ok(Math.hypot(map.cx - far[1], map.cy - far[2]) < 90, `${[map.cx, map.cy]} is by ${far.slice(1)}`);
});
