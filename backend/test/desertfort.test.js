// backend/test/desertfort.test.js: `npm test`. The desert's wooden forts (structures.js DESERT_FORT, world/fortPlanner.js), which took the place of
// the desert village: a palisade ring with a watchtower over each corner, a gate, the crafting tent (the Hooded Stranger's act 3 home) and the
// soldiers' tents inside (each a small room: generators/tentGenerator.js), legionaries on watch, and spike walls outside.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { STRUCTURES } from '../../shared/world/structures.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { FENCE_BITS } from '../../shared/world/fenceConnections.js';
import { InteriorFactory, WORKSHOPS } from '../../shared/world/interiorFactory.js';
import { INTERIOR_DEFINITIONS } from '../../shared/world/interiorDefinitions.js';
import { planOutpost } from '../../shared/world/outpostSites.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

WORLD_MAP.ON = false;   // (what is looked for here is where the climate alone puts it: worldmap.test.js has the fixed map)

const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };
const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

/* every fort built in the chunks round the origin of a world: [{ c, r, w, h }] (the wall's top-left corner and size, from the build log) */
function build(seed, R = 14) {
    Object.assign(gameState.world, { isInterior: false, changes: {}, terrainOverrides: {}, levelPaths: {}, villageStairs: [], structureChunks: null });
    gameState.seed = seed;
    const lines = [], log = console.log;
    console.log = (...a) => lines.push(a.join(' '));
    try {
        const wm = new WorldManager();
        for (let cx = -R; cx <= R; cx++) for (let cy = -R; cy <= R; cy++) wm._ensureStructuresSpawned(cx, cy);
        const forts = lines.map((l) => l.match(/Building a (\d+) x (\d+) desert fort at (-?\d+), (-?\d+)/)).filter(Boolean)
            .map((m) => ({ w: +m[1], h: +m[2], c: +m[3], r: +m[4] }));
        return { wm, forts };
    } finally { console.log = log; }
}
const world = build(777);
const at = (wm, c, r) => gameState.world.changes[wm._s(c, r)];

test('the desert builds forts now, not villages, and every piece of a fort is a map object the game draws', () => {
    assert.deepEqual(BIOME_DEFINITIONS.DESERT.structures.pools.map((p) => p.id), ['DESERT_FORT']);
    assert.equal(STRUCTURES.ABANDONED_VILLAGE_DESERT, undefined, 'the desert village is gone');
    const fort = STRUCTURES.DESERT_FORT;
    assert.equal(fort.type, 'FORT');
    const main = read('frontend/src/main.js');
    const ids = ['FORT_GATE', 'FORT_TOWER', 'FORT_WEAPON_RACK', 'FORT_BALLISTA_1', 'FORT_BALLISTA_2', 'FORT_TREBUCHET', 'TENT_EXIT_DOOR', 'TENT_BEDROLL', ...Array.from({ length: 32 }, (_, n) => `FORT_PALISADE_${n}`),
        fort.craftTent.id, fort.craftTent.door, fort.tent.id, fort.tent.door, fort.chest, fort.patrol, ...fort.stores, ...fort.barricades];
    for (const id of ids) {
        const def = D[id];
        assert.ok(def, `${id} is defined`);
        const sheet = typeof def.sheet === 'string' ? def.sheet : null;
        if (sheet && /^obj(Fort|Tent)/.test(sheet)) {
            const m = main.match(new RegExp(`\\b${sheet}: '([^']+)'`));
            assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), `${sheet} is registered and exists`);
        }
    }
    for (let n = 0; n < 32; n++) assert.equal(D[`FORT_PALISADE_${n}`].frame, n, 'a palisade piece is one frame of its sheet');
    const solidCols = new Set(D.FORT_GATE.hitboxes.flatMap((b) => Array.from({ length: b.w }, (_, i) => b.xOffset + i)));
    assert.ok(!solidCols.has(2) && !solidCols.has(3) && D.FORT_GATE.width === 6, 'the gate: two clear cells to walk through between its flung-open doors');
    assert.equal(D.FORT_TENT_DOOR.interaction.roomType, 'TENT_INTERIOR', 'a soldier\'s tent is a room');
    assert.equal(D.FORT_CRAFT_TENT_DOOR.interaction.roomType, 'TENT_WORKSHOP', 'the crafting tent is the desert\'s workshop');
    for (const id of ['FORT_TENT_DOOR', 'FORT_CRAFT_TENT_DOOR', 'TENT_EXIT_DOOR']) assert.ok(D[id].interaction.walkIn, `${id}: walked into (no door to open)`);
    for (const id of ['FORT_TENT', 'FORT_CRAFT_TENT']) {
        const t = id === 'FORT_TENT' ? fort.tent : fort.craftTent;
        assert.ok(!D[id].hitboxes.some((b) => b.yOffset <= 0 && b.yOffset + b.h > 0 && b.xOffset <= (t.w >> 1) && b.xOffset + b.w > (t.w >> 1)), `${id}: its doorway is open`);
    }
});

