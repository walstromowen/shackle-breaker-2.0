// Natural bridges (shared/world/bridgeSites.js): cells walked on top of and beneath, and who may step where.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { BRIDGE_PLAN, BRIDGE_PLANS, BRIDGE_SITES } from '../../shared/world/bridgeSites.js';
import { WORLD_MAP } from '../../shared/world/worldMap.js';

WORLD_MAP.ON = false;   // (what is looked for here is where the climate alone puts it: worldmap.test.js has the fixed map)

const DIRS = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
let wm = null, site = null;
const world = () => {
    if (wm) return wm;
    gameState.world.changes = {}; gameState.world.terrainOverrides = {};
    gameState.seed = 777;
    wm = new WorldManager();
    const B = wm.terrain.castles.bridges;
    for (let d = 0; d < 6 && !site; d++) for (let y = -d; y <= d && !site; y++) for (let x = -d; x <= d && !site; x++) site = B._site(x, y);
    return wm;
};
/* every place reached inside the site from (c, r), as "col,row,under" -> how it was come by */
const walk = (c, r, under) => {
    const w = world(), seen = new Map([[`${c},${r},${under}`, null]]), queue = [[c, r, under]];
    while (queue.length) {
        const [a, b, u] = queue.shift();
        for (const [dir, [dc, dr]] of Object.entries(DIRS)) {
            const n = [a + dc, b + dr];
            if (n[0] < site.x || n[1] < site.y || n[0] >= site.x + BRIDGE_PLAN.W || n[1] >= site.y + BRIDGE_PLAN.H) continue;
            if (!w.canMove(a, b, n[0], n[1], dir, u)) continue;
            const v = w.underAfter(a, b, n[0], n[1], u), k = `${n[0]},${n[1]},${v}`;
            if (!seen.has(k)) { seen.set(k, `${a},${b},${u}`); queue.push([...n, v]); }
        }
    }
    return seen;
};

test('a bridge site stands two levels up with a two-tall south face', () => {
    world();
    assert.ok(site, 'the world has one');
    const { DECK, STEP, LOW } = BRIDGE_SITES, lv = (c, r) => wm.getElevation(c, r);
    for (const p of site.passes) if (!p.dir) for (let c = p.c0; c <= p.c1; c++) {
        assert.deepEqual([lv(c, p.lip), lv(c, p.lip + 1), lv(c, p.lip + 2)], [DECK, STEP, LOW], p.kind);
        assert.equal(lv(c, p.r0 - 1), LOW);
    }
    for (const st of site.stairs) assert.equal(wm.terrain.getStairAt(st.walk[0], st.walk[1]).id, st.id);
});

/* the site laid out as a plan: the first one near the start with a pass like that */
const siteWith = (test) => {
    const B = world().terrain.castles.bridges;
    for (let d = 0; d < 14; d++) for (let y = -d; y <= d; y++) for (let x = -d; x <= d; x++) if (Math.max(Math.abs(x), Math.abs(y)) === d) { const s = B._site(x, y); if (s && s.passes.some(test)) return s; }
    return null;
};

test('a bridge that runs north and south is walked beneath from west to east, and over its deck', () => {
    world();
    const { DECK, STEP, LOW } = BRIDGE_SITES, keep = site, lv = (c, r) => wm.getElevation(c, r);
    site = siteWith((p) => p.dir === 'NS');
    try {
        assert.ok(site, 'there is one');
        for (const p of site.passes.filter((q) => q.dir === 'NS')) {
            assert.equal(p.r0, p.top + 2);
            for (let c = p.c0; c <= p.c1; c++) for (let r = p.top; r <= p.r1; r++) assert.equal(lv(c, r), DECK, `the deck at ${c - site.x},${r - site.y}`);
            // west and east of it: the northern bank's two-tall face, then low ground up to the southern bank
            for (const c of [p.c0 - 1, p.c1 + 1]) {
                assert.deepEqual([lv(c, p.top - 1), lv(c, p.top), lv(c, p.top + 1), lv(c, p.r1 + 1)], [DECK, STEP, LOW, DECK]);
                for (let r = p.r0; r <= p.r1; r++) assert.equal(lv(c, r), LOW);
            }
            const mid = p.r0 + 2, low = walk(p.c0 - 1, mid, false), top = walk(p.c0 + 1, p.top - 1, false);
            for (let r = p.r0; r <= p.r1; r++) for (let c = p.c0; c <= p.c1; c++) {
                assert.ok(low.has(`${c},${r},true`), `beneath ${c - site.x},${r - site.y}`);
                assert.ok(top.has(`${c},${r},false`), `on top ${c - site.x},${r - site.y}`);
                assert.equal(wm.getSolidObjectAt(c, r), null);
            }
            assert.ok(low.has(`${p.c1 + 1},${mid},false`), 'and out on the other side');
            assert.equal(top.get(`${p.c0 + 1},${p.r1 + 1},false`), `${p.c0 + 1},${p.r1},false`, 'onto the southern bank');
            assert.equal(wm.canMove(p.c0, p.r1, p.c0, p.r1 + 1, 'DOWN', true), false, 'not into the rock from beneath');
            assert.equal(wm.canMove(p.c0, mid, p.c0 - 1, mid, 'LEFT', false), false, 'nor off the side of the deck');
        }
    } finally { site = keep; }
});

