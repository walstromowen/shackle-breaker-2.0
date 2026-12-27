// backend/test/wastes.test.js: `npm test`. The Namuh Wastes (biomes NAMUH_WASTES, NAMUH_RAVINE: world/worldMap.js, world/landPlan.js RAVINE), with the Seas of Glass in them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { SpawnTableDefinitions } from '../../shared/battle/spawnTableDefinitions.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';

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

/* cells of a square of the Wastes, every `step` cells: how many of each biome, how many bridge cells */
const count = (T, x0, y0, n, step = 3) => { const k = { bridge: 0 }; for (let y = 0; y < n; y += step) for (let x = 0; x < n; x += step) { const id = T.getBiomeAt(x0 + x, y0 + y).id; k[id] = (k[id] || 0) + 1; if (T.land.spanAt(x0 + x, y0 + y)) k.bridge++; } return k; };

test('the Wastes lie between the desert and the ocean, without end, and the Sea of Glass between them and the desert', () => {
    for (const seed of SEEDS) {
        const T = world(seed).terrain, m = T.map.centre;
        for (const y of [1700, 2100, 2600, 9000]) {
            const seen = [];
            for (let x = -Math.round(y * 1.1) - 300; x < y * 0.75 + 2200; x += y > 5000 ? 24 : 8) { const id = T.getBiomeAt(m.x + x, m.y + y).id.replace('NAMUH_RAVINE', 'NAMUH_WASTES'); if (seen.at(-1) !== id) seen.push(id); }
            assert.deepEqual(seen.filter((id, i) => seen.indexOf(id) === i).slice(0, 4), ['DESERT', 'SEA_OF_GLASS', 'NAMUH_WASTES', 'OCEAN'], `${seed}: ${y}: ${seen.slice(0, 8)}`);
        }
    }
});

test('the Sea of Glass is one, and walls the Wastes off: there is no way into them from the forest or the desert but over it', () => {
    for (const seed of SEEDS) {
        const T = world(seed).terrain, m = T.map.centre, P = 10, x0 = m.x - 2100, y0 = m.y + 850, W = 400, H = 250, land = new Uint8Array(W * H);   // 1 glass, 2 the Wastes, 3 what lies outside, 0 water
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
            const c = x0 + i * P, r = y0 + j * P, id = T._naturalBiomeAt(c, r).id;
            land[j * W + i] = id === 'OCEAN' ? 0 : id !== 'NAMUH_WASTES' ? 3 : T.glass.has(c, r) ? 1 : 2;
        }
        const parts = [], done = new Uint8Array(W * H);
        for (let k = 0; k < W * H; k++) {
            const i = k % W, j = (k - i) / W;
            if (land[k] === 2) for (const n of [i ? k - 1 : k, i < W - 1 ? k + 1 : k, j ? k - W : k, j < H - 1 ? k + W : k]) assert.ok(land[n] !== 3, `${seed}: the Wastes open at ${x0 + i * P},${y0 + j * P}`);
            if (land[k] !== 1 || done[k]) continue;
            let n = 0;
            for (const q = [k]; q.length;) {
                const a = q.pop(), x = a % W;
                if (a < 0 || a >= W * H || done[a] || land[a] !== 1) continue;
                done[a] = 1; n++;
                if (x) q.push(a - 1); if (x < W - 1) q.push(a + 1); q.push(a - W, a + W);
            }
            parts.push(n);
        }
        parts.sort((a, b) => b - a);
        assert.ok(parts[0] > 3000 && (parts[1] || 0) < 12, `${seed}: ${parts}`);   // (in squares of 10 x 10 cells)
    }
});

test('flat, but for ravines: many, huge, and bridged; nobody walks in one', () => {
    for (const seed of SEEDS) {
        const w = world(seed), T = w.terrain, m = T.map.centre, x0 = m.x + 900, y0 = m.y + 2400, k = count(T, x0, y0, 480);
        const all = (k.NAMUH_RAVINE || 0) + (k.NAMUH_WASTES || 0);
        assert.ok(k.NAMUH_RAVINE > all * 0.1 && k.NAMUH_RAVINE < all * 0.42, `${seed}: ${JSON.stringify(k)}`);
        assert.ok(k.bridge > 20, `${seed}: ${JSON.stringify(k)}`);
        let deep = null, widest = 0;
        for (let y = y0; y < y0 + 480; y += 6) for (let x = x0, run = 0; x < x0 + 480; x++) {
            const id = T.getBiomeAt(x, y).id, l = T._getLevel(x, y);
            if (id === 'NAMUH_RAVINE') { assert.equal(l, 0); deep = [x, y]; widest = Math.max(widest, ++run); } else { run = 0; if (id === 'NAMUH_WASTES') assert.ok(l === 1 || l === 2, `${seed}: ${x},${y}: ${l}`); }
        }
        assert.ok(widest >= 30, `${seed}: ${widest} cells across`);
        assert.ok(STEPS.every(([dx, dy, dir]) => !w.canMove(deep[0] - dx, deep[1] - dy, deep[0], deep[1], dir)));
    }
});

