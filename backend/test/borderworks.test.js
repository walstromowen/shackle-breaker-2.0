// backend/test/borderworks.test.js: `npm test`. The battlements at the crossings of the river between Altus and Panzeria (world/borderWorks.js): both banks walled, staked and armed,
// each kept by its own country's soldiers, and the way through them open; and the two still fighting there (story/encounters/borderDuel.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { encounterDefinitions as E } from '../../shared/story/encounterDefinitions.js';
import { DUELLISTS } from '../../shared/story/encounters/borderDuel.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const BANK = { ALTUS: ['LEGIONARY_PATROL', 'WATCHMAN_PATROL', 'ALTUS_', 'CASTLE_GROUNDS'], PANZERIA: ['FROSTBITTEN_WARRIOR_PATROL', 'FROZEN_TRAPPER_PATROL', 'PANZERIAN_', 'OUTPOST_GROUNDS'] };
const K = 4194304, cell = (k) => { const c = Math.floor(k / K + 0.5); return [c, k - c * K]; };
const world = (seed) => { gameState.seed = seed; gameState.world.changes = {}; gameState.world.isInterior = false; const w = new WorldManager(seed); const c = w.terrain.map.centre; return { w, t: w.terrain, works: w.terrain.castles.works, all: w.terrain.castles.works.within(c.x - 1000, c.y - 900, c.x + 1000, c.y - 300) }; };
const made = new Map(), get = (seed) => { if (!made.has(seed)) made.set(seed, world(seed)); gameState.seed = seed; return made.get(seed); };

test('every crossing of the border river has battlements, stakes and siege weapons on both banks', () => {
    for (const seed of [4242, 777]) {
        const { all } = get(seed);
        assert.ok(all.length >= 12, `${seed}: ${all.length} crossings`);
        let guards = 0;
        for (const q of all) {
            assert.deepEqual([q.north, q.south].sort(), ['ALTUS', 'PANZERIA']);
            for (const [dir, side, runs] of [[-1, q.north, q.northWall], [1, q.south, q.southWall]]) {
                const at = `${seed} (${q.x},${q.y}) ${side}`;
                assert.ok((runs || []).reduce((n, e) => n + e.b - e.a + 1, 0) >= 4, `${at}: a wall`);
                // whose wall a cell is says which bank it is on
                const mine = [...q.things].filter(([, id]) => id.startsWith(BANK[side][2]) || BANK[side].includes(id)).map(([, id]) => id);
                assert.ok([...q.wall].some(([, v]) => v.grounds === BANK[side][3]), `${at}: in its own stone`);
                guards += mine.includes(BANK[side][0]) && mine.includes(BANK[side][1]) ? 1 : 0;
                const near = (re) => [...q.things].filter(([k, id]) => re.test(id) && (cell(k)[1] - q.y) * dir > -4).length;
                assert.ok(near(/BARRICADE/) >= 2, `${at}: stakes`);
                assert.ok(near(/BALLISTA|TREBUCHET/) >= 1, `${at}: a siege weapon`);
            }
            // nobody on the wrong bank: the river is between a side's guards and the other's
            for (const [k, id] of q.things) for (const [side, [a, b]] of Object.entries(BANK)) if (id === a || id === b) { const r = cell(k)[1], foes = [...q.things].filter(([, o]) => BANK[side === 'ALTUS' ? 'PANZERIA' : 'ALTUS'].slice(0, 2).includes(o)).map(([j]) => cell(j)); for (const f of foes) if (Math.abs(f[0] - cell(k)[0]) < 6) assert.ok(side === q.north ? r < f[1] : r > f[1], `(${q.x},${q.y}): ${id} on the other bank`); }
        }
        assert.ok(guards >= all.length * 2 * 0.9, `${seed}: both sentries on ${guards} of ${all.length * 2} banks`);
    }
});

