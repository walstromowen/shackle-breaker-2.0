// backend/test/plainsworld.test.js: `npm test`. Watchmen walk the plains (rarely by day, a middling share at night and under the blood moon); old
// battlefields (the Aftermath) are a little commoner; and the strange obelisks can stand anywhere in every exterior biome, super rare.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SpawnTableDefinitions } from '../../shared/battle/spawnTableDefinitions.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';

/* The chance a foe of this table is a watchman, in act 1 (entries with minAct are left out): each pool's chance of being picked, times the
   watchman's share of it */
function watchShare(tableId) {
    const pools = SpawnTableDefinitions[tableId].pools;
    const total = pools.reduce((a, p) => a + p.weight, 0);
    let share = 0;
    for (const pool of pools) {
        const members = pool.members.filter(m => !m.minAct);
        const all = members.reduce((a, m) => a + m.weight, 0);
        const watch = members.filter(m => m.id === 'WATCHMAN').reduce((a, m) => a + m.weight, 0);
        if (all) share += (pool.weight / total) * (watch / all);
    }
    return share;
}

test('watchmen: rare in a plains day fight, a middling share at night and under the blood moon', () => {
    const day = watchShare('plains_battles_day'), night = watchShare('plains_battles_night'), blood = watchShare('plains_battles_blood_moon');
    assert.ok(day > 0 && day <= 0.03, `rare by day (${(day * 100).toFixed(1)}%)`);
    assert.ok(night > 2.5 * day, 'much commoner at night than by day');
    assert.ok(night >= 0.06 && night <= 0.12, `a middling share at night (${(night * 100).toFixed(1)}%)`);
    assert.ok(blood >= 0.06 && blood <= 0.12, `and under the blood moon (${(blood * 100).toFixed(1)}%)`);
});

test('old battlefields (the Aftermath) are a little commoner on the plains, and the graveyards as common as before', () => {
    const lm = BIOME_DEFINITIONS.PLAINS.landmarks;
    const share = (id) => { let cum = 0; for (const p of lm.pools) { if (p.id === id) return p.chance * lm.rate; cum += p.chance; } return 0; };
    assert.ok(share('BATTLEFIELD') > 0.06 + 1e-9, `more battlefields than the 6% of chunks they had (${(share('BATTLEFIELD') * 100).toFixed(1)}%)`);
    assert.ok(Math.abs(share('GRAVEYARD') - 0.06) < 0.002, `graveyards stay at about 6% (${(share('GRAVEYARD') * 100).toFixed(1)}%)`);
});

test('the strange obelisks: anywhere in every exterior biome but the Craters and the Marionette Forest, super rare, never bunched on the summits', () => {
    // (the ruined castle's biome is only ever a castle's own cells, its levels set by its plan)
    const exterior = Object.entries(BIOME_DEFINITIONS).filter(([id, b]) => !/INTERIOR/.test(id) && !b.castleOnly).map(([id]) => id);
    assert.deepEqual(exterior.sort(), ['CAPITAL_BLIGHT', 'CRATERS', 'CRATER_POOL', 'DESERT', 'MARIONETTE_BOG', 'MARIONETTE_FOREST', 'NAMUH_RAVINE', 'NAMUH_WASTES', 'OCEAN', 'PLAINS', 'SEA_OF_GLASS', 'SNOWY_MOUNTAINS']);
    for (const id of exterior) {
        const mo = BIOME_DEFINITIONS[id].mapObjects || {};
        assert.ok(!(mo._ALTITUDE || []).some(r => r.id === 'STRANGE_OBELISK'), `${id}: no longer only on the top layer`);
        const ob = (mo._ANYWHERE || []).find(r => r.id === 'STRANGE_OBELISK');
        if (/^(CRATER|MARIONETTE)/.test(id)) { assert.ok(!ob, `${id}: nothing to come upon there yet`); continue; }
        assert.ok(ob && ob.region >= 40 && ob.chance > 0 && ob.chance <= 0.15, `${id}: anywhere, at most one per ${ob && ob.region}-cell region`);
        // about one per 50,000 cells at most (fewer where the ground has no room for it)
        assert.ok(ob.region * ob.region / ob.chance >= 15000, `${id}: super rare`);
    }
});