test('every crossing is walked from end to end beneath, and its deck on top', () => {
    const start = [site.x + 18, site.y + 29];   // the low ground south of the gap
    const seen = walk(...start, false);
    for (const p of site.passes.filter((q) => !q.dir)) {
        for (let r = p.r0; r <= p.r1; r++) for (let c = p.c0; c <= p.c1; c++) assert.ok(seen.has(`${c},${r},true`), `${p.kind} beneath ${c - site.x},${r - site.y}`);
        // the deck: all but its last row where a face hangs from that
        for (let r = p.r0; r < p.lip; r++) assert.ok(seen.has(`${p.c0 + 1},${r},false`), `${p.kind} on top ${r - site.y}`);
    }
    assert.ok([0, 1, 2, 3].some((d) => seen.has(`${site.x + 34 + d},${site.y + 14},false`)), 'the far mesa');
});

test('the two levels meet nowhere but by the stairs', () => {
    // from beneath, without the stairs: never on the plateau
    const stairs = site.stairs; const keep = wm._stairCell; wm._stairCell = () => null;
    try {
        const low = walk(site.x + 18, site.y + 29, false);
        for (const k of low.keys()) {
            const [c, r, u] = k.split(',');
            assert.ok(u === 'true' || wm.getElevation(+c, +r) <= BRIDGE_SITES.LOW, `came up at ${c - site.x},${r - site.y}`);
        }
        const top = walk(site.x + 10, site.y + 11, false);
        for (const k of top.keys()) assert.ok(k.endsWith('false') && wm.getElevation(...k.split(',').slice(0, 2).map(Number)) === BRIDGE_SITES.DECK, k);
    } finally { wm._stairCell = keep; }
    assert.equal(stairs.length, 2);
});

test('a pass is entered at its ends only, and a walker who does not say where they are stays out', () => {
    const a = site.passes.find((p) => !p.dir);
    assert.equal(wm.canMove(a.c0, a.r1 + 1, a.c0, a.r1, 'UP', false), true);
    assert.equal(wm.canMove(a.c0, a.r1 + 1, a.c0, a.r1, 'UP'), false, 'a wanderer');
    assert.equal(wm.canMove(a.c0, a.r1, a.c0 - 1, a.r1, 'LEFT', true), false, 'through the rock');
    assert.equal(wm.canMove(a.c0, a.r0, a.c0 - 1, a.r0, 'LEFT', true), false, 'into the mesa from below');
    assert.equal(wm.canMove(a.c0, a.r0 + 1, a.c0 - 1, a.r0 + 1, 'LEFT', false), true, 'off the deck onto the mesa');
    assert.equal(wm.levelOf(a.c0, a.r0, true), BRIDGE_SITES.LOW);
    assert.equal(wm.levelOf(a.c0, a.r0, false), BRIDGE_SITES.DECK);
});

test('no village is begun beside a mesa, and nothing grows on a crossing', () => {
    world();
    const V = BRIDGE_SITES.VILLAGE_CLEAR, B = wm.terrain.castles.bridges;
    assert.equal(B.near(site.x - 5, site.y, site.x - 1, site.y + 3), false);
    assert.equal(B.near(site.x - 5, site.y, site.x, site.y + 3), true);
    assert.ok(V > 0);
    for (const p of site.passes) for (let r = p.r0; r <= p.r1; r++) for (let c = p.c0; c <= p.c1; c++) assert.equal(wm.getSolidObjectAt(c, r), null, p.kind);
});

test('a save keeps whether the player is beneath a deck or on it', async () => {
    const fs = await import('node:fs');
    const saver = fs.readFileSync(new URL('../../frontend/src/engine/saveManager.js', import.meta.url), 'utf8');
    assert.ok(/under: !!gameState\.player\.under/.test(saver) && /under: !!data\.player\.under/.test(saver));
});

