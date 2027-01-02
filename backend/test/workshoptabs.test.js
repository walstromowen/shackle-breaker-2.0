// backend/test/workshoptabs.test.js: `npm test`. The crafting screens (every station, one layout): the recipe list has a tab for each kind of
// thing the station makes (Q / E move between them), the bag has tabs of its own, and each recipe says whether it can be made now.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LOCKED_RECIPES } from '../../shared/items/recipes.js';
import { gameState } from '../../shared/core/gameState.js';
import { ItemFactory } from '../../shared/items/itemFactory.js';
import { ItemDefinitions } from '../../shared/items/itemDefinitions.js';
import { craftingRecipeDefinitions } from '../../shared/items/craftingRecipeDefinitions.js';
import { WEAPON_TRAITS } from '../../shared/items/weaponTraits.js';
import { ENCHANTERS_TABLE } from '../../shared/items/workstations.js';
import { WorkshopController, recipeCategory, RECIPE_TABS } from '../../frontend/src/screens/workshop/workshopController.js';

const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };

function withBag(items, fn) {
    const keep = { inventory: gameState.party.inventory, members: gameState.party.members, currency: gameState.party.currency, unlockedCraftingRecipes: gameState.party.unlockedCraftingRecipes };
    gameState.party.members = [];
    gameState.party.unlockedCraftingRecipes = LOCKED_RECIPES.map((r) => r.id);   // every recipe read (items/recipes.js)
    gameState.party.inventory = items.map(([id, qty]) => ItemFactory.createItem(id, qty ? { qty } : {}));
    gameState.party.currency = 100;
    try {
        const c = quiet(() => new WorkshopController({}));
        c.playConfirmSound = c.playErrorSound = c.playNavSound = c.playSfx = () => {};
        return fn(c);
    } finally { Object.assign(gameState.party, keep); }
}

test('a recipe is filed by what it makes: weapons (shields too), armor, ammo, materials, and supplies for the rest', () => {
    assert.equal(recipeCategory({ outputItemId: 'shortsword' }), 'weapons');
    assert.equal(recipeCategory({ outputItemId: 'wooden_buckler' }), 'weapons');
    assert.equal(recipeCategory({ outputItemId: 'leather_armor' }), 'armor');
    assert.equal(recipeCategory({ outputItemId: 'hunting_arrows' }), 'ammo');
    assert.equal(recipeCategory({ outputItemId: 'iron_ingot' }), 'materials');
    assert.equal(recipeCategory({ outputItemId: 'healing_tonic' }), 'supplies');
    assert.deepEqual(RECIPE_TABS.map(t => t[0]), ['all', 'weapons', 'armor', 'ammo', 'supplies', 'materials']);
});

test('each station shows only the tabs of what it makes; a tab lists only its kind, and the recipe shown follows it; Q / E move along', () => withBag([], (c) => {
    quiet(() => c.init({ station: 'anvil', title: 'Anvil' }));
    const ids = () => c.recipeTabs().map(t => t[0]);
    assert.deepEqual(ids(), ['all', 'weapons', 'armor', 'ammo', 'supplies'], 'the anvil (with the supplies made anywhere)');
    c.onClick('CAT_ARMOR');
    assert.ok(c.visibleRecipes().length > 0 && c.visibleRecipes().every(r => recipeCategory(r) === 'armor'));
    assert.equal(recipeCategory(c.selectedRecipe), 'armor', 'the recipe shown is one of the tab\'s');
    c.handleKeyDown('KeyE', { code: 'KeyE' });
    assert.equal(c.recipeTab, 'ammo');
    c.handleKeyDown('KeyQ', { code: 'KeyQ' }); c.handleKeyDown('KeyQ', { code: 'KeyQ' }); c.handleKeyDown('KeyQ', { code: 'KeyQ' });
    assert.equal(c.recipeTab, 'all');
    c.handleKeyDown('KeyQ', { code: 'KeyQ' });
    assert.equal(c.recipeTab, 'supplies', 'round from the first to the last');
    quiet(() => c.init({ station: 'forge', title: 'Forge' }));
    assert.ok(ids().includes('materials') && !ids().includes('weapons'), 'the forge: ingots');
    assert.equal(c.recipeTab, 'all', 'a station opens on All');
    const st = c.getState();
    assert.equal(st.recipeTabs.find(t => t.id === 'all').count, st.visibleRecipes.length);
}));

test('a recipe row says whether it can be made now, or the first thing short', () => withBag([['iron_ingot', 6], ['leather', 2]], (c) => {
    quiet(() => c.init({ station: 'anvil', title: 'Anvil' }));
    const status = c.getState().recipeStatus;
    assert.deepEqual(status.recipe_dagger, { ready: true, need: null });
    assert.equal(status.recipe_shortsword.ready, false);
    assert.match(status.recipe_shortsword.need, /^2 Hard Wood$/);
}));

