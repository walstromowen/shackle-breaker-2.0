// backend/test/voicetiming.test.js: `npm test`. An encounter's recorded voice and its words on screen stay together (encounterController.js _keepVoiceTime,
// audioManager.js voiceReady / voiceElapsed): nothing is said before the screen can be seen, late, or after the player has moved on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EncounterController } from '../../frontend/src/screens/encounter/encounterController.js';
import { audioManager } from '../../frontend/src/engine/audioManager.js';
import { NARRATION, narrationPlan, setVoiceTiming, textEndTimer } from '../../frontend/src/ui/narration.js';

const DT = 1 / 60, TEXT = 'Darius turns around. Give it to me.';
/** An encounter about to tell TEXT, with a stand-in for the sound: `a.ready` its clips are in, `a.at` how far the voice is (null: silent). */
const make = () => {
    const a = { ready: true, at: null, played: 0, stops: 0 };
    Object.assign(audioManager, { voiceReady: () => a.ready, voiceElapsed: () => a.at, playVoice: () => { a.played++; a.at = 0; }, stopVoice: () => { a.stops++; a.at = null; } });
    const c = new EncounterController({ heldKeys: new Set(), isMouseDown: false, mouse: { x: 0, y: 0 } }, {}, {});
    c.model = { id: 'x', currentStageId: 's', instanceId: 1 };
    c._playStageCues = () => {};
    c._decisionCount = () => 1;
    c.actionPhase = 'none';
    c.lastText = TEXT;
    const parts = [{ text: 'Darius turns around.', dur: 1.6 }, { text: 'Give it to me.', dur: 2 }];
    setVoiceTiming(TEXT, parts);
    c._pendingVoice = { items: [{ file: 'a' }, { file: 'b' }], text: TEXT, paced: true, waited: 0 };
    const run = (seconds, each = () => {}) => { for (let t = 0; t < seconds; t += DT) { c.update(DT); each(); } };
    return { a, c, run };
};

test('under a loading screen the encounter does not begin: no word, no voice', () => {
    const { a, c, run } = make();
    c.covered = true;
    run(10);
    assert.equal(c.textTimer, 0);
    assert.equal(a.played, 0);
    c.covered = false;
    run(NARRATION.TEXT_START + 0.1);
    assert.equal(a.played, 1);
    const sm = fs.readFileSync(new URL('../../frontend/src/engine/sceneManager.js', import.meta.url), 'utf8');
    assert.match(sm, /activeController\.covered = t\.isActive && \(t\.state === 'HOLD'/, 'the scene manager says when it is covered');
});

test('the first word waits for a recording that is still loading, and starts with it', () => {
    const { a, c, run } = make();
    a.ready = false;
    run(NARRATION.TEXT_START + 2);
    assert.equal(a.played, 0);
    assert.ok(c.textTimer < NARRATION.TEXT_START, 'no word yet');
    a.ready = true;
    c.update(DT);
    assert.equal(a.played, 1);
    assert.ok(Math.abs(c.textTimer - NARRATION.TEXT_START) < DT, 'the first word with the first sound');
});

test('a recording that does not come is left out: the words go on at the usual pace, and it is not said late', () => {
    const { a, c, run } = make();
    a.ready = false;
    run(NARRATION.TEXT_START + 6);
    assert.ok(c.textTimer > NARRATION.TEXT_START, 'the words went on');
    a.ready = true;
    run(3);
    assert.equal(a.played, 0);
    assert.ok(!narrationPlan(TEXT).voiced);
});

test('the words follow the sound: they catch up after a slow frame, and wait when they are ahead', () => {
    const { a, c, run } = make();
    run(NARRATION.TEXT_START + 0.05);
    a.at = 2;   // the tab was hidden: the voice went on
    c.update(DT);
    assert.ok(Math.abs(c.textTimer - NARRATION.TEXT_START - 2) < 0.05);
    const before = c.textTimer;
    run(0.5);   // the sound stands still
    assert.ok(c.textTimer - before < 0.2, 'the words do not run ahead of it');
});

test('skipping the words, or choosing, ends the voice; and one that has not begun never does', () => {
    const { a, c, run } = make();
    run(NARRATION.TEXT_START + 0.5);
    c._skipAhead();
    assert.equal(a.at, null, 'the words are all there: nobody goes on saying them');
    assert.equal(c.textTimer, textEndTimer(TEXT));

    const e = make();
    e.c.hasDoneIntro = true;
    e.run(NARRATION.TEXT_START - 0.3);
    e.c._skipAhead();   // before the first word
    e.c._skipAhead();
    e.run(3);
    assert.equal(e.a.at, null);

    const d = make();
    d.run(NARRATION.TEXT_START + 0.5);
    d.c.applySceneChanges = () => {};
    d.c.executeLogic = () => {};
    d.c.beginActionSequence({ type: 'outcome', outcomes: [] });
    assert.equal(d.a.at, null, 'the choice is made');
    assert.equal(d.c._pendingVoice, null);
});