test('every place in the Wastes can be walked to from the one beside it, over the ravines', () => {
    for (const seed of [777, 1234]) {
        const w = world(seed), T = w.terrain, m = T.map.centre, gx = Math.floor((m.x + 1150) / 80), gy = Math.floor((m.y + 2600) / 80), ways = [];
        for (let y = gy; y < gy + 4; y++) for (let x = gx; x < gx + 4; x++) for (const d of [0, 1]) { const e = T.land.edge(x, y, d); if (e && e.from.kind === 'WASTE' && e.to.kind === 'WASTE') ways.push(e); }
        assert.ok(ways.length > 6, `${seed}: ${ways.length}`);
        for (const e of ways) assert.ok(quiet(() => walks(w, [e.from.x + 3, e.from.y + 3], [e.to.x, e.to.y], 8, 60000)), `${seed}: ${e.key} ${e.from.x},${e.from.y} to ${e.to.x},${e.to.y}`);
    }
});

test('one can walk from the start into the Wastes, and on to a Sea of Glass', () => {
    for (const seed of [777, 1234]) {
        const w = world(seed), T = w.terrain, sp = w.findSpawnPoint(), m = T.map.centre;
        let n = null, g = null;
        for (let y = Math.floor(m.y / 80); y < Math.floor(m.y / 80) + 40 && !n; y++) for (let x = 0; x < 40 && !n; x++) { const q = T.land.node(x, y); if (q.kind === 'WASTE') n = q; }
        for (let r = 20; r < 900 && !g; r += 10) for (let a = 0; a < 24 && !g; a++) { const c = [Math.round(n.x + r * Math.cos(a * Math.PI / 12)), Math.round(n.y + r * Math.sin(a * Math.PI / 12))]; if (T.glass.has(...c)) g = c; }
        assert.ok(quiet(() => walks(w, [sp.col, sp.row], [n.x, n.y], 10)), `${seed}: to ${n.x},${n.y}`);
        assert.ok(quiet(() => walks(w, [n.x + 3, n.y + 3], g, 12)), `${seed}: from there to ${g}`);
    }
});

test('dead trees stand all over it, none in a ravine', () => {
    const w = world(777), T = w.terrain, n = {};
    quiet(() => { for (let r = 1300; r < 1420; r++) for (let c = 1100; c < 1280; c++) { const o = w.getObjectAt(c, r); if (o && o.id) { n[o.id] = (n[o.id] || 0) + 1; assert.ok(T.getBiomeAt(c, r).id !== 'NAMUH_RAVINE', `${o.id} at ${c},${r}`); } } });
    assert.ok(n.DEAD_TREE > 150, JSON.stringify(n));
});

test('all its things are drawn from sheets that are there, and all its monsters exist', () => {
    const main = fs.readFileSync(new URL('../../frontend/src/main.js', import.meta.url), 'utf8');
    const file = (key) => { const m = main.match(new RegExp(`\\b${key}:\\s*'\\./([^']+)'`)); assert.ok(m, `${key} is loaded`); assert.ok(fs.existsSync(new URL(`../../frontend/src/${m[1]}`, import.meta.url)), m[1]); };
    for (const id of ['NAMUH_WASTES', 'NAMUH_RAVINE']) {
        const { groundTex, sea, stackShadows, look, ...sheets } = BIOME_DEFINITIONS[id].blobTileset;
        [...Object.values(sheets), groundTex.primary, groundTex.secondary, ...(sea ? [sea.shallow, sea.deep] : [])].filter((s) => typeof s === 'string').forEach(file);
        Object.values(BIOME_DEFINITIONS[id].battleBackgrounds).forEach(file);
    }
    for (const id of Object.keys(MAP_OBJECTS_DEFINITIONS).filter((k) => /^WASTES_/.test(k))) file(MAP_OBJECTS_DEFINITIONS[id].sheet);
    for (const t of new Set(Object.values(BIOME_DEFINITIONS.NAMUH_WASTES.battles.tables))) for (const p of SpawnTableDefinitions[t].pools) for (const m of p.members) assert.ok(ENTITY_DEFINITIONS[m.id], m.id);
});