test('the way through them is open, and the walls are not walked through', () => {
    const { w, t, works, all } = get(4242);
    for (const q of all.slice(0, 8)) {
        const near = (c, r) => t.land._near(Math.floor(c / 80), Math.floor(r / 80)), path = (c, r) => t.land._field(c, r, near(c, r)).path;
        const from = [q.x, q.y], seen = new Set([from + '']), todo = [from], ends = { [-1]: false, 1: false };
        while (todo.length) {
            const [c, r] = todo.shift();
            if (r <= q.y - 24) ends[-1] = true; if (r >= q.y + 24) ends[1] = true;
            for (const [x, y, d] of [[c, r - 1, 'UP'], [c, r + 1, 'DOWN'], [c - 1, r, 'LEFT'], [c + 1, r, 'RIGHT']]) {
                if (seen.has([x, y] + '') || Math.abs(x - q.x) > 45 || Math.abs(y - q.y) > 30 || path(x, y) > 4.5 || !w.canMove(c, r, x, y, d)) continue;
                seen.add([x, y] + ''); todo.push([x, y]);
            }
        }
        assert.ok(ends[-1] && ends[1], `(${q.x},${q.y}): through both lines along the way`);
        for (const k of q.wall.keys()) { const [c, r] = cell(k); assert.equal(works.levelAt(c, r), 3); assert.equal(t.castles.levelAt(c, r), 3, 'the world has it so'); assert.equal(works.objectAt(c, r), null); assert.ok(path(c, r) >= 3); }
    }
});

test('they are the same in every game of a seed, and keep off villages, castles and the camp', () => {
    const { all, t } = get(4242), again = world(4242).all;
    assert.deepEqual(again.map((q) => [q.x, q.y, [...q.things], [...q.wall.keys()]]), all.map((q) => [q.x, q.y, [...q.things], [...q.wall.keys()]]));
    for (const q of all) for (const k of q.clear) { const [c, r] = cell(k); if (t.castles.castles.levelAt(c, r) >= 0 || t.castles.outposts.levelAt(c, r) >= 0) assert.fail(`(${c},${r}) is a castle's`); if (t.ocean.has(c, r)) assert.fail(`(${c},${r}) is water`); }
});

test('what stands there is drawn, and its soldiers are the nations\' own', () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    for (const id of new Set(get(4242).all.flatMap((q) => [...q.things.values()]))) {
        assert.ok(D[id], id);
        const sheet = D[id].sheet; if (!sheet) continue;
        const m = main.match(new RegExp(`\\b${sheet}: '\\./([^']+)'`));
        assert.ok(m && fs.existsSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), `${id}: ${sheet}`);
    }
    for (const id of DUELLISTS) assert.equal(D[id].interaction.id, 'border_duel');
    assert.ok(DUELLISTS.every((id) => !D[id].interaction.sight), 'they see nobody: spoken to, never sprung');
});

test('the two still fighting: struck or drawn on, they turn together; robbed, they go; the pair is gone as one', () => {
    const e = E.border_duel, of = (d) => [...(d.outcomes || []), ...(d.successOutcomes || []), ...(d.failureOutcomes || [])].flatMap((o) => o.results);
    for (const id of ['struck', 'turned']) {
        const r = e.stages[id].decisions.flatMap(of), b = r.find((x) => x.type === 'START_BATTLE').payload;
        assert.deepEqual(b.enemies.map((x) => x.id), ['LEGIONARY', 'FROSTBITTEN_WARRIOR']);
        assert.ok(r.findIndex((x) => x.type === 'DESTROY_OBJECT') < r.findIndex((x) => x.type === 'START_BATTLE'));
    }
    assert.ok(e.stages.robbed.decisions.flatMap(of).some((r) => r.type === 'DESTROY_OBJECT'), 'once only');
    for (const d of e.stages.fighting.decisions.filter((x) => x.type === 'skill_check')) assert.equal(d.failureOutcomes[0].results[0].payload.stageId, 'turned');
    const on = { '5,5': 'BORDER_DUEL_LEGIONARY_RIGHT', '6,5': 'BORDER_DUEL_WARRIOR_LEFT', '4,5': 'BARREL' }, wm = { getObjectAt: (c, r) => (on[`${c},${r}`] ? { id: on[`${c},${r}`], col: c, row: r } : null), modifyWorld: (c, r, v) => { if (v === null) delete on[`${c},${r}`]; } };
    EncounterLogic.resolveResults([{ type: 'DESTROY_OBJECT', payload: { beside: DUELLISTS } }], { context: { col: 5, row: 5, objectId: 'BORDER_DUEL_LEGIONARY_RIGHT' } }, wm);
    assert.deepEqual(Object.values(on), ['BARREL']);
});
