// backend/test/ammo.test.js: `npm test`. Two accessory slots and an ammo slot for everyone (entityDefinitions.js, entityModel.js), and the
// arrows in the ammo slot changing the bow's Loose Arrow (items/ammo.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ItemDefinitions as I, MAX_STACK } from '../../shared/items/itemDefinitions.js';
import { InventorySystem } from '../../shared/items/inventorySystem.js';
import { AbilityDefinitions as A } from '../../shared/abilities/abilityDefinitions.js';
import { LootTableDefinitions as T } from '../../shared/items/lootTableDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { EntityModel } from '../../shared/characters/entityModel.js';
import { CombatantModel } from '../../shared/battle/combatantModel.js';
import { ItemFactory } from '../../shared/items/itemFactory.js';
import { AbilitySystem } from '../../shared/abilities/abilitySystem.js';
import { withAmmo, equippedAmmo } from '../../shared/items/ammo.js';

const AMMO = Object.values(I).filter((d) => d.slot === 'ammo');

test('every person and beast has two accessory slots and an ammo slot; an old save gets them, empty', () => {
    for (const id of ['HUMANOID', 'WOLF']) {
        const e = EntityFactory.create(id);
        for (const s of ['accessory', 'accessory2', 'ammo']) assert.ok(s in e.equipment, `${id}: ${s}`);
    }
    const old = new EntityModel({ name: 'Old', tags: ['BIOLOGICAL', 'HUMANOID'], equipment: { mainHand: null, accessory: null } });
    assert.deepEqual(Object.keys(old.equipment).sort(), ['accessory', 'accessory2', 'ammo', 'mainHand']);
    const hero = EntityFactory.create('HUMANOID');
    hero.equipItem('accessory', ItemFactory.createItem('nobles_ring'));
    hero.equipItem('accessory2', ItemFactory.createItem('quiver'));
    assert.equal(hero.equipment.accessory.defId, 'nobles_ring');
    assert.equal(hero.equipment.accessory2.defId, 'quiver');
});

test('the arrows: ammo items with icons, found in loot; Loose Arrow takes them, nothing else is changed by them', () => {
    assert.ok(AMMO.length >= 6);
    for (const d of AMMO) {
        assert.equal(d.type, 'ammo');
        assert.ok(d.ammo && d.icon && d.description, d.id);
        for (const s of d.ammo.statusEffects || []) assert.ok(s.id && s.chance > 0 && s.duration > 0, d.id);
        assert.ok(Object.values(T).some((t) => t.items.some((x) => x.id === d.id)), `${d.id} can be found`);
    }
    // every bow shot takes arrows; Poisoned Arrow is gone (Venom Arrows poison)
    for (const id of ['loose_arrow', 'quick_draw', 'triple_shot']) assert.equal(A[id].usesAmmo, true, id);
    assert.equal(A.poisoned_arrow, undefined);
    assert.notEqual(withAmmo(A.quick_draw, { equipment: { ammo: ItemFactory.createItem('bodkin_arrows') } }), A.quick_draw);
    assert.equal(withAmmo(A.throw_dagger, { equipment: { ammo: ItemFactory.createItem('bodkin_arrows') } }), A.throw_dagger, 'nothing else changed by them');
});

test('no arrows: a party member\'s shot is weaker (NO_AMMO_POWER); an enemy\'s is not; the card lists what the arrows add', async () => {
    const { NO_AMMO_POWER, ammoNote } = await import('../../shared/items/ammo.js');
    const bare = withAmmo(A.loose_arrow, { team: 'party', equipment: { ammo: null } });
    assert.ok(bare.noAmmo);
    assert.equal(bare.effects[0].power, Math.round(A.loose_arrow.effects[0].power * NO_AMMO_POWER * 1000) / 1000);
    assert.ok(NO_AMMO_POWER < 1);
    assert.equal(withAmmo(A.loose_arrow, { team: 'enemy', equipment: { ammo: null } }), A.loose_arrow, 'an enemy\'s quiver is never empty');
    assert.match(ammoNote(A.loose_arrow, { team: 'party', equipment: { ammo: null } }).value, /None: -40% dmg/);
    const bodkins = ItemFactory.createItem('bodkin_arrows'); bodkins.qty = 12;
    assert.equal(ammoNote(A.quick_draw, { team: 'party', equipment: { ammo: bodkins } }).value, 'Bodkin x12: +0.25 pwr');
    const fire = ammoNote(A.loose_arrow, { equipment: { ammo: ItemFactory.createItem('fire_arrows') } }).value;
    assert.ok(fire.includes('+0.35 fire') && fire.includes('30% burn'), fire);
    assert.equal(ammoNote(A.throw_dagger, { equipment: {} }), null);
});

