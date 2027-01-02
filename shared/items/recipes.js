// shared/items/recipes.js: recipes as things you find, and read. Browser-free.
//
// Every recipe that is `locked` (craftingRecipeDefinitions.js) has an item of its own id: a sheet of parchment. Reading it (the ability read_recipe,
// AbilitySystem._world_learn_recipe) teaches it to the party for good (CraftingManager.unlockRecipe), and the crafting screens list it from then on.
// No loot table names one: a table's `recipe` is its chance, each roll, of one of those the party neither knows nor carries (LootTableFactory,
// RECIPE_CHANCES in lootTableDefinitions.js), and a trader has a few more of them beside his stock (actStock.js `recipes`).
import { craftingRecipeDefinitions as RECIPES } from './craftingRecipeDefinitions.js';
import { gameState } from '../core/gameState.js';

/* how often one is found beside another: what other things are made of first, then what is used up, then weapons and armour, and steel last */
const SHARE = { recipe_iron_ingot: 6, recipe_linen: 5, recipe_leather: 5, recipe_copper_ingot: 4, recipe_bandage: 5, recipe_antidote: 5, recipe_bronze_ingot: 3, recipe_steel_ingot: 1.5 };
const shareOf = (r) => SHARE[r.id] || (r.station === 'any' || /_arrows$/.test(r.id) ? 3 : 1.5);
export const LOCKED_RECIPES = Object.values(RECIPES).filter((r) => r.locked);

export const knowsRecipe = (id) => !!RECIPES[id] && (!RECIPES[id].locked || (gameState.party.unlockedCraftingRecipes || []).includes(id));
/** The recipes still to be found: not known, and not in the bag unread. `not`: ids left out besides. */
export function recipesToFind(not = []) {
    const held = new Set([...not, ...(gameState.party.inventory || []).map((i) => i && (i.defId || i.id))]);
    return LOCKED_RECIPES.filter((r) => !knowsRecipe(r.id) && !held.has(r.id));
}
/** The id of one of them, or null when there are none left. `roll` in [0, 1): one number, whatever is known (players who share dice know different things). */
export function pickRecipe(roll, not = []) {
    const pool = recipesToFind(not);
    let at = roll * pool.reduce((n, r) => n + shareOf(r), 0);
    for (const r of pool) { at -= shareOf(r); if (at < 0) return r.id; }
    return pool.length ? pool[pool.length - 1].id : null;
}
