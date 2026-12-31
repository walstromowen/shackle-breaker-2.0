// backend/test/walkrecovery.test.js: `npm test`. Getting about the map: walking gives back insight by the step (characters/walkRecovery.js); stamina goes by
// the clock (characters/travelStamina.js): running and wading spend it, walking and standing give it back, each by the recovery stat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { walkStep, WALK_RECOVERY } from '../../shared/characters/walkRecovery.js';
import { tickTravel, travelRate, staminaShare } from '../../shared/characters/travelStamina.js';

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

const runner = (staminaRecovery, maxStamina = 100) => ({ staminaRecovery, maxStamina });

test('running and wading spend stamina, both together more; walking and standing give it back; a slide does neither', () => {
    const m = runner(12), rate = (how) => travelRate(how, m);
    const run = rate({ moving: true, running: true }), wade = rate({ moving: true, wading: true });
    assert.ok(run < 0 && wade < run && rate({ moving: true, running: true, wading: true }) < wade);
    assert.ok(rate({ moving: true }) > 0 && rate({}) > rate({ moving: true }), 'standing rests more than walking');
    assert.ok(rate({ wading: true }) > 0, 'standing in the water rests too');
    assert.equal(rate({ moving: true, running: false, sliding: true }), 0);
    assert.equal(travelRate({}, null), 0);
});

test('stamina recovery is what gives it back: twice the recovery, twice as fast; and it runs further, but never for free', () => {
    const a = runner(12), b = runner(24), run = { moving: true, running: true };
    for (const how of [{}, { moving: true }]) assert.ok(Math.abs(travelRate(how, b) - 2 * travelRate(how, a)) < 1e-9);
    assert.ok(travelRate(run, b) > travelRate(run, a) && travelRate(run, b) < 0);
    assert.ok(travelRate(run, runner(500)) < 0, 'always some');
    assert.ok(travelRate({}, runner(0)) > 0 && travelRate({}, runner(-4)) > 0, 'nobody is left spent for good');
});

test('insight recovery is what a walk gives back', () => {
    const walker = (insightRecovery) => ({ insight: 0, maxInsight: 1000, insightRecovery, modifyResource(k, v) { this[k] += v; } });
    const a = walker(5), b = walker(10), c = walker(3), state = { party: { members: [a, b, c] } };
    for (let i = 0; i < 40 * WALK_RECOVERY.EVERY; i++) walkStep(state);
    assert.deepEqual([a.insight, b.insight, c.insight], [40, 80, 24], 'by the recovery of each, parts of a point and all');
});

test('without gear, a strong runner tires in about the same time as a weak one', () => {
    const a = someone(1), b = someone(30);
    assert.ok(b.maxStamina > a.maxStamina * 1.5);
    const state = { party: { members: [a, b] } };
    for (let t = 0; t < 25; t += 1 / 60) tickTravel(1 / 60, { moving: true, running: true }, state);
    for (const m of [a, b]) assert.ok(Math.abs(m.stamina / m.maxStamina - 0.5) < 0.06, `${m.stamina} of ${m.maxStamina}`);
    for (let t = 0; t < 60; t += 1 / 60) tickTravel(1 / 60, { moving: true, running: true }, state);
    assert.equal(a.stamina, 0);
    assert.equal(staminaShare(state), 0);
    for (let t = 0; t < 20; t += 1 / 60) tickTravel(1 / 60, {}, state);
    assert.deepEqual([a.stamina, b.stamina], [a.maxStamina, b.maxStamina], 'rested, and not past the top');
});

test('the fallen and the shackled neither spend nor recover', () => {
    const a = someone(5), b = someone(5);
    a.stamina = 10; a.hp = 0; b.stamina = 10; Object.defineProperty(b, 'shackled', { value: true });
    for (let i = 0; i < 300; i++) tickTravel(1 / 60, {}, { party: { members: [a, b] } });
    assert.deepEqual([a.stamina, b.stamina], [10, 10]);
});
