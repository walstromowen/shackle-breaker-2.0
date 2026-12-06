// backend/test/walkrecovery.test.js: `npm test`. Walking slowly gives back stamina and insight (characters/walkRecovery.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { walkStep, WALK_RECOVERY } from '../../shared/characters/walkRecovery.js';

test('every few steps the party gets a little stamina and insight back; the fainted get nothing', () => {
    const a = EntityFactory.create('HUMANOID', { level: 5 }), b = EntityFactory.create('HUMANOID', { level: 5 });
    a.stamina = 0; a.insight = 0; b.stamina = 0; b.insight = 0; b.hp = 0;
    const state = { party: { members: [a, b] } };
    for (let i = 0; i < WALK_RECOVERY.EVERY - 1; i++) walkStep(state);
    assert.equal(a.stamina, 0, 'not every step');
    walkStep(state);
    assert.ok(a.stamina > 0 && a.insight > 0, 'a few steps on: some back');
    assert.ok(a.stamina <= Math.ceil(a.maxStamina * 0.05), 'slowly');
    assert.equal(b.stamina, 0, 'the fainted get nothing');
    for (let i = 0; i < 2000; i++) walkStep(state);
    assert.equal(a.stamina, a.maxStamina, 'never past the top');
});
