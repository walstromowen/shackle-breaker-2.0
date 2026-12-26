// Natural bridges (shared/world/bridgeSites.js): cells walked on top of and beneath, and who may step where.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { WorldManager } from '../../shared/world/worldManager.js';
import { BRIDGE_PLAN, BRIDGE_SITES } from '../../shared/world/bridgeSites.js';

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
const pass = (kind) => { world(); return site.passes.find((p) => p.kind === kind); };

test('a bridge site stands two levels up with a two-tall south face', () => {
    world();
    assert.ok(site, 'the world has one');
    const { DECK, STEP, LOW } = BRIDGE_SITES, lv = (c, r) => wm.getElevation(c, r);
    for (const p of site.passes.filter((q) => q.axis === 'NS')) for (let c = p.c0; c <= p.c1; c++) {
        assert.deepEqual([lv(c, p.lip), lv(c, p.lip + 1), lv(c, p.lip + 2)], [DECK, STEP, LOW], p.kind);
        assert.equal(lv(c, p.top - 1), LOW);
    }
    for (const st of site.stairs) assert.equal(wm.terrain.getStairAt(st.walk[0], st.walk[1]).id, st.id);
});

test('every crossing is walked from end to end beneath, and its deck on top', () => {
    const start = [site.x + 18, site.y + 28];   // the low ground south of the valley
    const seen = walk(...start, false);
    for (const p of site.passes) {
        for (let r = p.r0; r <= p.r1; r++) for (let c = p.c0; c <= p.c1; c++) assert.ok(seen.has(`${c},${r},true`), `${p.kind} beneath ${c - site.x},${r - site.y}`);
        // the deck: all but its last row where a face hangs from that
        for (let r = p.top; r < p.lip; r++) assert.ok(seen.has(`${p.c0 + 1},${r},false`), `${p.kind} on top ${r - site.y}`);
    }
    assert.ok(seen.has(`${site.x + 30},${site.y + 21},false`), 'the far mesa, over the arch and the lane');
});

test('the two levels meet nowhere but by the stairs', () => {
    // from beneath, without the stairs: never on the plateau
    const stairs = site.stairs; const keep = wm._stairCell; wm._stairCell = () => null;
    try {
        const low = walk(site.x + 18, site.y + 28, false);
        for (const k of low.keys()) {
            const [c, r, u] = k.split(',');
            assert.ok(u === 'true' || wm.getElevation(+c, +r) <= BRIDGE_SITES.LOW, `came up at ${c - site.x},${r - site.y}`);
        }
        const top = walk(site.x + 12, site.y + 12, false);
        for (const k of top.keys()) assert.ok(k.endsWith('false') && wm.getElevation(...k.split(',').slice(0, 2).map(Number)) === BRIDGE_SITES.DECK, k);
    } finally { wm._stairCell = keep; }
    assert.equal(stairs.length, 2);
});

test('a pass is entered at its ends only, and a walker who does not say where they are stays out', () => {
    const t = pass('tunnel'), a = pass('arch'), l = pass('lane');
    assert.equal(wm.canMove(t.c0, t.r1 + 1, t.c0, t.r1, 'UP', false), true);
    assert.equal(wm.canMove(t.c0, t.r1 + 1, t.c0, t.r1, 'UP'), false, 'a wanderer');
    assert.equal(wm.canMove(t.c0, t.r1, t.c0 - 1, t.r1, 'LEFT', true), false, 'through the rock');
    assert.equal(wm.canMove(a.c0, a.r0, a.c0 - 1, a.r0, 'LEFT', true), false, 'into the mesa from below');
    assert.equal(wm.canMove(a.c0, a.r0 + 1, a.c0 - 1, a.r0 + 1, 'LEFT', false), true, 'off the deck onto the mesa');
    assert.equal(wm.canMove(l.c0, l.r0, l.c0, l.r0 - 1, 'UP', true), false, 'up the lane wall');
    assert.equal(wm.levelOf(a.c0, a.r0, true), BRIDGE_SITES.LOW);
    assert.equal(wm.levelOf(a.c0, a.r0, false), BRIDGE_SITES.DECK);
});

test('no village is begun beside a mesa, and nothing grows on a crossing', () => {
    world();
    const V = BRIDGE_SITES.VILLAGE_CLEAR, B = wm.terrain.castles.bridges;
    assert.equal(B.near(site.x - 5, site.y, site.x - 1, site.y + 3), false);
    assert.equal(B.near(site.x - 5, site.y, site.x, site.y + 3), true);
    assert.ok(V > 0);
    for (const p of site.passes) for (let r = p.top; r <= p.r1; r++) for (let c = p.c0; c <= p.c1; c++) assert.equal(wm.getSolidObjectAt(c, r), null, p.kind);
});

test('a save keeps whether the player is beneath a deck or on it', async () => {
    const fs = await import('node:fs');
    const saver = fs.readFileSync(new URL('../../frontend/src/engine/saveManager.js', import.meta.url), 'utf8');
    assert.ok(/under: !!gameState\.player\.under/.test(saver) && /under: !!data\.player\.under/.test(saver));
});
