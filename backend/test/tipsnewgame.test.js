// backend/test/tipsnewgame.test.js: `npm test`. The first-visit control cards: seen once, remembered, and forgotten again when a new game starts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TipStore, TutorialOverlay } from '../../frontend/src/ui/tutorialOverlay.js';
import { TIPS } from '../../frontend/src/ui/tutorialData.js';
import { iconCell } from '../../frontend/src/ui/statIcons.js';

const memory = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };

test('a card shows once, is remembered by the browser, and shows again after a reset', () => {
    const storage = memory();
    const store = new TipStore(storage);
    const card = new TutorialOverlay(store);
    assert.equal(card.show('party'), true);
    card.dismiss();
    assert.equal(new TipStore(storage).hasSeen('party'), true, 'remembered across a reload');
    assert.equal(new TutorialOverlay(store).show('party'), false, 'not shown twice');
    store.reset();
    assert.equal(new TipStore(storage).hasSeen('party'), false, 'the reset is saved too');
    assert.equal(new TutorialOverlay(store).show('party'), true, 'shown again');
});

test('starting a new game (character creator to the world) resets the cards', () => {
    const src = fs.readFileSync(new URL('../../frontend/src/engine/sceneManager.js', import.meta.url), 'utf8');
    const block = src.match(/currentScene === 'character-creator' && scene === 'overworld'(?: && !mpJoin)?\) \{[\s\S]*?\n\s*\}/);
    assert.ok(block && /this\.tutorial\.store\.reset\(\)/.test(block[0]), 'sceneManager resets the tip store on a new game');
    assert.ok(!/LOAD_GAME[\s\S]{0,200}store\.reset/.test(src), 'loading a save does not reset them');
});

test('every card has its controls and its notes, short enough for the panel', () => {
    for (const [id, tip] of Object.entries(TIPS)) {
        assert.ok(tip.label && tip.title && tip.intro, id);
        assert.ok(tip.rows.length >= 4 && tip.rows.length <= 6 && tip.rows.every(r => r.keys.length && r.keys.length <= 5 && r.text.length <= 74), `${id}: controls`);
        assert.ok(tip.notes.length >= 3 && tip.notes.length <= 4 && tip.notes.every(n => n.title.length <= 34 && n.text.length <= 110), `${id}: notes`);
        assert.ok(!tip.icon || iconCell(tip.icon, 40).size === 40, `${id}: icon`);
    }
});
