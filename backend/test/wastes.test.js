// backend/test/wastes.test.js: `npm test`. The Namuh Wastes (biomes NAMUH_WASTES, NAMUH_RAVINE: world/worldMap.js, world/landPlan.js RAVINE), with the Glass Glacier in them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';
import { GLACIER } from '../../shared/world/landPlan.js';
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

test('the Wastes lie between the desert and the ocean, without end, and the Glass Glacier between them and the desert', () => {
    for (const seed of SEEDS) {
        const T = world(seed).terrain, m = T.map.centre;
        for (const y of [2700, 3000, 3500, 9000]) {
            const seen = [];
            for (let x = -Math.round(y * 1.1) - 300; x < y * 0.75 + 2200; x += y > 5000 ? 24 : 8) { const land = T._naturalBiomeAt(m.x + x, m.y + y).id, id = land === 'NAMUH_WASTES' && T.glass.has(m.x + x, m.y + y) ? 'SEA_OF_GLASS' : land; if (seen.at(-1) !== id) seen.push(id); }
            assert.deepEqual(seen.filter((id, i) => seen.indexOf(id) === i).slice(0, 4), ['DESERT', 'SEA_OF_GLASS', 'NAMUH_WASTES', 'OCEAN'], `${seed}: ${y}: ${seen.slice(0, 8)}`);
        }
    }
});

