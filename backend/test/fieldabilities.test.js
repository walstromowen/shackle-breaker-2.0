// backend/test/fieldabilities.test.js: `npm test`. Abilities with a use on the map (shared/abilities/abilityUses.js), on the overworld hotbar:
// each costs what it costs in a fight, rests, and refuses with a reason. And the choices of encounters that are
// made with an ability (`has_ability`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameState } from '../../shared/core/gameState.js';
import { InventorySystem } from '../../shared/items/inventorySystem.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { USES, useOf, placesOf, costOf, wayOf, fieldEntry, hotbarDef } from '../../shared/abilities/abilityUses.js';
import { AbilityDefinitions } from '../../shared/abilities/abilityDefinitions.js';
import { AbilityFactory } from '../../shared/abilities/abilityFactory.js';
import { encounterDefinitions } from '../../shared/story/encounterDefinitions.js';
import { EncounterLogic } from '../../frontend/src/screens/encounter/encounterLogic.js';
import { AbilitySystem } from '../../shared/abilities/abilitySystem.js';
import { OverworldController } from '../../frontend/src/screens/overworld/overworldController.js';
import { patrolSight } from '../../frontend/src/screens/overworld/patrolSight.js';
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
const learn = (who, ...ids) => who.addAbilities(AbilityFactory.createAbilities(ids));
const last = (ow) => ow.said[ow.said.length - 1];

test('each use on the map says what it does, and is a fight\'s ability too, with a picture', () => {
    for (const ab of Object.values(AbilityDefinitions).filter(d => d.use)) {
        const use = useOf(ab);
        assert.ok(use, `${ab.id}: ${ab.use}`);
        assert.ok(use.does && use.field, ab.use);
        assert.ok(use.cooldown >= 60, `${ab.use}: a long rest`);
        assert.equal(hotbarDef(fieldEntry(ab.id)).name, ab.name);
        assert.ok(placesOf(ab).battle, ab.id);
    }
    for (const u of Object.keys(USES)) assert.ok(Object.values(AbilityDefinitions).some(d => d.use === u), `${u}: someone can do it`);
});

test('cutting, mining, foraging and lighting a torch are no abilities: an old hotbar lets go of them, and has its torch back', () => {
    field();
    for (const id of ['cut_tree', 'mine', 'forage']) assert.equal(AbilityDefinitions[id], undefined, id);
    gameState.player.hotbar = ['handaxe', 'healing_herb', 'ability:torchlight', 'ability:cut_tree', 'ability:mine', 'ability:hide', 'ability:forage'];
    assert.deepEqual(InventorySystem.getHotbar().slice(0, 7), [null, 'healing_herb', 'torch', null, null, 'ability:hide', null]);
    assert.equal(InventorySystem.setHotbarSlot(2, 'pickaxe'), false);
    assert.equal(InventorySystem.getHotbar()[2], 'torch');
    assert.equal(InventorySystem.hotbarSlotOf('pickaxe'), -1);
});

test('Space on a tree works it with the axe someone carries, at no cost and as often as you like', () => {
    const ow = field(tree), hero = gameState.party.members[0];
    ow.startHarvest(tree);
    assert.match(last(ow), /need an axe/);
    InventorySystem.addItem('handaxe', 1);
    for (let i = 1; i <= 2; i++) {
        ow.startHarvest(tree);
        assert.ok(ow.isHarvesting);
        ow.completeHarvest();
        assert.equal(InventorySystem.countItem('soft_wood'), i);
    }
    assert.equal(hero.stamina, hero.maxStamina);
});

test('a torch on the hotbar is a consumable: it burns one', () => {
    const ow = field();
    InventorySystem.setHotbarSlot(0, 'torch');
    assert.equal(ow.useHotbarSlot(0), false);
    InventorySystem.addItem('torch', 2);
    assert.deepEqual([ow.getHotbarInfo()[0].qty, ow.getHotbarInfo()[0].ready], [2, true]);
    assert.equal(ow.useHotbarSlot(0), true);
    assert.equal(InventorySystem.countItem('torch'), 1);
    assert.equal(AbilitySystem.getWorldBuffs().length, 1);
    assert.equal(ow.useHotbarSlot(0), false, 'the first still burns well');
    assert.equal(InventorySystem.countItem('torch'), 1);
});