const TW = STRUCTURES.DESERT_FORT.tower.w;
const towersOf = (w, h) => [[1, 2], [w - 1 - TW, 2], [1, h - 2], [w - 1 - TW, h - 2]];

test('forts are built in the desert, whole: four towers, a gate, the crafting tent at the head of the yard, soldiers\' tents, a chest, legionaries (on watch, and dead), spike walls', () => {
    const { wm, forts } = world;
    const spec = STRUCTURES.DESERT_FORT;
    assert.ok(forts.length >= 3, `${forts.length} forts`);
    let machines = 0, rocks = 0;
    for (const { c, r, w, h } of forts) {
        const mid = w >> 1;
        assert.equal(wm.getBiomeAt(c, r).id, 'DESERT');
        for (const [tx, ty] of towersOf(w, h)) assert.equal(at(wm, c + tx, r + ty), 'FORT_TOWER', 'a tower inside every corner');
        for (const [tx, ty] of towersOf(w, h)) for (let dx = 0; dx < TW; dx++) for (const dy of [0, -1]) assert.ok(!/^FORT_PALISADE/.test(at(wm, c + tx + dx, r + ty + dy) || ''), 'clear of the wall');
        assert.equal(at(wm, c + mid - 3, r + h - 1), 'FORT_GATE', 'the gate in the middle of the south wall');
        assert.equal(at(wm, c + mid - 3, r + spec.craftTent.h), 'FORT_CRAFT_TENT');
        assert.equal(at(wm, c + mid, r + spec.craftTent.h), 'FORT_CRAFT_TENT_DOOR', 'its doorway, at the head of the path');
        const inside = [];
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) inside.push([x, y, at(wm, c + x, r + y)]);
        const tents = inside.filter(([, , id]) => id === 'FORT_TENT');
        assert.ok(tents.length >= 2 && tents.length <= spec.tents, `${tents.length} tents`);
        for (const [x, y] of tents) {
            assert.equal(at(wm, c + x + (spec.tent.w >> 1), r + y), 'FORT_TENT_DOOR', 'each with its doorway, in its middle');
            assert.equal(at(wm, c + x + (spec.tent.w >> 1), r + y + 1), null, 'and the step before it clear');
        }
        assert.equal(inside.filter(([, , id]) => id === 'WOODEN_CHEST').length, 1);
        machines += inside.filter(([, , id]) => /^FORT_(BALLISTA|TREBUCHET)/.test(id || '')).length;
        rocks += inside.filter(([, , id]) => /^(SMALL_ROCKS|BOULDER)/.test(id || '')).length;
        const watch = inside.filter(([, , id]) => id === 'LEGIONARY_PATROL').length;
        assert.ok(watch >= 1 && watch <= spec.patrols, `${watch} on watch`);
        const dead = inside.filter(([, , id]) => /^FALLEN_SOLDIER_\d+$/.test(id || '')).length;
        assert.ok(dead >= 3 && dead <= 5, `${dead} dead legionaries in the yard`);
        let barricades = 0;
        for (let y = -8; y < h + 8; y++) for (let x = -10; x < w + 10; x++) if (/^FORT_BARRICADE/.test(at(wm, c + x, r + y) || '')) barricades++;
        assert.ok(barricades >= 2, 'spike walls outside');
    }
    assert.ok(machines >= forts.length, `war machines in the yards (${machines})`);
    assert.ok(rocks >= forts.length * 3, `rocks strewn about (${rocks})`);
});

