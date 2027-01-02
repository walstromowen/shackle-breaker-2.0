// An Insight is revealed, not handed over: whenever one comes to the player the screen goes dark, its element hangs in a strange sky and a truth is told (ui/revelation.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { events } from '../../shared/core/eventBus.js';
import { InventorySystem } from '../../shared/items/inventorySystem.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { INSIGHT_ITEMS } from '../../shared/abilities/insights.js';
import fs from 'node:fs';
import { AbilitySystem } from '../../shared/abilities/abilitySystem.js';
import { FORBIDDEN_TRUTHS, truthOf, CALLED, incantationOf } from '../../shared/abilities/forbiddenTruths.js';
import { Revelation, REVELATION } from '../../frontend/src/ui/revelation.js';

test('every element has its truths, and none of them says what sends them', () => {
    assert.deepEqual(Object.keys(FORBIDDEN_TRUTHS).sort(), Object.keys(INSIGHT_ITEMS).sort());
    for (const [el, all] of Object.entries(FORBIDDEN_TRUTHS)) {
        assert.ok(all.length >= 2 && all.every((t) => t.length <= 90), el);
        assert.doesNotMatch(all.join(' '), /artifact|tablet|another world|dolos|magic/i, el);
        assert.equal(truthOf(el, 0), all[0]); assert.equal(truthOf(el, 0.999), all[all.length - 1]);
    }
    for (const id of Object.values(INSIGHT_ITEMS)) assert.doesNotMatch(I[id].description, /\bread\b|\bhand\b|book/i, id);
});

test('one that is gained is revealed once the screen is free, and not over a fight; the rest waits for it', () => {
    resetWorldForNewGame(); gameState.party.inventory = [];
    const r = new Revelation(), sounds = [];
    const off = events.on('PLAY_SFX', ({ id }) => sounds.push(id));
    InventorySystem.addItem('insight_of_ice', 2);
    InventorySystem.addItem('bone', 1);
    InventorySystem.addItem('insight_of_fire', 1, null, { quiet: true });   // (their own things back)
    assert.deepEqual(r.queue.map((q) => q.itemId), ['insight_of_ice'], 'two at once are shown once; nothing else is');
    r.update(0.1, { scene: 'battle' }); assert.equal(r.blocking, false, 'not over a fight');
    r.update(0.1, { scene: 'overworld', busy: true }); assert.equal(r.blocking, false, 'nor in a change of scene');
    r.update(0.1, { scene: 'overworld' }); assert.equal(r.blocking, true);
    assert.match(sounds[0], /^whisper[1-6]$/);
    r.press(); assert.equal(r.now.t, 0, 'a press meant for what came before does nothing');
    r.update(REVELATION.LEAST, { scene: 'overworld' });
    r.press(); assert.equal(r.now.out, null, 'the first press tells the rest at once');
    r.press(); assert.notEqual(r.now.out, null, 'the next one ends it');
    r.update(REVELATION.OUT, { scene: 'overworld' }); assert.equal(r.blocking, false);
    assert.equal(gameState.party.inventory.find((i) => i.defId === 'insight_of_ice').qty, 2, 'it is in the bag all the same');
    InventorySystem.addItem('insight_of_wind', 1);
    r.update(0.1, { scene: 'encounter' });
    for (let t = 0; t < 30 && r.blocking; t += 0.5) r.update(0.5, { scene: 'encounter' });
    assert.equal(r.blocking, false, 'left alone, it goes by itself');
    if (typeof off === 'function') off();
});

test('one that is let in is heard: each element has an incantation of its own, and what it taught is told with it', () => {
    assert.deepEqual(Object.keys(CALLED).sort(), Object.keys(INSIGHT_ITEMS).sort());
    assert.equal(new Set(Object.values(CALLED)).size, 9);
    for (const el of Object.keys(CALLED)) {
        assert.match(incantationOf(el), /^Tho she-ath Katan\. \w+\.$/);
        assert.ok(fs.statSync(new URL(`../../frontend/src/assets/audio/sfx/voices/incantation_${el}.mp3`, import.meta.url)).size > 50000, el);
    }
    const r = new Revelation(), sounds = [];
    const off = events.on('PLAY_SFX', ({ id }) => sounds.push(id));
    const reader = { name: 'Aldric', state: { insights: {}, corruption: 0 } };
    const res = AbilitySystem._world_learn_insight({ type: 'learn_insight', element: 'fire' }, reader, reader);
    assert.equal(res.success, true);
    r.update(0.1, { scene: 'character_summary' });
    assert.deepEqual(sounds, ['incantation_fire']);
    assert.equal(r.now.title, 'Insight of Fire, rank 1'); assert.match(r.now.note, /^Aldric learns Fireball/);
    if (typeof off === 'function') off();
});
