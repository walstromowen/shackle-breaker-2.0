// backend/test/sandcastle.test.js: `npm test`. The Sand Castle: a keep of sand in the desert that stands only while a sandstorm blows, its door down
// into a dungeon built like the catacombs (with the Sand Warden in place of the Infernus Sentinel); and the caves' stairs, which now only climb cliffs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { INTERIOR_DEFINITIONS } from '../../shared/world/interiorDefinitions.js';
import { BIOME_DEFINITIONS, FIRST_PLATEAU } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { SpawnTableDefinitions } from '../../shared/battle/spawnTableDefinitions.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';

const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };
const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

test('a cave\'s stairs only climb cliffs: the floor and the first ledge are one ground, with no stair between them', () => {
    for (const t of ['CAVE', 'DESERT_CAVE', 'ICE_CAVE']) {
        for (let s = 1; s <= 5; s++) {
            const cave = quiet(() => InteriorFactory.create(s * 7919, t, 'st' + s));
            for (const p of cave.stairs) {
                const [hc, hr] = p.entries[0];
                assert.ok(cave._lv(hc, hr) >= FIRST_PLATEAU, `${t} ${s}: a stair at ${p.ox},${p.oy} climbs to level ${cave._lv(hc, hr)}`);
            }
            assert.equal(cave._reach.lost.length, 0, `${t} ${s}: everything reachable`);
        }
    }
});