test('the tents inside: a soldier\'s is a very small room of canvas, the crafting tent the desert\'s workshop, where the Stranger can live', () => {
    const was = { ...gameState.world };
    try {
        const tent = InteriorFactory.create(77, 'TENT_INTERIOR', '5_6');
        let floor = 0;
        for (let r = tent.bounds.minR; r <= tent.bounds.maxR; r++) for (let c = tent.bounds.minC; c <= tent.bounds.maxC; c++) if (tent._kind(c, r) === 'F') floor++;
        assert.ok(floor <= 25, `a small room (${floor} cells of floor)`);
        assert.equal(tent.getBiomeAt().id, 'TENT_INTERIOR');
        assert.equal(tent.getObjectIdAt(-1, tent.bounds.maxR + 1), 'TENT_EXIT_DOOR', 'the way out: three cells wide, its middle under the doorway');
        assert.equal(D.TENT_EXIT_DOOR.hitbox.xOffset, 1, 'walked into at its middle');
        assert.ok(D.TENT_EXIT_DOOR.lights[0].hasLight, 'and it lights the tent, as a cave mouth would');
        const things = [];
        for (let r = tent.bounds.minR; r <= tent.bounds.maxR; r++) for (let c = tent.bounds.minC; c <= tent.bounds.maxC; c++) { const id = tent.getObjectIdAt(c, r); if (id) things.push(id); }
        assert.ok(things.includes('TENT_BEDROLL'), 'a bedroll');
        // the way in stays clear in every tent, litter included
        for (let i = 0; i < 40; i++) {
            const t = InteriorFactory.create(77, 'TENT_INTERIOR', `${i}_${i * 3}`);
            for (let r = t.bounds.maxR - 2; r <= t.bounds.maxR; r++) assert.equal(t.getObjectIdAt(0, r), null, `tent ${i}: nothing in the doorway's path at row ${r}`);
        }
        assert.ok(WORKSHOPS.has('TENT_WORKSHOP'));
        const def = INTERIOR_DEFINITIONS.TENT_WORKSHOP;
        assert.deepEqual(def.craftingStations, INTERIOR_DEFINITIONS.ABANDONED_WORKSHOP.craftingStations, 'every crafting station');
        gameState.world.strangerHome = null; gameState.world.interiorBiome = 'PLAINS';
        const craft = quiet(() => InteriorFactory.create(77, 'TENT_WORKSHOP', '9_9'));
        assert.equal(craft.getBiomeAt().id, 'TENT_INTERIOR');
        assert.equal(gameState.world.strangerHome, '9_9', 'the first workshop entered is his, a crafting tent as well as a blacksmith house');
    } finally { Object.assign(gameState.world, was); }
});