test('the Glass Glacier is one, and walls the Wastes off: from the forest, the desert and the ocean', () => {
    for (const seed of SEEDS) {
        const T = world(seed).terrain, m = T.map.centre, P = 10, x0 = m.x - 2100, y0 = m.y + 1700, W = 400, H = 250, land = new Uint8Array(W * H);   // 1 glass, 2 the Wastes, 3 what lies outside, 0 water
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
            const c = x0 + i * P, r = y0 + j * P, id = T._naturalBiomeAt(c, r).id;
            land[j * W + i] = id === 'OCEAN' ? 0 : id !== 'NAMUH_WASTES' ? 3 : T.glass.has(c, r) ? 1 : 2;
        }
        const parts = [], done = new Uint8Array(W * H);
        for (let k = 0; k < W * H; k++) {
            const i = k % W, j = (k - i) / W;
            if (land[k] === 2) for (const n of [i ? k - 1 : k, i < W - 1 ? k + 1 : k, j ? k - W : k, j < H - 1 ? k + W : k]) assert.ok(land[n] === 1 || land[n] === 2, `${seed}: the Wastes open at ${x0 + i * P},${y0 + j * P}`);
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

test('the Glass Glacier is a wall: sheer from the ground to the top of the world, with a face nine cells high, and nobody gets up on it', () => {
    for (const seed of SEEDS) {
        const w = world(seed), T = w.terrain, m = T.map.centre, k = { top: 0, face: 0, low: 0 };
        let x0 = m.x + 160, y0 = m.y + 1700;
        while (!T.glass.has(x0 + 80, y0)) y0 += 20;
        for (let r = y0 - 40; r < y0 + 360; r++) for (let c = x0; c < x0 + 160; c++) {
            if (!T.glass.has(c, r)) { if (T._naturalBiomeAt(c, r).id === 'NAMUH_WASTES') assert.ok(T._getLevel(c, r) <= 2); continue; }
            const l = T._getLevel(c, r), f = T.sheerAt(c, r);
            k[f >= 0 ? 'face' : l === GLACIER.TOP ? 'top' : 'low']++;
            assert.ok(l === GLACIER.TOP || l <= 2 || (f >= 0 && l === GLACIER.TOP - 1), `${seed}: ${c},${r}: level ${l}`);
            if (f >= 0) assert.equal(T.sheerAt(c, r + 1), f === GLACIER.FACE - 1 ? -1 : f + 1, `${seed}: ${c},${r}`);
            if (f === GLACIER.FACE - 1) assert.ok(T._getLevel(c, r + 1) <= 2);
            if (l === GLACIER.TOP) assert.ok(T._getLevel(c, r + 1) > 2, 'it ends to the south in its face');
            if (l > 2) for (const [dx, dy, dir] of STEPS) if (T._getLevel(c - dx, r - dy) <= 2) assert.ok(!w.canMove(c - dx, r - dy, c, r, dir), `${seed}: up at ${c},${r}`);
        }
        assert.ok(k.top > 0.55 * (k.top + k.face + k.low) && k.face > 1000, `${seed}: ${JSON.stringify(k)}`);
    }
});

test('nobody gets into the Wastes, by land or by sea: what can be walked to from them ends inside the glacier', () => {
    for (const seed of [777, 1234]) {
        const T = world(seed).terrain, m = T.map.centre, X0 = m.x - 1500, Y0 = m.y + 1800, W = 3000, H = 1500, seen = new Uint8Array(W * H), Q = [];
        const kind = (c, r) => (T._naturalBiomeAt(c, r).id !== 'NAMUH_WASTES' ? 'OUT' : T.glass.has(c, r) ? 'GLASS' : 'WASTES'), at = (c, r) => (r - Y0) * W + c - X0;
        for (let r = Y0; r < Y0 + H; r += 8) for (let c = X0 + 1; c < X0 + W - 1; c++) if (kind(c, r) === 'WASTES') for (const d of [-1, 1]) if (kind(c + d, r) === 'GLASS') { Q.push([c + d, r]); seen[at(c + d, r)] = 1; }
        assert.ok(Q.length > 200, `${seed}: ${Q.length}`);
        let n = 0;
        while (Q.length) {
            const [c, r] = Q.pop();
            n++;
            for (const [dx, dy] of STEPS) {
                const x = c + dx, y = r + dy;
                if (x < X0 || y < Y0 || x >= X0 + W || y >= Y0 + H || seen[at(x, y)]) continue;
                const k = kind(x, y);
                assert.notEqual(k, 'OUT', `${seed}: a way out at ${x},${y}: ${T._naturalBiomeAt(x, y).id}`);
                if (k === 'WASTES' || T._getLevel(x, y) > 2) continue;
                seen[at(x, y)] = 1; Q.push([x, y]);
            }
        }
        assert.ok(n > 3000, `${seed}: ${n}`);
        for (let gy = Math.floor(Y0 / 80); gy < (Y0 + H) / 80; gy++) for (let gx = Math.floor(X0 / 80); gx < (X0 + W) / 80; gx++) for (const d of [0, 1]) {
            const e = T.land.edge(gx, gy, d);
            if (e && e.from.kind !== 'POCKET' && e.to.kind !== 'POCKET') assert.equal(e.from.biome === 'NAMUH_WASTES', e.to.biome === 'NAMUH_WASTES', `${seed}: a path at ${e.key}`);
        }
    }
});

test('flat, but for ravines: many, huge, and bridged; nobody walks in one', () => {
    for (const seed of SEEDS) {
        const w = world(seed), T = w.terrain, m = T.map.centre, x0 = m.x + 900, y0 = m.y + 2900, k = count(T, x0, y0, 480);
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
        const w = world(seed), T = w.terrain, m = T.map.centre, gx = Math.floor((m.x + 1150) / 80), gy = Math.floor((m.y + 2900) / 80), ways = [];
        for (let y = gy; y < gy + 4; y++) for (let x = gx; x < gx + 4; x++) for (const d of [0, 1]) { const e = T.land.edge(x, y, d); if (e && e.from.kind === 'WASTE' && e.to.kind === 'WASTE') ways.push(e); }
        assert.ok(ways.length > 6, `${seed}: ${ways.length}`);
        for (const e of ways) assert.ok(quiet(() => walks(w, [e.from.x + 3, e.from.y + 3], [e.to.x, e.to.y], 8, 60000)), `${seed}: ${e.key} ${e.from.x},${e.from.y} to ${e.to.x},${e.to.y}`);
    }
});

test('one can walk from the start to the foot of the glacier, and not up', () => {
    const w = world(777), T = w.terrain, sp = w.findSpawnPoint(), m = T.map.centre;
    let y = m.y + 1700;
    while (!T.glass.has(m.x, y)) y++;
    assert.ok(quiet(() => walks(w, [sp.col, sp.row], [m.x, y], 6)), `to ${m.x},${y}`);
    assert.ok(T._getLevel(m.x, y + 12) >= GLACIER.TOP - 1);
});

test('dead trees stand all over it, none in a ravine', () => {
    const w = world(777), T = w.terrain, n = {};
    quiet(() => { for (let r = 2400; r < 2520; r++) for (let c = 1100; c < 1280; c++) { const o = w.getObjectAt(c, r); if (o && o.id) { n[o.id] = (n[o.id] || 0) + 1; assert.ok(T.getBiomeAt(c, r).id !== 'NAMUH_RAVINE', `${o.id} at ${c},${r}`); } } });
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
