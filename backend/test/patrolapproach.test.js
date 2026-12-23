// backend/test/patrolapproach.test.js: `npm test`. A patrol that sees the player walks up to them, and a patrol that fights leaves the map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approachPath, patrolResults, patrolEncounterIds } from '../../shared/world/patrols.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';

test('it walks the shortest way to a cell beside the player, round what stands between', () => {
    const open = () => true;
    assert.deepEqual(approachPath([0, 0], [0, 3], open), [[0, 1, 'DOWN'], [0, 2, 'DOWN']]);
    assert.deepEqual(approachPath([0, 0], [1, 0], open), [], 'beside them already');
    const round = approachPath([0, 0], [0, 2], (c, r, nc, nr) => !(nc === 0 && nr === 1));
    assert.ok(round.length > 1);
    const [c, r] = round.at(-1);
    assert.equal(Math.abs(c) + Math.abs(r - 2), 1);
    assert.equal(approachPath([0, 0], [0, 5], () => false), null, 'no way there');
});

test('every fight a patrol starts takes it off the map, unless it goes only once beaten', () => {
    let seen = 0;
    for (const id of patrolEncounterIds()) {
        for (const stage of Object.values(encounterDefinitions[id].stages || {})) for (const d of stage.decisions || []) {
            for (const o of d.outcomes || []) {
                const out = patrolResults(id, o.results);
                const fight = (out || []).find((r) => r.type === 'START_BATTLE');
                if (!fight || fight.payload?.afterVictory) continue;
                seen++;
                assert.ok(out.some((r) => r.type === 'DESTROY_OBJECT'), `${id}: ${d.text}`);
            }
        }
    }
    assert.ok(seen > 5);
    const fight = [{ type: 'START_BATTLE', payload: {} }];
    assert.equal(patrolResults('codey', fight), fight, 'not a patrol');
});
