import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { ItemFactory } from '../../shared/items/itemFactory.js';
import { InventorySystem } from '../../shared/items/inventorySystem.js';
import { wildHunt } from '../../shared/story/encounters/wildHunt.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';

const quiet = (fn) => { const log = console.log, warn = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = log; console.warn = warn; } };

test('every shot at the deer takes an arrow, spent hit or miss', () => {
    const shots = Object.values(wildHunt.stages).flatMap(s => s.decisions || []).filter(d => /shoot|shot/i.test(d.text));
    assert.equal(shots.length, 4);
    for (const d of shots) {
        assert.ok(d.conditions.some(c => c.type === 'has_arrow'), d.text);
        for (const o of [...d.successOutcomes, ...d.failureOutcomes]) assert.ok(o.results.some(r => r.type === 'SPEND_ARROW'), `${d.text}: spends one`);
    }
});

test('has_arrow and SPEND_ARROW: the ammo slot first, then the bag; no arrows, no shot', () => {
    const archer = quiet(() => EntityFactory.create('HUMANOID', { name: 'Archer' }));
    gameState.party.members = [archer];
    gameState.party.inventory = [];
    const shot = { conditions: [{ type: 'has_arrow' }] };
    archer.equipment.ammo = null;
    assert.equal(EncounterLogic.checkConditions(shot, {}), false, 'no arrows anywhere');
    quiet(() => InventorySystem.addItem('hunting_arrows', 2));
    assert.equal(EncounterLogic.checkConditions(shot, {}), true, 'arrows in the bag');
    const model = { context: {} };
    quiet(() => EncounterLogic.resolveResults([{ type: 'SPEND_ARROW' }], model, null));
    assert.ok(InventorySystem.hasItem('hunting_arrows', 1) && !InventorySystem.hasItem('hunting_arrows', 2), 'one taken from the bag');
    const quiver = ItemFactory.createItem('broadhead_arrows'); quiver.qty = 3;
    archer.equipment.ammo = quiver;
    quiet(() => EncounterLogic.resolveResults([{ type: 'SPEND_ARROW' }], model, null));
    assert.equal(quiver.qty, 2, 'the slot is spent before the bag');
    assert.ok(InventorySystem.hasItem('hunting_arrows', 1));
});

test('a proximity zone reaches the player only on its own level of ground (or from the stairs between)', async () => {
    const { OverworldController } = await import('../../frontend/src/screens/overworld/overworldController.js');
    const elev = { '10,10': 1, '10,15': 0, '10,12': 1, '10,14': 0 };
    const wm = { getElevation: (c, r) => elev[`${c},${r}`] ?? 0, _stairAt: (c, r) => (c === 10 && r === 14 ? {} : null) };
    const same = (col, row) => OverworldController.prototype.sameLevel.call({ worldManager: wm }, { col: 10, row: 10 }, col, row);
    assert.equal(same(10, 12), true, 'up on the same plateau');
    assert.equal(same(10, 15), false, 'below the cliff');
    assert.equal(same(10, 14), true, 'on the stairs up to it');
});
