// backend/test/fieldabilities.test.js: `npm test`. Field abilities (shared/abilities/fieldAbilities.js) on the overworld hotbar: a tool or a torch goes on it as its
// ability, each costs a share of the leader's stamina and rests afterwards, and refuses with a reason.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { InventorySystem } from '../../shared/items/inventorySystem.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { FIELD_ABILITIES, fieldEntry, fieldAbilityForTool, hotbarDef } from '../../shared/abilities/fieldAbilities.js';
import { MAP_OBJECTS_DEFINITIONS } from '../../shared/world/mapObjectDefinitions.js';
import { AbilitySystem } from '../../shared/abilities/abilitySystem.js';
import { OverworldController } from '../../frontend/src/screens/overworld/overworldController.js';
import { CharacterSummaryController } from '../../frontend/src/screens/characterSummary/characterSummaryController.js';

function field(faced = null) {
    gameState.party.members = [EntityFactory.create('HUMANOID', { name: 'Aldric', level: 5 })];
    for (const slot of Object.keys(gameState.party.members[0].equipment)) gameState.party.members[0].equipment[slot] = null;
    gameState.party.inventory = [];
    gameState.player.hotbar = [];
    gameState.player.buffs = {};
    Object.assign(gameState.player, { col: 10, row: 10 });
    const ow = Object.create(OverworldController.prototype);
    const world = { objects: [], getActiveObjects() { return this.objects; }, modifyWorld() {}, scheduleRespawn() {} };
    Object.assign(ow, { player: { isMoving: false }, isLocked: false, isHarvesting: false, hotbarHitboxes: [], worldManager: world, input: {}, said: [],
        showNotice(t) { this.said.push(t); }, playErrorSound() {}, playSfx() {}, createItemToast() {}, getFacedObject: () => faced });
    return ow;
}
const tree = { id: 'TREE', col: 10, row: 9, interaction: { type: 'HARVEST', tool: 'axe', itemId: 'soft_wood', duration: 1 } };
const last = (ow) => ow.said[ow.said.length - 1];

test('every tool a map object asks for has its ability, and each ability has a picture', () => {
    const tools = new Set(Object.values(MAP_OBJECTS_DEFINITIONS).map(d => d.interaction).filter(i => i && i.type === 'HARVEST' && i.tool).map(i => i.tool));
    for (const t of tools) assert.ok(fieldAbilityForTool(t), t);
    for (const ab of Object.values(FIELD_ABILITIES)) {
        assert.equal(hotbarDef(fieldEntry(ab.id)).name, ab.name);
        assert.ok(ab.icon.col < 25 && ab.cooldown > 0 && ab.stamina < 0.5);
    }
});

test('an axe, a pickaxe and a torch go on the hotbar as their abilities, in an old save too', () => {
    field();
    InventorySystem.setHotbarSlot(2, 'pickaxe');
    assert.equal(InventorySystem.getHotbar()[2], 'ability:mine');
    assert.equal(InventorySystem.hotbarSlotOf('pickaxe'), 2);
    gameState.player.hotbar = ['handaxe', 'healing_herb', 'torch', 'ability:cut_tree'];
    assert.deepEqual(InventorySystem.getHotbar().slice(0, 4), [null, 'healing_herb', 'ability:light_torch', 'ability:cut_tree'], 'and never twice');
});

test('Cut Tree: needs the axe and a tree in front, takes a share of the stamina, and then rests', () => {
    const ow = field(tree), hero = gameState.party.members[0];
    InventorySystem.setHotbarSlot(0, 'ability:cut_tree');
    assert.equal(ow.useHotbarSlot(0), false);
    assert.match(last(ow), /need an axe/);
    InventorySystem.addItem('handaxe', 1);
    assert.equal(ow.getHotbarInfo()[0].ready, true);
    assert.equal(ow.useHotbarSlot(0), true);
    assert.ok(ow.isHarvesting);
    ow.completeHarvest();
    assert.equal(InventorySystem.countItem('soft_wood'), 1);
    assert.equal(hero.stamina, hero.maxStamina - Math.round(hero.maxStamina * FIELD_ABILITIES.cut_tree.stamina));
    assert.equal(ow.useHotbarSlot(0), false, 'it rests');
    assert.match(last(ow), /ready again in 6 s/);
    assert.equal(ow.getHotbarInfo()[0].cooldownShare, 1);
    ow._tickFieldCooldowns(6.1);
    assert.equal(ow.getHotbarInfo()[0].cooldown, 0);
    hero.stamina = 1;
    assert.equal(ow.useHotbarSlot(0), false);
    assert.match(last(ow), /too tired/);
    hero.stamina = hero.maxStamina;
    ow.getFacedObject = () => null;
    assert.equal(ow.useHotbarSlot(0), false);
    assert.match(last(ow), /Face a tree/);
});

