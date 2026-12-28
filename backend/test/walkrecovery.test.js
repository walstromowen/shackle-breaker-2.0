// backend/test/walkrecovery.test.js: `npm test`. Getting about the map: walking gives back insight by the step (characters/walkRecovery.js); stamina goes by
// the clock (characters/travelStamina.js): running and wading spend it, walking and standing give it back, as a share of the maximum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { walkStep, WALK_RECOVERY } from '../../shared/characters/walkRecovery.js';
import { tickTravel, travelRate, staminaShare, TRAVEL_STAMINA } from '../../shared/characters/travelStamina.js';

const someone = (level) => EntityFactory.create('HUMANOID', { level });

test('every few steps the party gets a little insight back; the fainted get nothing, and stamina is not the steps\' business', () => {
    const a = someone(5), b = someone(5);
    a.stamina = 0; a.insight = 0; b.insight = 0; b.hp = 0;
    const state = { party: { members: [a, b] } };
    for (let i = 0; i < WALK_RECOVERY.EVERY - 1; i++) walkStep(state);
    assert.equal(a.insight, 0, 'not every step');
    walkStep(state);
    assert.ok(a.insight > 0 && a.insight <= Math.ceil(a.maxInsight * 0.05), 'a few steps on: some back, slowly');
    assert.equal(b.insight, 0, 'the fainted get nothing');
    for (let i = 0; i < 2000; i++) walkStep(state);
    assert.equal(a.insight, a.maxInsight, 'never past the top');
    assert.equal(a.stamina, 0);
});

test('running and wading spend stamina, both together more; walking and standing give it back; a slide does neither', () => {
    const run = travelRate({ moving: true, running: true }), wade = travelRate({ moving: true, wading: true });
    assert.ok(run < 0 && wade < 0);
    assert.equal(travelRate({ moving: true, running: true, wading: true }), run + wade);
    assert.ok(travelRate({ moving: true }) > 0 && travelRate({}) > travelRate({ moving: true }), 'standing rests more than walking');
    assert.ok(travelRate({ wading: true }) > 0, 'standing in the water rests too');
    assert.equal(travelRate({ moving: true, running: false, sliding: true }), 0);
});

test('it is a share of the maximum: a strong runner tires in the same time as a weak one', () => {
    const a = someone(1), b = someone(30);
    assert.ok(b.maxStamina > a.maxStamina * 1.5);
    const state = { party: { members: [a, b] } };
    const half = 0.5 / -TRAVEL_STAMINA.RUN;
    for (let t = 0; t < half; t += 1 / 60) tickTravel(1 / 60, { moving: true, running: true }, state);
    for (const m of [a, b]) assert.ok(Math.abs(m.stamina / m.maxStamina - 0.5) < 0.05, `${m.stamina} of ${m.maxStamina}`);
    for (let t = 0; t < 60; t += 1 / 60) tickTravel(1 / 60, { moving: true, running: true }, state);
    assert.equal(a.stamina, 0);
    assert.equal(staminaShare(state), 0);
    for (let t = 0; t < 1.1 / TRAVEL_STAMINA.STAND; t += 1 / 60) tickTravel(1 / 60, {}, state);
    assert.deepEqual([a.stamina, b.stamina], [a.maxStamina, b.maxStamina], 'rested, and not past the top');
});

test('the fallen and the shackled neither spend nor recover', () => {
    const a = someone(5), b = someone(5);
    a.stamina = 10; a.hp = 0; b.stamina = 10; Object.defineProperty(b, 'shackled', { value: true });
    for (let i = 0; i < 300; i++) tickTravel(1 / 60, {}, { party: { members: [a, b] } });
    assert.deepEqual([a.stamina, b.stamina], [10, 10]);
});
