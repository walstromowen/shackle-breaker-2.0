// backend/test/encounterholdskip.test.js: `npm test`. One press (a click, Enter or Space) hurries what an encounter is telling, and does
// nothing else: the choices come after the words. The opening prologue can be skipped as a whole by holding its own button (or Escape).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EncounterController } from '../../frontend/src/screens/encounter/encounterController.js';
import { NARRATION, textEndTimer } from '../../frontend/src/ui/narration.js';

const make = () => {
    const input = { heldKeys: new Set(), isMouseDown: false, mouse: { x: 0, y: 0 } };
    const c = new EncounterController(input, {}, {});
    c.model = { stage: {} };
    c.hasDoneIntro = true;
    c.inputCooldown = 0;
    c._currentText = () => 'You take a step back to reconsider.';
    return c;
};

const ENTER = { repeat: false, code: 'Enter', key: 'Enter', preventDefault() {} };

test('one press, a click or Enter, shows the rest of the words and brings the choices on; it never chooses, not even with a double click', () => {
    for (const press of [(c) => c.onClick('DECISION_1'), (c) => c.handleKeyDown('Enter', ENTER)]) {
        const c = make(), stage = { text: 'Your party spots a sturdy chest.', decisions: [] }, chosen = [];
        c.model = { instanceId: 'x', currentStageId: 'a', getCurrentStage: () => stage };
        c._currentText = () => stage.text; c._getValidDecisions = () => [{ text: 'Open it.' }, { text: 'Leave.' }];
        c.executeSelectedDecision = () => chosen.push(c.selectedIndex);
        c.actionPhase = 'none'; c.textTimer = NARRATION.TEXT_START + 0.3;
        const wait = (t) => { c.inputCooldown = Math.max(0, c.inputCooldown - t); c.textTimer += t; };
        press(c);
        assert.equal(c.textTimer, textEndTimer(stage.text), 'every word is there');
        wait(0.1); press(c); wait(0.2); press(c);
        assert.deepEqual(chosen, [], 'nothing is chosen by the press that hurried, or the one right after');
        wait(0.5);
        assert.ok(c._decisionReady(0) && c._decisionReady(1) && !c._isSkippable());
        press(c);
        assert.equal(chosen.length, 1, 'and then a press chooses');
    }
});

test('a key held down is one press', () => {
    const c = make();
    c.actionPhase = 'message'; c.actionMessage = 'You take a step back to reconsider.'; c.textTimer = 0.1;
    c.handleKeyDown('Enter', { ...ENTER, repeat: true });
    assert.equal(c.textTimer, 0.1);
});

test('a lone "Continue." is pressed anywhere on the screen, any other choice only on itself', () => {
    for (const [text, goes] of [['Continue.', 1], ['Draw your weapon.', 0]]) {
        const c = make(); let went = 0;
        c.model = { instanceId: 'x', currentStageId: 'a', getCurrentStage: () => ({}) };
        c._getValidDecisions = () => [{ text }]; c.executeSelectedDecision = () => went++;
        c.actionPhase = 'none'; c.textTimer = 60;
        c.onClick('SCROLL_THUMB_TEXT'); assert.equal(went, 0);
        c.onClick(null); assert.equal(went, goes, text);
    }
});

const prologue = () => {
    const c = make();
    c._encounterId = 'prologue';
    c.actionPhase = 'none';
    c.endEncounter = (p) => { c.ended = true; c.actionPhase = 'ending'; };
    c.getFocusId = () => c.focus || null;
    return c;
};

test('the prologue ends when its skip button is held long enough, not when it is clicked', () => {
    const c = prologue();
    c.onClick('BTN_SKIP_PROLOGUE');
    assert.ok(!c.ended && c.prologueHint === 1);
    c.focus = 'BTN_SKIP_PROLOGUE';
    c.input.isMouseDown = true;
    c._updatePrologueHold(0.5);
    assert.ok(!c.ended && c.prologueHold > 0);
    c.input.isMouseDown = false;
    c._updatePrologueHold(0.1);
    assert.equal(c.prologueHold, 0, 'letting go starts over');
    c.input.isMouseDown = true;
    for (let i = 0; i < 4; i++) c._updatePrologueHold(0.4);
    assert.ok(c.ended);
});

test('Escape held also skips the prologue; a press elsewhere on the screen does not, and no other encounter has the button', () => {
    const c = prologue();
    c.input.heldKeys.add('Escape');
    for (let i = 0; i < 4; i++) c._updatePrologueHold(0.4);
    assert.ok(c.ended);
    const d = prologue();
    d.focus = 'DECISION_0'; d.input.isMouseDown = true;
    for (let i = 0; i < 10; i++) d._updatePrologueHold(0.4);
    assert.ok(!d.ended);
    const e = make();
    e._encounterId = 'tracks_in_the_snow'; e.input.heldKeys.add('Escape'); e.endEncounter = () => { e.ended = true; };
    for (let i = 0; i < 10; i++) e._updatePrologueHold(0.4);
    assert.ok(!e.ended && e._isPrologue() === false);
});

test('a line said after a choice waits for its "Continue." once told: it never moves on by itself', () => {
    const c = make();
    c.playConfirmSound = () => {};
    let moved = 0;
    c.applySceneChanges = () => { moved++; };
    c.pendingDecision = { text: 'Look down.' };
    c.actionPhase = 'message';
    c.actionMessage = 'You take a step back to reconsider.';
    c.textTimer = textEndTimer(c.actionMessage) + 30;   // long after the words are done
    c.update(0.016);
    assert.equal(moved, 0, 'still waiting');
    assert.equal(c._continueReady(), true, 'its button is up');
    c.onClick('DECISION_0');
    c.update(0.016);
    assert.equal(moved, 1, 'Continue moves the story on');
});

test('the choices wait for the last word, then fade in one after another; none is offered on a screen that goes on by itself', () => {
    const c = make(), stage = { text: 'Your party spots a sturdy chest.', decisions: [] };
    c.model = { instanceId: 'x', currentStageId: 'a', getCurrentStage: () => stage };
    c._currentText = () => stage.text;
    c.actionPhase = 'none';
    c.textTimer = textEndTimer(stage.text);
    assert.equal(c._decisionReady(0), false, 'not while it is told');
    assert.equal(c._isSkippable(), true);
    c.textTimer = textEndTimer(stage.text) + NARRATION.DWELL + NARRATION.DECISION_FADE * 0.8;
    assert.ok(c._decisionReady(0) && !c._decisionReady(1), 'one after another');
    c.textTimer += 1;
    assert.ok(c._decisionReady(1) && !c._isSkippable());
    c.map = {}; stage.scene = { auto: true };
    assert.equal(c._decisionReady(0), false);
});