test('the ammo changes the shot: bodkins hit harder, fire and frost add their own blow, the rest their status', () => {
    const mk = (id, team, ammo) => {
        const e = EntityFactory.create(id, { level: 8 });
        if (ammo) e.equipItem('ammo', ItemFactory.createItem(ammo));
        if (id === 'HUMANOID') e.equipItem('mainHand', ItemFactory.createItem('shortbow'));
        return new CombatantModel(e, team);
    };
    assert.equal(equippedAmmo(mk('HUMANOID', 'party', 'fire_arrows')).id, 'fire_arrows', 'read through the combatant to its entity');
    const avg = (ammo) => {
        let sum = 0, n = 0, statuses = {};
        for (let k = 0; k < 400; k++) {
            const u = mk('HUMANOID', 'party', ammo), t = mk('MAD_MAN', 'enemies');
            t.modifyResource('hp', 999);
            const hp = t.hp, r = AbilitySystem.execute('loose_arrow', u, t, {});
            if (r.outcome === 'MISS') continue;
            sum += hp - t.hp; n++;
            for (const s of t.statusEffects || []) statuses[s.id] = (statuses[s.id] || 0) + 1;
            if (ammo === 'fire_arrows' || ammo === 'frost_arrows') assert.equal((r.message.match(/takes \d+/g) || []).length, 2, 'the arrow, then the flames (or the cold)');
        }
        return { dmg: sum / n, statuses, n };
    };
    const plain = avg(null), bodkin = avg('bodkin_arrows'), fire = avg('fire_arrows'), frost = avg('frost_arrows');
    assert.ok(bodkin.dmg > plain.dmg * 1.1, `bodkins hit harder (${plain.dmg.toFixed(1)} -> ${bodkin.dmg.toFixed(1)})`);
    assert.ok(fire.dmg > plain.dmg && frost.dmg > plain.dmg * 0.98 && bodkin.dmg > fire.dmg, 'fire and frost: a little less pierce, a blow of their own; bodkins the most');
    assert.ok(fire.statuses.burn > 0 && frost.statuses.slowed > 0, 'and set burning, or slow');
    assert.ok(!plain.statuses.poison && avg('venom_arrows').statuses.poison > 0, 'venom poisons');
    assert.ok(avg('broadhead_arrows').statuses.bleed > 0, 'broadheads bleed');
});

test('arrows stack, are spent one a shot in a fight (not outside one), empty the slot when gone, and can be crafted', async () => {
    const { craftingRecipeDefinitions: R } = await import('../../shared/items/craftingRecipeDefinitions.js');
    for (const d of AMMO) {
        assert.ok(d.stackable && d.maxStack === MAX_STACK, `${d.id} stacks`);
        const r = Object.values(R).find((x) => x.outputItemId === d.id);
        assert.ok(r && r.outputQuantity >= 5, `${d.id} can be crafted`);
        for (const m of Object.keys(r.materials)) assert.ok(I[m], `${r.id}: ${m} exists`);
    }
    const e = EntityFactory.create('HUMANOID', { level: 8 });
    e.equipItem('mainHand', ItemFactory.createItem('shortbow'));
    e.equipItem('ammo', ItemFactory.createItem('fire_arrows', { qty: 2 }));
    const u = new CombatantModel(e, 'party');
    const shoot = () => { const t = new CombatantModel(EntityFactory.create('MAD_MAN', { level: 8 }), 'enemies'); u.modifyResource('stamina', 99); return AbilitySystem.execute('loose_arrow', u, t, {}); };
    shoot();
    assert.equal(e.equipment.ammo.qty, 1, 'one spent');
    const last = shoot();
    assert.equal(e.equipment.ammo, null, 'the last one gone, the slot is empty');
    assert.match(last.message, /no Fire Arrows left/);
    const after = shoot();
    assert.equal(after.message.includes('burning'), false, 'then a plain arrow');
});

test('everything that stacks stacks to 999, and the small stacks of an older save are put together', () => {
    assert.equal(MAX_STACK, 999);
    for (const [id, d] of Object.entries(I)) assert.equal(d.maxStack || 1, d.stackable ? MAX_STACK : 1, id);
    const it = (defId, qty) => ({ defId, qty, stackable: !!I[defId].stackable, maxStack: I[defId].maxStack || 1 });
    const bag = InventorySystem.mergeStacks([it('copper_ore', 99), it('shortsword', 1), it('copper_ore', 99), it('shortsword', 1), it('copper_ore', 900)]);
    assert.deepEqual(bag.map((i) => [i.defId, i.qty]), [['copper_ore', 999], ['shortsword', 1], ['shortsword', 1], ['copper_ore', 99]]);
});
