// Gear economy: prices, dearer weapon recipes, salvaging gear for materials, and weapons found as loot rolling a level and maybe an enchantment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ItemDefinitions as D } from '../../shared/items/itemDefinitions.js';
import { ItemFactory } from '../../shared/items/itemFactory.js';
import { craftingRecipeDefinitions as R } from '../../shared/items/craftingRecipeDefinitions.js';
import { canSalvage, salvageYield, SALVAGE_SHARE } from '../../shared/items/salvage.js';
import { rollWeaponVariant, LEVEL_ODDS, ENCHANT_CHANCE, variantName } from '../../shared/items/dropVariants.js';
import { gameState } from '../../shared/core/gameState.js';
import { InventorySystem } from '../../shared/items/inventorySystem.js';

const src = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const recipeOf = (id) => Object.values(R).find(r => r.outputItemId === id);

test('tattered clothes are cheap; weapons and the better armor cost more, iron above leather above cloth', () => {
    for (const id of ['tattered_hood', 'tattered_shirt', 'tattered_gloves', 'tattered_pants', 'tattered_boots']) assert.ok(D[id].value <= 25, id);
    for (const d of Object.values(D)) if (d.type === 'weapon' && d.id !== 'pickaxe') assert.ok(d.value >= 120, `${d.id} ${d.value}`);
    for (const slot of ['helmet|hood', 'armor|robe', 'gauntlets|bracers|gloves', 'greaves|leggings|pants', 'boots|shoes']) {
        const [iron, leather, cloth] = ['iron', 'leather', 'cloth'].map(k => Object.values(D).find(d => d.type === 'armor' && d.id.startsWith(k + '_') && new RegExp(`_(${slot})$`).test(d.id)));
        assert.ok(iron.value > leather.value && leather.value > cloth.value, `${iron.id} > ${leather.id} > ${cloth.id}`);
    }
    // a shop pays less than a third for gear, so the dearer prices do not turn loot into a pile of coin
    assert.match(src('frontend/src/screens/shop/shopLogic.js'), /export const GEAR_SELL_SHARE = 0\.3;/);
});

test('weapon recipes take about twice the metal and wood they did', () => {
    assert.equal(recipeOf('shortsword').materials.iron_ingot, 6);
    assert.equal(recipeOf('dagger').materials.iron_ingot, 3);
    assert.equal(recipeOf('warhammer').materials.iron_ingot, 8);
    assert.equal(recipeOf('shortbow').materials.hard_wood, 6);
});

test('salvage: half the making back, plus half of each level\'s materials; not for quest items or anything but gear', () => {
    const sword = ItemFactory.createItem('shortsword');
    assert.ok(canSalvage(sword));
    assert.deepEqual(Object.fromEntries(salvageYield(sword).map(x => [x.id, x.qty])), { iron_ingot: 3, hard_wood: 1, leather: 1 });
    const lv3 = ItemFactory.createItem('shortsword'); lv3.level = 3;
    const got = Object.fromEntries(salvageYield(lv3).map(x => [x.id, x.qty]));
    for (const lv of [2, 3]) for (const [id, n] of Object.entries(D.shortsword.upgradeCosts[lv].materials)) assert.ok((got[id] || 0) >= Math.floor(n * SALVAGE_SHARE), `${id} from level ${lv}`);
    for (const id of ['mace', 'panzerian_greatsword', 'panzerian_cuirass', 'artificers_robe', 'tattered_gloves', 'iron_armor']) {
        assert.ok(salvageYield(ItemFactory.createItem(id)).length > 0, `${id} gives something`);
    }
    for (const id of ['healing_herb', 'grave_meteorite', 'nobles_ring', 'hunting_arrows', 'iron_ingot']) assert.ok(!canSalvage(ItemFactory.createItem(id)), id);
    const cs = src('frontend/src/screens/characterSummary/characterSummaryController.js');
    assert.match(cs, /if \(canSalvage\(item\)\) options\.push\(\{ label: 'Salvage\.\.\.', actionId: 'SALVAGE' \}\)/, 'in the bag item menu');
    assert.match(cs, /_openSalvagePrompt\(item\)/, 'it asks first');
    assert.match(cs, /confirmOnly: true/, 'a yes / no question, not a slider');
    assert.match(fs.readFileSync(new URL('../../frontend/src/ui/quantityPrompt.js', import.meta.url), 'utf8'), /_renderConfirm/, 'the prompt has a yes / no mode');
});

test('a weapon found as loot rolls its level by act and sometimes an enchantment; shields and other things do not', () => {
    for (const act of [1, 2, 3, 4]) {
        assert.ok(Math.abs(LEVEL_ODDS[act].reduce((a, b) => a + b, 0) - 1) < 1e-9, `act ${act} odds add up`);
        assert.equal(LEVEL_ODDS[act].length, act, `act ${act} drops up to level ${act}`);
        for (const r of [0, 0.3, 0.6, 0.99, 0.999999]) assert.ok(rollWeaponVariant('shortsword', act, () => r).level <= act, `act ${act}: never above level ${act}`);
    }
    assert.equal(rollWeaponVariant('shortsword', 1, () => 0.999999).level, 1, 'act 1: level 1 only');
    assert.equal(rollWeaponVariant('shortsword', 4, () => 0.999999).level, 4, 'act 4 can reach level 4');
    assert.ok(ENCHANT_CHANCE[1] < ENCHANT_CHANCE[4]);
    assert.equal(rollWeaponVariant('wooden_buckler', 3), null);
    assert.equal(rollWeaponVariant('healing_herb', 3), null);
    assert.equal(rollWeaponVariant('pickaxe', 4, () => 0.99).level <= D.pickaxe.maxLevel, true, 'never past the weapon\'s max level');
    const seq = [0.97, 0.01, 0.1, 0.6, 0.5]; let n = 0;
    const v = rollWeaponVariant('shortsword', 3, () => seq[n++ % seq.length]);
    assert.ok(v.level === 3 && v.enchantment);
    assert.match(variantName('shortsword', v), /^Lv \d \S+ Shortsword$/);
    // the items themselves carry it
    gameState.party.inventory = [];
    gameState.quests = gameState.quests || { active: {}, completed: [] };
    n = 0;
    const got = InventorySystem.addLoot('shortsword', 1, () => seq[n++ % seq.length]);
    assert.equal(got.length, 1);
    const it = gameState.party.inventory[0];
    assert.equal(it.level, got[0].level);
    assert.ok(it.enchantment && it.enchantment.id);
    assert.deepEqual(InventorySystem.addLoot('iron_ingot', 3).map(x => x.qty), [3], 'anything else is added as it was');
    // every loot path uses it: a fallen enemy, an encounter's spoils, a pickup and a search
    assert.match(src('shared/battle/battleRewardSystem.js'), /InventorySystem\.addLoot\(id, count\)/);
    assert.match(src('frontend/src/screens/encounter/encounterLogic.js'), /InventorySystem\.addLoot\(item\.id, qty\)/);
    assert.equal((src('frontend/src/screens/overworld/overworldController.js').match(/InventorySystem\.addLoot\(id, qty\)/g) || []).length, 2);
});
