// backend/test/recipes.test.js: `npm test`. Recipes are found and read: what is known from the start, what the rest take to learn, where they turn up; and the Choking Nettle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { gameState } from '../../shared/core/gameState.js';
import { craftingRecipeDefinitions as R, KNOWN_RECIPES } from '../../shared/items/craftingRecipeDefinitions.js';
import { LOCKED_RECIPES, knowsRecipe, pickRecipe, recipesToFind } from '../../shared/items/recipes.js';
import { CraftingManager } from '../../shared/items/craftingManager.js';
import { ItemDefinitions as I } from '../../shared/items/itemDefinitions.js';
import { AbilitySystem } from '../../shared/abilities/abilitySystem.js';
import { LootTableDefinitions as L } from '../../shared/items/lootTableDefinitions.js';
import { LootTableFactory } from '../../shared/items/lootTableFactory.js';
import { rollRecipes, ACT_STOCK } from '../../shared/items/actStock.js';
import { MAP_OBJECTS_DEFINITIONS as D } from '../../shared/world/mapObjectDefinitions.js';
import { BIOME_DEFINITIONS } from '../../shared/world/biomeDefinitions.js';
import { bagCategory } from '../../frontend/src/ui/bagPanel.js';

const fresh = (fn) => { const { unlockedCraftingRecipes: u, inventory: i } = gameState.party; Object.assign(gameState.party, { unlockedCraftingRecipes: [], inventory: [] }); try { return fn(); } finally { Object.assign(gameState.party, { unlockedCraftingRecipes: u, inventory: i }); } };
const read = (id) => AbilitySystem.execute('read_recipe', { name: 'A' }, { name: 'A' }, { context: 'overworld', itemId: id });

test('known from the start: the three tonics, the torch, hunting arrows, the waypoint and the bedroll. Nothing else', () => fresh(() => {
    assert.deepEqual(CraftingManager.getVisibleRecipes(gameState).map((r) => r.outputItemId).sort(), ['bedroll', 'healing_tonic', 'hunting_arrows', 'illuminating_tonic', 'invigorating_tonic', 'torch', 'waypoint']);
    assert.equal(LOCKED_RECIPES.length + KNOWN_RECIPES.length, Object.keys(R).length);
}));

test('every other one is a thing to read, which teaches it for good and is not spent twice', () => fresh(() => {
    for (const { id, outputItemId } of LOCKED_RECIPES) {
        const d = I[id];
        assert.ok(d && d.name === `Recipe: ${I[outputItemId].name}` && d.useAbility === 'read_recipe' && d.value > 0 && d.iconSheet === 'recipes', id);
        assert.equal(bagCategory({ defId: id }), 'recipes');
        assert.ok(!knowsRecipe(id)); assert.ok(read(id).success, id); assert.ok(knowsRecipe(id));
        assert.equal(read(id).success, false, 'known: it is kept');
    }
    assert.equal(CraftingManager.getVisibleRecipes(gameState).length, Object.keys(R).length);
    assert.equal(read('healing_herb').success, false);
    assert.equal(AbilitySystem.execute('read_recipe', { name: 'A' }, { name: 'A' }, { itemId: 'recipe_linen' }).success, false, 'not in a fight');
}));

test('found in chests, on the dead and at the traders; never one that is known, carried, or there already', () => fresh(() => {
    const finds = (table, n, rolls) => { let k = 0; for (let i = 0; i < n; i++) { const ids = LootTableFactory.generateLoot(table, rolls).items.map((x) => x.id).filter((id) => /^recipe_/.test(id)); assert.equal(new Set(ids).size, ids.length); k += ids.length; } return k / n; };
    assert.ok(finds('plains', 1500, 3) > 0.25, 'about one in every three chests'); assert.ok(finds('madman_drops', 2000, 1) > 0.03);
    assert.ok(finds('container_barrel', 2000, 1) < 0.03, 'hardly ever in a barrel');
    for (const s of Object.keys(ACT_STOCK)) { const w = rollRecipes(s).map((x) => x.id); assert.equal(w.length, ACT_STOCK[s].recipes); assert.equal(new Set(w).size, w.length); for (const id of w) assert.ok(I[id]); }
    gameState.party.unlockedCraftingRecipes = LOCKED_RECIPES.slice(2).map((r) => r.id); gameState.party.inventory = [{ defId: LOCKED_RECIPES[1].id, qty: 1 }];
    assert.deepEqual(recipesToFind().map((r) => r.id), [LOCKED_RECIPES[0].id]); for (const roll of [0, 0.5, 0.999]) assert.equal(pickRecipe(roll), LOCKED_RECIPES[0].id);
    assert.equal(pickRecipe(0.5, [LOCKED_RECIPES[0].id]), null); assert.ok(LootTableFactory.generateLoot('plains', 5).items.length, 'with none left a chest still holds something');
}));

test('crates, barrels and sacks: hardly an ingot in them, or what anyone can make', () => {
    for (const id of ['container_crate', 'container_barrel', 'container_ancient_barrel', 'container_ruined_barrel', 'container_crate_sack', 'container_sacks']) {
        const all = L[id].items.reduce((n, x) => n + x.weight, 0), few = L[id].items.filter((x) => /_ingot$/.test(x.id) || KNOWN_RECIPES.includes('recipe_' + x.id)).reduce((n, x) => n + x.weight, 0);
        assert.ok(few / all < 0.07, `${id}: ${few} of ${all}`);
    }
});

test('the Choking Nettle grows on the plains and in the Marionette Forest, and goes into antidotes, poison knives and Poison Arrows; a bear trap is one iron ingot', () => {
    assert.equal(D.CHOKING_NETTLE.interaction.itemId, 'choking_nettle'); assert.equal(I.choking_nettle.name, 'Choking Nettle');
    assert.ok(existsSync(new URL('../../frontend/src/assets/mapObjects/objChokingNettle.png', import.meta.url)));
    for (const b of ['PLAINS', 'MARIONETTE_FOREST']) assert.ok(JSON.stringify(BIOME_DEFINITIONS[b].mapObjects).includes('CHOKING_NETTLE'), b);
    for (const r of ['recipe_antidote', 'recipe_poison_throwing_knife', 'recipe_venom_arrows']) assert.ok(R[r].materials.choking_nettle > 0, r);
    assert.equal(I.venom_arrows.name, 'Poison Arrows'); assert.deepEqual(R.recipe_bear_trap.materials, { iron_ingot: 1 });
});
