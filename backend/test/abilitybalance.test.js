// backend/test/abilitybalance.test.js: `npm test`. Damage multipliers kept near 1: no blow so light it is never worth a turn, none so heavy it
// overshadows the rest. Flat defense comes off every hit (combatCalculator.js), so a light blow loses more of itself than a heavy one does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AbilityDefinitions as A } from '../../shared/abilities/abilityDefinitions.js';

// power that is not a plain blow on health: a share of current HP (Gravity), a hit on insight or stamina (Osmose, Mind Siphon, Spirit Reap's
// main blow), and the net, which is for holding an enemy, not hurting it
const plainBlows = (a) => (a.effects || []).filter(e => e.type === 'damage' && !e.resource && !e.calculation);
const EXEMPT = new Set(['item_throw_net', 'spirit_reap']);   // Spirit Reap's 0.3 is a graze on top of its stamina blow

test('every plain damaging blow has a power between 0.8 and 2.0 (a blow in two parts, such as Boulder Throw\'s rock and earth, counted whole)', () => {
    for (const [id, a] of Object.entries(A)) {
        const blows = plainBlows(a);
        if (EXEMPT.has(id) || !blows.length) continue;
        const power = blows.reduce((s, e) => s + (e.power ?? 1), 0);
        assert.ok(power >= 0.8 && power <= 2.0, `${id}: power ${power}`);
    }
});

test('the light moves that were overshadowed are worth a turn now, and the heaviest came down', () => {
    assert.ok(A.acid_pool.effects[0].power >= 0.85, 'Acid Pool');
    const f = A.flurry;
    assert.ok(f.effects[0].power * f.multihit.min * f.accuracy >= 2.2, 'Flurry: three real cuts, before defense takes its share of each');
    assert.ok(A.arcane_blast.effects[0].power <= 1.8, 'Arcane Blast');
    assert.ok(A.meteor_shower.cost.insight >= 25, 'Meteor Shower costs like the other big spells');
});