test('a Gust sweeps in what lies near, on the same level, and then rests', () => {
    const ow = field(), hero = gameState.party.members[0];
    learn(hero, 'gust');
    hero.insight = hero.maxInsight;
    InventorySystem.setHotbarSlot(1, 'ability:gust');
    assert.equal(ow.useHotbarSlot(1), false);
    assert.match(last(ow), /nothing here to sweep/);
    const lies = (col, row) => ({ col, row, interaction: { type: 'PICKUP', itemId: 'flint' } });
    ow.worldManager.objects = [lies(12, 10), lies(10, 7), lies(16, 10), lies(11, 11), tree];
    ow.worldManager.getElevation = (c, r) => (c === 11 && r === 11 ? 1 : 0);
    ow.processPickup = (o) => { o.isFading = true; };
    assert.equal(ow.useHotbarSlot(1), true, last(ow));
    assert.deepEqual(ow.worldManager.objects.map(o => !!o.isFading), [true, true, false, false, false], 'not too far, not up on the cliff, not the tree');
    assert.equal(ow.useHotbarSlot(1), false, 'it rests');
    assert.match(last(ow), new RegExp(`ready again in ${USES.wind.cooldown} s`));
    assert.equal(ow.getHotbarInfo()[1].cooldownShare, 1);
    ow._tickFieldCooldowns(USES.wind.cooldown + 0.1);
    assert.equal(ow.getHotbarInfo()[1].cooldown, 0);
});

test('out of breath the party cannot run until the leader has some of it back', () => {
    const ow = field(), hero = gameState.party.members[0];
    ow.input.run = true;
    Object.assign(ow.player, { isMoving: true, isRunning: true });
    assert.ok(ow.isRunHeld());
    for (let i = 0; i < 60 * 40; i++) ow._updateStamina(1 / 60);
    assert.ok(hero.stamina > 0, 'forty seconds of running is not too much');
    for (let i = 0; i < 60 * 15; i++) ow._updateStamina(1 / 60);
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
    for (const id of ['ability:hide', 'torch', 'healing_herb']) assert.equal(c._canHotbar.call({}, { defId: id }), true, id);
    for (const id of ['ability:nothing', 'ability:cut_tree', 'handaxe', 'pickaxe']) assert.equal(c._canHotbar.call({}, { defId: id }), false, id);
    field();
    assert.deepEqual(c._hotbarOptions({ defId: 'ability:hide' }).map(o => o.actionId), ['HOTBAR_ADD', 'HOTBAR_PICK']);
    InventorySystem.setHotbarSlot(3, 'ability:hide');
    assert.deepEqual(c._hotbarOptions({ defId: 'ability:hide' }).map(o => o.actionId), ['HOTBAR_PICK', 'HOTBAR_CLEAR']);
});

test("a few of a character's own abilities work on the map: whoever knows it does it, at its cost in a fight", () => {
    const ow = field(tree), hero = gameState.party.members[0], mage = EntityFactory.create('HUMANOID', { name: 'Corin', level: 5 });
    gameState.party.members.push(mage);
    InventorySystem.setHotbarSlot(1, 'ability:mending_tide');
    assert.equal(ow.getHotbarInfo()[1].ready, false);
    assert.equal(ow.useHotbarSlot(1), false);
    assert.match(last(ow), /Nobody in the party knows Mending Tide/);
    learn(mage, 'cleave', 'whirlwind_slash', 'earthquake', 'gust', 'mending_tide', 'hide', 'fireball');

    // no attack fells a tree: it has no place on the hotbar at all
    for (const id of ['cleave', 'whirlwind_slash', 'earthquake', 'fireball']) assert.equal(hotbarDef(fieldEntry(id)), null, id);
    InventorySystem.setHotbarSlot(0, 'ability:cleave');
    assert.equal(ow.hasRequiredTool('axe'), false);

    mage.insight = mage.maxInsight;
    hero.hp = 1;
    assert.equal(ow.useHotbarSlot(1), true, last(ow));
    assert.ok(hero.hp > 1);
    assert.equal(mage.insight, mage.maxInsight - costOf(AbilityDefinitions.mending_tide, mage).insight);
    mage.insight = 0;
    InventorySystem.setHotbarSlot(2, 'ability:gust');
    assert.equal(ow.useHotbarSlot(2), false);
    assert.match(last(ow), /Corin has too little insight/);

    InventorySystem.setHotbarSlot(4, 'ability:hide');
    mage.stamina = mage.maxStamina;
    assert.equal(ow.useHotbarSlot(4), true, last(ow));
    assert.ok(ow.hiddenFor > 0 && ow.fieldCooldown('hide') > ow.hiddenFor, 'over before it can be used again');
});