test('the wall is closed but for the gate, and each piece shows the sides it goes on', () => {
    const { wm, forts } = world;
    const { N, E, S, W } = FENCE_BITS;
    for (const { c, r, w, h } of forts) {
        const gx = (w >> 1) - 3;
        const joins = (x, y) => (y === 0 || y === h - 1 ? x >= 0 && x < w : (x === 0 || x === w - 1) && y > 0 && y < h - 1) || (y === h - 1 && x >= gx && x < gx + 6);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            if (!(y === 0 || y === h - 1 || x === 0 || x === w - 1)) continue;
            const id = at(wm, c + x, r + y);
            if (y === h - 1 && x >= gx && x < gx + 6) { assert.ok(x === gx ? id === 'FORT_GATE' : id === null, 'the gate'); continue; }
            const m = /^FORT_PALISADE_(\d+)$/.exec(id || '');
            assert.ok(m, `the wall at ${x},${y} (${id})`);
            const want = (joins(x, y - 1) ? N : 0) | (joins(x + 1, y) ? E : 0) | (joins(x, y + 1) ? S : 0) | (joins(x - 1, y) ? W : 0);
            assert.equal(+m[1] % 16, want, `the piece at ${x},${y} meets its neighbours`);
        }
        // the gateway and the path through it are open, out onto the sand
        for (let y = STRUCTURES.DESERT_FORT.craftTent.h + 1; y <= h + 1; y++) for (const x of [(w >> 1) - 1, w >> 1]) {
            assert.equal(at(wm, c + x, r + y), null, `the path at ${x},${y} is clear`);
        }
    }
});

test('forts keep apart: ten cells of sand between any two', () => {
    const { forts } = world;
    for (let i = 0; i < forts.length; i++) for (let j = i + 1; j < forts.length; j++) {
        const a = forts[i], b = forts[j];
        const gapX = Math.max(b.c - (a.c + a.w), a.c - (b.c + b.w)), gapY = Math.max(b.r - (a.r + a.h), a.r - (b.r + b.h));
        assert.ok(Math.max(gapX, gapY) >= 10, 'ten cells of sand between two forts at least');
    }
});

test('the same world builds the same forts', () => {
    const again = build(777);
    assert.deepEqual(again.forts, world.forts);
});

test('the ballistas stand near a wall and aim out over the one nearest them', () => {
    const P = STRUCTURES.DESERT_FORT.pieces.ballista;
    for (const ids of Object.values(P)) for (const id of ids) assert.ok(D[id] && D[id].width === 3, `${id}: 3 x 3, at the player's scale`);
    const wm = quiet(() => new WorldManager());
    let seen = 0;
    for (const sid of ['DESERT_FORT', 'PANZERIAN_OUTPOST']) for (let seed = 1; seed <= 8; seed++) {
        const spec = STRUCTURES[sid], plan = sid === 'PANZERIAN_OUTPOST' ? planOutpost(seed * 104729) : null, [w, h] = plan ? [plan.w, plan.h] : spec.sizes[0];
        const { cells, shape } = quiet(() => wm._fortLayout(seed * 53, seed * 3, w, h, spec, plan));
        const ins = (x, y) => shape.has(`${x},${y}`);
        const wallCell = plan ? (x, y) => !ins(x, y) || plan.isWall(x, y)
            : (x, y) => !ins(x, y) || [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].some(([dx, dy]) => !ins(x + dx, y + dy));
        const toWall = (x, y, dx, dy) => { let d = 0; while (d < 40 && !wallCell(x, y)) { x += dx; y += dy; d++; } return d; };
        const SP = spec.pieces.ballista;   // (each its own: the outpost's are smaller)
        for (const [key, id] of cells) {
            const dir = Object.keys(SP).find((d) => SP[d].includes(id));
            if (!dir) continue;
            const [x, y] = key.split(',').map(Number), cx = x + (D[id].width >> 1), cy = y - 1;
            const d = { N: toWall(cx, cy, 0, -1), S: toWall(cx, cy, 0, 1), E: toWall(cx, cy, 1, 0), W: toWall(cx, cy, -1, 0) };
            assert.equal(d[dir], Math.min(...Object.values(d)), `${sid} ${seed}: ${id} aims at its nearest wall`);
            seen++;
        }
    }
    assert.ok(seen >= 10, `${seen} ballistas`);
});
