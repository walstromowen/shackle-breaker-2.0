// backend/test/tempering.test.js: `npm test`. Codey rerolls a weapon's temper for a fee based on what the weapon is worth.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canReroll, rerollFee, rerollTemper, TEMPER_FEE_MIN } from '../../shared/items/tempering.js';
import { WEAPON_TRAITS } from '../../shared/items/weaponTraits.js';
import { gameState } from '../../shared/core/gameState.js';
import { codey } from '../../shared/story/encounters/story/heroesNorth.js';

test('the fee is a share of the weapon\'s value, with a floor', () => {
    assert.equal(rerollFee({ value: 10 }), TEMPER_FEE_MIN);
    assert.equal(rerollFee({ value: 500 }), 200);
    assert.ok(rerollFee({ value: 900 }) > rerollFee({ value: 500 }));
});

test('a reroll takes the fee and always gives another temper; too poor or untempered, nothing happens', () => {
    const had = gameState.party.currency;
    try {
        const sword = { value: 300, trait: Object.keys(WEAPON_TRAITS)[0] };
        assert.ok(canReroll(sword));
        assert.ok(!canReroll({ value: 300 }));
        for (const roll of [0, 0.5, 0.999999]) {
            gameState.party.currency = 1000;
            const before = sword.trait;
            const done = rerollTemper(sword, () => roll);
            assert.equal(gameState.party.currency, 1000 - done.fee);
            assert.notEqual(sword.trait, before);
            assert.equal(sword.trait, done.after.id);
        }
        gameState.party.currency = 5;
        const kept = sword.trait;
        assert.equal(rerollTemper(sword), null);
        assert.equal(sword.trait, kept);
        assert.equal(gameState.party.currency, 5);
        gameState.party.currency = 1000;
        assert.equal(rerollTemper({ value: 300 }), null);
        assert.equal(gameState.party.currency, 1000);
    } finally { gameState.party.currency = had; }
});

test('Codey offers it in each of his quiet conversations', () => {
    for (const id of ['standoff', 'idle', 'taken_waiting']) {
        const first = codey.stages[id].decisions[0];
        assert.deepEqual(first.outcomes[0].results.map(r => r.type), ['OPEN_TEMPERING', 'END_ENCOUNTER'], id);
    }
});