test('the castle and its gateway: a towered ruin of sand, there only in a sandstorm; one spot in each stretch of desert can hold one', () => {
    const castle = MAP_OBJECTS_DEFINITIONS.SAND_CASTLE, gateway = MAP_OBJECTS_DEFINITIONS.SAND_CASTLE_GATEWAY;
    assert.equal(castle.weather, 'SANDSTORM');
    assert.equal(gateway.weather, 'SANDSTORM');
    assert.equal(castle.width, 12); assert.equal(castle.height, 12);
    assert.deepEqual(castle.companions, [{ id: 'SAND_CASTLE_GATEWAY', dx: 5, dy: -1 }], 'its gateway in the gap of its walls');
    const solidBottom = new Set();
    for (const hb of castle.hitboxes) for (let k = 0; k < hb.w; k++) if (hb.yOffset + hb.h - 1 === -1) solidBottom.add(hb.xOffset + k);
    assert.ok(!solidBottom.has(5) && !solidBottom.has(6) && solidBottom.has(4) && solidBottom.has(7), 'the gateway\'s two columns are open, the walls either side solid');
    assert.equal(gateway.interaction.roomType, 'SAND_CASTLE');
    assert.equal(gateway.interaction.walkIn, true, 'walked into, like a cave mouth');
    assert.ok(BIOME_DEFINITIONS.DESERT.mapObjects._ANYWHERE.some((r) => r.id === 'SAND_CASTLE' && r.region), 'the desert has the rule');
    for (const biome of ['PLAINS', 'SNOWY_MOUNTAINS']) assert.ok(!(BIOME_DEFINITIONS[biome].mapObjects._ANYWHERE || []).some((r) => r.id === 'SAND_CASTLE'), `not in ${biome}`);
    const main = read('frontend/src/main.js');
    for (const k of ['objSandCastle', 'objSandCastleGateway', 'objSandCastleExit', 'objSandBlock', 'objSandPlate', 'objSandPlateBlock', 'objSandStatue', 'objSandPillar', 'objSandGate', 'objSandGateOpen', 'objSandKing', 'objSandThrone', 'encounter_sand_king']) {
        const m = main.match(new RegExp(`\\b${k}: '([^']+)'`));
        assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1].replace('./', '')}`, import.meta.url)), `${k} is registered and exists`);
    }
});

test('in the world: a castle stands on level desert with its door, nothing grows on its ground, and it is there only in a sandstorm', () => {
    const was = { seed: gameState.seed, weather: gameState.world.currentWeather, isInterior: gameState.world.isInterior };
    try {
        gameState.seed = 12345; gameState.world.isInterior = false;
        const wm = quiet(() => new WorldManager());
        const rules = BIOME_DEFINITIONS.DESERT.mapObjects._ANYWHERE, i = rules.findIndex((r) => r.id === 'SAND_CASTLE'), rule = rules[i];
        let site = null, desert = 0, found = 0;
        for (let rx = -8; rx <= 8; rx++) for (let ry = -8; ry <= 24; ry++) {
            if (wm.getBiomeAt(rx * rule.region + rule.region / 2, ry * rule.region + rule.region / 2).id !== 'DESERT') continue;
            desert++;
            const at = wm._regionSite(rule, i, rx, ry, 'DESERT');
            if (at) { found++; site = site || at; }
        }
        assert.ok(desert > 10 && found >= desert / 6, `castles in ${found} of ${desert} desert regions`);
        const [c, r] = site;
        assert.equal(wm._getRawProceduralId(c, r), 'SAND_CASTLE');
        assert.equal(wm._getRawProceduralId(c + 5, r - 1), 'SAND_CASTLE_GATEWAY');
        for (const [dc, dr] of [[5, -5], [0, -11], [11, 0], [4, 1], [9, -8]]) assert.equal(wm._getRawProceduralId(c + dc, r + dr), null, `nothing else at ${dc},${dr}`);
        quiet(() => { wm.ensureChunkLoaded(c, r); wm.ensureChunkLoaded(c + 10, r + 1); });
        gameState.world.currentWeather = { id: 'clear' };
        assert.equal(wm.getSolidObjectAt(c + 3, r - 2), null, 'clear skies: no castle');
        assert.equal(wm.getObjectAt(c + 5, r - 1), null, 'and no gateway');
        assert.ok(!wm.getActiveObjects().some((o) => o.id === 'SAND_CASTLE'), 'nothing to draw');
        gameState.world.currentWeather = { id: 'sandstorm' };
        assert.equal(wm.getSolidObjectAt(c + 3, r - 2).id, 'SAND_CASTLE', 'in the sandstorm it stands');
        assert.equal(wm.getObjectAt(c + 5, r - 1).id, 'SAND_CASTLE_GATEWAY', 'its gateway in the gap of its walls');
        assert.equal(wm.getSolidObjectAt(c + 5, r - 1), null, 'and the gateway can be walked into');
        assert.ok(wm.getActiveObjects().some((o) => o.id === 'SAND_CASTLE'));
    } finally { gameState.seed = was.seed; gameState.world.currentWeather = was.weather; gameState.world.isInterior = was.isInterior; }
});

/* the castle's halls as the player meets them: walkable cells, solid objects, gates down unless `open` has them (keys of castle.gates) */
function reachFrom(d, open = new Set(), extraSolid = new Set()) {
    const castle = d.castle, gateCells = new Map();
    for (const [k, g] of Object.entries(castle.gates)) for (let dc = 0; dc < 3; dc++) gateCells.set(`${g.c + dc},${g.r}`, k);
    const solid = (c, r) => {
        const k = `${c},${r}`;
        if (gateCells.has(k)) return !open.has(gateCells.get(k));
        if (extraSolid.has(k)) return true;
        const id = d.getObjectIdAt(c, r);
        if (!id || id === d.config.doorObject) return false;
        const def = MAP_OBJECTS_DEFINITIONS[id];
        if (!def || !def.isSolid) return false;
        for (const hb of def.hitboxes || [def.hitbox]) if (hb && c - (0) >= 0 === c - (0) >= 0) break;
        return true;
    };
    // solid cells of the big objects (the king's dais, the statues): their hitboxes
    const occupied = new Set();
    for (const [k, id] of d.objects) {
        const def = MAP_OBJECTS_DEFINITIONS[id]; if (!def || !def.isSolid) continue;
        const [c, r] = k.split(',').map(Number);
        for (const hb of def.hitboxes || [def.hitbox]) for (let y = 0; y < hb.h; y++) for (let x = 0; x < hb.w; x++) occupied.add(`${c + hb.xOffset + x},${r + hb.yOffset + y}`);
    }
    const start = [d.doorCol, d.doorRow + 1];
    const seen = new Set([start.join(',')]), q = [start];
    while (q.length) {
        const [c, r] = q.pop();
        for (const [dc, dr] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
            const nc = c + dc, nr = r + dr, k = `${nc},${nr}`;
            if (seen.has(k) || !d._walkable(nc, nr)) continue;
            if (gateCells.has(k) ? !open.has(gateCells.get(k)) : (occupied.has(k) || extraSolid.has(k))) continue;
            seen.add(k); q.push([nc, nr]);
        }
    }
    return seen;
}
const nextTo = (seen, c, r) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dc, dr]) => seen.has(`${c + dc},${r + dr}`));

test('its halls: a castle\'s, every gate a lever or a plate raises, in an order that leads, step by step, to the throne', () => {
    const def = INTERIOR_DEFINITIONS.SAND_CASTLE;
    assert.equal(def.generatorType, 'SAND_CASTLE');
    assert.ok(BIOME_DEFINITIONS.SAND_CASTLE_INTERIOR && SpawnTableDefinitions.sand_castle_battles && SpawnTableDefinitions.sand_king_boss);
    for (let s = 1; s <= 6; s++) {
        const d = quiet(() => InteriorFactory.create(s * 7919, 'SAND_CASTLE', 'sc' + s));
        const { gates, levers, plates, rooms } = d.castle;
        const lever = (g) => levers.find((l) => l.gate === g), plate = (g) => plates.find((p) => p.gate === g);
        const inRoom = (seen, R) => [...seen].some((k) => { const [c, r] = k.split(',').map(Number); return c >= R.x0 && c <= R.x1 && r >= R.y0 && r <= R.y1; });
        const king = d.king;
        // nothing open: the guard room's lever, and nothing past the entrance gate
        let open = new Set(), seen = reachFrom(d, open);
        assert.ok(nextTo(seen, lever('entrance').c, lever('entrance').r), `castle ${s}: the guard room's lever can be reached`);
        assert.ok(!inRoom(seen, d.rooms.H), 'the great hall is behind the entrance gate');
        // lever 1: the great hall, the west wing's puzzle room; not the east wing's (behind the wing gate)
        open.add('entrance'); seen = reachFrom(d, open);
        assert.ok(inRoom(seen, rooms.PW) && !inRoom(seen, rooms.PE), 'the west wing is open, the east wing behind its gate');
        assert.ok(!nextTo(seen, king.c + 2, king.r + 1), 'the king is behind his gate');
        // the west wing's plate: the east wing's puzzle room; its plate: the lever room; its lever: the throne room
        open.add('wing'); seen = reachFrom(d, open);
        assert.ok(inRoom(seen, rooms.PE) && !nextTo(seen, lever('throne').c, lever('throne').r), 'the east wing; the lever room still behind its gate');
        open.add('lever'); seen = reachFrom(d, open);
        assert.ok(nextTo(seen, lever('throne').c, lever('throne').r), 'the throne gate\'s lever');
        assert.ok(!nextTo(seen, king.c + 2, king.r + 1), 'the throne room still shut');
        open.add('throne'); seen = reachFrom(d, open);
        assert.ok(nextTo(seen, king.c + 2, king.r + 1), `castle ${s}: the throne room, and the king`);
        assert.equal(d.getObjectIdAt(king.c, king.r), 'SAND_KING');
        // the plates open their own gates
        assert.equal(plate('wing').room, 'PW'); assert.equal(plate('lever').room, 'PE');
    }
});