test('Space on a tree uses the same ability, and says to put it on the hotbar when it is not there', () => {
    const ow = field(tree);
    ow.startHarvest(tree);
    assert.match(last(ow), /need an axe/);
    InventorySystem.addItem('handaxe', 1);
    ow.startHarvest(tree);
    assert.match(last(ow), /Put Cut Tree on your hotbar/);
    InventorySystem.setHotbarSlot(4, 'ability:cut_tree');
    ow.startHarvest(tree);
    assert.ok(ow.isHarvesting);
    ow.completeHarvest();
    assert.ok(ow.fieldCooldown('cut_tree') > 0);
});

test('Light Torch burns one torch; Forage gathers what lies near, on the same level', () => {
    const ow = field();
    InventorySystem.setHotbarSlot(0, 'torch');
    assert.equal(ow.useHotbarSlot(0), false);
    InventorySystem.addItem('torch', 2);
    assert.equal(ow.getHotbarInfo()[0].qty, 2);
    assert.equal(ow.useHotbarSlot(0), true);
    assert.equal(InventorySystem.countItem('torch'), 1);
    assert.equal(AbilitySystem.getWorldBuffs().length, 1);
    assert.ok(ow.fieldCooldown('light_torch') > 0);

    InventorySystem.setHotbarSlot(1, 'ability:forage');
    assert.equal(ow.useHotbarSlot(1), false);
    assert.match(last(ow), /nothing to gather/);
    const lies = (col, row) => ({ col, row, interaction: { type: 'PICKUP', itemId: 'flint' } });
    ow.worldManager.objects = [lies(12, 10), lies(10, 7), lies(14, 10), lies(11, 11), tree];
    ow.worldManager.getElevation = (c, r) => (c === 11 && r === 11 ? 1 : 0);
    ow.processPickup = (o) => { o.isFading = true; };
    assert.equal(ow.useHotbarSlot(1), true);
    assert.deepEqual(ow.worldManager.objects.map(o => !!o.isFading), [true, true, false, false, false], 'not too far, not up on the cliff, not the tree');
});

test('out of breath the party cannot run until the leader has some of it back', () => {
    const ow = field(), hero = gameState.party.members[0];
    ow.input.run = true;
    Object.assign(ow.player, { isMoving: true, isRunning: true });
    assert.ok(ow.isRunHeld());
    for (let i = 0; i < 60 * 30; i++) ow._updateStamina(1 / 60);
    assert.equal(hero.stamina, 0);
    assert.equal(ow.isRunHeld(), false);
    assert.match(last(ow), /Out of breath/);
    assert.ok(ow.getStaminaInfo().winded);
    ow.player.isRunning = ow.player.isMoving = false;
    for (let i = 0; i < 60 * 5; i++) ow._updateStamina(1 / 60);
    assert.ok(ow.isRunHeld());
    for (let i = 0; i < 60 * 30; i++) ow._updateStamina(1 / 60);
    assert.equal(ow.getStaminaInfo(), null, 'full: nothing to show');
});

test('the character screen puts a field ability on the hotbar', () => {
    const c = CharacterSummaryController.prototype;
    for (const id of ['ability:forage', 'torch', 'handaxe']) assert.equal(c._canHotbar.call({}, { defId: id }), true, id);
    assert.equal(c._canHotbar.call({}, { defId: 'ability:nothing' }), false);
    field();
    assert.deepEqual(c._hotbarOptions({ defId: 'ability:mine' }).map(o => o.actionId), ['HOTBAR_ADD', 'HOTBAR_PICK']);
    InventorySystem.setHotbarSlot(3, 'ability:mine');
    assert.deepEqual(c._hotbarOptions({ defId: 'ability:mine' }).map(o => o.actionId), ['HOTBAR_PICK', 'HOTBAR_CLEAR']);
});
