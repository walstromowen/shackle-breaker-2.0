// Weapon traits (found weapons' quirks) and the bestiary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gameState, resetWorldForNewGame } from '../../shared/core/gameState.js';
import { ItemFactory } from '../../shared/items/itemFactory.js';
import { WEAPON_TRAITS } from '../../shared/items/weaponTraits.js';
import { StatusEffectDefinitions } from '../../shared/abilities/statusEffectDefinitions.js';
import { rollWeaponVariant, variantName } from '../../shared/items/dropVariants.js';
import { enchantmentStatuses } from '../../shared/items/enchantments.js';
import { Bestiary, TIERS } from '../../shared/story/bestiary.js';
import { ENTITY_DEFINITIONS } from '../../shared/characters/entityDefinitions.js';

test('a trait changes the weapon, is named, and survives saving', () => {
    const plain = ItemFactory.createItem('shortsword');
    const heavy = ItemFactory.createItem('shortsword', { trait: 'heavy' });
    assert.ok(heavy.attack.slash > plain.attack.slash);
    assert.equal(heavy.combat.speed, (plain.combat.speed || 0) - 2);
    assert.ok(heavy.value > plain.value);
    assert.equal(ItemFactory.createItem('shortsword', JSON.parse(JSON.stringify(heavy))).trait, 'heavy');
    assert.equal(ItemFactory.createItem('shortsword', { trait: 'nonsense' }).trait, null);
    const serrated = ItemFactory.createItem('dagger', { trait: 'serrated' });
    assert.ok(enchantmentStatuses({ equipment: { mainHand: serrated } }).some(s => s.status === 'bleed'));
    const v = rollWeaponVariant('shortsword', 1, () => 0);
    assert.ok(WEAPON_TRAITS[v.trait]);
    assert.ok(variantName('shortsword', v).includes(WEAPON_TRAITS[v.trait].name));
    assert.equal(rollWeaponVariant('shortsword', 4, () => 0.99).trait, null);
});

test('every temper is complete, and its hits use statuses that exist', () => {
    for (const [id, t] of Object.entries(WEAPON_TRAITS)) {
        assert.equal(t.id, id);
        assert.ok(t.name && t.description, id);
        assert.ok(t.attack || t.combat || t.hitStatus || t.leech || t.execute, `${id} does something`);
        if (t.hitStatus) assert.ok(StatusEffectDefinitions[t.hitStatus.status], `${id}: ${t.hitStatus.status}`);
    }
});

test('the bestiary counts what was met and killed and reveals more with kills', () => {
    resetWorldForNewGame();
    const wolf = { definitionKey: 'WOLF' };
    Bestiary.recordSeen([wolf]);
    assert.deepEqual(Bestiary.known(), ['WOLF']);
    let i = Bestiary.info('WOLF');
    assert.equal(i.abilities, null);
    assert.equal(i.stats, null, 'numbers come with the first kill');
    assert.ok(i.sprite, 'its battle animation shows from the first meeting');
    for (let k = 0; k < TIERS.resistances; k++) Bestiary.recordKills([wolf]);
    i = Bestiary.info('WOLF');
    assert.ok(i.typeRows.find(r => r.type === 'fire').res < 0, 'weak to fire');
    assert.ok(i.abilities.length);
    assert.equal(i.drops, null);
    assert.equal(i.stats.length, 3);
    assert.ok(i.stats[2][0] > i.stats[0][0], 'more health at a higher level');
    for (const id of Object.keys(ENTITY_DEFINITIONS)) if (/^[A-Z]/.test(id)) { Bestiary.recordKills([{ definitionKey: id }]); assert.ok(Bestiary.info(id).stats[0].every(v => !String(v).includes('NaN')), id); }
    const boss = Object.keys(ENTITY_DEFINITIONS).find(id => ENTITY_DEFINITIONS[id].tags?.includes('BOSS'));
    Bestiary.recordKills([{ definitionKey: boss }]);
    assert.notEqual(Bestiary.info(boss).drops, null, 'a boss gives everything up at once');
    gameState.party.members = [{ level: 2 }, { level: 7 }];
    assert.deepEqual(Bestiary.info('WOLF').levels, [7, 10, 13], 'numbers are shown at the highest party member\'s level');
    gameState.party.members = [];
    resetWorldForNewGame();
    assert.deepEqual(gameState.bestiary, {});
});
