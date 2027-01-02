// backend/test/houselurkers.test.js: `npm test`. Who waits in the corners of some houses (houseGenerator.js _hideLurkers, story/encounters/houseLurkers.js), and who comes to the
// help of a patrol (world/patrols.js patrolCompany): one to three of them in every such fight, seen on the map before it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { events } from '../../shared/core/eventBus.js';
import { InteriorFactory } from '../../shared/world/interiorFactory.js';
import { INTERIOR_DEFINITIONS } from '../../shared/world/interiorDefinitions.js';
import { HouseGenerator } from '../../shared/world/generators/houseGenerator.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { ENTITY_DEFINITIONS as WHO } from '../../shared/characters/entityDefinitions.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { LURKERS, LURKER_IDS } from '../../shared/story/encounters/houseLurkers.js';
import { isPatrol, patrolCompany, companyComes, companyCues, patrolEncounterIds } from '../../shared/world/patrols.js';
import { Staging } from '../../shared/story/staging/staging.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };
const waiting = (g) => [...g.furniture.items].filter(([, id]) => id.startsWith('HOUSE_LURKER_')).map(([at, id]) => [...at.split(',').map(Number), id]);
const fought = (id, context, r, world) => {
    let seen = null; const on = (d) => { seen = d; }; events.on('START_BATTLE', on);
    try { EncounterLogic.resolveResults([r], { id, context, getBgm: () => null, getCurrentStage: () => ({}), updateContext() {} }, { getBiomeAt: () => null, ...world }); } finally { events.off('START_BATTLE', on); }
    return seen;
};

test('in a share of all houses, of the villages and the town, one to three wait in the corners of one room away from the door', () => {
    for (const type of ['HOUSE_INTERIOR', 'ABANDONED_HOUSE', 'PALUDIS_HOUSE', 'PALUDIS_CELLAR_HOUSE']) {
        const many = [0, 0, 0, 0], kinds = new Set(), N = 120;
        for (let s = 1; s <= N; s++) {
            const g = quiet(() => InteriorFactory.create(s * 7919, type, `${s}_7`)), F = g.furniture, who = waiting(g); many[who.length]++;
            if (!who.length) continue;
            const room = g.layoutState.rooms.find((r) => { const a = F.area(r); return who[0][0] >= a.c0 && who[0][0] <= a.c1 && who[0][1] >= a.r0 && who[0][1] <= a.r1; }), a = F.area(room);
            assert.ok(room && room !== g.layoutState.room1, `${type} ${s}: not where one comes in`); assert.ok(F._connected(), `${type} ${s}: in nobody's way`);
            const corners = new Set();
            for (const [c, r, id] of who) {
                kinds.add(D[id].character.entity); assert.ok(D[id].isSolid);
                const d = Math.min(c - a.c0, a.c1 - c) + Math.min(r - a.r0, a.r1 - r); assert.ok(c >= a.c0 && c <= a.c1 && r >= a.r0 && r <= a.r1 && d <= 2, `${type} ${s}: ${id} in a corner (${d})`);
                corners.add(`${c - a.c0 < a.c1 - c}${r - a.r0 < a.r1 - r}`);
            }
            if (Math.min(a.c1 - a.c0, a.r1 - a.r0) >= 5) assert.equal(corners.size, who.length, `${type} ${s}: each in their own`);
        }
        assert.ok(many[0] > N * 0.35 && many[0] < N * 0.75, `${type}: ${many}`); assert.ok(many[1] > many[3] && many[2] && many[3], `${type}: ${many}`); assert.equal(kinds.size, 4, type);
    }
    // the shop, the smithy and the hooded man's workshop have nobody in them
    for (const [id, def] of Object.entries(INTERIOR_DEFINITIONS)) if (/SHOP|SMITH/.test(id)) assert.ok(!def.lurkers, id);
    // and the rest of a house is what it is without them
    for (let s = 1; s <= 30; s++) {
        const [a, b] = [0, 1].map((lurkers) => quiet(() => new HouseGenerator(s * 7919, 'HOUSE_INTERIOR', { ...INTERIOR_DEFINITIONS.HOUSE_INTERIOR, lurkers }, `${s}_7`)));
        assert.deepEqual([...b.furniture.items].filter(([, id]) => !id.startsWith('HOUSE_LURKER_')), [...a.furniture.items]);
    }
});

