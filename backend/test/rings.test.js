// backend/test/rings.test.js: `npm test`. The five elemental rings (itemDefinitions.js ELEMENTAL RINGS): a little attack in their element, and a
// chance that a damaging hit puts the element's status on an enemy (enchantments.js enchantmentStatuses reads `hitStatus`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { StatusEffectDefinitions as S } from '../../shared/abilities/statusEffectDefinitions.js';
import { LootTableDefinitions as T } from '../../shared/items/lootTableDefinitions.js';
import { EntityFactory } from '../../shared/characters/entityFactory.js';
import { ItemFactory } from '../../shared/items/itemFactory.js';
import { CombatantModel } from '../../shared/battle/combatantModel.js';
import { AbilitySystem } from '../../shared/abilities/abilitySystem.js';
import { enchantmentStatuses } from '../../shared/items/enchantments.js';

const RINGS = { poisonous_ring: ['earth', 'poison'], burning_ring: ['fire', 'burn'], frozen_ring: ['ice', 'frozen'], gusting_ring: ['wind', 'knocked_down'], shocking_ring: ['lightning', 'paralyzed'] };

test('five elemental rings: accessories with a little attack in their element and a status on hit, found as loot', () => {
    for (const [id, [el, st]] of Object.entries(RINGS)) {
        const d = I[id];
        assert.ok(d && d.slot === 'accessory' && d.icon, id);
        assert.ok(d.attack[el] > 0 && d.attack[el] <= 5, `${id}: slight ${el} attack`);
        assert.equal(d.hitStatus.status, st);
        assert.ok(S[st], `${st} is a status`);
        assert.ok(d.hitStatus.chance > 0 && d.hitStatus.chance <= 0.15);
        assert.ok(Object.values(T).some((t) => t.items.some((x) => x.id === id)), `${id} can be found`);
    }
});

test('worn, a ring adds its attack and its status to the wearer\'s hits', () => {
    const mk = (ring) => {
        const e = EntityFactory.create('HUMANOID', { level: 8 });
        e.equipItem('mainHand', ItemFactory.createItem('shortsword'));
        if (ring) e.equipItem('accessory2', ItemFactory.createItem(ring));
        return new CombatantModel(e, 'party');
    };
    for (const [id, [el, st]] of Object.entries(RINGS)) {
        const plain = mk(null), ringed = mk(id);
        assert.equal(ringed.getAttack(el), plain.getAttack(el) + I[id].attack[el], `${id}: +${el} attack`);
        assert.ok(enchantmentStatuses(ringed).some((b) => b.status === st), `${id}: its status on hit`);
    }
    let poisoned = 0;
    for (let k = 0; k < 600; k++) {
        const u = mk('poisonous_ring'), t = new CombatantModel(EntityFactory.create('MAD_MAN', { level: 8 }), 'enemies');
        t.modifyResource('hp', 999);
        AbilitySystem.execute('slash', u, t, {});
        if ((t.statusEffects || []).some((s) => s.id === 'poison')) poisoned++;
    }
    assert.ok(poisoned > 30 && poisoned < 130, `about 12% of hits poison (${poisoned}/600)`);
});
