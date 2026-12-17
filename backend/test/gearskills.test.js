// backend/test/gearskills.test.js: `npm test`. What a character's gear teaches: an enemy learns its moves with the acts, not with its level
// (state.actAbilityCap: EntityModel.abilities, CombatantModel), and a Wrought weapon's own skills hit as its element (items/enchantments.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as En from '../../shared/items/enchantments.js';
import { ItemFactory } from '../../shared/items/itemFactory.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { CombatantModel } from '../../shared/battle/combatantModel.js';
import { CombatCalculator } from '../../shared/battle/combatCalculator.js';

const quiet = (fn) => { const l = console.log, w = console.warn, e = console.error; console.log = console.warn = console.error = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; console.error = e; } };
const sword = (level, enchantment = null) => { const s = ItemFactory.createItem('shortsword', { level }); if (enchantment) s.enchantment = enchantment; return s; };

test('an enemy\'s gear grants moves by the act, not its level; a recruit learns them as a party member', () => {
    const foe = quiet(() => EntityFactory.create('HUMANOID', { level: 20, equipment: { mainHand: sword(3) } }));
    const ids = () => foe.abilities.map(a => a.id);
    assert.ok(ids().includes('flurry'), 'no cap: everything its level 3 sword grants');
    foe.state.actAbilityCap = 1;
    assert.ok(ids().includes('slash') && !ids().includes('cleave') && !ids().includes('flurry'), `act I: the sword's first moves only (${ids()})`);
    const c = quiet(() => new CombatantModel(foe, 'enemy'));
    assert.ok(!c.abilities.some(a => a.id === 'cleave' || a.id === 'flurry'), 'in battle too');
    foe.state.actAbilityCap = 2;
    assert.ok(ids().includes('cleave') && !ids().includes('flurry'), 'act II: up to level 2');
    quiet(() => EntityFactory.removeLevelEdge(foe));
    assert.ok(ids().includes('flurry') && !('actAbilityCap' in foe.state), 'recruited: no cap');
});

test('a Wrought weapon\'s skills hit as its element, as hard as before; status enchantments and other skills are unchanged', () => {
    const plain = sword(1);
    const wrought = sword(1, { id: 'fire_wrought', share: 0.5 });
    const owner = quiet(() => EntityFactory.create('HUMANOID', { level: 1, equipment: { mainHand: wrought } }));
    const skill = En.enchantedSkill('slash', owner);
    assert.equal(skill.element, 'fire');
    assert.equal(skill.bonus, 4, 'half of 3 slash and 3 pierce moved (rounded): 2 + 2');
    assert.equal(En.enchantedSkill('punch', owner), null, 'not a skill of the weapon');
    const def = En.withEnchantedSkill({ effects: [{ type: 'damage', damageType: 'slash', power: 1 }, { type: 'heal', power: 1 }] }, skill);
    assert.deepEqual(def.effects[0], { type: 'damage', damageType: 'fire', attackType: 'slash', attackBonus: 4, power: 1 });
    assert.deepEqual(def.effects[1], { type: 'heal', power: 1 });
    assert.equal(En.enchantedSkill('slash', quiet(() => EntityFactory.create('HUMANOID', { level: 1, equipment: { mainHand: sword(1, { id: 'searing' }) } }))), null);
    assert.ok(plain && wrought.attack.fire === 4 && wrought.attack.slash === 1);
    // shown so: the abilities screen and the battle's copy
    const slash = owner.abilities.find(a => a.id === 'slash');
    assert.equal(slash.effects.find(e => e.type === 'damage').damageType, 'fire');
    const c = quiet(() => new CombatantModel(owner, 'party'));
    assert.equal(c.abilities.find(a => a.id === 'slash').effects.find(e => e.type === 'damage').damageType, 'fire');
    // and reckoned from the slash attack plus what the conversion took
    const attacker = { stats: { accuracy: 1e9, critChance: 0 }, getAttack: (t) => ({ slash: 5, fire: 0 })[t] || 0 };
    const target = { stats: { evasion: 1 }, getDefense: () => 0, getResistance: () => 0 };
    const r = Math.random;
    Math.random = () => 0.5;   // the same rolls for both
    try {
        const a = quiet(() => CombatCalculator.calculateDamage(attacker, target, 1, 'fire', 1, 'slash', 4));
        const b = quiet(() => CombatCalculator.calculateDamage({ ...attacker, getAttack: (t) => (t === 'slash' ? 9 : 0) }, target, 1, 'slash', 1));
        assert.ok(a.hit && b.hit);
        assert.equal(a.damage, b.damage, 'as hard as a slash with the whole attack');
    } finally { Math.random = r; }
});

test('armour costs the same in every slot whatever its kind: the main material and what binds it (iron or leather with fur, linen with cotton)', async () => {
    const { craftingRecipeDefinitions: R, ARMOR_COST } = await import('../../shared/items/craftingRecipeDefinitions.js');
    const { ItemDefinitions: I } = await import('../../shared/items/itemDefinitions.js');
    const bySlot = {};
    for (const r of Object.values(R)) {
        const d = I[r.outputItemId];
        if (!d || d.type !== 'armor' || !/^(iron|leather|cloth)_/.test(d.id)) continue;
        (bySlot[d.slot] = bySlot[d.slot] || []).push(Object.values(r.materials).sort((a, b) => b - a).join('+'));
    }
    assert.deepEqual(Object.keys(bySlot).sort(), Object.keys(ARMOR_COST).sort());
    for (const [slot, costs] of Object.entries(bySlot)) {
        assert.equal(costs.length, 3, `${slot}: iron, leather and cloth`);
        assert.ok(costs.every(c => c === ARMOR_COST[slot].join('+')), `${slot}: ${costs}`);
    }
    assert.deepEqual(R.recipe_iron_armor.materials, { iron_ingot: 7, fur: 3 });
    assert.deepEqual(R.recipe_leather_armor.materials, { leather: 7, fur: 3 });
});

test('a house of any kind is a house inside, never the plains (the Crazed Shopkeeper\'s house)', async () => {
    const { InteriorFactory } = await import('../../shared/world/interiorFactory.js');
    for (const t of ['SHOPKEEPER_HOUSE', 'HOUSE_INTERIOR', 'ABANDONED_HOUSE']) {
        const g = quiet(() => InteriorFactory.create(1234, t, `test_${t}`));
        assert.equal(g.getBiomeAt(3, 3).id, 'HOUSE_INTERIOR', t);
    }
});

test('each upgrade raises an item\'s rarity a tier, from its own up to legendary', async () => {
    const { rarityAt, RARITIES } = await import('../../shared/items/rarity.js');
    assert.deepEqual([1, 2, 3, 4, 5].map(l => sword(l).rarity), RARITIES, 'a common sword: legendary at level 5');
    assert.equal(rarityAt({ rarity: 'rare' }, 1), 'rare');
    assert.equal(rarityAt({ rarity: 'rare' }, 3), 'legendary');
    assert.equal(rarityAt({ rarity: 'rare' }, 9), 'legendary', 'never past legendary');
    assert.equal(rarityAt({}, 2), 'uncommon', 'no rarity of its own: common');
});