test('come near one of them and they turn, run at you, and every one of them fights; then the corners are empty', () => {
    const A = E.house_ambush; assert.equal(LURKER_IDS.length, 12);
    for (const id of LURKER_IDS) {
        const { interaction: i, character } = D[id]; assert.deepEqual([i.id, i.sameRoom], ['house_ambush', true]); assert.ok(i.triggerRadius >= 2);
        assert.ok(WHO[character.entity].spriteOverworld, id); assert.equal(A.initialStage({ objectId: id }), character.entity.toLowerCase());
    }
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    for (const who of LURKERS) for (const key of [WHO[who].spriteOverworld, `${WHO[who].spriteOverworld}Death`]) { const m = main.match(new RegExp(`\\b${key}: '\\./([^']+)'`)); assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), key); }
    const stand = [['MAD_MAN', 3, 3], ['ROTTER', 9, 3], ['MAD_WOMAN', 3, 9]].map(([who, col, row]) => ({ col, row, id: `HOUSE_LURKER_${who}_UP`, character: { entity: who } })), gone = [];
    const r = A.stages.rotter.decisions[0].outcomes[0].results[0];
    const fight = fought('house_ambush', { objectId: stand[1].id, col: 9, row: 3, mapId: '5_5' }, r, { objects: new Map([...stand, { id: 'BED', col: 1, row: 1 }].map((o) => [`${o.col},${o.row}`, o])), modifyWorld: (...a) => gone.push(a) });
    assert.deepEqual(fight.enemies.map((e) => e.id).sort(), ['MAD_MAN', 'MAD_WOMAN', 'ROTTER']); assert.equal(fight.noEscape, true);
    assert.deepEqual(gone.map((g) => g.slice(0, 4)).sort(), stand.map((o) => [o.col, o.row, null, '5_5']).sort());
    // on the map: all of them at the hero
    const s = new Staging({ cast: A.cast, met: { ...stand[1], w: 1, sprite: 'rotterSprite' }, hero: { col: 6, row: 7, dir: 'UP' }, world: { canMove: (a, b, c, d) => c >= 2 && c <= 10 && d >= 2 && d <= 10 },
        find: (ids, n) => { const o = stand.filter((x) => ids.includes(x.id)).sort((p, q) => Math.hypot(p.col - 6, p.row - 7) - Math.hypot(q.col - 6, q.row - 7))[n]; return o ? { ...o, w: 1, sprite: 'madmanSprite', facing: 'UP', object: o } : null; } });
    s.open('rotter', A.stages.rotter); for (let i = 0; i < 180; i++) s.update(1 / 30);
    for (const n of ['first', 'second', 'third']) assert.ok(Math.abs(s.get(n).x - s.get('hero').x) + Math.abs(s.get(n).y - s.get('hero').y) < 2.6, `${n} is on the hero`);
});

test('a patrol is one to three: the bear and the Arc Knight always alone, the same lot on every screen, and they come out round the party before the fight', () => {
    const keep = { seed: gameState.seed, party: gameState.party }; gameState.seed = 4242; gameState.party = { members: [{ hp: 10 }] };
    try {
        for (const id of Object.keys(D).filter(isPatrol)) {
            const many = [0, 0, 0], own = D[id].character.entity;
            for (let c = 0; c < 400; c++) {
                const at = { objectId: id, col: c * 7 - 900, row: (c * 13) % 311 }, more = patrolCompany(at); many[more.length]++; assert.deepEqual(patrolCompany({ ...at }), more);
                for (const w of more) assert.ok(WHO[w].spriteOverworld, w);
            }
            if (/^(BEAR|ARC_KNIGHT)$/.test(own)) assert.deepEqual(many, [400, 0, 0], id); else assert.ok(many.every((n) => n > 60), `${id}: ${many}`);
        }
        assert.deepEqual(patrolCompany({}), []); assert.deepEqual(patrolCompany({ objectId: 'TREE_STUMP', col: 1, row: 1 }), []);
        // every fight of every patrol: what it names, and whoever came; the ones already in the scene are not added to
        const seen = new Set();
        for (const id of patrolEncounterIds()) for (const [name, stage] of Object.entries(E[id].stages)) for (const d of stage.decisions || []) for (const o of [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])]) for (const r of o.results || []) {
            if (r.type !== 'START_BATTLE') continue;
            assert.ok(!r.payload.tableId, `${id} ${name}: nobody who was not seen`);
            assert.ok((stage.scene && stage.scene.auto) || /^(BEAR|ARC_KNIGHT)$/.test(r.payload.enemies[0].id), `${id} ${name}: acted out, so that they can come`);
            const objectId = Object.keys(D).find((k) => isPatrol(k) && [D[k].interaction.id, D[k].interaction.seenId].includes(id));
            for (let c = 0; c < 12; c++) {
                const context = { objectId, col: c * 31, row: c * 17 }, more = companyComes(r.payload) ? patrolCompany(context) : [], fight = fought(id, context, r).enemies;
                assert.equal(fight.length, r.payload.enemies.length + more.length, `${id} ${name}`); assert.ok(fight.length >= 1 && fight.length <= 3); seen.add(fight.length);
                assert.deepEqual(fight.slice(r.payload.enemies.length), more.map((m) => ({ id: m, levelOffset: -1 })), 'against one alone, each a level lower');
            }
        }
        assert.deepEqual([...seen].sort(), [1, 2, 3]);
        // they end up on three sides of the hero
        const s = new Staging({ cast: { man: { met: true }, more1: { sprite: 'a', at: [-4, -4], out: true, fades: true }, more2: { sprite: 'a', at: [-4, 4], out: true, fades: true } }, met: { col: 14, row: 10, w: 1, sprite: 'a' }, hero: { col: 10, row: 10, dir: 'RIGHT' }, world: { canMove: () => true } });
        s.open('x', { play: [[0, 'man', 'run', 'hero'], ...companyCues(['MAD_MAN', 'ROTTER'])] }); for (let i = 0; i < 150; i++) s.update(1 / 30, i > 10);
        const h = s.get('hero'), side = (n) => [Math.sign(s.get(n).x - h.x), Math.sign(s.get(n).y - h.y)];
        assert.deepEqual([side('man'), side('more1')[1] * side('more2')[1]], [[1, 0], -1]);
        for (const n of ['more1', 'more2']) { const a = s.get(n); assert.ok(a.alpha === 1 && Math.hypot(a.x - h.x, a.y - h.y) < 3); assert.equal(a.dir, s.facing(a, h)); }
    } finally { Object.assign(gameState, keep); }
});