test('Hide draws in the sight of patrols for a while, the ground shown with it; right in front of one you are still seen', () => {
    const ow = field(), hero = gameState.party.members[0], wm = ow.worldManager;
    learn(hero, 'hide');
    const patrol = { id: 'P', col: 10, row: 5, _facing: 'DOWN', interaction: { type: 'ENCOUNTER', id: 'legionary_patrol', sight: 5 } };
    Object.assign(wm, { objects: [patrol], getObject: (c, r) => (c === patrol.col && r === patrol.row ? patrol : null), getElevation: () => 0, isSolid: () => false });
    const shown = () => { ow.updatePatrolSight(1); const lit = new Set(); for (let r = -2; r <= 14; r++) for (let c = 0; c <= 20; c++) if (patrolSight.covers(c, r)) lit.add(`${c},${r}`); return lit; };
    const seenAt = (c, r) => { Object.assign(gameState.player, { col: c, row: r }); return ow.findEncounterZones(c, r).size > 0; };
    const agree = (why) => {   // what is shown is what counts, cell for cell
        const lit = shown();
        for (let r = 0; r <= 11; r++) for (let c = 4; c <= 16; c++) if (c !== 10 || r !== 5) assert.equal(lit.has(`${c},${r}`), seenAt(c, r), `${why}: ${c},${r}`);
        Object.assign(gameState.player, { col: 10, row: 10 });
        return lit.size;
    };
    const open = agree('open');
    assert.ok(seenAt(10, 10) && !seenAt(10, 11) && !seenAt(10, 4), 'five tiles ahead, nothing behind');
    InventorySystem.setHotbarSlot(0, 'ability:hide');
    assert.equal(ow.useHotbarSlot(0), true, last(ow));
    assert.equal(ow.sightOf(patrol), 2);
    const hidden = agree('hidden');
    assert.ok(hidden < open / 3);
    assert.ok(seenAt(10, 7) && !seenAt(10, 8));
    ow._tickFieldCooldowns(USES.hide.seconds + 0.1);
    assert.equal(ow.sightOf(patrol), 5);
    assert.equal(agree('after'), open);
    patrol.interaction = { type: 'ENCOUNTER', id: 'x', triggerRadius: 2 };
    ow.updatePatrolSight(1);
    assert.equal(patrolSight.cones.size, 0, 'no eyes: nothing to show');
});

test('an encounter choice made with an ability: only for who knows it and can pay, and it costs them that', () => {
    field();
    const hero = gameState.party.members[0], choices = encounterDefinitions.webbed_chest.stages.discovery.decisions;
    const burn = choices.find(d => /^\[Fireball\]/.test(d.text)), torch = choices.find(d => /^\[Torch\]/.test(d.text));
    hero.insight = hero.maxInsight;
    assert.equal(EncounterLogic.checkConditions(burn, {}), false, 'not known');
    assert.equal(EncounterLogic.checkConditions(torch, {}), false, 'none carried');
    InventorySystem.addItem('torch', 2);
    assert.equal(EncounterLogic.checkConditions(torch, {}), true);
    assert.deepEqual([wayOf(torch, hero).label, wayOf(torch, hero).left], ['Torch', 2]);
    learn(hero, 'fireball');
    assert.equal(EncounterLogic.checkConditions(burn, {}), true);
    const cost = costOf(AbilityDefinitions.fireball, hero).insight;
    assert.deepEqual([wayOf(burn, hero).label, wayOf(burn, hero).cost.insight], ['Fireball', cost]);
    EncounterLogic.resolveResults([{ type: 'USE_ABILITY', payload: { abilityId: 'fireball' } }], { context: {} }, null);
    assert.equal(hero.insight, hero.maxInsight - cost);
    hero.insight = cost - 1;
    assert.equal(EncounterLogic.checkConditions(burn, {}), false, 'too little insight for it');
    assert.equal(wayOf(choices[0], hero), null, 'a plain check is made with nothing');
});

test('every encounter choice made with an ability names it, and is a roll on an attribute', () => {
    let n = 0;
    for (const [id, e] of Object.entries(encounterDefinitions)) for (const [sid, stage] of Object.entries(e.stages || {})) for (const d of stage.decisions || []) {
        const cond = (d.conditions || []).find(c => c.type === 'has_ability');
        if (!cond) continue;
        n++;
        const at = `${id}/${sid}: ${d.text}`, def = AbilityDefinitions[cond.abilityId];
        assert.ok(def && placesOf(def).battle, at);
        assert.ok(new RegExp(`^\\[${def.name}\\] \\[(VIG|STR|DEX|INT|ATN|ATT)\\] `).test(d.text), at);
        assert.ok(d.type === 'skill_check' && d.attribute !== 'none' && d.threshold > 0, at);
        for (const o of [...d.successOutcomes, ...d.failureOutcomes]) for (const r of o.results) if (r.type === 'ADVANCE_STAGE') assert.ok(e.stages[r.payload.stageId], `${at}: ${r.payload.stageId}`);
    }
    assert.ok(n >= 9);
});
