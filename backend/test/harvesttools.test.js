// backend/test/harvesttools.test.js: `npm test`. Trees and rocks are worked with Space: the tool they ask for, in the bag or in anyone's hands, is
// enough. It need not be equipped, and it has no place on the hotbar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { InventorySystem } from '../../shared/items/inventorySystem.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { OverworldController } from '../../frontend/src/screens/overworld/overworldController.js';

const ow = Object.create(OverworldController.prototype);
const reset = () => {
    gameState.party.inventory = [];
    gameState.party.members = [{ name: 'Hero', hp: 10, equipment: {} }, { name: 'Friend', hp: 10, equipment: {} }];
    gameState.player.hotbar = [];
};

test('an axe in the bag chops; a pickaxe does not stand in for an axe', () => {
    reset();
    assert.equal(ow.hasRequiredTool('axe'), false, 'no axe anywhere');
    InventorySystem.addItem('pickaxe', 1);
    assert.equal(ow.hasRequiredTool('axe'), false, 'the wrong kind of tool');
    assert.equal(ow.hasRequiredTool('pickaxe'), true);
    InventorySystem.addItem('handaxe', 1);
    assert.equal(ow.hasRequiredTool('axe'), true);
    assert.equal(ow.hasRequiredTool(null), true, 'nothing needed');
});

test('one in hand does too, whoever holds it', () => {
    reset();
    gameState.party.members[1].equipment.mainHand = { defId: 'handaxe', harvestTool: ['axe'] };
    assert.equal(ow.hasRequiredTool('axe'), true);
    gameState.party.members[1].equipment.mainHand = null;
    assert.equal(ow.hasRequiredTool('axe'), false);
});

test('every tool a map object asks for exists', () => {
    const tools = new Set(Object.values(MAP_OBJECTS_DEFINITIONS).map(d => d.interaction).filter(i => i && i.type === 'HARVEST' && i.tool).map(i => i.tool));
    assert.ok(tools.size >= 2);
    for (const t of tools) assert.ok(Object.values(ItemDefinitions).some(d => (d.harvestTool || []).includes(t)), t);
});