test('the bag\'s tabs: every kind of thing; a click picks from the tab that is open', () => withBag([['shortsword'], ['iron_ingot', 4], ['healing_tonic', 2]], (c) => {
    quiet(() => c.init({ station: 'any', title: 'Crafting Bag' }));
    const ids = () => c._bagItems().map(i => i.defId);
    assert.deepEqual(ids().sort(), ['healing_tonic', 'iron_ingot', 'shortsword']);
    c.onClick('BAG_MATERIALS');
    assert.deepEqual(ids(), ['iron_ingot']);
    c.onClick('BAG_WEAPONS');
    assert.deepEqual(ids(), ['shortsword']);
    c.onClick('PARTY_ITEM_0');
    assert.equal(c.selectedUpgradeItem && (c.selectedUpgradeItem.defId || c.selectedUpgradeItem.id), 'shortsword', 'the first of the open tab');
    const st = c.getState();
    assert.deepEqual(st.bagTabs.map(t => [t.id, t.count]), [['all', 3], ['weapons', 1], ['armor', 0], ['accessories', 0], ['ammo', 0], ['remedies', 1], ['tools', 0], ['insights', 0], ['recipes', 0], ['materials', 1]]);
    assert.equal(st.partyInventory.length, 3, 'the materials footer still counts the whole bag');
    // the Enchanter's Table: weapons and Insights
    gameState.party.inventory.push(ItemFactory.createItem('insight_of_fire', { qty: 1 }));
    quiet(() => c.init({ station: ENCHANTERS_TABLE, title: "Enchanter's Table" }));
    assert.deepEqual(c.getState().bagTabs.map(t => t.id), ['all', 'gear', 'insights']);
    c.onClick('BAG_INSIGHTS');
    assert.deepEqual(ids(), ['insight_of_fire']);
}));

test('every crafting screen shares the one layout: a header, three framed panels, the Back button in the standard corner', () => {
    const src = (p) => fs.readFileSync(new URL('../../frontend/src/' + p, import.meta.url), 'utf8');
    const scene = src('engine/sceneManager.js');
    assert.ok(/workshop: null/.test(scene), 'the Back button sits in the standard bottom-left corner');
    for (const f of ['screens/workshop/components/workshopRecipeRenderer.js', 'screens/workshop/components/workshopDetailsRenderer.js']) {
        assert.ok(src(f).includes('drawFramedPanel('), `${f} draws its frame the shared way`);
    }
    assert.ok(src('screens/workshop/components/workshopInventoryRenderer.js').includes('drawBagPanel('), 'the bag is the shared bag panel')
});

test('a weapon is made with one of three tempers, picked first: nothing is spent before, and looking away does not bring others', () => {
    const r = craftingRecipeDefinitions.recipe_shortsword || Object.values(craftingRecipeDefinitions).find(x => (ItemDefinitions[x.outputItemId] || {}).type === 'weapon');
    withBag(Object.entries(r.materials), (c) => {
        gameState.party.currency = 1000; gameState.party.temperOffers = {};
        quiet(() => c.init({ station: 'all', title: 'Workshop' }));
        const has = () => gameState.party.inventory.filter(i => i.defId === r.outputItemId);
        c.selectRecipe(r); assert.ok(c.canCraftSelected && c.getState().asksTemper);
        quiet(() => c.onClick('BTN_CRAFT'));
        const offer = c.temperChoice.offer.map(t => t.id);
        assert.equal(new Set(offer).size, 3, 'three different ones'); assert.ok(offer.every(id => WEAPON_TRAITS[id]));
        quiet(() => c.onClick('BTN_CRAFT'));
        assert.equal(has().length, 0, 'none picked: nothing is made'); assert.equal(gameState.party.currency, 1000);
        c.onRightClick(); assert.equal(c.temperChoice, null, 'back to the recipe, not out of the screen');
        quiet(() => c.onClick('BTN_CRAFT')); assert.deepEqual(c.temperChoice.offer.map(t => t.id), offer, 'the same three');
        c.onClick('TEMPER_OPT_nothing'); assert.equal(c.temperChoice.id, null);
        c.onClick(`TEMPER_OPT_${offer[1]}`); quiet(() => c.onClick('BTN_CRAFT'));
        assert.deepEqual(has().map(i => i.trait), [offer[1]], 'made, with the one picked'); assert.equal(c.temperChoice, null);
        assert.ok(!gameState.party.temperOffers[r.id], 'the next one is offered others');
    });
    // armour, arrows, supplies: made at once, as before
    const plain = Object.values(craftingRecipeDefinitions).find(x => (ItemDefinitions[x.outputItemId] || {}).type === 'armor');
    withBag(Object.entries(plain.materials), (c) => {
        gameState.party.currency = 1000; quiet(() => c.init({ station: 'all' })); c.selectRecipe(plain);
        assert.ok(!c.getState().asksTemper); quiet(() => c.onClick('BTN_CRAFT'));
        assert.ok(gameState.party.inventory.some(i => i.defId === plain.outputItemId) && !c.temperChoice);
    });
});
