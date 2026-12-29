// backend/test/craters.test.js: `npm test`. The Craters (biome CRATERS: world/worldMap.js, world/landPlan.js CRATER) and the main river's branches (world/rivers.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';

const quiet = (fn) => { const log = console.log; console.log = () => {}; try { return fn(); } finally { console.log = log; } };
const world = (seed) => quiet(() => { gameState.seed = seed; resetWorldForNewGame(); return new WorldManager(); });
const SEEDS = [777, 36, 5, 1234];
const STEPS = [[0, -1, 'UP'], [0, 1, 'DOWN'], [-1, 0, 'LEFT'], [1, 0, 'RIGHT']];
/* on foot from one cell towards another: does one come within R of it? */
function walks(w, [x0, y0], [tx, ty], R, most = 250000) {
    const Q = [], seen = new Set();
    let lo = 1e9;
    const push = (x, y, u) => {
        const k = ((x + 6000) * 12000 + y + 6000) * 2 + u;
        if (seen.has(k)) return;
        seen.add(k);
        const d = Math.max(0, Math.hypot(x - tx, y - ty) - R) | 0;
        (Q[d] = Q[d] || []).push([x, y, u]);
        if (d < lo) lo = d;
    };
    push(x0, y0, 0);
    for (let i = 0; i < most; i++) {
        while (lo < Q.length && !(Q[lo] && Q[lo].length)) lo++;
        if (lo >= Q.length) return false;
        if (lo === 0) return true;
        const [x, y, u] = Q[lo].pop();
        for (const [dx, dy, dir] of STEPS) if (w.canMove(x, y, x + dx, y + dy, dir, !!u)) push(x + dx, y + dy, w.underAfter(x, y, x + dx, y + dy, !!u) ? 1 : 0);
    }
    return false;
}

test('the Craters go on to the north-west without end, along the mountains, with one great crater in the middle, many lesser ones, arches over the ways between, and no towns', () => {
    for (const seed of SEEDS) {
        const T = world(seed).terrain, m = T.map.centre, [gx, gy] = T.map.great, great = T.land.node(gx, gy);
        assert.equal(great.kind, 'CRATER');
        assert.ok(great.r >= 55, `${seed}: ${great.x},${great.y} r ${great.r}`);
        const kinds = {};
        let pools = 0;
        for (let y = gy - 6; y <= gy + 6; y++) for (let x = gx - 6; x <= gx + 6; x++) {
            const n = T.land.node(x, y);
            if (n.biome !== 'CRATERS') continue;
            kinds[n.kind] = (kinds[n.kind] || 0) + 1;
            if (n.kind === 'CRATER' && T.land.levelAt(n.x, n.y) === 0 && T.getBiomeAt(n.x, n.y).id === 'CRATER_POOL') pools++;
        }
        assert.ok(kinds.CRATER > 25 && !kinds.TOWN, `${seed}: ${JSON.stringify(kinds)}`);
        assert.ok(pools > kinds.CRATER * 0.7, `${seed}: ${pools} pools`);
        const r = 240, passes = T.land.passesIn(great.x - r, great.y - r, great.x + r, great.y + r);
        assert.ok(passes.length > 20, `${seed}: ${passes.length} arches`);
        // west from the mountains there is nothing between them and the Craters, however far north
        for (const y of [-900, -1300, -2000, -4000, -20000]) {
            const seen = [];
            for (let x = 0; x > y - 1800; x -= 8) { const b = T.getBiomeAt(m.x + x, m.y + y), id = b.id.replace('CRATER_POOL', 'CRATERS'); if (!b.river && seen.at(-1) !== id) seen.push(id); }
            assert.deepEqual(seen.filter((id, i) => seen.indexOf(id) === i).slice(0, 2), ['SNOWY_MOUNTAINS', 'CRATERS'], `${seed}: ${y}: ${seen}`);
        }
        // the pools light what is about them, and nothing else does
        const glow = T.lightsIn(great.x - 30, great.y - 17, great.x + 30, great.y + 17);
        assert.ok(glow.length > 5 && glow.length < 200 && glow.every((g) => T.land.levelAt(g.x | 0, g.y | 0) === 0 || g.x < 0 || g.y < 0));
        assert.equal(T.lightsIn(-30, -17, 30, 17).length, 0);
    }
});

test('one can walk from the start to the great crater', () => {
    for (const seed of [777, 1234]) {
        const w = world(seed), sp = w.findSpawnPoint(), g = w.terrain.land.node(...w.terrain.map.great);
        assert.ok(walks(w, [sp.col, sp.row], [g.x, g.y], g.r), `${seed}`);
    }
});

