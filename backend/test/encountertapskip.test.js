// backend/test/encountertapskip.test.js: `npm test`. What a press does right after a choice, and to the dice (EncounterController._hurry).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EncounterController } from '../../frontend/src/screens/encounter/encounterController.js';

const make = () => {
    const input = { heldKeys: new Set(), isMouseDown: false, mouse: { x: 0, y: 0 } };
    const c = new EncounterController(input, {}, {});
    c.model = { stage: {} };
    c.hasDoneIntro = true;
    c.inputCooldown = 0;
    c._currentText = () => 'You take a step back to reconsider.';
    return c;
};

test('a click while the dice are rolling lands them on their result, which then stays; the second click of a double click on Roll does not', () => {
    const c = make(); let done = 0, on = 0;
    c.executeLogic = () => done++; c.applySceneChanges = () => on++;
    c.rollData = { displayVal: '?', d20: 13, mod: 2, total: 15, dc: 10, isSuccess: true };
    c.actionPhase = 'wait_for_roll';
    c.onClick('BTN_ROLL'); c.update(0.1); c.onClick(null); c.update(0.1);
    assert.equal(c.actionPhase, 'rolling');
    for (let i = 0; i < 5; i++) c.update(0.1);
    c.onClick(null);
    for (let i = 0; i < 4; i++) c.update(0.02);
    assert.deepEqual([c.actionPhase, c.rollData.displayVal, done, on], ['result', 15, 1, 0]);
    c.onClick(null); c.update(0.02);
    assert.equal(on, 0, 'not gone before it is seen');
});

test('a click right after choosing a decision does not skip the text that follows', () => {
    const c = make();
    c.actionPhase = 'message';
    c.textTimer = 0;
    c.inputCooldown = 0.4;       // set by executeSelectedDecision
    c.onClick(null);
    assert.equal(c.textTimer, 0);
    assert.equal(c.skipMessageAnimation, false);
});

test('the dice flash through numbers fast, slow down gradually, and land on the roll', async () => {
    const { EncounterLogic } = await import('../../frontend/src/screens/encounter/encounterLogic.js');
    const t = EncounterLogic.rollTickSchedule();
    const gaps = t.slice(1).map((x, i) => x - t[i]);
    assert.ok(t.length >= 20, `${t.length} ticks`);
    assert.ok(t[t.length - 1] > 2 && t[t.length - 1] < 3.5, `lands at ${t[t.length - 1]} s`);
    for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] >= gaps[i - 1] - 1e-9, 'never speeds up again');
    assert.ok(gaps[gaps.length - 1] > gaps[0] * 6, 'the last tick is much slower than the first');

    const c = make();
    c.rollData = { displayVal: '?', d20: 13, mod: 0, total: 13, dc: 10, isSuccess: true };
    c.inputCooldown = 0;
    c.actionPhase = 'wait_for_roll';
    c.triggerRoll();
    const shown = [];
    for (let i = 0; i < 400 && c.actionPhase === 'rolling'; i++) {
        c.update(1 / 60);
        if (shown[shown.length - 1] !== c.rollData.displayVal) shown.push(c.rollData.displayVal);
    }
    assert.equal(c.actionPhase, 'hold_base');
    assert.equal(c.rollData.displayVal, 13, 'lands on the roll');
    assert.ok(shown.length >= 15, `${shown.length} numbers flashed`);
    for (let i = 1; i < shown.length; i++) assert.notEqual(shown[i], shown[i - 1]);
});