test('the block puzzles: each solvable, in several pushes and more than one direction, its block never out of its room', async () => {
    const { solvePush } = await import('../../shared/world/generators/sandCastleGenerator.js');
    for (let s = 1; s <= 6; s++) {
        const d = quiet(() => InteriorFactory.create(s * 7919, 'SAND_CASTLE', 'sc' + s));
        for (const [i, b] of d.castle.blocks.entries()) {
            const R = d.castle.rooms[b.room], p = d.castle.plates.find((x) => x.room === b.room);
            assert.ok(b.c !== p.c && b.r !== p.r, 'never straight in line');
            const res = solvePush(d, R, [R.cx, R.y1], [b.c, b.r], [p.c, p.r], b.room === 'PE' ? [R.cx, R.y0] : null);
            assert.ok(res && res.pushes >= 5, `castle ${s} ${b.room}: ${res && res.pushes} pushes`);
            assert.equal(res.pushes, d.castle.pushes[i]);
        }
    }
});

test('pushing a block: a cell at a time within its room; onto its plate, the plate\'s gate rises; unsolved, it is set back on the way in', async () => {
    const { pushBlock, pullSwitch, resetUnsolved, SC } = await import('../../shared/world/sandCastlePuzzle.js');
    const d = quiet(() => InteriorFactory.create(7919, 'SAND_CASTLE', 'sc1'));
    const was = { changes: gameState.world.changes };
    gameState.world.changes = {};
    try {
        const wm = { terrain: d, _s: (c, r) => `${c},${r}`, ensureChunkLoaded() {}, modifyWorld(c, r, v) { gameState.world.changes[`${c},${r}`] = v; }, _placeObject() {} };
        const at = (c, r) => (gameState.world.changes[`${c},${r}`] !== undefined ? gameState.world.changes[`${c},${r}`] : d.getObjectIdAt(c, r));
        const b = d.castle.blocks[0], R = d.castle.rooms[b.room], p = d.castle.plates.find((x) => x.room === b.room);
        // never out of its room: a block on the room's edge cannot go further
        // carry the block onto its plate by the solver's route: push along, then check
        let bc = b.c, br = b.r;
        const toward = (n, m) => Math.sign(m - n);
        // move it into the plate's column, then its row, pushing where the cells are open (the solver proved some order works; here: a straight test of one push)
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        let moved = null;
        for (const [dx, dy] of dirs) { const r0 = pushBlock(wm, bc, br, dx, dy); if (r0.ok) { moved = [dx, dy]; break; } }
        assert.ok(moved, 'a block can be pushed');
        assert.equal(at(bc, br), null, 'gone from where it stood');
        assert.equal(at(bc + moved[0], br + moved[1]), SC.BLOCK, 'one cell on');
        bc += moved[0]; br += moved[1];
        // a push out of the room is refused
        const edgeRes = pushBlock(wm, R.x0, R.y1, -1, 0);
        assert.equal(edgeRes.ok, false);
        // onto the plate (set it beside the plate and push it on)
        gameState.world.changes[`${bc},${br}`] = null;
        const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => d._walkable(p.c - dx, p.r - dy) && !d.getObjectIdAt(p.c - dx, p.r - dy) && R.x0 <= p.c - dx && p.c - dx <= R.x1 && R.y0 <= p.r - dy && p.r - dy <= R.y1);
        gameState.world.changes[`${p.c - side[0]},${p.r - side[1]}`] = SC.BLOCK;
        const res = pushBlock(wm, p.c - side[0], p.r - side[1], side[0], side[1]);
        assert.ok(res.ok && res.opened, 'onto the plate: the gate rises');
        assert.equal(at(p.c, p.r), SC.PLATED);
        const g = d.castle.gates[p.gate];
        assert.equal(at(g.c, g.r), SC.GATE_OPEN);
        // solved puzzles stay solved on the way in; an unsolved one is set back
        const other = d.castle.blocks[1];
        gameState.world.changes[`${other.c},${other.r}`] = null;
        gameState.world.changes[`${other.c + 1},${other.r}`] = SC.BLOCK;
        resetUnsolved(wm);
        assert.equal(at(other.c, other.r), SC.BLOCK, 'the unsolved room: its block home again');
        assert.equal(at(p.c, p.r), SC.PLATED, 'the solved room: as it was left');
        // a lever raises its gate
        const l = d.castle.levers[0];
        const lr = pullSwitch(wm, l.c, l.r);
        assert.ok(lr.ok && at(d.castle.gates[l.gate].c, d.castle.gates[l.gate].r) === SC.GATE_OPEN);
        assert.equal(pullSwitch(wm, l.c, l.r).ok, false, 'once');
    } finally { gameState.world.changes = was.changes; }
});

test('the Sand King: on his throne at the head of the throne room; beaten, his throne stands empty', () => {
    for (const id of ['sand_king', 'sand_king_fallen']) assert.ok(encounterDefinitions[id], id);
    const enc = JSON.stringify(encounterDefinitions.sand_king);
    assert.match(enc, /"tableId":"sand_king_boss"/);
    assert.match(enc, /"encounterId":"sand_king_fallen"/);
    assert.match(JSON.stringify(encounterDefinitions.sand_king_fallen), /"type":"REPLACE_OBJECT","payload":\{"objectId":"SAND_THRONE"\}/);
    assert.equal(MAP_OBJECTS_DEFINITIONS.SAND_KING.interaction.id, 'sand_king');
    assert.match(read('frontend/src/screens/overworld/overworldController.js'), /\} else if \(this\.tryPush\(dir\)\) \{/);
});