test('a bridge joins west to east over a gap that is open low ground north and south of it', () => {
    const { DECK, STEP, LOW } = BRIDGE_SITES;
    for (const plan of BRIDGE_PLANS) for (const p of plan.passes.filter((q) => !q.dir)) {
        const deck = (r) => plan.passes.some((q) => q.c0 <= p.c1 && q.c1 >= p.c0 && r >= q.r0 && r <= q.lip + 1);   // (a second bridge over the same gap)
        for (let r = p.r0; r <= p.lip; r++) for (const c of [p.c0 - 1, p.c1 + 1]) assert.equal(plan.level[r][c], DECK, 'its two banks');
        for (const r of [p.lip + 1, p.lip + 2]) for (const c of [p.c0 - 1, p.c1 + 1]) assert.ok(plan.level[r][c] >= STEP, 'rock beside its open side');
        // (BridgeRenderer draws the ground two rows before and behind it, between the banks)
        for (const r of [p.r0 - 2, p.r0 - 1, p.r1 + 1, p.r1 + 2]) for (const c of [p.c0 - 1, p.c1 + 1]) assert.ok(plan.level[r][c] >= STEP, `bank at row ${r}`);
        for (const r of [p.r0 - 3, p.r0 - 2, p.r0 - 1, p.r1 + 1, p.r1 + 2, p.r1 + 3]) for (let c = p.c0; c <= p.c1; c++) assert.equal(plan.level[r][c], LOW, `nothing else throws its shadow at ${c},${r}`);
        const mid = (p.c0 + p.c1 + 1) >> 1;
        for (let r = 0; r < BRIDGE_PLAN.H; r++) if (!deck(r)) assert.equal(plan.level[r][mid], LOW, `row ${r}`);
        for (let c = p.c0; c <= p.c1; c++) { assert.equal(plan.level[p.r0 - 1][c], LOW); assert.equal(plan.level[p.lip + 2][c], LOW); }
    }
});

test('a cave is only ever cut into a cliff two tall', () => {
    world();
    let caves = 0;
    for (let r = -200; r < 200; r++) for (let c = -200; c < 200; c += 4) {
        if (!wm._isCaveMouth(c, r)) continue;
        caves++;
        assert.equal(wm.getObjectAt(c + 1, r).id, 'CAVE_ENTRANCE_TALL');
        const g = wm.getElevation(c, r);
        for (let d = -1; d < 4; d++) assert.deepEqual([1, 2, 3, 4].map((k) => wm.getElevation(c + d, r - k)), [g, g + 1, g + 2, g + 2], `${c + d},${r}`);
        assert.equal(wm.canMove(c + 1, r + 1, c + 1, r, 'UP', false), true, 'and is walked into');
    }
    assert.ok(caves >= 5, `${caves} caves`);
});

test('a world begun before there were two-tall cliffs keeps its land', () => {
    gameState.world.tallTerrain = false;
    try {
        const old = new WorldManager();
        assert.equal(old.terrain.castles.bridges._site(Math.floor(site.x / BRIDGE_SITES.REGION), Math.floor(site.y / BRIDGE_SITES.REGION)), null);
        let caves = 0;
        for (let r = -120; r < 120; r++) for (let c = -120; c < 120; c += 4) if (old._isCaveMouth(c, r)) { caves++; assert.equal(old.getElevation(c + 1, r - 3), old.getElevation(c + 1, r) + 1); }
        assert.ok(caves > 0);
    } finally { gameState.world.tallTerrain = true; }
});

test('stairs lead out into the open, not up against another cliff, and no two climb the one edge side by side', () => {
    gameState.world.guided = false;   // (stairs found in the land, not laid with it: landPlan.js)
    const t = new WorldManager().terrain;
    gameState.world.guided = true;
    let n = 0, tight = 0;
    for (let y = -4; y < 4; y++) for (let x = -4; x < 4; x++) {
        t.getStairAt(x * 32, y * 32);
        const all = t._stairBlocks.get(x + ',' + y) || [];
        for (const s of all) {
            const room = t._stairRoom(s);
            assert.ok(room >= 3, `${s.kind} at ${s.ox},${s.oy} has ${room} cells before it`);
            n++; if (room < 4) tight++;
            for (const o of all) if (o !== s && o.kind === s.kind) assert.notEqual(s.kind === 'S' || s.kind === 'N' ? o.oy : o.ox, s.kind === 'S' || s.kind === 'N' ? s.oy : s.ox, `${s.kind} twins at ${s.ox},${s.oy}`);
        }
    }
    assert.ok(n > 10 && tight * 4 < n, `${tight} of ${n} have little room`);
});