test('dead trees, fallen stones and spires stand in the craters', () => {
    const w = world(777), T = w.terrain, g = T.land.node(...T.map.great), n = {};
    quiet(() => { for (let r = g.y - g.r; r < g.y + g.r; r++) for (let c = g.x - g.r; c < g.x + g.r; c++) { const o = w.getObjectAt(c, r); if (o && o.id) n[o.id] = (n[o.id] || 0) + 1; } });
    const some = (re) => Object.entries(n).reduce((a, [k, v]) => a + (re.test(k) ? v : 0), 0);
    assert.ok(some(/^DEAD_TREE/) > 8 && some(/^METEORITE_ROCK/) > 1 && some(/^CRATER_CRAG/) > 3, JSON.stringify(n));
});

test('all its things are drawn from sheets that are there, and nobody is met there yet', () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const file = (key) => { const m = main.match(new RegExp(`\\b${key}:\\s*'\\./([^']+)'`)); assert.ok(m, `${key} is loaded`); assert.ok(fs.existsSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), m[1]); };
    for (const id of ['CRATERS', 'CRATER_POOL']) {
        const { groundTex, sea, stackShadows, look, ...sheets } = BIOME_DEFINITIONS[id].blobTileset;
        [...Object.values(sheets), groundTex.primary, groundTex.secondary, ...(sea ? [sea.shallow, sea.deep] : [])].filter((s) => typeof s === 'string').forEach(file);
        Object.values(BIOME_DEFINITIONS[id].battleBackgrounds).forEach(file);
    }
    for (const id of Object.keys(MAP_OBJECTS_DEFINITIONS).filter((k) => /^(METEORITE_ROCK|CRATER_)/.test(k))) file(MAP_OBJECTS_DEFINITIONS[id].sheet);
    // nobody to fight and nothing to come upon there, for now
    for (const id of ['CRATERS', 'CRATER_POOL']) {
        const b = BIOME_DEFINITIONS[id];
        assert.ok(!b.battles.tables && !b.battles.rate && !b.encounters.pools.length, `${id}: no fights, no chance encounters`);
        for (const r of Object.values(b.mapObjects).flat()) for (const o of [r.id, ...(r.pool || [])]) if (o) assert.notEqual((MAP_OBJECTS_DEFINITIONS[o].interaction || {}).type, 'ENCOUNTER', `${id}: ${o}`);
    }
});

test('rivers branch off the main one, each joined to it, and keep off the start, the capital and the Craters', () => {
    for (const seed of SEEDS) {
        const T = world(seed).terrain, m = T.map, R = T.ocean.rivers;
        assert.ok(m.branches.length >= 6);
        for (const { near, to } of m.branches) {
            // along its water, from its pool to its mouth in the river it leaves
            const seen = new Set(), q = [];
            for (let y = -40; y <= 40 && !q.length; y += 2) for (let x = -40; x <= 40; x += 2) if (T.ocean.river(Math.round(to.x) + x, Math.round(to.y) + y)) { q.push([Math.round(to.x) + x, Math.round(to.y) + y]); break; }
            assert.ok(q.length, `${seed}: a pool at ${to.x | 0},${to.y | 0}`);
            let far = 0;
            while (q.length && far < 260) {
                const [x, y] = q.pop(), k = x * 65536 + y;
                if (seen.has(k)) continue;
                seen.add(k); far = Math.max(far, Math.hypot(x - to.x, y - to.y));
                for (const [dx, dy] of STEPS) if (T.ocean.river(x + dx * 2, y + dy * 2)) q.push([x + dx * 2, y + dy * 2]);
            }
            assert.ok(far > Math.min(180, 0.6 * Math.hypot(near.x - to.x, near.y - to.y)), `${seed}: ${far | 0} long, to ${to.x | 0},${to.y | 0}`);
        }
        for (const [p, r] of [[{ x: 0, y: 0 }, 120], [m.centre, 500]]) for (let y = -r; y <= r; y += 5) for (let x = -r; x <= r; x += 5) if (Math.hypot(x, y) < r) assert.ok(!T.ocean.river(Math.round(p.x + x), Math.round(p.y + y)), `${seed}: by ${p.x},${p.y}`);
        let wet = 0;
        for (let y = -2000; y < 0; y += 8) for (let x = -2600; x < -300; x += 8) if (T.ocean.river(x, y) && [[60, 0], [-60, 0], [0, 60], [0, -60]].every(([dx, dy]) => T._climateAt(x + dx, y + dy).id === 'CRATERS')) wet++;
        assert.equal(wet, 0, `${seed}: none through the Craters`);
        assert.ok(R);
    }
});
